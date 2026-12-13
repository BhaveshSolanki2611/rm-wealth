import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, withRateLimit } from "@/lib/api-helpers";
import {
  hashPassword,
  mapUserRow,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyOtpCode,
} from "@/lib/auth";
import { applyLedgerMutation, ensureUserWallets, getDb, withTransaction } from "@/lib/db";

const RegisterSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters.").max(80),
  email: z.string().email("Invalid email address."),
  mobile: z.string().min(7, "Invalid mobile number.").max(20),
  password: z.string().min(8, "Password must be at least 8 characters."),
  otpCode: z.string().length(6, "Enter the 6-digit verification code."),
  inviteCode: z.string().optional(),
  country: z.string().min(2).max(60).optional(),
});

export async function POST(req: NextRequest) {
  const limited = await withRateLimit(req, "auth_register", 15, 2);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid registration fields.");
    }

    const email = parsed.data.email.toLowerCase().trim();
    const mobile = parsed.data.mobile.trim();
    const db = getDb();

    const dup = db
      .prepare(`SELECT id FROM users WHERE email = ? OR mobile = ?`)
      .get(email, mobile);
    if (dup) {
      return jsonError("Email or mobile number is already registered.", 409);
    }

    const otpCheck = verifyOtpCode(email, "REGISTER", parsed.data.otpCode);
    if (!otpCheck.valid) {
      return jsonError(otpCheck.error || "Invalid OTP.", 400);
    }

    let referredByUid: number | null = null;
    if (parsed.data.inviteCode && parsed.data.inviteCode.trim()) {
      const parsedUid = Number(parsed.data.inviteCode.trim());
      if (Number.isInteger(parsedUid)) {
        const refRow = db.prepare(`SELECT uid FROM users WHERE uid = ?`).get(parsedUid) as
          | { uid: number }
          | undefined;
        if (refRow) referredByUid = refRow.uid;
      }
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const createdUser = withTransaction((tx) => {
      const maxUidRow = tx.prepare(`SELECT COALESCE(MAX(uid), 10000) AS max_uid FROM users`).get() as {
        max_uid: number;
      };
      const nextUid = Number(maxUidRow.max_uid) + 1;

      const res = tx
        .prepare(
          `INSERT INTO users (uid, email, mobile, full_name, password_hash, country, role, referred_by, tier_level)
           VALUES (?, ?, ?, ?, ?, ?, 'USER', ?, 'L1')`
        )
        .run(
          nextUid,
          email,
          mobile,
          parsed.data.fullName.trim(),
          passwordHash,
          parsed.data.country?.trim() || "India",
          referredByUid
        );

      const userId = Number(res.lastInsertRowid);
      ensureUserWallets(tx, userId);
      tx.prepare(`INSERT INTO kyc_profiles (user_id, basic_completed, advanced_status) VALUES (?, 0, 'NOT_SUBMITTED')`).run(userId);

      // Transparent Paper-Trading Welcome Allocation (explicitly marked PAPER_BONUS)
      applyLedgerMutation({
        db: tx,
        userId,
        walletType: "SPOT",
        direction: "CREDIT",
        amount: 10000,
        entryType: "PAPER_BONUS",
        referenceId: `WELCOME_${nextUid}`,
        memo: "Initial Paper-Trading Sandbox Allocation (10,000 USDT)",
      });

      const userRow = tx.prepare(`SELECT * FROM users WHERE id = ?`).get(userId)!;
      return mapUserRow(userRow);
    });

    const token = await signSessionToken(
      {
        sub: String(createdUser.id),
        uid: createdUser.uid,
        email: createdUser.email,
        role: createdUser.role,
        fullName: createdUser.fullName,
      },
      true
    );

    const res = NextResponse.json({ ok: true, data: { user: createdUser, token } }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return res;
  } catch (err) {
    return jsonError((err as Error).message || "Registration failed.", 500);
  }
}
