import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { getDb, withTransaction } from "@/lib/db";

const BasicKycSchema = z.object({
  step: z.literal("BASIC"),
  fullName: z.string().min(2).max(80),
  mobile: z.string().min(7).max(20),
  country: z.string().min(2).max(60),
  bep20Address: z
    .string()
    .regex(/^0x[a-fA-F0-9]{40}$/, "Enter a valid BEP20 (0x + 40 hex chars) address."),
});

const AdvancedKycSchema = z.object({
  step: z.literal("ADVANCED"),
  drivingLicenceNo: z.string().min(6, "Driving licence number must be at least 6 characters.").max(40),
  passportNo: z.string().min(6, "Passport number must be at least 6 characters.").max(40),
  dlDocumentName: z.string().min(3, "Upload a driving licence image or file."),
  passportDocumentName: z.string().min(3, "Upload a passport image or file."),
  agreedTerms: z.literal(true, { message: "Accept the verification compliance terms." }),
});

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "kyc_get", 200, 60);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const db = getDb();
  const profile = db
    .prepare(`SELECT * FROM kyc_profiles WHERE user_id = ?`)
    .get(auth.user.id);

  return jsonOk({ user: auth.user, kyc: profile });
}

export async function POST(req: NextRequest) {
  const limited = await withRateLimit(req, "kyc_post", 20, 4);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();

    if (body?.step === "BASIC") {
      const parsed = BasicKycSchema.safeParse(body);
      if (!parsed.success) {
        return jsonError(parsed.error.issues[0]?.message || "Invalid basic verification fields.");
      }

      const updated = withTransaction((tx) => {
        tx.prepare(
          `UPDATE users SET full_name = ?, mobile = ?, country = ?, bep20_address = ?, updated_at = datetime('now') WHERE id = ?`
        ).run(
          parsed.data.fullName.trim(),
          parsed.data.mobile.trim(),
          parsed.data.country.trim(),
          parsed.data.bep20Address.trim(),
          auth.user.id
        );
        tx.prepare(
          `INSERT INTO kyc_profiles (user_id, basic_completed) VALUES (?, 1)
           ON CONFLICT(user_id) DO UPDATE SET basic_completed = 1`
        ).run(auth.user.id);

        return tx.prepare(`SELECT * FROM kyc_profiles WHERE user_id = ?`).get(auth.user.id);
      });

      return jsonOk({ kyc: updated });
    }

    if (body?.step === "ADVANCED") {
      const parsed = AdvancedKycSchema.safeParse(body);
      if (!parsed.success) {
        return jsonError(parsed.error.issues[0]?.message || "Invalid KYC documents.");
      }

      const dlNorm = parsed.data.drivingLicenceNo.trim().toUpperCase();
      const ppNorm = parsed.data.passportNo.trim().toUpperCase();

      // Strict data-quality validation (explicitly fixes NexOne's unvalidated duplicate doc defect)
      if (dlNorm === ppNorm) {
        return jsonError(
          "Driving licence number and Passport number cannot be identical. Please verify each document carefully."
        );
      }

      const updated = withTransaction((tx) => {
        tx.prepare(
          `UPDATE kyc_profiles
           SET driving_licence_no = ?, passport_no = ?, dl_document_name = ?, passport_document_name = ?,
               advanced_status = 'PENDING', submitted_at = datetime('now'), review_note = 'Queued for compliance review'
           WHERE user_id = ?`
        ).run(
          dlNorm,
          ppNorm,
          parsed.data.dlDocumentName,
          parsed.data.passportDocumentName,
          auth.user.id
        );
        return tx.prepare(`SELECT * FROM kyc_profiles WHERE user_id = ?`).get(auth.user.id);
      });

      return jsonOk({ kyc: updated });
    }

    return jsonError("Unknown KYC verification step.");
  } catch (err) {
    return jsonError((err as Error).message || "KYC update failed.", 400);
  }
}
