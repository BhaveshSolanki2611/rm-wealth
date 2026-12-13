import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, type SafeUser } from "./auth";
import { ensureAppBootstrapped } from "./bootstrap";
import { checkRateLimit, getClientIp } from "./rate-limit";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ ok: false, error: message, details }, { status });
}

export async function withRateLimit(
  req: NextRequest,
  bucketName: string,
  capacity = 120,
  refillPerSec = 40
): Promise<NextResponse | null> {
  await ensureAppBootstrapped();
  const ip = getClientIp(req);
  const res = checkRateLimit(`${bucketName}:${ip}`, capacity, refillPerSec);
  if (!res.allowed) {
    return NextResponse.json(
      { ok: false, error: "Rate limit exceeded. Please retry shortly." },
      { status: 429, headers: { "Retry-After": String(res.retryAfterSec) } }
    );
  }
  return null;
}

export async function requireAuth(
  req: NextRequest,
  opts?: { adminOnly?: boolean }
): Promise<{ user: SafeUser } | { response: NextResponse }> {
  await ensureAppBootstrapped();
  const user = await getSessionUser(req);
  if (!user) {
    return { response: jsonError("Authentication required.", 401) };
  }
  if (opts?.adminOnly && user.role !== "ADMIN") {
    return { response: jsonError("Administrator access required.", 403) };
  }
  return { user };
}
