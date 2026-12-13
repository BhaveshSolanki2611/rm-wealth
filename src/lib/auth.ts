import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { applyLedgerMutation, ensureUserWallets, getDb, withTransaction } from "./db";

export const SESSION_COOKIE_NAME = "rmw_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "rm-wealth-dev-secret-change-in-prod-2026-x9k2m";
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  sub: string;
  uid: number;
  email: string;
  role: "USER" | "ADMIN";
  fullName?: string;
}

export interface SafeUser {
  id: number;
  uid: number;
  email: string;
  mobile: string | null;
  fullName: string;
  country: string;
  bep20Address: string | null;
  role: "USER" | "ADMIN";
  referredBy: number | null;
  tierLevel: string;
  preferredLanguage: string;
  preferredCurrency: string;
  status: string;
  createdAt: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(
  payload: SessionPayload,
  rememberMe = true
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(rememberMe ? "14d" : "1d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || typeof payload.uid !== "number") return null;
    return {
      sub: payload.sub,
      uid: payload.uid,
      email: String(payload.email || ""),
      role: payload.role === "ADMIN" ? "ADMIN" : "USER",
      fullName: payload.fullName ? String(payload.fullName) : undefined,
    };
  } catch {
    return null;
  }
}

export function mapUserRow(row: Record<string, unknown>): SafeUser {
  return {
    id: Number(row.id),
    uid: Number(row.uid),
    email: String(row.email),
    mobile: row.mobile ? String(row.mobile) : null,
    fullName: String(row.full_name),
    country: String(row.country),
    bep20Address: row.bep20_address ? String(row.bep20_address) : null,
    role: row.role === "ADMIN" ? "ADMIN" : "USER",
    referredBy: row.referred_by ? Number(row.referred_by) : null,
    tierLevel: String(row.tier_level || "L1"),
    preferredLanguage: String(row.preferred_language || "en"),
    preferredCurrency: String(row.preferred_currency || "USD"),
    status: String(row.status || "ACTIVE"),
    createdAt: String(row.created_at),
  };
}

export async function getSessionUser(req?: NextRequest): Promise<SafeUser | null> {
  let token: string | undefined;

  if (req) {
    const authHeader = req.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7).trim();
    }
    if (!token) {
      token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    }
  } else {
    const cookieStore = await cookies();
    token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  }

  if (!token) return null;
  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const db = getDb();
  let row = db
    .prepare(`SELECT * FROM users WHERE id = ? AND status != 'SUSPENDED'`)
    .get(Number(payload.sub));

  // Ephemeral serverless cold-start safeguard: if a cryptographically valid JWT
  // belongs to a newly registered account on another lambda instance, re-hydrate cleanly.
  if (!row && process.env.VERCEL && payload.email) {
    const byEmail = db
      .prepare(`SELECT * FROM users WHERE LOWER(email) = LOWER(?) AND status != 'SUSPENDED'`)
      .get(payload.email);
    if (byEmail) {
      row = byEmail;
    } else {
      row = withTransaction((tx) => {
        tx.prepare(
          `INSERT OR IGNORE INTO users (uid, email, full_name, password_hash, country, role, tier_level)
           VALUES (?, ?, ?, 'JWT_REHYDRATED', 'India', 'USER', 'L1')`
        ).run(payload.uid, payload.email, payload.fullName || "RM Trader");
        const inserted = tx
          .prepare(`SELECT * FROM users WHERE uid = ?`)
          .get(payload.uid) as Record<string, unknown> | undefined;
        if (inserted) {
          const uidId = Number(inserted.id);
          ensureUserWallets(tx, uidId);
          tx.prepare(`INSERT OR IGNORE INTO kyc_profiles (user_id, basic_completed, advanced_status) VALUES (?, 0, 'NOT_SUBMITTED')`).run(uidId);
          const hasLedger = tx
            .prepare(`SELECT COUNT(*) AS cnt FROM ledger_entries WHERE user_id = ?`)
            .get(uidId) as { cnt: number };
          if (Number(hasLedger?.cnt || 0) === 0) {
            applyLedgerMutation({
              db: tx,
              userId: uidId,
              walletType: "SPOT",
              direction: "CREDIT",
              amount: 10000,
              entryType: "PAPER_BONUS",
              referenceId: `WELCOME_${payload.uid}`,
              memo: "Initial Paper-Trading Sandbox Allocation (10,000 USDT)",
            });
          }
        }
        return inserted;
      });
    }
  }

  if (!row) return null;

  return mapUserRow(row);
}

export function createOtpCode(target: string, purpose: "REGISTER" | "FORGOT_PASSWORD"): string {
  const db = getDb();
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
  db.prepare(
    `INSERT INTO otp_codes (target, purpose, code, expires_at) VALUES (?, ?, ?, ?)`
  ).run(target.toLowerCase().trim(), purpose, code, expiresAt);
  return code;
}

export function verifyOtpCode(
  target: string,
  purpose: "REGISTER" | "FORGOT_PASSWORD",
  code: string
): { valid: boolean; error?: string } {
  const db = getDb();
  const normalizedTarget = target.toLowerCase().trim();
  const latest = db
    .prepare(
      `SELECT * FROM otp_codes
       WHERE target = ? AND purpose = ? AND used_at IS NULL
       ORDER BY id DESC LIMIT 1`
    )
    .get(normalizedTarget, purpose) as Record<string, unknown> | undefined;

  if (!latest) {
    return { valid: false, error: "No active verification code found. Request a new OTP." };
  }

  if (Number(latest.attempts) >= 5) {
    return { valid: false, error: "Too many failed OTP attempts. Please request a fresh code." };
  }

  if (new Date(String(latest.expires_at)).getTime() < Date.now()) {
    return { valid: false, error: "OTP has expired (10-minute window). Please request a new code." };
  }

  if (String(latest.code) !== code.trim()) {
    db.prepare(`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?`).run(Number(latest.id));
    return { valid: false, error: "Incorrect 6-digit OTP code." };
  }

  db.prepare(`UPDATE otp_codes SET used_at = datetime('now') WHERE id = ?`).run(Number(latest.id));
  return { valid: true };
}
