import { NextRequest } from "next/server";
import { jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { getDb, round8 } from "@/lib/db";
import { getTicker } from "@/lib/market-engine";
import { calculateUnrealizedPnl, type OrderSide } from "@/lib/trading-engine";

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "trading_state", 350, 120);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const terminal = req.nextUrl.searchParams.get("terminal")?.toUpperCase() === "PERPETUAL" ? "PERPETUAL" : "FUTURES";
  const db = getDb();

  const wallet = db
    .prepare(`SELECT available, locked FROM wallets WHERE user_id = ? AND account_type = ? AND asset = 'USDT'`)
    .get(auth.user.id, terminal) as { available: number; locked: number } | undefined;

  const openPositionsRaw = db
    .prepare(`SELECT * FROM positions WHERE user_id = ? AND terminal_type = ? AND status = 'OPEN' ORDER BY id DESC`)
    .all(auth.user.id, terminal) as Array<Record<string, unknown>>;

  const positions = openPositionsRaw.map((pos) => {
    const ticker = getTicker(String(pos.symbol));
    const markPrice = ticker?.markPrice ?? Number(pos.entry_price);
    const unrealizedPnl = calculateUnrealizedPnl(
      String(pos.side) as OrderSide,
      Number(pos.entry_price),
      markPrice,
      Number(pos.quantity)
    );
    const margin = Number(pos.margin);
    const roePct = margin > 0 ? Number(((unrealizedPnl / margin) * 100).toFixed(2)) : 0;
    return {
      ...pos,
      markPrice,
      unrealizedPnl,
      roePct,
    };
  });

  const openOrders = db
    .prepare(`SELECT * FROM orders WHERE user_id = ? AND terminal_type = ? AND status = 'OPEN' ORDER BY id DESC`)
    .all(auth.user.id, terminal);

  const historyOrders = db
    .prepare(`SELECT * FROM orders WHERE user_id = ? AND terminal_type = ? AND status != 'OPEN' ORDER BY id DESC LIMIT 40`)
    .all(auth.user.id, terminal);

  const trades = db
    .prepare(`SELECT * FROM trades WHERE user_id = ? AND terminal_type = ? ORDER BY id DESC LIMIT 40`)
    .all(auth.user.id, terminal);

  return jsonOk({
    terminal,
    wallet: {
      available: round8(Number(wallet?.available || 0)),
      locked: round8(Number(wallet?.locked || 0)),
    },
    positions,
    openOrders,
    historyOrders,
    trades,
  });
}
