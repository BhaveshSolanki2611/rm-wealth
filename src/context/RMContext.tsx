"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CURRENCIES,
  PAIR_MAP,
  TRADING_PAIRS,
  TRANSLATIONS,
  type CurrencyCode,
  type LanguageCode,
} from "@/lib/constants";
import type { MarketTicker, OrderBookSnapshot, PublicTrade } from "@/lib/market-engine";

export interface ClientUser {
  id: number;
  uid: number;
  email: string;
  mobile: string | null;
  fullName: string;
  country: string;
  bep20Address: string | null;
  role: "USER" | "ADMIN";
  referredBy: number | null;
  tierLevel: string;
  preferredLanguage: string;
  preferredCurrency: string;
  status: string;
  createdAt: string;
}

export interface ClientKyc {
  basic_completed: number;
  advanced_status: string;
  driving_licence_no?: string;
  passport_no?: string;
  dl_document_name?: string;
  passport_document_name?: string;
  review_note?: string;
}

interface CompactTick {
  s: string;
  p: number;
  m: number;
  i: number;
  c: number;
  cp: number;
  h: number;
  l: number;
  qv: number;
  fr: number;
  nft: number;
  oi: number;
}

interface RMContextValue {
  user: ClientUser | null;
  kyc: ClientKyc | null;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  signOut: () => Promise<void>;
  tickers: MarketTicker[];
  tickerMap: Map<string, MarketTicker>;
  wsConnected: boolean;
  activeSymbol: string | null;
  subscribeSymbol: (symbol: string | null) => void;
  depthBySymbol: Record<string, OrderBookSnapshot>;
  tradesBySymbol: Record<string, PublicTrade[]>;
  lastUserEventTs: number;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => Promise<void>;
  language: LanguageCode;
  setLanguage: (l: LanguageCode) => Promise<void>;
  hideBalances: boolean;
  setHideBalances: (v: boolean) => void;
  formatPrice: (price: number, symbol?: string) => string;
  formatMoney: (usdtAmount: number, decimals?: number) => string;
  t: (key: string) => string;
}

const RMContext = createContext<RMContextValue | null>(null);

function createInitialTickers(): MarketTicker[] {
  const now = Date.now();
  return TRADING_PAIRS.map((p) => ({
    symbol: p.symbol,
    base: p.base,
    quote: p.quote,
    name: p.name,
    lastPrice: p.fallbackPrice,
    markPrice: p.fallbackPrice,
    indexPrice: p.fallbackPrice,
    priceChange24h: 0,
    priceChangePercent24h: 0,
    high24h: p.fallbackPrice * 1.02,
    low24h: p.fallbackPrice * 0.98,
    volume24h: 0,
    quoteVolume24h: 0,
    fundingRate: 0.0001,
    nextFundingTime: now + 3600_000,
    openInterest: 0,
    sparkline: [p.fallbackPrice, p.fallbackPrice],
    isFutures: p.isFutures,
    isPerpetual: p.isPerpetual,
    priceDecimals: p.priceDecimals,
    qtyDecimals: p.qtyDecimals,
    maxLeverage: p.maxLeverage,
    accentColor: p.accentColor,
    updatedAt: now,
  }));
}

export function RMProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<ClientUser | null>(null);
  const [kyc, setKyc] = useState<ClientKyc | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [tickers, setTickers] = useState<MarketTicker[]>(createInitialTickers);
  const [wsConnected, setWsConnected] = useState(false);
  const [activeSymbol, setActiveSymbol] = useState<string | null>(null);
  const [depthBySymbol, setDepthBySymbol] = useState<Record<string, OrderBookSnapshot>>({});
  const [tradesBySymbol, setTradesBySymbol] = useState<Record<string, PublicTrade[]>>({});
  const [lastUserEventTs, setLastUserEventTs] = useState(0);
  const [currency, setCurrencyState] = useState<CurrencyCode>("USD");
  const [language, setLanguageState] = useState<LanguageCode>("en");
  const [hideBalances, setHideBalances] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const activeSymbolRef = useRef<string | null>(null);
  const useLocalGatewayRef = useRef<boolean>(false);

  const fetchSymbolDepth = useCallback(async (sym: string) => {
    try {
      const res = await fetch(`/api/markets/depth?symbol=${sym}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.ok && json.data) {
        if (json.data.depth) {
          setDepthBySymbol((prev) => ({ ...prev, [sym]: json.data.depth }));
        }
        if (json.data.trades) {
          setTradesBySymbol((prev) => ({ ...prev, [sym]: json.data.trades }));
        }
      }
    } catch {
      // ignore transient errors
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.ok && json.data?.user) {
          setUser(json.data.user);
          setKyc(json.data.kyc ?? null);
          const prefCur = json.data.user.preferredCurrency;
          if (prefCur && prefCur in CURRENCIES) {
            setCurrencyState(prefCur as CurrencyCode);
          }
          const prefLang = json.data.user.preferredLanguage;
          if (prefLang && prefLang in TRANSLATIONS) {
            setLanguageState(prefLang as LanguageCode);
          }
          return;
        }
      }
      setUser(null);
      setKyc(null);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    setUser(null);
    setKyc(null);
    router.push("/Signin");
  }, [router]);

  const fetchRestMarkets = useCallback(async () => {
    try {
      const res = await fetch("/api/markets", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.ok && Array.isArray(json.data?.tickers)) {
        setTickers(json.data.tickers);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  // Load initial auth + market snapshot
  useEffect(() => {
    const id = setTimeout(() => {
      void refreshAuth();
      void fetchRestMarkets();
    }, 0);
    return () => clearTimeout(id);
  }, [refreshAuth, fetchRestMarkets]);

  // Persistent WebSocket pub/sub connection (auto-switches between local /ws gateway and direct Binance stream on Vercel serverless)
  useEffect(() => {
    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let serverlessDepthTimer: ReturnType<typeof setInterval> | null = null;

    async function connect() {
      if (closed || typeof window === "undefined") return;

      let useLocalGateway = false;
      try {
        const healthRes = await fetch("/api/health", { cache: "no-store" });
        if (healthRes.ok) {
          const hJson = await healthRes.json();
          useLocalGateway = Boolean(hJson?.data?.wsGateway);
        }
      } catch {
        useLocalGateway = false;
      }
      if (closed) return;
      useLocalGatewayRef.current = useLocalGateway;

      if (useLocalGateway) {
        const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
        const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
        wsRef.current = ws;

        ws.onopen = () => {
          setWsConnected(true);
          if (activeSymbolRef.current) {
            ws.send(JSON.stringify({ type: "subscribe", symbol: activeSymbolRef.current }));
          }
          pingTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: "ping" }));
            }
          }, 20_000);
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === "tickers" && Array.isArray(msg.data)) {
              const bySym = new Map<string, CompactTick>(
                (msg.data as CompactTick[]).map((x) => [x.s, x])
              );
              setTickers((prev) =>
                prev.map((item) => {
                  const tick = bySym.get(item.symbol);
                  if (!tick) return item;
                  return {
                    ...item,
                    lastPrice: tick.p,
                    markPrice: tick.m,
                    indexPrice: tick.i,
                    priceChange24h: tick.c,
                    priceChangePercent24h: tick.cp,
                    high24h: tick.h,
                    low24h: tick.l,
                    quoteVolume24h: tick.qv,
                    fundingRate: tick.fr,
                    nextFundingTime: tick.nft,
                    openInterest: tick.oi,
                    updatedAt: msg.ts || Date.now(),
                  };
                })
              );
            } else if (msg.type === "depth" && msg.symbol && msg.data) {
              setDepthBySymbol((prev) => ({ ...prev, [msg.symbol]: msg.data }));
            } else if (msg.type === "trades" && msg.symbol && msg.data) {
              setTradesBySymbol((prev) => ({ ...prev, [msg.symbol]: msg.data }));
            } else if (msg.type === "user_event") {
              setLastUserEventTs(Date.now());
            }
          } catch {
            // ignore malformed messages
          }
        };

        ws.onclose = () => {
          setWsConnected(false);
          if (pingTimer) clearInterval(pingTimer);
          if (!closed) {
            reconnectTimer = setTimeout(() => void connect(), 2500);
          }
        };

        ws.onerror = () => {
          ws.close();
        };
      } else {
        // Serverless mode (e.g. Vercel): connect directly to Binance public WebSocket stream + poll depth for active symbol
        const streams = TRADING_PAIRS.map((p) => `${p.binanceSpotSymbol.toLowerCase()}@ticker`).join("/");
        const ws = new WebSocket(`wss://data-stream.binance.vision/stream?streams=${streams}`);
        wsRef.current = ws;

        ws.onopen = () => {
          setWsConnected(true);
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data) as { data?: Record<string, unknown> };
            const item = msg?.data;
            if (!item || !item.s) return;
            const sym = String(item.s);
            const lastPrice = Number(item.c);
            const openPrice = Number(item.o);
            const pct = Number(Number(item.P).toFixed(2));
            const high24h = Number(item.h);
            const low24h = Number(item.l);
            const quoteVolume24h = Number(item.q);

            setTickers((prev) =>
              prev.map((tItem) =>
                tItem.symbol === sym
                  ? {
                      ...tItem,
                      lastPrice,
                      markPrice: lastPrice,
                      indexPrice: lastPrice,
                      priceChange24h: lastPrice - openPrice,
                      priceChangePercent24h: pct,
                      high24h,
                      low24h,
                      quoteVolume24h,
                      updatedAt: Date.now(),
                    }
                  : tItem
              )
            );
          } catch {
            // ignore malformed messages
          }
        };

        ws.onclose = () => {
          setWsConnected(false);
          if (!closed) {
            reconnectTimer = setTimeout(() => void connect(), 3500);
          }
        };

        ws.onerror = () => {
          ws.close();
        };

        serverlessDepthTimer = setInterval(() => {
          const sym = activeSymbolRef.current;
          if (sym) void fetchSymbolDepth(sym);
        }, 1500);
      }
    }

    void connect();
    // Fallback REST safety poll every 12s if WS ever drops
    const fallbackPoll = setInterval(() => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        void fetchRestMarkets();
      }
    }, 12_000);

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (serverlessDepthTimer) clearInterval(serverlessDepthTimer);
      clearInterval(fallbackPoll);
      wsRef.current?.close();
    };
  }, [fetchRestMarkets, fetchSymbolDepth]);

  const subscribeSymbol = useCallback(
    (symbol: string | null) => {
      const clean = symbol ? symbol.toUpperCase() : null;
      activeSymbolRef.current = clean;
      setActiveSymbol(clean);
      const ws = wsRef.current;
      if (useLocalGatewayRef.current && ws && ws.readyState === WebSocket.OPEN) {
        if (clean) {
          ws.send(JSON.stringify({ type: "subscribe", symbol: clean }));
        } else {
          ws.send(JSON.stringify({ type: "unsubscribe" }));
        }
      } else if (clean) {
        void fetchSymbolDepth(clean);
      }
    },
    [fetchSymbolDepth]
  );

  const setCurrency = useCallback(
    async (c: CurrencyCode) => {
      setCurrencyState(c);
      if (user) {
        await fetch("/api/auth/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferredCurrency: c }),
        });
      }
    },
    [user]
  );

  const setLanguage = useCallback(
    async (l: LanguageCode) => {
      setLanguageState(l);
      if (user) {
        await fetch("/api/auth/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferredLanguage: l }),
        });
      }
    },
    [user]
  );

  const tickerMap = useMemo(() => new Map(tickers.map((x) => [x.symbol, x])), [tickers]);

  const formatPrice = useCallback((price: number, symbol?: string) => {
    const cfg = symbol ? PAIR_MAP.get(symbol.toUpperCase()) : undefined;
    const dec = cfg?.priceDecimals ?? (price < 0.01 ? 8 : price < 10 ? 4 : 2);
    return price.toLocaleString("en-US", {
      minimumFractionDigits: Math.min(dec, 6),
      maximumFractionDigits: dec,
    });
  }, []);

  const formatMoney = useCallback(
    (usdtAmount: number, decimals = 2) => {
      if (hideBalances) return "••••••";
      const cfg = CURRENCIES[currency] || CURRENCIES.USD;
      const converted = usdtAmount * cfg.rate;
      return `${cfg.symbol}${converted.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}`;
    },
    [currency, hideBalances]
  );

  const t = useCallback(
    (key: string) => {
      const dict = TRANSLATIONS[language] || TRANSLATIONS.en;
      return dict[key] || TRANSLATIONS.en[key] || key;
    },
    [language]
  );

  const value: RMContextValue = {
    user,
    kyc,
    authLoading,
    refreshAuth,
    signOut,
    tickers,
    tickerMap,
    wsConnected,
    activeSymbol,
    subscribeSymbol,
    depthBySymbol,
    tradesBySymbol,
    lastUserEventTs,
    currency,
    setCurrency,
    language,
    setLanguage,
    hideBalances,
    setHideBalances,
    formatPrice,
    formatMoney,
    t,
  };

  return <RMContext.Provider value={value}>{children}</RMContext.Provider>;
}

export function useRM() {
  const ctx = useContext(RMContext);
  if (!ctx) throw new Error("useRM must be used inside RMProvider");
  return ctx;
}
