"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useRM } from "@/context/RMContext";
import { FEE_SCHEDULE, PAIR_MAP, TRADING_PAIRS } from "@/lib/constants";
import type { CandlePoint } from "@/lib/market-engine";
import { CandlestickChart } from "./CandlestickChart";
import { PriceFlash } from "./PriceFlash";

const INTERVALS = ["1m", "5m", "15m", "1h", "4h", "1d"] as const;

interface PositionRow {
  id: number;
  symbol: string;
  side: "LONG" | "SHORT";
  leverage: number;
  quantity: number;
  entry_price: number;
  margin: number;
  liquidation_price: number;
  markPrice: number;
  unrealizedPnl: number;
  roePct: number;
  tp_price: number | null;
  sl_price: number | null;
}

interface OrderRow {
  id: number;
  order_code: string;
  symbol: string;
  side: "LONG" | "SHORT";
  order_type: string;
  leverage: number;
  price: number;
  stop_price: number | null;
  quantity: number;
  margin_locked: number;
  fee_paid: number;
  exec_price: number | null;
  status: string;
  created_at: string;
}

interface TradeRow {
  id: number;
  trade_code: string;
  symbol: string;
  side: "LONG" | "SHORT";
  price: number;
  quantity: number;
  fee: number;
  realized_pnl: number;
  executed_at: string;
}

export function TradingTerminal({ terminalType }: { terminalType: "FUTURES" | "PERPETUAL" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    tickers,
    tickerMap,
    subscribeSymbol,
    depthBySymbol,
    tradesBySymbol,
    lastUserEventTs,
    formatPrice,
    formatMoney,
  } = useRM();

  const defaultPair = terminalType === "PERPETUAL" ? "ETHUSDT" : "BTCUSDT";
  const urlPair = searchParams.get("s")?.toUpperCase();
  const activeSymbol = urlPair && PAIR_MAP.has(urlPair) ? urlPair : defaultPair;
  const pairCfg = PAIR_MAP.get(activeSymbol) || TRADING_PAIRS[0];
  const ticker = tickerMap.get(activeSymbol);

  const [pairModalOpen, setPairModalOpen] = useState(false);
  const [interval, setIntervalState] = useState<(typeof INTERVALS)[number]>("15m");
  const [chartMode, setChartMode] = useState<"CHART" | "DEPTH">("CHART");
  const [showMarkIndex, setShowMarkIndex] = useState(true);
  const [candles, setCandles] = useState<CandlePoint[]>([]);
  const [bookTab, setBookTab] = useState<"BOOK" | "TRADES">("BOOK");

  // Order form state
  const [orderType, setOrderType] = useState<"LIMIT" | "MARKET" | "STOP_LIMIT" | "TP_SL">("MARKET");
  const [leverage, setLeverage] = useState(10);
  const [priceOverride, setPriceOverride] = useState<{ symbol: string; val: string } | null>(null);
  const [stopPriceInput, setStopPriceInput] = useState("");
  const [tpInput, setTpInput] = useState("");
  const [slInput, setSlInput] = useState("");
  const [quantityInput, setQuantityInput] = useState("");
  const [sliderPct, setSliderPct] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [orderMessage, setOrderMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Account trading state
  const [walletAvailable, setWalletAvailable] = useState(0);
  const [positions, setPositions] = useState<PositionRow[]>([]);
  const [openOrders, setOpenOrders] = useState<OrderRow[]>([]);
  const [historyOrders, setHistoryOrders] = useState<OrderRow[]>([]);
  const [myTrades, setMyTrades] = useState<TradeRow[]>([]);
  const [bottomTab, setBottomTab] = useState<"POSITIONS" | "ORDERS" | "HISTORY" | "TRADES" | "INVITE">("POSITIONS");
  const [copiedInvite, setCopiedInvite] = useState(false);

  const livePrice = ticker?.lastPrice || pairCfg.fallbackPrice;
  const markPrice = ticker?.markPrice || livePrice;
  const indexPrice = ticker?.indexPrice || livePrice;
  const effectiveLeverage = Math.min(leverage, pairCfg.maxLeverage);
  const priceInput =
    priceOverride?.symbol === activeSymbol
      ? priceOverride.val
      : livePrice.toFixed(Math.min(pairCfg.priceDecimals, 6));

  // Subscribe to WebSocket depth + trades for activeSymbol
  useEffect(() => {
    subscribeSymbol(activeSymbol);
    return () => subscribeSymbol(null);
  }, [activeSymbol, subscribeSymbol]);

  // Fetch klines on symbol or interval change
  useEffect(() => {
    let active = true;
    async function loadKlines() {
      try {
        const res = await fetch(`/api/markets/klines?symbol=${activeSymbol}&interval=${interval}`);
        if (!res.ok) return;
        const json = await res.json();
        if (active && json.ok && Array.isArray(json.data?.candles)) {
          setCandles(json.data.candles);
        }
      } catch {
        // ignore
      }
    }
    void loadKlines();
    const timer = setInterval(loadKlines, 15_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [activeSymbol, interval]);

  const loadTradingState = useCallback(async () => {
    try {
      const res = await fetch(`/api/trading/state?terminal=${terminalType}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.ok && json.data) {
        setWalletAvailable(Number(json.data.wallet?.available || 0));
        setPositions(json.data.positions || []);
        setOpenOrders(json.data.openOrders || []);
        setHistoryOrders(json.data.historyOrders || []);
        setMyTrades(json.data.trades || []);
      }
    } catch {
      // ignore
    }
  }, [terminalType]);

  useEffect(() => {
    let active = true;
    fetch(`/api/trading/state?terminal=${terminalType}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.ok && json.data) {
          setWalletAvailable(Number(json.data.wallet?.available || 0));
          setPositions(json.data.positions || []);
          setOpenOrders(json.data.openOrders || []);
          setHistoryOrders(json.data.historyOrders || []);
          setMyTrades(json.data.trades || []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [terminalType, lastUserEventTs]);

  // Recompute live unrealized PnL immediately on WebSocket mark ticks without hitting REST
  const livePositions = useMemo(() => {
    return positions.map((pos) => {
      const t = tickerMap.get(pos.symbol);
      const mp = t?.markPrice ?? pos.markPrice;
      const diff = pos.side === "LONG" ? mp - pos.entry_price : pos.entry_price - mp;
      const pnl = diff * pos.quantity;
      const roe = pos.margin > 0 ? (pnl / pos.margin) * 100 : 0;
      return { ...pos, markPrice: mp, unrealizedPnl: pnl, roePct: roe };
    });
  }, [positions, tickerMap]);

  const effectivePrice =
    orderType === "MARKET" ? livePrice : Number(priceInput) > 0 ? Number(priceInput) : livePrice;
  const qtyNum = Number(quantityInput) > 0 ? Number(quantityInput) : 0;
  const notionalValue = qtyNum * effectivePrice;
  const marginRequired = effectiveLeverage > 0 ? notionalValue / effectiveLeverage : 0;
  const estFee = notionalValue * (orderType === "MARKET" ? FEE_SCHEDULE.takerFeeRate : FEE_SCHEDULE.makerFeeRate);
  const maxBuyQty = effectivePrice > 0 ? ((walletAvailable * 0.995) * effectiveLeverage) / effectivePrice : 0;
  const estLiqLong = effectivePrice * (1 - 1 / effectiveLeverage + pairCfg.maintenanceMarginRate);
  const estLiqShort = effectivePrice * (1 + 1 / effectiveLeverage - pairCfg.maintenanceMarginRate);

  function applySliderPct(pct: number) {
    setSliderPct(pct);
    if (maxBuyQty <= 0) return;
    const targetQty = (maxBuyQty * (pct / 100));
    setQuantityInput(targetQty.toFixed(Math.max(1, pairCfg.qtyDecimals)));
  }

  async function submitOrder(side: "LONG" | "SHORT") {
    setOrderMessage(null);
    if (qtyNum <= 0) {
      setOrderMessage({ type: "err", text: "Enter a positive base quantity." });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/trading/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          terminalType,
          symbol: activeSymbol,
          side,
          orderType,
          leverage: effectiveLeverage,
          quantity: qtyNum,
          price: orderType === "MARKET" ? undefined : effectivePrice,
          stopPrice: orderType === "STOP_LIMIT" ? Number(stopPriceInput) || effectivePrice : undefined,
          tpPrice: Number(tpInput) > 0 ? Number(tpInput) : undefined,
          slPrice: Number(slInput) > 0 ? Number(slInput) : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setOrderMessage({ type: "err", text: json.error || "Order rejected." });
      } else {
        setOrderMessage({
          type: "ok",
          text: `${side} ${qtyNum} ${pairCfg.base} (${effectiveLeverage}x) ${json.data.order.status}!`,
        });
        setQuantityInput("");
        setSliderPct(0);
        await loadTradingState();
      }
    } catch {
      setOrderMessage({ type: "err", text: "Network error placing order." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelOrder(orderId: number) {
    await fetch(`/api/trading/order/${orderId}`, { method: "DELETE" });
    await loadTradingState();
  }

  async function handleClosePosition(posId: number) {
    await fetch(`/api/trading/position/${posId}/close`, { method: "POST" });
    await loadTradingState();
  }

  const depth = depthBySymbol[activeSymbol];
  const marketTrades = tradesBySymbol[activeSymbol] || [];
  const fundingPct = ((ticker?.fundingRate || 0.0001) * 100).toFixed(4);
  const leveragePresets =
    terminalType === "PERPETUAL"
      ? [10, 20, 50, 100].filter((l) => l <= pairCfg.maxLeverage)
      : [10, 25, 50, 100, 125].filter((l) => l <= pairCfg.maxLeverage);

  return (
    <div className="p-2.5 sm:p-4 space-y-3 max-w-[1600px] mx-auto">
      {/* Header Pair & Market Metrics Strip */}
      <div className="glass-card rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPairModalOpen(true)}
            className="flex items-center gap-2 rounded-xl border border-violet-500/35 bg-violet-600/15 px-3 py-2 text-left hover:bg-violet-600/25 transition-colors"
          >
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-base sm:text-lg font-extrabold text-white">{activeSymbol}</span>
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                  {terminalType}
                </span>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </div>
              <div className="text-[11px] text-slate-400">{pairCfg.name} • Max {pairCfg.maxLeverage}x</div>
            </div>
          </button>

          <div>
            <PriceFlash
              price={livePrice}
              formatted={formatPrice(livePrice, activeSymbol)}
              className="text-xl sm:text-2xl font-extrabold text-white"
            />
            <div
              className={`font-mono-num text-xs font-semibold ${
                (ticker?.priceChangePercent24h || 0) >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {(ticker?.priceChangePercent24h || 0) >= 0 ? "+" : ""}
              {(ticker?.priceChangePercent24h || 0).toFixed(2)}% (24h)
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 sm:gap-5 text-xs">
          <div>
            <div className="text-[10px] uppercase text-slate-500">Mark Price</div>
            <div className="font-mono-num font-semibold text-amber-300">
              {formatPrice(markPrice, activeSymbol)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-slate-500">Index Price</div>
            <div className="font-mono-num font-semibold text-slate-200">
              {formatPrice(indexPrice, activeSymbol)}
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="text-[10px] uppercase text-slate-500">24h High / Low</div>
            <div className="font-mono-num text-slate-300">
              {formatPrice(ticker?.high24h || livePrice, activeSymbol)} /{" "}
              {formatPrice(ticker?.low24h || livePrice, activeSymbol)}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-slate-500">24h Turnover</div>
            <div className="font-mono-num font-semibold text-slate-200">
              ${((ticker?.quoteVolume24h || 0) / 1_000_000).toFixed(2)}M
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="text-[10px] uppercase text-slate-500">Funding / OI</div>
            <div className="font-mono-num text-violet-300">
              {fundingPct}% • ${((ticker?.openInterest || 0) / 1_000_000).toFixed(1)}M
            </div>
          </div>
        </div>
      </div>

      {/* Main 3-Column Trading Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* Left/Center Chart Column */}
        <div className="xl:col-span-6 glass-card rounded-2xl p-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {INTERVALS.map((iv) => (
                <button
                  key={iv}
                  type="button"
                  onClick={() => {
                    setChartMode("CHART");
                    setIntervalState(iv);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    chartMode === "CHART" && interval === iv
                      ? "bg-violet-600 text-white"
                      : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  {iv}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowMarkIndex((v) => !v)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold border ${
                  showMarkIndex
                    ? "border-amber-400/40 bg-amber-500/15 text-amber-300"
                    : "border-white/10 text-slate-400"
                }`}
              >
                Mark/Index
              </button>
              <button
                type="button"
                onClick={() => setChartMode(chartMode === "CHART" ? "DEPTH" : "CHART")}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold border ${
                  chartMode === "DEPTH"
                    ? "border-violet-400/50 bg-violet-500/20 text-violet-200"
                    : "border-white/10 text-slate-400"
                }`}
              >
                {chartMode === "DEPTH" ? "Candles" : "Depth"}
              </button>
            </div>
          </div>

          <CandlestickChart
            symbol={activeSymbol}
            candles={candles}
            livePrice={livePrice}
            markPrice={markPrice}
            indexPrice={indexPrice}
            showMarkIndex={showMarkIndex}
            mode={chartMode}
            depth={depth}
            priceDecimals={pairCfg.priceDecimals}
          />
        </div>

        {/* Order Book & Live Trades Column */}
        <div className="xl:col-span-3 glass-card rounded-2xl p-3 flex flex-col">
          <div className="flex items-center justify-between gap-1 border-b border-white/10 pb-2 mb-2">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setBookTab("BOOK")}
                className={`text-[11px] whitespace-nowrap font-bold px-2 py-1 rounded-lg ${
                  bookTab === "BOOK" ? "bg-violet-600/25 text-white" : "text-slate-400"
                }`}
              >
                Order Book
              </button>
              <button
                type="button"
                onClick={() => setBookTab("TRADES")}
                className={`text-[11px] whitespace-nowrap font-bold px-2 py-1 rounded-lg ${
                  bookTab === "TRADES" ? "bg-violet-600/25 text-white" : "text-slate-400"
                }`}
              >
                Trades
              </button>
            </div>
            <span className="text-[10px] font-mono-num text-slate-500 whitespace-nowrap">Live L2</span>
          </div>

          {bookTab === "BOOK" ? (
            <div className="flex-1 flex flex-col justify-between text-[11px] font-mono-num">
              <div className="grid grid-cols-3 text-slate-500 pb-1">
                <span>Price</span>
                <span className="text-right">Size</span>
                <span className="text-right">Total</span>
              </div>

              {/* Asks */}
              <div className="space-y-0.5">
                {(depth?.asks || []).slice(-8).map((lvl, idx) => {
                  const maxTot = depth?.asks?.[0]?.total || 1;
                  const pct = Math.min(100, (lvl.total / maxTot) * 100);
                  return (
                    <button
                      type="button"
                      key={`a-${idx}`}
                      onClick={() => setPriceOverride({ symbol: activeSymbol, val: String(lvl.price) })}
                      className="relative w-full grid grid-cols-3 py-0.5 px-1 rounded hover:bg-white/[0.04] text-left"
                    >
                      <span
                        className="absolute inset-y-0 right-0 bg-rose-500/12 pointer-events-none"
                        style={{ width: `${pct}%` }}
                      />
                      <span className="relative text-rose-400">{formatPrice(lvl.price, activeSymbol)}</span>
                      <span className="relative text-right text-slate-300">{lvl.quantity}</span>
                      <span className="relative text-right text-slate-400">{lvl.total}</span>
                    </button>
                  );
                })}
              </div>

              {/* Mid Spread */}
              <div className="my-1.5 py-1.5 px-2 rounded-lg bg-white/[0.04] flex items-center justify-between">
                <span className="text-sm font-extrabold text-white">
                  {formatPrice(livePrice, activeSymbol)}
                </span>
                <span className="text-[10px] text-amber-300">
                  Mark {formatPrice(markPrice, activeSymbol)}
                </span>
              </div>

              {/* Bids */}
              <div className="space-y-0.5">
                {(depth?.bids || []).slice(0, 8).map((lvl, idx) => {
                  const maxTot = depth?.bids?.[depth.bids.length - 1]?.total || 1;
                  const pct = Math.min(100, (lvl.total / maxTot) * 100);
                  return (
                    <button
                      type="button"
                      key={`b-${idx}`}
                      onClick={() => setPriceOverride({ symbol: activeSymbol, val: String(lvl.price) })}
                      className="relative w-full grid grid-cols-3 py-0.5 px-1 rounded hover:bg-white/[0.04] text-left"
                    >
                      <span
                        className="absolute inset-y-0 right-0 bg-emerald-500/12 pointer-events-none"
                        style={{ width: `${pct}%` }}
                      />
                      <span className="relative text-emerald-400">{formatPrice(lvl.price, activeSymbol)}</span>
                      <span className="relative text-right text-slate-300">{lvl.quantity}</span>
                      <span className="relative text-right text-slate-400">{lvl.total}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-1 text-[11px] font-mono-num max-h-[360px] overflow-y-auto">
              <div className="grid grid-cols-3 text-slate-500 pb-1">
                <span>Price</span>
                <span className="text-right">Amount</span>
                <span className="text-right">Time</span>
              </div>
              {marketTrades.slice(0, 16).map((tr) => (
                <div key={tr.id} className="grid grid-cols-3 py-0.5">
                  <span className={tr.isBuyerMaker ? "text-rose-400" : "text-emerald-400"}>
                    {formatPrice(tr.price, activeSymbol)}
                  </span>
                  <span className="text-right text-slate-300">{tr.quantity}</span>
                  <span className="text-right text-slate-500">
                    {new Date(tr.time).toLocaleTimeString([], { hour12: false })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Order Execution Panel */}
        <div className="xl:col-span-3 glass-card rounded-2xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Place {terminalType} Order
            </span>
            <Link
              href="/Convert"
              className="text-[11px] font-semibold text-violet-300 hover:text-amber-300 inline-flex items-center gap-1"
            >
              Transfer Funds <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2 text-xs">
            <span className="text-slate-400">Available ({terminalType})</span>
            <span className="font-mono-num font-bold text-white">
              {formatMoney(walletAvailable)} <span className="text-amber-300 text-[10px]">USDT</span>
            </span>
          </div>

          {/* Leverage Selector */}
          <div className="rounded-xl bg-[#090913] border border-violet-500/20 p-2.5">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-400 inline-flex items-center gap-1">
                <SlidersHorizontal className="h-3.5 w-3.5 text-violet-400" /> Leverage
              </span>
              <span className="font-mono-num font-extrabold text-amber-300">{effectiveLeverage}x</span>
            </div>
            <input
              type="range"
              min={1}
              max={pairCfg.maxLeverage}
              value={effectiveLeverage}
              onChange={(e) => setLeverage(Number(e.target.value))}
              className="w-full accent-violet-500 cursor-pointer"
            />
            <div className="flex items-center justify-between gap-1 mt-1.5">
              {leveragePresets.map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setLeverage(lv)}
                  className={`flex-1 rounded py-1 text-[10px] font-mono-num font-bold border ${
                    effectiveLeverage === lv
                      ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                      : "border-white/10 text-slate-400 hover:text-white"
                  }`}
                >
                  {lv}x
                </button>
              ))}
            </div>
          </div>

          {/* Order Types */}
          <div className="flex items-center gap-0.5 rounded-xl bg-white/[0.03] p-0.5 text-[10px]">
            {(
              [
                ["LIMIT", "Limit"],
                ["MARKET", "Market"],
                ["STOP_LIMIT", "Stop-Limit"],
                ["TP_SL", "TP/SL"],
              ] as const
            ).map(([ot, label]) => (
              <button
                key={ot}
                type="button"
                onClick={() => setOrderType(ot)}
                className={`flex-1 rounded-lg py-1.5 px-1 whitespace-nowrap font-semibold transition-colors ${
                  orderType === ot ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Price Fields */}
          {orderType === "STOP_LIMIT" && (
            <div>
              <label className="text-[11px] text-slate-400">Trigger Stop Price (USDT)</label>
              <input
                type="number"
                step="any"
                value={stopPriceInput}
                onChange={(e) => setStopPriceInput(e.target.value)}
                placeholder={String(livePrice)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3 py-2 font-mono-num text-xs text-white outline-none focus:border-violet-500"
              />
            </div>
          )}

          {orderType !== "MARKET" ? (
            <div>
              <label className="text-[11px] text-slate-400">Order Price (USDT)</label>
              <input
                type="number"
                step="any"
                value={priceInput}
                onChange={(e) => setPriceOverride({ symbol: activeSymbol, val: e.target.value })}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3 py-2 font-mono-num text-xs text-white outline-none focus:border-violet-500"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-[#090913] px-3 py-2 text-xs text-slate-400 flex justify-between">
              <span>Execution Price</span>
              <span className="font-mono-num text-white">Best Market ({formatPrice(livePrice, activeSymbol)})</span>
            </div>
          )}

          {/* Quantity + Presets */}
          <div>
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>Amount ({pairCfg.base})</span>
              <span className="font-mono-num">Max {maxBuyQty.toFixed(Math.max(1, pairCfg.qtyDecimals))}</span>
            </div>
            <input
              type="number"
              step="any"
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value)}
              placeholder={`0.${"0".repeat(Math.max(1, pairCfg.qtyDecimals))}`}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#090913] px-3 py-2 font-mono-num text-xs text-white outline-none focus:border-violet-500"
            />
            <input
              type="range"
              min={0}
              max={100}
              value={sliderPct}
              onChange={(e) => applySliderPct(Number(e.target.value))}
              className="mt-2 w-full accent-amber-400 cursor-pointer"
            />
            <div className="grid grid-cols-4 gap-1 mt-1">
              {[25, 50, 75, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applySliderPct(pct)}
                  className="rounded border border-white/10 py-0.5 text-[10px] font-mono-num text-slate-400 hover:text-amber-300 hover:border-amber-400/40"
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          {orderType === "TP_SL" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-emerald-400">Take Profit</label>
                <input
                  type="number"
                  step="any"
                  value={tpInput}
                  onChange={(e) => setTpInput(e.target.value)}
                  placeholder="Optional"
                  className="mt-0.5 w-full rounded-lg border border-white/10 bg-[#090913] px-2.5 py-1.5 font-mono-num text-xs text-white outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-rose-400">Stop Loss</label>
                <input
                  type="number"
                  step="any"
                  value={slInput}
                  onChange={(e) => setSlInput(e.target.value)}
                  placeholder="Optional"
                  className="mt-0.5 w-full rounded-lg border border-white/10 bg-[#090913] px-2.5 py-1.5 font-mono-num text-xs text-white outline-none"
                />
              </div>
            </div>
          )}

          {/* Readouts */}
          <div className="rounded-xl bg-white/[0.02] border border-white/5 p-2.5 space-y-1 text-[11px] font-mono-num">
            <div className="flex justify-between text-slate-400">
              <span>Margin Required</span>
              <span className="text-white font-semibold">{marginRequired.toFixed(2)} USDT</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Est. Fee ({orderType === "MARKET" ? "0.04%" : "0.02%"})</span>
              <span className="text-slate-300">{estFee.toFixed(3)} USDT</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Est. Liq (Long / Short)</span>
              <span className="text-amber-300">
                {formatPrice(estLiqLong, activeSymbol)} / {formatPrice(estLiqShort, activeSymbol)}
              </span>
            </div>
          </div>

          {orderMessage && (
            <div
              className={`rounded-xl px-3 py-2 text-xs font-medium ${
                orderMessage.type === "ok"
                  ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
                  : "bg-rose-500/15 border border-rose-500/30 text-rose-300"
              }`}
            >
              {orderMessage.text}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitOrder("LONG")}
              className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 py-2.5 text-xs font-extrabold text-slate-950 transition-all shadow-[0_0_20px_rgba(16,185,129,0.25)]"
            >
              Buy / Long
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitOrder("SHORT")}
              className="rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 py-2.5 text-xs font-extrabold text-white transition-all shadow-[0_0_20px_rgba(244,63,94,0.25)]"
            >
              Sell / Short
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Positions / Orders / History Tabs */}
      <div className="glass-card rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3 mb-3">
          {(
            [
              ["POSITIONS", `Positions (${livePositions.length})`],
              ["ORDERS", `Open Orders (${openOrders.length})`],
              ["HISTORY", `Order History (${historyOrders.length})`],
              ["TRADES", `Trade Fills (${myTrades.length})`],
              ["INVITE", "Invite & Rebates"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setBottomTab(key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                bottomTab === key
                  ? "bg-violet-600/30 text-amber-200 border border-violet-500/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {bottomTab === "POSITIONS" && (
          <div className="overflow-x-auto">
            {livePositions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No open {terminalType.toLowerCase()} positions. Submit a Long or Short order above to test live PnL tracking.
              </div>
            ) : (
              <table className="w-full text-left text-xs font-mono-num">
                <thead className="text-slate-500 border-b border-white/5">
                  <tr>
                    <th className="py-2 pr-3">Pair</th>
                    <th className="py-2 pr-3">Size</th>
                    <th className="py-2 pr-3">Margin</th>
                    <th className="py-2 pr-3">Entry</th>
                    <th className="py-2 pr-3">Mark</th>
                    <th className="py-2 pr-3">Liq. Price</th>
                    <th className="py-2 pr-3">Unrealized PnL</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {livePositions.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-3">
                        <span className="font-bold text-white">{p.symbol}</span>{" "}
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            p.side === "LONG"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-rose-500/20 text-rose-300"
                          }`}
                        >
                          {p.side} {p.leverage}x
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-200">{p.quantity}</td>
                      <td className="py-2.5 pr-3 text-slate-300">{p.margin.toFixed(2)} USDT</td>
                      <td className="py-2.5 pr-3 text-slate-300">{formatPrice(p.entry_price, p.symbol)}</td>
                      <td className="py-2.5 pr-3 text-amber-300">{formatPrice(p.markPrice, p.symbol)}</td>
                      <td className="py-2.5 pr-3 text-rose-300">{formatPrice(p.liquidation_price, p.symbol)}</td>
                      <td
                        className={`py-2.5 pr-3 font-bold ${
                          p.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {p.unrealizedPnl >= 0 ? "+" : ""}
                        {p.unrealizedPnl.toFixed(2)} USDT ({p.roePct >= 0 ? "+" : ""}
                        {p.roePct.toFixed(2)}%)
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleClosePosition(p.id)}
                          className="rounded-lg bg-amber-500/20 border border-amber-400/40 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30"
                        >
                          Market Close
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {bottomTab === "ORDERS" && (
          <div className="overflow-x-auto">
            {openOrders.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No active limit or stop-limit orders.</div>
            ) : (
              <table className="w-full text-left text-xs font-mono-num">
                <thead className="text-slate-500 border-b border-white/5">
                  <tr>
                    <th className="py-2 pr-3">Pair</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Price</th>
                    <th className="py-2 pr-3">Qty</th>
                    <th className="py-2 pr-3">Margin Locked</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {openOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2 pr-3 text-white font-bold">
                        {o.symbol} ({o.side} {o.leverage}x)
                      </td>
                      <td className="py-2 pr-3 text-slate-300">{o.order_type}</td>
                      <td className="py-2 pr-3 text-amber-300">{formatPrice(o.price, o.symbol)}</td>
                      <td className="py-2 pr-3 text-slate-200">{o.quantity}</td>
                      <td className="py-2 pr-3 text-slate-300">{o.margin_locked.toFixed(2)} USDT</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => void handleCancelOrder(o.id)}
                          className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/25"
                        >
                          Cancel
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {bottomTab === "HISTORY" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono-num">
              <thead className="text-slate-500 border-b border-white/5">
                <tr>
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Pair</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Exec Price</th>
                  <th className="py-2 pr-3">Qty</th>
                  <th className="py-2 pr-3">Fee</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {historyOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2 pr-3 text-slate-400">{o.order_code}</td>
                    <td className="py-2 pr-3 text-white font-semibold">
                      {o.symbol} {o.side}
                    </td>
                    <td className="py-2 pr-3 text-slate-300">{o.order_type}</td>
                    <td className="py-2 pr-3 text-amber-300">
                      {formatPrice(o.exec_price || o.price, o.symbol)}
                    </td>
                    <td className="py-2 pr-3 text-slate-200">{o.quantity}</td>
                    <td className="py-2 pr-3 text-slate-400">{o.fee_paid.toFixed(4)}</td>
                    <td className="py-2">
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-slate-200">{o.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {bottomTab === "TRADES" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono-num">
              <thead className="text-slate-500 border-b border-white/5">
                <tr>
                  <th className="py-2 pr-3">Trade ID</th>
                  <th className="py-2 pr-3">Pair</th>
                  <th className="py-2 pr-3">Price</th>
                  <th className="py-2 pr-3">Qty</th>
                  <th className="py-2 pr-3">Fee</th>
                  <th className="py-2">Realized PnL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {myTrades.map((tr) => (
                  <tr key={tr.id}>
                    <td className="py-2 pr-3 text-slate-400">{tr.trade_code}</td>
                    <td className="py-2 pr-3 text-white">
                      {tr.symbol} {tr.side}
                    </td>
                    <td className="py-2 pr-3 text-slate-200">{formatPrice(tr.price, tr.symbol)}</td>
                    <td className="py-2 pr-3 text-slate-200">{tr.quantity}</td>
                    <td className="py-2 pr-3 text-slate-400">{tr.fee.toFixed(4)}</td>
                    <td
                      className={`py-2 font-bold ${
                        tr.realized_pnl > 0
                          ? "text-emerald-400"
                          : tr.realized_pnl < 0
                            ? "text-rose-400"
                            : "text-slate-400"
                      }`}
                    >
                      {tr.realized_pnl.toFixed(2)} USDT
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {bottomTab === "INVITE" && user && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl bg-white/[0.02] border border-violet-500/20 p-4 text-xs">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                <ShieldCheck className="h-4 w-4" /> Transparent Fee Rebate Program ({user.tierLevel})
              </div>
              <p className="text-slate-400">
                Share UID <span className="font-mono-num text-white font-bold">{user.uid}</span> to earn a published 15%–25%
                rebate from actual trading fees paid by referred traders.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const link = `${window.location.origin}/Register?c=${user.uid}`;
                void navigator.clipboard.writeText(link);
                setCopiedInvite(true);
                setTimeout(() => setCopiedInvite(false), 2000);
              }}
              className="btn-primary-rm inline-flex items-center gap-2 rounded-xl px-4 py-2 font-bold"
            >
              {copiedInvite ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedInvite ? "Copied Link" : "Copy Invite Link"}
            </button>
          </div>
        )}
      </div>

      {/* Pair Selector Modal */}
      {pairModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-card w-full max-w-lg rounded-2xl p-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Layers className="h-4 w-4 text-violet-400" />
                Select Trading Pair (17 Live Markets)
              </div>
              <button
                type="button"
                onClick={() => setPairModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-white/5">
              {tickers.map((tk) => (
                <button
                  key={tk.symbol}
                  type="button"
                  onClick={() => {
                    setPairModalOpen(false);
                    const baseRoute = terminalType === "PERPETUAL" ? "/Market_Data" : "/Futures";
                    router.push(`${baseRoute}?s=${tk.symbol}`);
                  }}
                  className="w-full flex items-center justify-between py-2.5 px-2 hover:bg-violet-500/10 rounded-lg transition-colors text-left"
                >
                  <div>
                    <div className="text-xs font-bold text-white">{tk.symbol}</div>
                    <div className="text-[11px] text-slate-400">
                      {tk.name} • Max {tk.maxLeverage}x
                    </div>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className="text-xs font-bold text-white">{formatPrice(tk.lastPrice, tk.symbol)}</div>
                    <div
                      className={`text-[11px] ${
                        tk.priceChangePercent24h >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {tk.priceChangePercent24h >= 0 ? "+" : ""}
                      {tk.priceChangePercent24h.toFixed(2)}%
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
