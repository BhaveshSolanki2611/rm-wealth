import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, withRateLimit } from "@/lib/api-helpers";
import { createOtpCode } from "@/lib/auth";
import { getDb } from "@/lib/db";

const OtpSchema = z.object({
  target: z.string().email("Enter a valid email address."),
  purpose: z.enum(["REGISTER", "FORGOT_PASSWORD"]),
});

export async function POST(req: NextRequest) {
  const limited = await withRateLimit(req, "auth_otp", 20, 2);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = OtpSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid input.");
    }

    const email = parsed.data.target.toLowerCase().trim();
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);

    if (parsed.data.purpose === "REGISTER" && existing) {
      return jsonError("An account with this email already exists.", 409);
    }
    if (parsed.data.purpose === "FORGOT_PASSWORD" && !existing) {
      return jsonError("No account found with that email.", 404);
    }

    const code = createOtpCode(email, parsed.data.purpose);
    return jsonOk({
      sentTo: email,
      expiresInSeconds: 600,
      // Displayed cleanly in sandbox UI banner so users can complete OTP without external SMTP
      sandboxOtpPreview: code,
    });
  } catch (err) {
    return jsonError((err as Error).message || "Failed to generate OTP.", 500);
  }
}
