import { NextRequest } from "next/server";
import { jsonOk, withRateLimit } from "@/lib/api-helpers";
import { getKlines, getTicker } from "@/lib/market-engine";

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "klines", 400, 150);
  if (limited) return limited;

  const symbol = req.nextUrl.searchParams.get("symbol") || "BTCUSDT";
  const interval = req.nextUrl.searchParams.get("interval") || "15m";

  const [candles, ticker] = await Promise.all([getKlines(symbol, interval), Promise.resolve(getTicker(symbol))]);

  return jsonOk({
    symbol: symbol.toUpperCase(),
    interval,
    candles,
    ticker,
  });
}
