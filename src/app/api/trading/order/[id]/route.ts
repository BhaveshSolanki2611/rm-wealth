import { NextRequest } from "next/server";
import { jsonError, jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { cancelOrder } from "@/lib/trading-engine";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const limited = await withRateLimit(req, "trading_order_cancel", 60, 15);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  try {
    const { id } = await context.params;
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return jsonError("Invalid order ID.");
    }
    const order = cancelOrder(auth.user.id, orderId);
    return jsonOk({ order });
  } catch (err) {
    return jsonError((err as Error).message || "Failed to cancel order.", 400);
  }
}
