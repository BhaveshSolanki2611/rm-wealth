import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, withRateLimit } from "@/lib/api-helpers";
import { mapUserRow, SESSION_COOKIE_NAME, signSessionToken, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";

const SigninSchema = z.object({
  identifier: z.string().min(3, "Enter your email or mobile number."),
  password: z.string().min(1, "Enter your password."),
  rememberMe: z.boolean().optional().default(true),
});

export async function POST(req: NextRequest) {
  const limited = await withRateLimit(req, "auth_signin", 30, 3);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = SigninSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid credentials.");
    }

    const idNorm = parsed.data.identifier.trim();
    const db = getDb();
    const userRow = db
      .prepare(`SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR mobile = ? LIMIT 1`)
      .get(idNorm, idNorm) as Record<string, unknown> | undefined;

    if (!userRow) {
      return jsonError("Invalid email/mobile or password.", 401);
    }

    if (userRow.status === "SUSPENDED") {
      return jsonError("This account has been suspended.", 403);
    }

    const valid = await verifyPassword(parsed.data.password, String(userRow.password_hash));
    if (!valid) {
      return jsonError("Invalid email/mobile or password.", 401);
    }

    const safeUser = mapUserRow(userRow);
    const token = await signSessionToken(
      {
        sub: String(safeUser.id),
        uid: safeUser.uid,
        email: safeUser.email,
        role: safeUser.role,
        fullName: safeUser.fullName,
      },
      parsed.data.rememberMe
    );

    const res = NextResponse.json({ ok: true, data: { user: safeUser, token } });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: parsed.data.rememberMe ? 60 * 60 * 24 * 14 : 60 * 60 * 24,
    });
    return res;
  } catch (err) {
    return jsonError((err as Error).message || "Sign-in failed.", 500);
  }
}
