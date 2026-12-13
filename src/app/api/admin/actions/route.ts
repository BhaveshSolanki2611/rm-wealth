import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { applyLedgerMutation, withTransaction, type WalletType } from "@/lib/db";
import { emitUserUpdate } from "@/lib/ws-hub";

const AdminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("KYC_REVIEW"),
    userId: z.number().int().positive(),
    decision: z.enum(["APPROVED", "REJECTED"]),
    note: z.string().max(300).optional(),
  }),
  z.object({
    action: z.literal("CONFIRM_DEPOSIT"),
    depositId: z.number().int().positive(),
  }),
  z.object({
    action: z.literal("PROCESS_WITHDRAWAL"),
    withdrawalId: z.number().int().positive(),
    decision: z.enum(["VERIFY", "PAY", "REFUND"]),
    note: z.string().max(300).optional(),
  }),
  z.object({
    action: z.literal("REPLY_TICKET"),
    ticketId: z.number().int().positive(),
    status: z.enum(["IN_PROGRESS", "RESOLVED", "CLOSED"]),
    reply: z.string().min(2).max(1500),
  }),
]);

export async function POST(req: NextRequest) {
  const limited = await withRateLimit(req, "admin_actions", 60, 15);
  if (limited) return limited;

  const auth = await requireAuth(req, { adminOnly: true });
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const parsed = AdminActionSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid admin action.");
    }

    const payload = parsed.data;
    let notifyUserId: number | null = null;

    const outcome = withTransaction((tx) => {
      switch (payload.action) {
        case "KYC_REVIEW": {
          tx.prepare(
            `UPDATE kyc_profiles
             SET advanced_status = ?, reviewer_id = ?, review_note = ?, reviewed_at = datetime('now')
             WHERE user_id = ?`
          ).run(
            payload.decision,
            auth.user.id,
            payload.note?.trim() || `Marked ${payload.decision} by operations`,
            payload.userId
          );
          notifyUserId = payload.userId;
          return { updated: "kyc", status: payload.decision };
        }

        case "CONFIRM_DEPOSIT": {
          const dep = tx
            .prepare(`SELECT * FROM deposit_orders WHERE id = ?`)
            .get(payload.depositId) as Record<string, unknown> | undefined;
          if (!dep) throw new Error("Deposit order not found.");
          if (dep.status === "COMPLETED") throw new Error("Deposit already confirmed.");

          const fakeHash = `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}`;
          tx.prepare(
            `UPDATE deposit_orders SET status = 'COMPLETED', tx_hash = ?, completed_at = datetime('now') WHERE id = ?`
          ).run(fakeHash, payload.depositId);

          applyLedgerMutation({
            db: tx,
            userId: Number(dep.user_id),
            walletType: "SPOT",
            direction: "CREDIT",
            amount: Number(dep.amount),
            entryType: "DEPOSIT",
            referenceId: String(dep.order_code),
            memo: `Admin verified BEP20 deposit (${dep.payment_id})`,
          });

          notifyUserId = Number(dep.user_id);
          return { updated: "deposit", status: "COMPLETED" };
        }

        case "PROCESS_WITHDRAWAL": {
          const w = tx
            .prepare(`SELECT * FROM withdrawal_requests WHERE id = ?`)
            .get(payload.withdrawalId) as Record<string, unknown> | undefined;
          if (!w) throw new Error("Withdrawal request not found.");

          const currentStatus = String(w.status);
          const userId = Number(w.user_id);
          const walletType = String(w.wallet_type) as WalletType;
          const amount = Number(w.amount);
          const requestCode = String(w.request_code);
          notifyUserId = userId;

          if (payload.decision === "VERIFY") {
            if (currentStatus !== "REQUESTED") {
              throw new Error("Only REQUESTED withdrawals can be verified.");
            }
            tx.prepare(
              `UPDATE withdrawal_requests SET status = 'VERIFIED', verified_at = datetime('now'), admin_note = ? WHERE id = ?`
            ).run(payload.note || "Verified by operator", payload.withdrawalId);
            return { updated: "withdrawal", status: "VERIFIED" };
          }

          if (payload.decision === "PAY") {
            if (currentStatus !== "REQUESTED" && currentStatus !== "VERIFIED") {
              throw new Error("Withdrawal cannot be paid from current status.");
            }
            const batchId = `BATCH-RMW-${Math.floor(100 + Math.random() * 899)}`;
            const payoutId = `PAYOUT-RMW-${Date.now().toString().slice(-6)}`;

            applyLedgerMutation({
              db: tx,
              userId,
              walletType,
              direction: "SETTLE_LOCKED_DEBIT",
              amount,
              entryType: "WITHDRAWAL",
              referenceId: requestCode,
              memo: `Withdrawal paid (${batchId} / ${payoutId})`,
            });

            tx.prepare(
              `UPDATE withdrawal_requests
               SET status = 'PAID', batch_id = ?, payout_id = ?, verified_at = COALESCE(verified_at, datetime('now')), settled_at = datetime('now'), admin_note = ?
               WHERE id = ?`
            ).run(batchId, payoutId, payload.note || "Settled via payout processor", payload.withdrawalId);
            return { updated: "withdrawal", status: "PAID", batchId, payoutId };
          }

          // REFUND full amount back to available wallet
          if (currentStatus !== "REQUESTED" && currentStatus !== "VERIFIED") {
            throw new Error("Only pending withdrawals can be refunded.");
          }
          applyLedgerMutation({
            db: tx,
            userId,
            walletType,
            direction: "UNLOCK",
            amount,
            entryType: "REFUND",
            referenceId: requestCode,
            memo: `Withdrawal refunded in full (${payload.note || "Operator cancelled"})`,
          });

          tx.prepare(
            `UPDATE withdrawal_requests SET status = 'REFUNDED', settled_at = datetime('now'), admin_note = ? WHERE id = ?`
          ).run(payload.note || "Full amount refunded to wallet", payload.withdrawalId);
          return { updated: "withdrawal", status: "REFUNDED" };
        }

        case "REPLY_TICKET": {
          const tkt = tx
            .prepare(`SELECT user_id FROM support_tickets WHERE id = ?`)
            .get(payload.ticketId) as { user_id: number } | undefined;
          if (!tkt) throw new Error("Support ticket not found.");
          tx.prepare(
            `UPDATE support_tickets SET status = ?, admin_reply = ?, updated_at = datetime('now') WHERE id = ?`
          ).run(payload.status, payload.reply.trim(), payload.ticketId);
          notifyUserId = Number(tkt.user_id);
          return { updated: "ticket", status: payload.status };
        }
      }
    });

    if (notifyUserId) {
      emitUserUpdate(notifyUserId, "portfolio_updated", outcome);
    }

    return jsonOk(outcome);
  } catch (err) {
    return jsonError((err as Error).message || "Admin action failed.", 400);
  }
}
