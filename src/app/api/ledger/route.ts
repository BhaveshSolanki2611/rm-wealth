import { NextRequest, NextResponse } from "next/server";
import { jsonOk, requireAuth, withRateLimit } from "@/lib/api-helpers";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const limited = await withRateLimit(req, "ledger_get", 250, 80);
  if (limited) return limited;

  const auth = await requireAuth(req);
  if ("response" in auth) return auth.response;

  const sp = req.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get("page") || 1));
  const limit = Math.min(50, Math.max(5, Number(sp.get("limit") || 10)));
  const entryType = sp.get("type")?.toUpperCase();
  const walletType = sp.get("wallet")?.toUpperCase();
  const startDate = sp.get("startDate");
  const endDate = sp.get("endDate");
  const format = sp.get("format");

  const conditions: string[] = ["user_id = ?"];
  const params: unknown[] = [auth.user.id];

  if (entryType && entryType !== "ALL") {
    conditions.push("entry_type = ?");
    params.push(entryType);
  }
  if (walletType && walletType !== "ALL") {
    conditions.push("wallet_type = ?");
    params.push(walletType);
  }
  if (startDate) {
    conditions.push("date(created_at) >= date(?)");
    params.push(startDate);
  }
  if (endDate) {
    conditions.push("date(created_at) <= date(?)");
    params.push(endDate);
  }

  const whereSql = conditions.join(" AND ");
  const db = getDb();

  if (format === "csv") {
    const allRows = db
      .prepare(`SELECT id, wallet_type, asset, direction, amount, balance_before, balance_after, entry_type, reference_id, memo, created_at FROM ledger_entries WHERE ${whereSql} ORDER BY id DESC LIMIT 1000`)
      .all(...params) as Array<Record<string, unknown>>;
    const header = "id,wallet_type,asset,direction,amount,balance_before,balance_after,entry_type,reference_id,memo,created_at";
    const lines = allRows.map((r) =>
      [
        r.id,
        r.wallet_type,
        r.asset,
        r.direction,
        r.amount,
        r.balance_before,
        r.balance_after,
        r.entry_type,
        `"${String(r.reference_id).replace(/"/g, '""')}"`,
        `"${String(r.memo).replace(/"/g, '""')}"`,
        r.created_at,
      ].join(",")
    );
    return new NextResponse([header, ...lines].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rm-wealth-ledger-uid-${auth.user.uid}.csv"`,
      },
    });
  }

  const countRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM ledger_entries WHERE ${whereSql}`)
    .get(...params) as { cnt: number };
  const total = Number(countRow.cnt);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;

  const items = db
    .prepare(`SELECT * FROM ledger_entries WHERE ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset);

  return jsonOk({
    items,
    page,
    limit,
    total,
    totalPages,
  });
}
