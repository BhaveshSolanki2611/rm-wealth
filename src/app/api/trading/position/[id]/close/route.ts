import { NextRequest } from "next/server";
import { jsonError, jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { closePosition } from "@/lib/trading-engine";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const limited = await withRateLimit(req, "trading_position_close", 60, 15);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  try {
    const { id } = await context.params;
    const positionId = Number(id);
    if (!Number.isInteger(positionId) || positionId <= 0) {
      return jsonError("Invalid position ID.");
    }
    const result = closePosition(auth.user.id, positionId);
    return jsonOk({ result });
  } catch (err) {
    return jsonError((err as Error).message || "Failed to close position.", 400);
  }
}
