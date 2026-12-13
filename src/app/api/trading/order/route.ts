import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { placeOrder } from "@/lib/trading-engine";

const OrderSchema = z.object({
  terminalType: z.enum(["FUTURES", "PERPETUAL"]),
  symbol: z.string().min(4).max(16),
  side: z.enum(["LONG", "SHORT"]),
  orderType: z.enum(["LIMIT", "MARKET", "STOP_LIMIT", "TP_SL"]),
  leverage: z.number().int().min(1).max(125),
  quantity: z.number().positive("Quantity must be greater than zero."),
  price: z.number().positive().optional(),
  stopPrice: z.number().positive().optional(),
  tpPrice: z.number().positive().optional(),
  slPrice: z.number().positive().optional(),
});

export async function POST(req: NextRequest) {
  const limited = await withRateLimit(req, "trading_order_post", 60, 15);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const parsed = OrderSchema.safeParse({
      ...body,
      leverage: Number(body?.leverage),
      quantity: Number(body?.quantity),
      price: body?.price ? Number(body.price) : undefined,
      stopPrice: body?.stopPrice ? Number(body.stopPrice) : undefined,
      tpPrice: body?.tpPrice ? Number(body.tpPrice) : undefined,
      slPrice: body?.slPrice ? Number(body.slPrice) : undefined,
    });
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid order parameters.");
    }

    const order = placeOrder({
      userId: auth.user.id,
      ...parsed.data,
    });
    return jsonOk({ order }, 201);
  } catch (err) {
    return jsonError((err as Error).message || "Failed to place order.", 400);
  }
}
