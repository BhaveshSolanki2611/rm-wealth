"use client";

import { useEffect, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import type { CandlePoint, OrderBookSnapshot } from "@/lib/market-engine";

export function CandlestickChart({
  symbol,
  candles,
  livePrice,
  markPrice,
  indexPrice,
  showMarkIndex,
  mode,
  depth,
  priceDecimals,
}: {
  symbol: string;
  candles: CandlePoint[];
  livePrice: number;
  markPrice: number;
  indexPrice: number;
  showMarkIndex: boolean;
  mode: "CHART" | "DEPTH";
  depth?: OrderBookSnapshot;
  priceDecimals: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const markLineRef = useRef<ISeriesApi<"Line"> | null>(null);
  const [hoverOhlc, setHoverOhlc] = useState<CandlePoint | null>(null);

  useEffect(() => {
    if (mode !== "CHART" || !containerRef.current) return;

    const el = containerRef.current;
    const chart = createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight || 380,
      layout: {
        background: { type: ColorType.Solid, color: "#080812" },
        textColor: "#94A3B8",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "rgba(139, 92, 246, 0.08)" },
        horzLines: { color: "rgba(139, 92, 246, 0.08)" },
      },
      crosshair: {
        vertLine: { color: "rgba(245, 158, 11, 0.45)", labelBackgroundColor: "#4C1D95" },
        horzLine: { color: "rgba(245, 158, 11, 0.45)", labelBackgroundColor: "#4C1D95" },
      },
      rightPriceScale: {
        borderColor: "rgba(139, 92, 246, 0.18)",
      },
      timeScale: {
        borderColor: "rgba(139, 92, 246, 0.18)",
        timeVisible: true,
        secondsVisible: false,
      },
      localization: {
        priceFormatter: (p: number) => p.toFixed(Math.min(priceDecimals, 6)),
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#10B981",
      downColor: "#EF4444",
      borderUpColor: "#10B981",
      borderDownColor: "#EF4444",
      wickUpColor: "#10B981",
      wickDownColor: "#EF4444",
    });

    const volSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "",
    });
    volSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    const markLine = chart.addSeries(LineSeries, {
      color: "#F59E0B",
      lineWidth: 1,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: true,
      title: "Mark",
    });

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoverOhlc(null);
        return;
      }
      const d = param.seriesData.get(candleSeries) as
        | { open?: number; high?: number; low?: number; close?: number }
        | undefined;
      if (d && typeof d.open === "number") {
        setHoverOhlc({
          time: Number(param.time),
          open: d.open,
          high: d.high ?? d.open,
          low: d.low ?? d.open,
          close: d.close ?? d.open,
          volume: 0,
        });
      }
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volSeriesRef.current = volSeries;
    markLineRef.current = markLine;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        chart.applyOptions({
          width: Math.max(260, entry.contentRect.width),
          height: Math.max(260, entry.contentRect.height),
        });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volSeriesRef.current = null;
      markLineRef.current = null;
    };
  }, [mode, priceDecimals]);

  // Populate historical candles
  useEffect(() => {
    if (mode !== "CHART" || !candleSeriesRef.current || !volSeriesRef.current || candles.length === 0) {
      return;
    }

    const formatted = candles.map((c) => ({
      time: c.time as UTCTimestamp,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    }));

    const vols = candles.map((c) => ({
      time: c.time as UTCTimestamp,
      value: c.volume,
      color: c.close >= c.open ? "rgba(16, 185, 129, 0.25)" : "rgba(239, 68, 68, 0.25)",
    }));

    candleSeriesRef.current.setData(formatted);
    volSeriesRef.current.setData(vols);

    if (markLineRef.current) {
      if (showMarkIndex) {
        markLineRef.current.setData(
          candles.slice(-24).map((c) => ({
            time: c.time as UTCTimestamp,
            value: markPrice || c.close,
          }))
        );
      } else {
        markLineRef.current.setData([]);
      }
    }

    chartRef.current?.timeScale().fitContent();
  }, [candles, mode, showMarkIndex, markPrice]);

  // Live update latest candle bar on WebSocket tick
  useEffect(() => {
    if (mode !== "CHART" || !candleSeriesRef.current || candles.length === 0 || !livePrice) return;
    const last = candles[candles.length - 1];
    candleSeriesRef.current.update({
      time: last.time as UTCTimestamp,
      open: last.open,
      high: Math.max(last.high, livePrice),
      low: Math.min(last.low, livePrice),
      close: livePrice,
    });
  }, [livePrice, candles, mode]);

  if (mode === "DEPTH") {
    const bids = [...(depth?.bids || [])].reverse();
    const asks = depth?.asks ? [...depth.asks].reverse() : [];
    const maxTotal = Math.max(
      1,
      ...bids.map((b) => b.total),
      ...asks.map((a) => a.total)
    );
    const width = 640;
    const height = 280;
    const midX = width / 2;

    const bidPoints = bids
      .map((b, idx) => {
        const x = (idx / Math.max(1, bids.length - 1)) * (midX - 10);
        const y = height - 24 - (b.total / maxTotal) * (height - 48);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

    const askPoints = asks
      .map((a, idx) => {
        const x = midX + 10 + (idx / Math.max(1, asks.length - 1)) * (midX - 10);
        const y = height - 24 - (a.total / maxTotal) * (height - 48);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

    return (
      <div className="h-[360px] sm:h-[400px] w-full bg-[#080812] rounded-xl border border-white/5 p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-300">{symbol} Cumulative Order Depth</span>
          <span className="font-mono-num text-amber-300">
            Spread: {depth?.spread?.toFixed(Math.min(priceDecimals, 6)) ?? "0.00"} ({depth?.spreadPercent ?? 0}%)
          </span>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
          {bids.length > 1 && (
            <>
              <polygon
                points={`0,${height - 24} ${bidPoints} ${midX - 10},${height - 24}`}
                fill="rgba(16, 185, 129, 0.2)"
              />
              <polyline fill="none" stroke="#10B981" strokeWidth="2.2" points={bidPoints} />
            </>
          )}
          {asks.length > 1 && (
            <>
              <polygon
                points={`${midX + 10},${height - 24} ${askPoints} ${width},${height - 24}`}
                fill="rgba(239, 68, 68, 0.2)"
              />
              <polyline fill="none" stroke="#EF4444" strokeWidth="2.2" points={askPoints} />
            </>
          )}
          <line x1={midX} y1={12} x2={midX} y2={height - 20} stroke="rgba(245, 158, 11, 0.35)" strokeDasharray="4 4" />
        </svg>
        <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-400">
          <span className="text-emerald-400">Bids Depth ({bids[0]?.price ?? "-"} — {bids[bids.length - 1]?.price ?? "-"})</span>
          <span className="text-amber-300">Mid {livePrice.toFixed(Math.min(priceDecimals, 6))}</span>
          <span className="text-rose-400">Asks Depth ({asks[0]?.price ?? "-"} — {asks[asks.length - 1]?.price ?? "-"})</span>
        </div>
      </div>
    );
  }

  const latest = hoverOhlc || candles[candles.length - 1];

  return (
    <div className="relative h-[360px] sm:h-[410px] w-full rounded-xl overflow-hidden bg-[#080812] border border-white/5">
      {latest && (
        <div className="pointer-events-none absolute top-2 left-3 z-10 flex flex-wrap items-center gap-3 text-[11px] font-mono-num bg-[#080812]/80 px-2 py-1 rounded">
          <span className="text-slate-400">
            O <strong className="text-slate-200">{latest.open.toFixed(Math.min(priceDecimals, 6))}</strong>
          </span>
          <span className="text-slate-400">
            H <strong className="text-emerald-400">{latest.high.toFixed(Math.min(priceDecimals, 6))}</strong>
          </span>
          <span className="text-slate-400">
            L <strong className="text-rose-400">{latest.low.toFixed(Math.min(priceDecimals, 6))}</strong>
          </span>
          <span className="text-slate-400">
            C <strong className="text-amber-300">{latest.close.toFixed(Math.min(priceDecimals, 6))}</strong>
          </span>
          {showMarkIndex && (
            <span className="text-amber-300">
              Mark {markPrice.toFixed(Math.min(priceDecimals, 6))} / Idx {indexPrice.toFixed(Math.min(priceDecimals, 6))}
            </span>
          )}
        </div>
      )}
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
