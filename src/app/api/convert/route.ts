import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { applyLedgerMutation, getDb, round8, withTransaction, type WalletType } from "@/lib/db";
import { emitUserUpdate } from "@/lib/ws-hub";

const ConvertSchema = z.object({
  fromWallet: z.enum(["SPOT", "FUTURES", "PERPETUAL"]),
  toWallet: z.enum(["SPOT", "FUTURES", "PERPETUAL"]),
  amount: z.number().positive("Amount must be greater than zero."),
});

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "convert_get", 200, 60);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const db = getDb();
  const history = db
    .prepare(
      `SELECT * FROM ledger_entries WHERE user_id = ? AND entry_type = 'CONVERT' ORDER BY id DESC LIMIT 30`
    )
    .all(auth.user.id);

  const wallets = db
    .prepare(`SELECT account_type, available, locked FROM wallets WHERE user_id = ?`)
    .all(auth.user.id);

  return jsonOk({ history, wallets });
}

export async function POST(req: NextRequest) {
  const limited = await withRateLimit(req, "convert_post", 40, 10);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const parsed = ConvertSchema.safeParse({
      ...body,
      amount: Number(body?.amount),
    });
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid transfer request.");
    }

    const { fromWallet, toWallet, amount } = parsed.data;
    if (fromWallet === toWallet) {
      return jsonError("Source and destination wallets must be different.");
    }

    const cleanAmount = round8(amount);
    const refId = `CNV_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    const updated = withTransaction((tx) => {
      applyLedgerMutation({
        db: tx,
        userId: auth.user.id,
        walletType: fromWallet as WalletType,
        direction: "DEBIT",
        amount: cleanAmount,
        entryType: "CONVERT",
        referenceId: refId,
        memo: `Internal transfer ${fromWallet} -> ${toWallet} (0% fee)`,
      });

      applyLedgerMutation({
        db: tx,
        userId: auth.user.id,
        walletType: toWallet as WalletType,
        direction: "CREDIT",
        amount: cleanAmount,
        entryType: "CONVERT",
        referenceId: refId,
        memo: `Internal transfer ${fromWallet} -> ${toWallet} (0% fee)`,
      });

      return tx
        .prepare(`SELECT account_type, available, locked FROM wallets WHERE user_id = ?`)
        .all(auth.user.id);
    });

    emitUserUpdate(auth.user.id, "portfolio_updated", { referenceId: refId });
    return jsonOk({ referenceId: refId, fee: 0, wallets: updated });
  } catch (err) {
    return jsonError((err as Error).message || "Convert transfer failed.", 400);
  }
}
