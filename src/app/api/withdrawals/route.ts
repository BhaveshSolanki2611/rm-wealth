import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { FEE_SCHEDULE } from "@/lib/constants";
import { applyLedgerMutation, getDb, round8, withTransaction, type WalletType } from "@/lib/db";
import { emitUserUpdate } from "@/lib/ws-hub";

const WithdrawSchema = z.object({
  walletType: z.enum(["SPOT", "FUTURES", "PERPETUAL"]).optional().default("SPOT"),
  amount: z.number().min(FEE_SCHEDULE.withdrawalMinUsdt, `Minimum withdrawal is ${FEE_SCHEDULE.withdrawalMinUsdt} USDT.`),
  destinationAddress: z
    .string()
    .regex(/^0x[a-fA-F0-9]{40}$/, "Enter a valid BEP20 (0x...) wallet address."),
});

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "withdrawals_get", 200, 60);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const statusFilter = req.nextUrl.searchParams.get("status")?.toUpperCase();
  const db = getDb();

  let rows = db
    .prepare(`SELECT * FROM withdrawal_requests WHERE user_id = ? ORDER BY id DESC LIMIT 100`)
    .all(auth.user.id) as Array<Record<string, unknown>>;

  // Summary strip always reconciles strictly with all underlying records
  let totalRequested = 0;
  let totalFees = 0;
  let totalNetPaid = 0;
  let totalRefunded = 0;
  let totalPendingLocked = 0;

  for (const r of rows) {
    const amt = Number(r.amount);
    const fee = Number(r.fee);
    const net = Number(r.net_amount);
    const st = String(r.status);
    totalRequested += amt;
    if (st === "PAID") {
      totalFees += fee;
      totalNetPaid += net;
    } else if (st === "REFUNDED" || st === "REJECTED") {
      totalRefunded += amt;
    } else {
      totalPendingLocked += amt;
    }
  }

  if (statusFilter && statusFilter !== "ALL") {
    rows = rows.filter((r) => String(r.status) === statusFilter);
  }

  const wallets = db
    .prepare(`SELECT account_type, available, locked FROM wallets WHERE user_id = ?`)
    .all(auth.user.id);

  return jsonOk({
    requests: rows,
    summary: {
      totalRequested: round8(totalRequested),
      totalFees: round8(totalFees),
      totalNetPaid: round8(totalNetPaid),
      totalRefunded: round8(totalRefunded),
      totalPendingLocked: round8(totalPendingLocked),
    },
    wallets,
    defaultAddress: auth.user.bep20Address,
    feeSchedule: {
      flatFeeUsdt: FEE_SCHEDULE.withdrawalFlatFeeUsdt,
      minUsdt: FEE_SCHEDULE.withdrawalMinUsdt,
    },
  });
}

export async function POST(req: NextRequest) {
  const limited = await withRateLimit(req, "withdrawals_post", 20, 4);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const parsed = WithdrawSchema.safeParse({
      ...body,
      amount: Number(body?.amount),
      destinationAddress: body?.destinationAddress || auth.user.bep20Address || "",
    });
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid withdrawal request.");
    }

    const cleanAmount = round8(parsed.data.amount);
    const flatFee = FEE_SCHEDULE.withdrawalFlatFeeUsdt;
    const netAmount = round8(cleanAmount - flatFee);
    if (netAmount <= 0) {
      return jsonError(`Withdrawal must exceed flat ${flatFee} USDT network fee.`);
    }

    const requestCode = `WDL_${Date.now()}_${Math.floor(100 + Math.random() * 899)}`;

    const created = withTransaction((tx) => {
      applyLedgerMutation({
        db: tx,
        userId: auth.user.id,
        walletType: parsed.data.walletType as WalletType,
        direction: "LOCK",
        amount: cleanAmount,
        entryType: "WITHDRAWAL",
        referenceId: requestCode,
        memo: `Withdrawal requested (${netAmount} net + ${flatFee} flat fee). Account remains unlocked.`,
      });

      tx.prepare(
        `INSERT INTO withdrawal_requests (request_code, user_id, wallet_type, asset, network, destination_address, amount, fee, net_amount, status)
         VALUES (?, ?, ?, 'USDT', 'BSC_BEP20', ?, ?, ?, ?, 'REQUESTED')`
      ).run(
        requestCode,
        auth.user.id,
        parsed.data.walletType,
        parsed.data.destinationAddress,
        cleanAmount,
        flatFee,
        netAmount
      );

      return tx.prepare(`SELECT * FROM withdrawal_requests WHERE request_code = ?`).get(requestCode);
    });

    emitUserUpdate(auth.user.id, "portfolio_updated", { requestCode });
    return jsonOk({ request: created }, 201);
  } catch (err) {
    return jsonError((err as Error).message || "Withdrawal failed.", 400);
  }
}
