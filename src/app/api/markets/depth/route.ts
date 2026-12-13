import { NextRequest } from "next/server";
import { jsonOk, withRateLimit } from "@/lib/api-helpers";
import { getOrderBook, getRecentMarketTrades } from "@/lib/market-engine";

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "depth", 500, 180);
  if (limited) return limited;

  const symbol = req.nextUrl.searchParams.get("symbol") || "BTCUSDT";
  const [depth, trades] = await Promise.all([
    getOrderBook(symbol),
    getRecentMarketTrades(symbol),
  ]);

  return jsonOk({ depth, trades });
}
