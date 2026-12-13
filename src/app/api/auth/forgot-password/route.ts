import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, withRateLimit } from "@/lib/api-helpers";
import { hashPassword, verifyOtpCode } from "@/lib/auth";
import { getDb } from "@/lib/db";

const ForgotSchema = z.object({
  email: z.string().email("Invalid email address."),
  otpCode: z.string().length(6, "Enter the 6-digit OTP."),
  newPassword: z.string().min(8, "New password must be at least 8 characters."),
});

export async function POST(req: NextRequest) {
  const limited = await withRateLimit(req, "auth_forgot", 15, 2);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = ForgotSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid input.");
    }

    const email = parsed.data.email.toLowerCase().trim();
    const otpCheck = verifyOtpCode(email, "FORGOT_PASSWORD", parsed.data.otpCode);
    if (!otpCheck.valid) {
      return jsonError(otpCheck.error || "Invalid OTP.");
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    const db = getDb();
    const res = db
      .prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE email = ?`)
      .run(passwordHash, email);

    if (res.changes === 0) {
      return jsonError("Account not found.", 404);
    }

    return jsonOk({ reset: true });
  } catch (err) {
    return jsonError((err as Error).message || "Password reset failed.", 500);
  }
}
