import { NextRequest } from "next/server";
import { jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { getDb, round8 } from "@/lib/db";
import { getTicker } from "@/lib/market-engine";
import { calculateUnrealizedPnl, type OrderSide } from "@/lib/trading-engine";

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "assets", 300, 100);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const db = getDb();
  const wallets = db
    .prepare(`SELECT account_type, asset, available, locked FROM wallets WHERE user_id = ? ORDER BY account_type`)
    .all(auth.user.id) as Array<{ account_type: string; asset: string; available: number; locked: number }>;

  const openPositions = db
    .prepare(`SELECT * FROM positions WHERE user_id = ? AND status = 'OPEN'`)
    .all(auth.user.id) as Array<Record<string, unknown>>;

  let unrealizedPnl = 0;
  for (const pos of openPositions) {
    const ticker = getTicker(String(pos.symbol));
    const mark = ticker?.markPrice ?? Number(pos.entry_price);
    unrealizedPnl += calculateUnrealizedPnl(
      String(pos.side) as OrderSide,
      Number(pos.entry_price),
      mark,
      Number(pos.quantity)
    );
  }
  unrealizedPnl = round8(unrealizedPnl);

  const walletMap = new Map(
    wallets.map((w) => [
      w.account_type,
      {
        accountType: w.account_type,
        asset: w.asset,
        available: round8(Number(w.available)),
        locked: round8(Number(w.locked)),
        total: round8(Number(w.available) + Number(w.locked)),
      },
    ])
  );

  const spot = walletMap.get("SPOT") ?? { accountType: "SPOT", asset: "USDT", available: 0, locked: 0, total: 0 };
  const futures = walletMap.get("FUTURES") ?? { accountType: "FUTURES", asset: "USDT", available: 0, locked: 0, total: 0 };
  const perpetual = walletMap.get("PERPETUAL") ?? { accountType: "PERPETUAL", asset: "USDT", available: 0, locked: 0, total: 0 };

  const walletTotal = round8(spot.total + futures.total + perpetual.total);
  const totalEquity = round8(walletTotal + unrealizedPnl);

  // Realized PnL over last 24h from immutable ledger
  const pnlRow = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN direction = 'CREDIT' THEN amount WHEN direction = 'DEBIT' THEN -amount ELSE 0 END), 0) AS net_24h
       FROM ledger_entries
       WHERE user_id = ? AND entry_type IN ('TRADE_PNL', 'REFERRAL_REBATE', 'FEE') AND created_at >= datetime('now', '-1 day')`
    )
    .get(auth.user.id) as { net_24h: number };

  const recentLedger = db
    .prepare(`SELECT * FROM ledger_entries WHERE user_id = ? ORDER BY id DESC LIMIT 8`)
    .all(auth.user.id);

  // Live market quotes for portfolio breakdown display
  const coinSymbols = ["BTCUSDT", "ETHUSDT", "XRPUSDT", "DOGEUSDT", "LTCUSDT", "LINKUSDT", "ADAUSDT", "SOLUSDT"];
  const marketWatch = coinSymbols.map((s) => {
    const t = getTicker(s);
    return {
      symbol: s,
      base: t?.base ?? s.replace("USDT", ""),
      name: t?.name ?? s,
      price: t?.lastPrice ?? 0,
      change24h: t?.priceChangePercent24h ?? 0,
      accentColor: t?.accentColor ?? "#8B5CF6",
    };
  });

  return jsonOk({
    totalEquity,
    walletTotal,
    unrealizedPnl,
    dailyRealizedPnl: round8(Number(pnlRow?.net_24h || 0)),
    wallets: { spot, futures, perpetual },
    openPositionsCount: openPositions.length,
    recentLedger,
    marketWatch,
  });
}
