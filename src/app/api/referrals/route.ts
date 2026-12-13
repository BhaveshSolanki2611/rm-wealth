import { NextRequest } from "next/server";
import { jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { REFERRAL_TIERS } from "@/lib/constants";
import { getDb, round8 } from "@/lib/db";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  const prefix = local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "referrals_get", 200, 60);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const db = getDb();
  const referrals = db
    .prepare(`SELECT uid, email, tier_level, created_at FROM users WHERE referred_by = ? ORDER BY id DESC`)
    .all(auth.user.uid) as Array<Record<string, unknown>>;

  const rebateRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) AS total_rebates, COUNT(*) AS rebate_count
       FROM ledger_entries WHERE user_id = ? AND entry_type = 'REFERRAL_REBATE'`
    )
    .get(auth.user.id) as { total_rebates: number; rebate_count: number };

  const currentTier =
    REFERRAL_TIERS.find((t) => t.level === auth.user.tierLevel) || REFERRAL_TIERS[0];

  return jsonOk({
    inviteCode: String(auth.user.uid),
    tierLevel: currentTier.level,
    tierName: currentTier.name,
    feeRebatePct: currentTier.feeRebatePct,
    tiers: REFERRAL_TIERS,
    referredCount: referrals.length,
    totalRebatesEarned: round8(Number(rebateRow?.total_rebates || 0)),
    rebateEventsCount: Number(rebateRow?.rebate_count || 0),
    referredUsers: referrals.map((r) => ({
      uid: Number(r.uid),
      maskedEmail: maskEmail(String(r.email)),
      tierLevel: String(r.tier_level),
      joinedAt: String(r.created_at),
    })),
  });
}
