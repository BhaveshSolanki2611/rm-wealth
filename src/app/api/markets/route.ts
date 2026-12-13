import { NextRequest } from "next/server";
import { jsonOk, withRateLimit } from "@/lib/api-helpers";
import { getAllTickers } from "@/lib/market-engine";

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "markets", 600, 200);
  if (limited) return limited;

  const { searchParams } = req.nextUrl;
  const tab = searchParams.get("tab")?.toUpperCase() || "ALL";
  const sort = searchParams.get("sort") || "turnover";
  const q = searchParams.get("q")?.trim().toLowerCase() || "";

  let list = getAllTickers();

  if (tab === "FUTURES") {
    list = list.filter((t) => t.isFutures);
  } else if (tab === "PERPETUAL") {
    list = list.filter((t) => t.isPerpetual);
  }

  if (q) {
    list = list.filter(
      (t) =>
        t.symbol.toLowerCase().includes(q) ||
        t.base.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q)
    );
  }

  if (sort === "gainers") {
    list.sort((a, b) => b.priceChangePercent24h - a.priceChangePercent24h);
  } else if (sort === "losers") {
    list.sort((a, b) => a.priceChangePercent24h - b.priceChangePercent24h);
  } else if (sort === "price") {
    list.sort((a, b) => b.lastPrice - a.lastPrice);
  } else {
    list.sort((a, b) => b.quoteVolume24h - a.quoteVolume24h);
  }

  return jsonOk({
    tickers: list,
    count: list.length,
    synchronizedAt: Date.now(),
  });
}
