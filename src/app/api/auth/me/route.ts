import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { hashPassword, mapUserRow, verifyPassword } from "@/lib/auth";
import { CURRENCIES, SUPPORTED_LANGUAGES } from "@/lib/constants";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "auth_me", 300, 100);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const db = getDb();
  const kyc = db
    .prepare(`SELECT basic_completed, advanced_status, driving_licence_no, passport_no, dl_document_name, passport_document_name, review_note FROM kyc_profiles WHERE user_id = ?`)
    .get(auth.user.id);

  return jsonOk({ user: auth.user, kyc });
}

const UpdateMeSchema = z.object({
  preferredLanguage: z
    .string()
    .refine((l) => SUPPORTED_LANGUAGES.some((s) => s.code === l), "Unsupported language")
    .optional(),
  preferredCurrency: z
    .string()
    .refine((c) => c in CURRENCIES, "Unsupported currency")
    .optional(),
  oldPassword: z.string().optional(),
  newPassword: z.string().min(8, "New password must be at least 8 characters.").optional(),
});

export async function PATCH(req: NextRequest) {
  const limited = await withRateLimit(req, "auth_update_me", 40, 10);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const parsed = UpdateMeSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid update payload.");
    }

    const db = getDb();
    if (parsed.data.newPassword) {
      if (!parsed.data.oldPassword) {
        return jsonError("Current password is required to set a new password.");
      }
      const row = db
        .prepare(`SELECT password_hash FROM users WHERE id = ?`)
        .get(auth.user.id) as { password_hash: string };
      const match = await verifyPassword(parsed.data.oldPassword, row.password_hash);
      if (!match) {
        return jsonError("Current password is incorrect.", 401);
      }
      const nextHash = await hashPassword(parsed.data.newPassword);
      db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
        nextHash,
        auth.user.id
      );
    }

    if (parsed.data.preferredLanguage) {
      db.prepare(`UPDATE users SET preferred_language = ?, updated_at = datetime('now') WHERE id = ?`).run(
        parsed.data.preferredLanguage,
        auth.user.id
      );
    }
    if (parsed.data.preferredCurrency) {
      db.prepare(`UPDATE users SET preferred_currency = ?, updated_at = datetime('now') WHERE id = ?`).run(
        parsed.data.preferredCurrency,
        auth.user.id
      );
    }

    const fresh = db.prepare(`SELECT * FROM users WHERE id = ?`).get(auth.user.id)!;
    return jsonOk({ user: mapUserRow(fresh) });
  } catch (err) {
    return jsonError((err as Error).message || "Update failed.", 500);
  }
}
