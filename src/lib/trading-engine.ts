import { FEE_SCHEDULE, PAIR_MAP, REFERRAL_TIERS } from "./constants";
import { applyLedgerMutation, getDb, round8, withTransaction, type WalletType } from "./db";
import { getTicker, type MarketTicker } from "./market-engine";
import { emitUserUpdate } from "./ws-hub";

export type TerminalType = "FUTURES" | "PERPETUAL";
export type OrderSide = "LONG" | "SHORT";
export type OrderType = "LIMIT" | "MARKET" | "STOP_LIMIT" | "TP_SL";

export interface PlaceOrderInput {
  userId: number;
  terminalType: TerminalType;
  symbol: string;
  side: OrderSide;
  orderType: OrderType;
  leverage: number;
  quantity: number;
  price?: number;
  stopPrice?: number;
  tpPrice?: number;
  slPrice?: number;
}

export function calculateLiquidationPrice(
  side: OrderSide,
  entryPrice: number,
  leverage: number,
  mmr: number
): number {
  const raw =
    side === "LONG"
      ? entryPrice * (1 - 1 / leverage + mmr)
      : entryPrice * (1 + 1 / leverage - mmr);
  return Math.max(0.00000001, round8(raw));
}

export function calculateUnrealizedPnl(
  side: OrderSide,
  entryPrice: number,
  markPrice: number,
  quantity: number
): number {
  const diff = side === "LONG" ? markPrice - entryPrice : entryPrice - markPrice;
  return round8(diff * quantity);
}

function maybeCreditReferrerRebate(
  tx: ReturnType<typeof getDb>,
  traderUserId: number,
  feePaid: number,
  tradeCode: string
): void {
  if (feePaid <= 0) return;
  const trader = tx
    .prepare(`SELECT referred_by FROM users WHERE id = ?`)
    .get(traderUserId) as { referred_by: number | null } | undefined;
  if (!trader?.referred_by) return;

  const referrer = tx
    .prepare(`SELECT id, uid, tier_level FROM users WHERE uid = ?`)
    .get(trader.referred_by) as { id: number; uid: number; tier_level: string } | undefined;
  if (!referrer) return;

  const tier = REFERRAL_TIERS.find((t) => t.level === referrer.tier_level) || REFERRAL_TIERS[0];
  const rebate = round8(feePaid * (tier.feeRebatePct / 100));
  if (rebate < 0.0001) return;

  applyLedgerMutation({
    db: tx,
    userId: referrer.id,
    walletType: "SPOT",
    direction: "CREDIT",
    amount: rebate,
    entryType: "REFERRAL_REBATE",
    referenceId: tradeCode,
    memo: `${tier.level} (${tier.feeRebatePct}%) trading fee rebate from ${tradeCode}`,
  });
}

function executeOrderFillInTx(
  tx: ReturnType<typeof getDb>,
  orderRow: Record<string, unknown>,
  execPrice: number,
  isMaker: boolean
): void {
  const userId = Number(orderRow.user_id);
  const terminalType = String(orderRow.terminal_type) as WalletType;
  const symbol = String(orderRow.symbol);
  const side = String(orderRow.side) as OrderSide;
  const leverage = Number(orderRow.leverage);
  const quantity = Number(orderRow.quantity);
  const lockedMargin = Number(orderRow.margin_locked);
  const orderCode = String(orderRow.order_code);
  const pair = PAIR_MAP.get(symbol);
  if (!pair) throw new Error(`Unsupported symbol: ${symbol}`);

  const actualNotional = round8(quantity * execPrice);
  const actualMargin = round8(actualNotional / leverage);
  const feeRate = isMaker ? FEE_SCHEDULE.makerFeeRate : FEE_SCHEDULE.takerFeeRate;
  const fee = round8(actualNotional * feeRate);

  // Adjust locked margin if market fill price differs from initial lock estimate
  if (actualMargin < lockedMargin) {
    applyLedgerMutation({
      db: tx,
      userId,
      walletType: terminalType,
      direction: "UNLOCK",
      amount: round8(lockedMargin - actualMargin),
      entryType: "MARGIN_RELEASE",
      referenceId: orderCode,
      memo: `Excess margin unlocked on ${symbol} fill`,
    });
  } else if (actualMargin > lockedMargin) {
    applyLedgerMutation({
      db: tx,
      userId,
      walletType: terminalType,
      direction: "LOCK",
      amount: round8(actualMargin - lockedMargin),
      entryType: "MARGIN_LOCK",
      referenceId: orderCode,
      memo: `Additional margin locked on ${symbol} fill`,
    });
  }

  // Deduct trading fee transparently from available balance
  applyLedgerMutation({
    db: tx,
    userId,
    walletType: terminalType,
    direction: "DEBIT",
    amount: fee,
    entryType: "FEE",
    referenceId: orderCode,
    memo: `${isMaker ? "Maker 0.02%" : "Taker 0.04%"} trading fee (${symbol})`,
  });

  // Update order status
  tx.prepare(
    `UPDATE orders
     SET status = 'FILLED', filled_quantity = ?, margin_locked = ?, fee_paid = ?, exec_price = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(quantity, actualMargin, fee, execPrice, Number(orderRow.id));

  // Merge with existing open position on same terminal+symbol+side or open new position
  const existingPos = tx
    .prepare(
      `SELECT * FROM positions
       WHERE user_id = ? AND terminal_type = ? AND symbol = ? AND side = ? AND status = 'OPEN'
       LIMIT 1`
    )
    .get(userId, terminalType, symbol, side) as Record<string, unknown> | undefined;

  if (existingPos) {
    const prevQty = Number(existingPos.quantity);
    const prevEntry = Number(existingPos.entry_price);
    const prevMargin = Number(existingPos.margin);
    const newQty = round8(prevQty + quantity);
    const newEntry = round8((prevEntry * prevQty + execPrice * quantity) / newQty);
    const newMargin = round8(prevMargin + actualMargin);
    const newLiq = calculateLiquidationPrice(side, newEntry, leverage, pair.maintenanceMarginRate);

    tx.prepare(
      `UPDATE positions
       SET quantity = ?, entry_price = ?, margin = ?, liquidation_price = ?, leverage = ?,
           tp_price = COALESCE(?, tp_price), sl_price = COALESCE(?, sl_price)
       WHERE id = ?`
    ).run(
      newQty,
      newEntry,
      newMargin,
      newLiq,
      leverage,
      orderRow.tp_price ?? null,
      orderRow.sl_price ?? null,
      Number(existingPos.id)
    );
  } else {
    const liq = calculateLiquidationPrice(side, execPrice, leverage, pair.maintenanceMarginRate);
    tx.prepare(
      `INSERT INTO positions (user_id, terminal_type, symbol, side, leverage, quantity, entry_price, margin, liquidation_price, tp_price, sl_price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      userId,
      terminalType,
      symbol,
      side,
      leverage,
      quantity,
      execPrice,
      actualMargin,
      liq,
      orderRow.tp_price ?? null,
      orderRow.sl_price ?? null
    );
  }

  const tradeCode = `TRD_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
  tx.prepare(
    `INSERT INTO trades (trade_code, order_id, user_id, terminal_type, symbol, side, price, quantity, fee, realized_pnl)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
  ).run(tradeCode, Number(orderRow.id), userId, terminalType, symbol, side, execPrice, quantity, fee);

  maybeCreditReferrerRebate(tx, userId, fee, tradeCode);
}

export function placeOrder(input: PlaceOrderInput) {
  const pair = PAIR_MAP.get(input.symbol.toUpperCase());
  if (!pair) throw new Error("Invalid trading pair.");
  if (input.leverage < 1 || input.leverage > pair.maxLeverage) {
    throw new Error(`Leverage for ${pair.symbol} must be between 1x and ${pair.maxLeverage}x.`);
  }
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new Error("Order quantity must be positive.");
  }

  const ticker = getTicker(pair.symbol);
  const livePrice = ticker?.lastPrice || pair.fallbackPrice;
  const refPrice = input.orderType === "MARKET" ? livePrice : Number(input.price || livePrice);
  if (!Number.isFinite(refPrice) || refPrice <= 0) {
    throw new Error("Order price must be positive.");
  }

  const notional = round8(input.quantity * refPrice);
  const initialMargin = round8(notional / input.leverage);
  const estimatedFee = round8(notional * FEE_SCHEDULE.takerFeeRate);
  const orderCode = `ORD_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

  const result = withTransaction((tx) => {
    // Check balance covers margin + worst-case fee
    const wallet = tx
      .prepare(`SELECT available FROM wallets WHERE user_id = ? AND account_type = ? AND asset = 'USDT'`)
      .get(input.userId, input.terminalType) as { available: number } | undefined;
    const avail = Number(wallet?.available || 0);
    if (avail + 1e-8 < initialMargin + estimatedFee) {
      throw new Error(
        `Insufficient ${input.terminalType} balance. Need ${(initialMargin + estimatedFee).toFixed(2)} USDT (margin + fee), available ${avail.toFixed(2)} USDT.`
      );
    }

    applyLedgerMutation({
      db: tx,
      userId: input.userId,
      walletType: input.terminalType,
      direction: "LOCK",
      amount: initialMargin,
      entryType: "MARGIN_LOCK",
      referenceId: orderCode,
      memo: `Initial margin locked for ${input.side} ${pair.symbol} (${input.leverage}x)`,
    });

    const insertRes = tx
      .prepare(
        `INSERT INTO orders (order_code, user_id, terminal_type, symbol, side, order_type, leverage, price, stop_price, tp_price, sl_price, quantity, margin_locked)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        orderCode,
        input.userId,
        input.terminalType,
        pair.symbol,
        input.side,
        input.orderType,
        input.leverage,
        refPrice,
        input.stopPrice ?? null,
        input.tpPrice ?? null,
        input.slPrice ?? null,
        input.quantity,
        initialMargin
      );

    const orderRow = tx
      .prepare(`SELECT * FROM orders WHERE id = ?`)
      .get(Number(insertRes.lastInsertRowid)) as Record<string, unknown>;

    const immediateFill =
      input.orderType === "MARKET" ||
      (input.orderType === "LIMIT" &&
        ((input.side === "LONG" && livePrice <= refPrice) ||
          (input.side === "SHORT" && livePrice >= refPrice)));

    if (immediateFill) {
      executeOrderFillInTx(tx, orderRow, livePrice, input.orderType !== "MARKET");
    }

    return tx.prepare(`SELECT * FROM orders WHERE id = ?`).get(Number(insertRes.lastInsertRowid));
  });

  emitUserUpdate(input.userId, "portfolio_updated", { orderCode });
  return result;
}

export function cancelOrder(userId: number, orderId: number) {
  const updated = withTransaction((tx) => {
    const order = tx
      .prepare(`SELECT * FROM orders WHERE id = ? AND user_id = ?`)
      .get(orderId, userId) as Record<string, unknown> | undefined;

    if (!order) throw new Error("Order not found.");
    if (order.status !== "OPEN") throw new Error("Only open orders can be cancelled.");

    applyLedgerMutation({
      db: tx,
      userId,
      walletType: String(order.terminal_type) as WalletType,
      direction: "UNLOCK",
      amount: Number(order.margin_locked),
      entryType: "MARGIN_RELEASE",
      referenceId: String(order.order_code),
      memo: `Cancelled ${order.symbol} ${order.order_type} order`,
    });

    tx.prepare(`UPDATE orders SET status = 'CANCELLED', updated_at = datetime('now') WHERE id = ?`).run(orderId);
    return tx.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId);
  });

  emitUserUpdate(userId, "portfolio_updated", { cancelledOrderId: orderId });
  return updated;
}

export function closePosition(userId: number, positionId: number, overridePrice?: number, isLiquidation = false) {
  const closed = withTransaction((tx) => {
    const pos = tx
      .prepare(`SELECT * FROM positions WHERE id = ? AND user_id = ?`)
      .get(positionId, userId) as Record<string, unknown> | undefined;

    if (!pos) throw new Error("Position not found.");
    if (pos.status !== "OPEN") throw new Error("Position is already closed.");

    const symbol = String(pos.symbol);
    const terminalType = String(pos.terminal_type) as WalletType;
    const side = String(pos.side) as OrderSide;
    const entryPrice = Number(pos.entry_price);
    const quantity = Number(pos.quantity);
    const margin = Number(pos.margin);
    const pair = PAIR_MAP.get(symbol);
    const markPrice = overridePrice ?? getTicker(symbol)?.markPrice ?? entryPrice;

    const rawPnl = calculateUnrealizedPnl(side, entryPrice, markPrice, quantity);
    const closeFee = isLiquidation
      ? 0
      : round8(quantity * markPrice * FEE_SCHEDULE.takerFeeRate);
    const refId = `${isLiquidation ? "LIQ" : "CLS"}_${positionId}_${Date.now()}`;

    // Release locked margin back to available wallet
    applyLedgerMutation({
      db: tx,
      userId,
      walletType: terminalType,
      direction: "UNLOCK",
      amount: margin,
      entryType: "MARGIN_RELEASE",
      referenceId: refId,
      memo: `${isLiquidation ? "Liquidation" : "Close"} margin release (${symbol})`,
    });

    // Settle realized PnL (loss capped at margin to prevent negative wallet invariant breach in isolated mode)
    const cappedPnl = rawPnl < -margin ? -margin : rawPnl;
    if (cappedPnl > 0) {
      applyLedgerMutation({
        db: tx,
        userId,
        walletType: terminalType,
        direction: "CREDIT",
        amount: cappedPnl,
        entryType: "TRADE_PNL",
        referenceId: refId,
        memo: `Realized profit on ${symbol} ${side}`,
      });
    } else if (cappedPnl < 0) {
      applyLedgerMutation({
        db: tx,
        userId,
        walletType: terminalType,
        direction: "DEBIT",
        amount: Math.abs(cappedPnl),
        entryType: "TRADE_PNL",
        referenceId: refId,
        memo: `Realized loss on ${symbol} ${side}`,
      });
    }

    if (closeFee > 0) {
      const wallet = tx
        .prepare(`SELECT available FROM wallets WHERE user_id = ? AND account_type = ? AND asset = 'USDT'`)
        .get(userId, terminalType) as { available: number };
      const collectibleFee = Math.min(closeFee, Math.max(0, Number(wallet.available)));
      if (collectibleFee > 0) {
        applyLedgerMutation({
          db: tx,
          userId,
          walletType: terminalType,
          direction: "DEBIT",
          amount: collectibleFee,
          entryType: "FEE",
          referenceId: refId,
          memo: `Taker closing fee 0.04% (${symbol})`,
        });
      }
    }

    const netRealized = round8(cappedPnl - closeFee);
    const newStatus = isLiquidation ? "LIQUIDATED" : "CLOSED";

    tx.prepare(
      `UPDATE positions SET status = ?, realized_pnl = ?, closed_at = datetime('now') WHERE id = ?`
    ).run(newStatus, netRealized, positionId);

    const orderRes = tx
      .prepare(
        `INSERT INTO orders (order_code, user_id, terminal_type, symbol, side, order_type, leverage, price, quantity, filled_quantity, margin_locked, fee_paid, exec_price, status)
         VALUES (?, ?, ?, ?, ?, 'MARKET', ?, ?, ?, ?, 0, ?, ?, 'FILLED')`
      )
      .run(
        `CLS_${Date.now()}_${positionId}`,
        userId,
        terminalType,
        symbol,
        side === "LONG" ? "SHORT" : "LONG",
        Number(pos.leverage),
        markPrice,
        quantity,
        quantity,
        closeFee,
        markPrice
      );

    const tradeCode = `TRD_${Date.now()}_${positionId}`;
    tx.prepare(
      `INSERT INTO trades (trade_code, order_id, user_id, terminal_type, symbol, side, price, quantity, fee, realized_pnl)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      tradeCode,
      Number(orderRes.lastInsertRowid),
      userId,
      terminalType,
      symbol,
      side === "LONG" ? "SHORT" : "LONG",
      markPrice,
      quantity,
      closeFee,
      netRealized
    );

    maybeCreditReferrerRebate(tx, userId, closeFee, tradeCode);

    return {
      positionId,
      symbol,
      status: newStatus,
      closePrice: markPrice,
      realizedPnl: netRealized,
      pairDecimals: pair?.priceDecimals ?? 2,
    };
  });

  emitUserUpdate(userId, "portfolio_updated", closed);
  return closed;
}

/**
 * Evaluates open limit/stop-limit triggers, TP/SL targets, and liquidation levels
 * on every incoming market tick so paper trades react accurately in real time.
 */
export function processMarketTickForRisk(tickers: MarketTicker[]): void {
  const tickerMap = new Map(tickers.map((t) => [t.symbol, t]));
  const db = getDb();

  // 1. Check pending OPEN orders
  const openOrders = db.prepare(`SELECT * FROM orders WHERE status = 'OPEN'`).all() as Array<Record<string, unknown>>;
  for (const order of openOrders) {
    const ticker = tickerMap.get(String(order.symbol));
    if (!ticker) continue;

    const side = String(order.side) as OrderSide;
    const orderType = String(order.order_type) as OrderType;
    const limitPrice = Number(order.price);
    const stopPrice = order.stop_price ? Number(order.stop_price) : null;
    const lp = ticker.lastPrice;

    let shouldFill = false;
    if (orderType === "LIMIT") {
      shouldFill = (side === "LONG" && lp <= limitPrice) || (side === "SHORT" && lp >= limitPrice);
    } else if (orderType === "STOP_LIMIT" && stopPrice) {
      shouldFill = (side === "LONG" && lp >= stopPrice) || (side === "SHORT" && lp <= stopPrice);
    }

    if (shouldFill) {
      try {
        withTransaction((tx) => {
          const fresh = tx.prepare(`SELECT * FROM orders WHERE id = ? AND status = 'OPEN'`).get(Number(order.id));
          if (fresh) {
            executeOrderFillInTx(tx, fresh, lp, orderType === "LIMIT");
          }
        });
        emitUserUpdate(Number(order.user_id), "portfolio_updated", { filledOrderId: Number(order.id) });
      } catch {
        // Ignore insufficient margin race edge cases
      }
    }
  }

  // 2. Check open positions for Liquidation or TP/SL
  const openPositions = db.prepare(`SELECT * FROM positions WHERE status = 'OPEN'`).all() as Array<Record<string, unknown>>;
  for (const pos of openPositions) {
    const ticker = tickerMap.get(String(pos.symbol));
    if (!ticker) continue;

    const side = String(pos.side) as OrderSide;
    const mark = ticker.markPrice;
    const liq = Number(pos.liquidation_price);
    const tp = pos.tp_price ? Number(pos.tp_price) : null;
    const sl = pos.sl_price ? Number(pos.sl_price) : null;

    const liquidated = (side === "LONG" && mark <= liq) || (side === "SHORT" && mark >= liq);
    if (liquidated) {
      try {
        closePosition(Number(pos.user_id), Number(pos.id), mark, true);
      } catch {
        // ignore
      }
      continue;
    }

    const tpHit = tp && ((side === "LONG" && mark >= tp) || (side === "SHORT" && mark <= tp));
    const slHit = sl && ((side === "LONG" && mark <= sl) || (side === "SHORT" && mark >= sl));
    if (tpHit || slHit) {
      try {
        closePosition(Number(pos.user_id), Number(pos.id), mark, false);
      } catch {
        // ignore
      }
    }
  }
}
