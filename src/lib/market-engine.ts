import WebSocket from "ws";
import { PAIR_MAP, TRADING_PAIRS, type PairConfig } from "./constants";

export interface MarketTicker {
  symbol: string;
  base: string;
  quote: string;
  name: string;
  lastPrice: number;
  markPrice: number;
  indexPrice: number;
  priceChange24h: number;
  priceChangePercent24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  quoteVolume24h: number;
  fundingRate: number;
  nextFundingTime: number;
  openInterest: number;
  sparkline: number[];
  isFutures: boolean;
  isPerpetual: boolean;
  priceDecimals: number;
  qtyDecimals: number;
  maxLeverage: number;
  accentColor: string;
  updatedAt: number;
}

export interface CandlePoint {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OrderBookLevel {
  price: number;
  quantity: number;
  total: number;
}

export interface OrderBookSnapshot {
  symbol: string;
  asks: OrderBookLevel[];
  bids: OrderBookLevel[];
  spread: number;
  spreadPercent: number;
  updatedAt: number;
}

export interface PublicTrade {
  id: string;
  price: number;
  quantity: number;
  time: number;
  isBuyerMaker: boolean;
}

type TickListener = (tickers: MarketTicker[]) => void;

interface MarketStore {
  tickers: Map<string, MarketTicker>;
  klineCache: Map<string, { data: CandlePoint[]; expiresAt: number }>;
  depthCache: Map<string, { data: OrderBookSnapshot; expiresAt: number }>;
  tradesCache: Map<string, { data: PublicTrade[]; expiresAt: number }>;
  inflight: Map<string, Promise<unknown>>;
  listeners: Set<TickListener>;
  upstreamWs: WebSocket | null;
  upstreamConnected: boolean;
  started: boolean;
  initPromise: Promise<void> | null;
  lastRestSync: number;
  cacheHits: number;
  cacheMisses: number;
  tickCount: number;
  onTickHooks: Set<(tickers: MarketTicker[]) => void>;
}

const globalForMarket = globalThis as unknown as {
  __rmWealthMarketStore?: MarketStore;
};

function getStore(): MarketStore {
  if (!globalForMarket.__rmWealthMarketStore) {
    const tickers = new Map<string, MarketTicker>();
    const now = Date.now();
    for (const pair of TRADING_PAIRS) {
      const p = pair.fallbackPrice;
      tickers.set(pair.symbol, {
        symbol: pair.symbol,
        base: pair.base,
        quote: pair.quote,
        name: pair.name,
        lastPrice: p,
        markPrice: p,
        indexPrice: p,
        priceChange24h: 0,
        priceChangePercent24h: 0,
        high24h: p * 1.02,
        low24h: p * 0.98,
        volume24h: 0,
        quoteVolume24h: 0,
        fundingRate: 0.0001,
        nextFundingTime: now + 4 * 3600_000,
        openInterest: p * 12000,
        sparkline: Array.from({ length: 16 }, (_, i) => p * (0.992 + (i / 15) * 0.008)),
        isFutures: pair.isFutures,
        isPerpetual: pair.isPerpetual,
        priceDecimals: pair.priceDecimals,
        qtyDecimals: pair.qtyDecimals,
        maxLeverage: pair.maxLeverage,
        accentColor: pair.accentColor,
        updatedAt: now,
      });
    }

    globalForMarket.__rmWealthMarketStore = {
      tickers,
      klineCache: new Map(),
      depthCache: new Map(),
      tradesCache: new Map(),
      inflight: new Map(),
      listeners: new Set(),
      upstreamWs: null,
      upstreamConnected: false,
      started: false,
      initPromise: null,
      lastRestSync: 0,
      cacheHits: 0,
      cacheMisses: 0,
      tickCount: 0,
      onTickHooks: new Set(),
    };
  }
  return globalForMarket.__rmWealthMarketStore;
}

const FUTURES_TO_INTERNAL = new Map<string, PairConfig>(
  TRADING_PAIRS.map((p) => [p.binanceFuturesSymbol, p])
);

function roundPrice(value: number, decimals: number): number {
  const f = Math.pow(10, decimals);
  return Math.round(value * f) / f;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function syncRestSnapshots(): Promise<void> {
  const store = getStore();
  try {
    let ticker24h: Array<Record<string, string | number>> = [];
    const premMap = new Map<string, Record<string, string | number>>();
    let usingSpotFallback = false;

    try {
      const [fTickers, premiumIndex] = await Promise.all([
        fetchJsonWithTimeout<Array<Record<string, string | number>>>(
          "https://fapi.binance.com/fapi/v1/ticker/24hr",
          3500
        ),
        fetchJsonWithTimeout<Array<Record<string, string | number>>>(
          "https://fapi.binance.com/fapi/v1/premiumIndex",
          3500
        ),
      ]);
      ticker24h = fTickers;
      for (const p of premiumIndex) {
        premMap.set(String(p.symbol), p);
      }
    } catch {
      usingSpotFallback = true;
      const symbolsParam = encodeURIComponent(
        JSON.stringify(TRADING_PAIRS.map((p) => p.binanceSpotSymbol))
      );
      ticker24h = await fetchJsonWithTimeout<Array<Record<string, string | number>>>(
        `https://data-api.binance.vision/api/v3/ticker/24hr?symbols=${symbolsParam}`,
        4500
      );
    }

    const now = Date.now();
    for (const row of ticker24h) {
      const pair = usingSpotFallback
        ? PAIR_MAP.get(String(row.symbol))
        : FUTURES_TO_INTERNAL.get(String(row.symbol));
      if (!pair) continue;

      const existing = store.tickers.get(pair.symbol);
      if (!existing) continue;

      const div = usingSpotFallback ? 1 : pair.futuresPriceDivisor;
      const lastPrice = roundPrice(Number(row.lastPrice) / div, pair.priceDecimals);
      const prem = usingSpotFallback ? undefined : premMap.get(String(row.symbol));
      const markPrice = prem
        ? roundPrice(Number(prem.markPrice) / div, pair.priceDecimals)
        : lastPrice;
      const indexPrice = prem
        ? roundPrice(Number(prem.indexPrice) / div, pair.priceDecimals)
        : lastPrice;

      const openPrice = Number(row.openPrice) / div;
      const priceChange24h = roundPrice(lastPrice - openPrice, pair.priceDecimals);
      const priceChangePercent24h = Number(Number(row.priceChangePercent).toFixed(2));
      const high24h = roundPrice(Number(row.highPrice) / div, pair.priceDecimals);
      const low24h = roundPrice(Number(row.lowPrice) / div, pair.priceDecimals);
      const volume24h = Number(row.volume) * div;
      const quoteVolume24h = Number(row.quoteVolume);
      const fundingRate = prem ? Number(prem.lastFundingRate) : existing.fundingRate;
      const nextFundingTime = prem ? Number(prem.nextFundingTime) : existing.nextFundingTime;

      const sparkline = existing.sparkline.slice(-15);
      sparkline.push(lastPrice);

      store.tickers.set(pair.symbol, {
        ...existing,
        lastPrice,
        markPrice,
        indexPrice,
        priceChange24h,
        priceChangePercent24h,
        high24h,
        low24h,
        volume24h,
        quoteVolume24h,
        fundingRate,
        nextFundingTime,
        openInterest: Math.round(quoteVolume24h * 0.24),
        sparkline,
        updatedAt: now,
      });
    }
    store.lastRestSync = now;
    emitTickUpdate();
  } catch (err) {
    console.warn("[MarketEngine] REST sync fallback active:", (err as Error).message);
  }
}

async function seedSparklines(): Promise<void> {
  const store = getStore();
  // Fetch initial 1h klines (last 16 bars) for mini-cards & market table sparklines
  const tasks = TRADING_PAIRS.map(async (pair) => {
    try {
      const raw = await fetchJsonWithTimeout<Array<Array<string | number>>>(
        `https://fapi.binance.com/fapi/v1/klines?symbol=${pair.binanceFuturesSymbol}&interval=1h&limit=16`
      );
      const existing = store.tickers.get(pair.symbol);
      if (!existing || !Array.isArray(raw) || raw.length === 0) return;
      const closes = raw.map((c) => roundPrice(Number(c[4]) / pair.futuresPriceDivisor, pair.priceDecimals));
      store.tickers.set(pair.symbol, { ...existing, sparkline: closes });
    } catch {
      // Keep default sparkline on individual failure
    }
  });
  await Promise.allSettled(tasks);
}

let lastBroadcastAt = 0;
function emitTickUpdate(): void {
  const store = getStore();
  const now = Date.now();
  // Throttle downstream broadcasts to max ~4Hz (every 250ms) to protect clients under massive load
  if (now - lastBroadcastAt < 250) return;
  lastBroadcastAt = now;
  const snapshot = Array.from(store.tickers.values());
  for (const listener of store.listeners) {
    try {
      listener(snapshot);
    } catch {
      // ignore listener errors
    }
  }
  for (const hook of store.onTickHooks) {
    try {
      hook(snapshot);
    } catch {
      // ignore hook errors
    }
  }
}

function connectBinanceStream(): void {
  const store = getStore();
  if (store.upstreamWs) {
    try {
      store.upstreamWs.terminate();
    } catch {
      // ignore
    }
  }

  const streams = TRADING_PAIRS.map((p) => `${p.binanceSpotSymbol.toLowerCase()}@ticker`).join("/");
  const wsUrl = `wss://data-stream.binance.vision/stream?streams=${streams}`;
  const ws = new WebSocket(wsUrl);
  store.upstreamWs = ws;

  ws.on("open", () => {
    store.upstreamConnected = true;
    console.log("[MarketEngine] Connected to live Binance combined WebSocket stream (17 pairs)");
  });

  ws.on("message", (rawData) => {
    try {
      const msg = JSON.parse(rawData.toString()) as {
        stream?: string;
        data?: Record<string, unknown>;
      };
      const item = msg?.data;
      if (!item || !item.s) return;

      const pair = PAIR_MAP.get(String(item.s));
      if (!pair) return;
      const existing = store.tickers.get(pair.symbol);
      if (!existing) return;

      const now = Date.now();
      const lastPrice = roundPrice(Number(item.c), pair.priceDecimals);
      const openPrice = Number(item.o);
      const basisOffset = existing.markPrice - existing.lastPrice;
      const idxOffset = existing.indexPrice - existing.lastPrice;

      store.tickers.set(pair.symbol, {
        ...existing,
        lastPrice,
        markPrice: roundPrice(lastPrice + (Math.abs(basisOffset) < lastPrice * 0.01 ? basisOffset : 0), pair.priceDecimals),
        indexPrice: roundPrice(lastPrice + (Math.abs(idxOffset) < lastPrice * 0.01 ? idxOffset : 0), pair.priceDecimals),
        priceChange24h: roundPrice(lastPrice - openPrice, pair.priceDecimals),
        priceChangePercent24h: Number(Number(item.P).toFixed(2)),
        high24h: roundPrice(Number(item.h), pair.priceDecimals),
        low24h: roundPrice(Number(item.l), pair.priceDecimals),
        volume24h: Number(item.v),
        quoteVolume24h: Number(item.q),
        updatedAt: now,
      });

      store.tickCount++;
      emitTickUpdate();
    } catch {
      // ignore malformed frames
    }
  });

  ws.on("close", () => {
    store.upstreamConnected = false;
    setTimeout(connectBinanceStream, 3000);
  });

  ws.on("error", () => {
    store.upstreamConnected = false;
  });
}

export async function ensureMarketEngineStarted(): Promise<void> {
  const store = getStore();
  if (store.started && Date.now() - store.lastRestSync < 20_000) return;

  if (!store.initPromise) {
    store.initPromise = (async () => {
      await syncRestSnapshots();
      if (!store.started) {
        store.started = true;
        if (process.env.VERCEL) {
          void seedSparklines();
        } else {
          await seedSparklines();
          connectBinanceStream();
          setInterval(() => {
            void syncRestSnapshots();
          }, 25_000);
        }
      }
    })().finally(() => {
      store.initPromise = null;
    });
  }
  await store.initPromise;
}

export function getAllTickers(): MarketTicker[] {
  const store = getStore();
  return TRADING_PAIRS.map((p) => store.tickers.get(p.symbol)!).filter(Boolean);
}

export function getTicker(symbol: string): MarketTicker | undefined {
  const store = getStore();
  return store.tickers.get(symbol.toUpperCase());
}

export function subscribeTicks(cb: TickListener): () => void {
  const store = getStore();
  store.listeners.add(cb);
  return () => store.listeners.delete(cb);
}

export function registerRiskTickHook(cb: (tickers: MarketTicker[]) => void): () => void {
  const store = getStore();
  store.onTickHooks.add(cb);
  return () => store.onTickHooks.delete(cb);
}

export function getMarketEngineMetrics() {
  const store = getStore();
  return {
    upstreamConnected: store.upstreamConnected,
    lastRestSync: store.lastRestSync,
    cacheHits: store.cacheHits,
    cacheMisses: store.cacheMisses,
    tickCount: store.tickCount,
    trackedPairs: store.tickers.size,
  };
}

export async function getKlines(symbol: string, interval = "15m"): Promise<CandlePoint[]> {
  const pair = PAIR_MAP.get(symbol.toUpperCase()) || TRADING_PAIRS[0];
  const validIntervals = new Set(["1m", "5m", "15m", "1h", "4h", "1d"]);
  const safeInterval = validIntervals.has(interval) ? interval : "15m";
  const cacheKey = `${pair.symbol}:${safeInterval}`;
  const store = getStore();

  const cached = store.klineCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    store.cacheHits++;
    return cached.data;
  }

  const existingFlight = store.inflight.get(`k:${cacheKey}`) as Promise<CandlePoint[]> | undefined;
  if (existingFlight) return existingFlight;

  store.cacheMisses++;
  const promise = (async () => {
    try {
      let raw: Array<Array<string | number>>;
      let div = pair.futuresPriceDivisor;
      try {
        raw = await fetchJsonWithTimeout<Array<Array<string | number>>>(
          `https://fapi.binance.com/fapi/v1/klines?symbol=${pair.binanceFuturesSymbol}&interval=${safeInterval}&limit=160`,
          3000
        );
      } catch {
        div = 1;
        raw = await fetchJsonWithTimeout<Array<Array<string | number>>>(
          `https://data-api.binance.vision/api/v3/klines?symbol=${pair.binanceSpotSymbol}&interval=${safeInterval}&limit=160`,
          4000
        );
      }
      const candles: CandlePoint[] = raw.map((c) => ({
        time: Math.floor(Number(c[0]) / 1000),
        open: roundPrice(Number(c[1]) / div, pair.priceDecimals),
        high: roundPrice(Number(c[2]) / div, pair.priceDecimals),
        low: roundPrice(Number(c[3]) / div, pair.priceDecimals),
        close: roundPrice(Number(c[4]) / div, pair.priceDecimals),
        volume: Number(c[5]) * div,
      }));
      const ttl = safeInterval === "1m" ? 4000 : 10_000;
      store.klineCache.set(cacheKey, { data: candles, expiresAt: Date.now() + ttl });
      return candles;
    } catch {
      const ticker = getTicker(pair.symbol);
      const base = ticker?.lastPrice || pair.fallbackPrice;
      const stepSec = safeInterval === "1m" ? 60 : safeInterval === "5m" ? 300 : safeInterval === "15m" ? 900 : safeInterval === "1h" ? 3600 : safeInterval === "4h" ? 14400 : 86400;
      const nowSec = Math.floor(Date.now() / 1000);
      return Array.from({ length: 60 }, (_, idx) => {
        const t = nowSec - (59 - idx) * stepSec;
        const wave = Math.sin(idx * 0.35) * 0.004;
        const close = roundPrice(base * (1 + wave), pair.priceDecimals);
        const open = roundPrice(close * 0.999, pair.priceDecimals);
        return {
          time: t,
          open,
          high: roundPrice(Math.max(open, close) * 1.0015, pair.priceDecimals),
          low: roundPrice(Math.min(open, close) * 0.9985, pair.priceDecimals),
          close,
          volume: 120 + idx * 3,
        };
      });
    } finally {
      store.inflight.delete(`k:${cacheKey}`);
    }
  })();

  store.inflight.set(`k:${cacheKey}`, promise);
  return promise;
}

export async function getOrderBook(symbol: string): Promise<OrderBookSnapshot> {
  const pair = PAIR_MAP.get(symbol.toUpperCase()) || TRADING_PAIRS[0];
  const store = getStore();
  const cached = store.depthCache.get(pair.symbol);
  if (cached && cached.expiresAt > Date.now()) {
    store.cacheHits++;
    return cached.data;
  }

  const existingFlight = store.inflight.get(`d:${pair.symbol}`) as Promise<OrderBookSnapshot> | undefined;
  if (existingFlight) return existingFlight;

  store.cacheMisses++;
  const promise = (async () => {
    try {
      let raw: { bids: [string, string][]; asks: [string, string][] };
      let div = pair.futuresPriceDivisor;
      try {
        raw = await fetchJsonWithTimeout<{ bids: [string, string][]; asks: [string, string][] }>(
          `https://fapi.binance.com/fapi/v1/depth?symbol=${pair.binanceFuturesSymbol}&limit=15`,
          3000
        );
      } catch {
        div = 1;
        raw = await fetchJsonWithTimeout<{ bids: [string, string][]; asks: [string, string][] }>(
          `https://data-api.binance.vision/api/v3/depth?symbol=${pair.binanceSpotSymbol}&limit=15`,
          4000
        );
      }

      let askCum = 0;
      const asks: OrderBookLevel[] = raw.asks.slice(0, 12).map(([p, q]) => {
        const price = roundPrice(Number(p) / div, pair.priceDecimals);
        const quantity = Number((Number(q) * div).toFixed(Math.max(2, pair.qtyDecimals)));
        askCum += quantity;
        return { price, quantity, total: Number(askCum.toFixed(2)) };
      });

      let bidCum = 0;
      const bids: OrderBookLevel[] = raw.bids.slice(0, 12).map(([p, q]) => {
        const price = roundPrice(Number(p) / div, pair.priceDecimals);
        const quantity = Number((Number(q) * div).toFixed(Math.max(2, pair.qtyDecimals)));
        bidCum += quantity;
        return { price, quantity, total: Number(bidCum.toFixed(2)) };
      });

      const bestAsk = asks[0]?.price || 0;
      const bestBid = bids[0]?.price || 0;
      const spread = roundPrice(Math.max(0, bestAsk - bestBid), pair.priceDecimals);
      const spreadPercent = bestAsk > 0 ? Number(((spread / bestAsk) * 100).toFixed(4)) : 0;

      const snapshot: OrderBookSnapshot = {
        symbol: pair.symbol,
        asks: asks.reverse(),
        bids,
        spread,
        spreadPercent,
        updatedAt: Date.now(),
      };
      store.depthCache.set(pair.symbol, { data: snapshot, expiresAt: Date.now() + 1000 });
      return snapshot;
    } catch {
      const mid = getTicker(pair.symbol)?.lastPrice || pair.fallbackPrice;
      const step = mid * 0.00025;
      const asks: OrderBookLevel[] = Array.from({ length: 12 }, (_, i) => {
        const price = roundPrice(mid + (12 - i) * step, pair.priceDecimals);
        const quantity = Number((0.4 + ((i * 7) % 5) * 0.3).toFixed(2));
        return { price, quantity, total: Number((quantity * (i + 1)).toFixed(2)) };
      });
      const bids: OrderBookLevel[] = Array.from({ length: 12 }, (_, i) => {
        const price = roundPrice(mid - (i + 1) * step, pair.priceDecimals);
        const quantity = Number((0.45 + ((i * 5) % 5) * 0.3).toFixed(2));
        return { price, quantity, total: Number((quantity * (i + 1)).toFixed(2)) };
      });
      return {
        symbol: pair.symbol,
        asks,
        bids,
        spread: roundPrice(step * 2, pair.priceDecimals),
        spreadPercent: 0.05,
        updatedAt: Date.now(),
      };
    } finally {
      store.inflight.delete(`d:${pair.symbol}`);
    }
  })();

  store.inflight.set(`d:${pair.symbol}`, promise);
  return promise;
}

export async function getRecentMarketTrades(symbol: string): Promise<PublicTrade[]> {
  const pair = PAIR_MAP.get(symbol.toUpperCase()) || TRADING_PAIRS[0];
  const store = getStore();
  const cached = store.tradesCache.get(pair.symbol);
  if (cached && cached.expiresAt > Date.now()) {
    store.cacheHits++;
    return cached.data;
  }

  const existingFlight = store.inflight.get(`t:${pair.symbol}`) as Promise<PublicTrade[]> | undefined;
  if (existingFlight) return existingFlight;

  store.cacheMisses++;
  const promise = (async () => {
    try {
      let raw: Array<Record<string, unknown>>;
      let div = pair.futuresPriceDivisor;
      try {
        raw = await fetchJsonWithTimeout<Array<Record<string, unknown>>>(
          `https://fapi.binance.com/fapi/v1/trades?symbol=${pair.binanceFuturesSymbol}&limit=25`,
          3000
        );
      } catch {
        div = 1;
        raw = await fetchJsonWithTimeout<Array<Record<string, unknown>>>(
          `https://data-api.binance.vision/api/v3/trades?symbol=${pair.binanceSpotSymbol}&limit=25`,
          4000
        );
      }
      const trades: PublicTrade[] = raw.reverse().map((t) => ({
        id: String(t.id),
        price: roundPrice(Number(t.price) / div, pair.priceDecimals),
        quantity: Number((Number(t.qty) * div).toFixed(Math.max(2, pair.qtyDecimals))),
        time: Number(t.time),
        isBuyerMaker: Boolean(t.isBuyerMaker),
      }));
      store.tradesCache.set(pair.symbol, { data: trades, expiresAt: Date.now() + 2000 });
      return trades;
    } catch {
      const p = getTicker(pair.symbol)?.lastPrice || pair.fallbackPrice;
      const now = Date.now();
      return Array.from({ length: 15 }, (_, i) => ({
        id: `sim-${i}`,
        price: roundPrice(p * (1 + (i % 2 === 0 ? 0.0001 : -0.0001)), pair.priceDecimals),
        quantity: Number((0.15 + (i % 4) * 0.22).toFixed(3)),
        time: now - i * 1500,
        isBuyerMaker: i % 2 === 1,
      }));
    } finally {
      store.inflight.delete(`t:${pair.symbol}`);
    }
  })();

  store.inflight.set(`t:${pair.symbol}`, promise);
  return promise;
}
