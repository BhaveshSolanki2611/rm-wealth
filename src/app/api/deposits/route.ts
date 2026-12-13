import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { applyLedgerMutation, getDb, round8, withTransaction } from "@/lib/db";
import { emitUserUpdate } from "@/lib/ws-hub";

const DepositSchema = z.object({
  amount: z.number().min(10, "Minimum deposit is 10 USDT.").max(1000000, "Max single paper deposit is 1,000,000 USDT."),
  mode: z.enum(["INSTANT_PAPER", "PENDING_REVIEW"]).optional().default("INSTANT_PAPER"),
});

function deterministicBep20DepositAddress(uid: number): string {
  const hexUid = uid.toString(16).padStart(8, "0");
  return `0x3b7C9A1e41B72e29C12b71eA08dE41B1${hexUid}`;
}

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "deposits_get", 200, 60);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const db = getDb();
  const orders = db
    .prepare(`SELECT * FROM deposit_orders WHERE user_id = ? ORDER BY id DESC LIMIT 50`)
    .all(auth.user.id);

  const spotWallet = db
    .prepare(`SELECT available, locked FROM wallets WHERE user_id = ? AND account_type = 'SPOT'`)
    .get(auth.user.id) as { available: number; locked: number } | undefined;

  return jsonOk({
    depositAddress: deterministicBep20DepositAddress(auth.user.uid),
    spotAvailable: round8(Number(spotWallet?.available || 0)),
    orders,
  });
}

export async function POST(req: NextRequest) {
  const limited = await withRateLimit(req, "deposits_post", 25, 5);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const parsed = DepositSchema.safeParse({
      ...body,
      amount: Number(body?.amount),
    });
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid deposit amount.");
    }

    const cleanAmount = round8(parsed.data.amount);
    const now = Date.now();
    const orderCode = `DEP_${now}_${Math.floor(100 + Math.random() * 899)}`;
    const paymentId = `PAY-RMW-${now.toString().slice(-7)}`;
    const depositAddress = deterministicBep20DepositAddress(auth.user.uid);
    const isInstant = parsed.data.mode === "INSTANT_PAPER";
    const txHash = isInstant
      ? `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}`
      : null;

    const order = withTransaction((tx) => {
      tx.prepare(
        `INSERT INTO deposit_orders (order_code, payment_id, user_id, asset, network, deposit_address, tx_hash, amount, fee, status, completed_at)
         VALUES (?, ?, ?, 'USDT', 'BSC_BEP20', ?, ?, ?, 0, ?, ?)`
      ).run(
        orderCode,
        paymentId,
        auth.user.id,
        depositAddress,
        txHash,
        cleanAmount,
        isInstant ? "COMPLETED" : "PENDING",
        isInstant ? new Date().toISOString() : null
      );

      if (isInstant) {
        applyLedgerMutation({
          db: tx,
          userId: auth.user.id,
          walletType: "SPOT",
          direction: "CREDIT",
          amount: cleanAmount,
          entryType: "DEPOSIT",
          referenceId: orderCode,
          memo: `Paper BEP20 Deposit Credited (${paymentId}, 0% fee)`,
        });
      }

      return tx.prepare(`SELECT * FROM deposit_orders WHERE order_code = ?`).get(orderCode);
    });

    emitUserUpdate(auth.user.id, "portfolio_updated", { orderCode });
    return jsonOk({ order }, 201);
  } catch (err) {
    return jsonError((err as Error).message || "Deposit creation failed.", 400);
  }
}
