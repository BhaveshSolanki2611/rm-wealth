import { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { getDb } from "@/lib/db";

const TicketSchema = z.object({
  category: z.enum(["GENERAL", "DEPOSIT", "WITHDRAWAL", "KYC", "TRADING", "BUG"]),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]),
  subject: z.string().min(4, "Subject must be at least 4 characters.").max(120),
  description: z.string().min(10, "Provide a concise description (min 10 chars).").max(2000),
});

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "tickets_get", 200, 60);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const db = getDb();
  const tickets = db
    .prepare(`SELECT * FROM support_tickets WHERE user_id = ? ORDER BY id DESC LIMIT 50`)
    .all(auth.user.id);

  return jsonOk({ tickets });
}

export async function POST(req: NextRequest) {
  const limited = await withRateLimit(req, "tickets_post", 20, 5);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  try {
    const body = await req.json();
    const parsed = TicketSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid support ticket.");
    }

    const code = `TKT-${Math.floor(10000 + Math.random() * 89999)}`;
    const db = getDb();
    const res = db
      .prepare(
        `INSERT INTO support_tickets (ticket_code, user_id, category, priority, subject, description)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        code,
        auth.user.id,
        parsed.data.category,
        parsed.data.priority,
        parsed.data.subject.trim(),
        parsed.data.description.trim()
      );

    const ticket = db.prepare(`SELECT * FROM support_tickets WHERE id = ?`).get(Number(res.lastInsertRowid));
    return jsonOk({ ticket }, 201);
  } catch (err) {
    return jsonError((err as Error).message || "Failed to submit ticket.", 500);
  }
}
