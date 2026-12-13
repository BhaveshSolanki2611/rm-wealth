import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type WalletType = "SPOT" | "FUTURES" | "PERPETUAL";
export type LedgerDirection = "CREDIT" | "DEBIT" | "LOCK" | "UNLOCK" | "SETTLE_LOCKED_DEBIT";
export type LedgerEntryType =
  | "DEPOSIT"
  | "WITHDRAWAL"
  | "TRADE_PNL"
  | "MARGIN_LOCK"
  | "MARGIN_RELEASE"
  | "FEE"
  | "CONVERT"
  | "REFERRAL_REBATE"
  | "FUNDING"
  | "REFUND"
  | "PAPER_BONUS";

interface StatementLike {
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}

interface DatabaseSyncLike {
  exec(sql: string): void;
  prepare(sql: string): StatementLike;
}

const globalForDb = globalThis as unknown as {
  __rmWealthDb?: DatabaseSyncLike;
  __rmWealthDbInitialized?: boolean;
};

export function round8(value: number): number {
  return Math.round((value + Number.EPSILON) * 1e8) / 1e8;
}

function getSqliteModule(): { DatabaseSync: new (path: string) => DatabaseSyncLike } {
  const proc = process as unknown as { getBuiltinModule?: (name: string) => unknown };
  const mod = proc.getBuiltinModule?.("node:sqlite") as
    | { DatabaseSync: new (path: string) => DatabaseSyncLike }
    | undefined;
  if (!mod?.DatabaseSync) {
    throw new Error("Node 24 built-in node:sqlite module is unavailable in this runtime.");
  }
  return mod;
}

const SQLITE_SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA busy_timeout = 5000;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid INTEGER UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  mobile TEXT UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  bep20_address TEXT,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  referred_by INTEGER,
  tier_level TEXT NOT NULL DEFAULT 'L1',
  preferred_language TEXT NOT NULL DEFAULT 'en',
  preferred_currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'LOCKED', 'SUSPENDED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target TEXT NOT NULL,
  purpose TEXT NOT NULL,
  code TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_otp_target_purpose ON otp_codes(target, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS kyc_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  basic_completed INTEGER NOT NULL DEFAULT 0,
  advanced_status TEXT NOT NULL DEFAULT 'NOT_SUBMITTED' CHECK (advanced_status IN ('NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED')),
  driving_licence_no TEXT,
  passport_no TEXT,
  dl_document_name TEXT,
  passport_document_name TEXT,
  dl_document_data TEXT,
  passport_document_data TEXT,
  reviewer_id INTEGER REFERENCES users(id),
  review_note TEXT,
  submitted_at TEXT,
  reviewed_at TEXT
);

CREATE TABLE IF NOT EXISTS wallets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_type TEXT NOT NULL CHECK (account_type IN ('SPOT', 'FUTURES', 'PERPETUAL')),
  asset TEXT NOT NULL DEFAULT 'USDT',
  available REAL NOT NULL DEFAULT 0 CHECK (available >= -0.00000001),
  locked REAL NOT NULL DEFAULT 0 CHECK (locked >= -0.00000001),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, account_type, asset)
);
CREATE INDEX IF NOT EXISTS idx_wallets_user ON wallets(user_id);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wallet_type TEXT NOT NULL CHECK (wallet_type IN ('SPOT', 'FUTURES', 'PERPETUAL')),
  asset TEXT NOT NULL DEFAULT 'USDT',
  direction TEXT NOT NULL CHECK (direction IN ('CREDIT', 'DEBIT', 'LOCK', 'UNLOCK', 'SETTLE_LOCKED_DEBIT')),
  amount REAL NOT NULL CHECK (amount >= 0),
  balance_before REAL NOT NULL,
  balance_after REAL NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('DEPOSIT', 'WITHDRAWAL', 'TRADE_PNL', 'MARGIN_LOCK', 'MARGIN_RELEASE', 'FEE', 'CONVERT', 'REFERRAL_REBATE', 'FUNDING', 'REFUND', 'PAPER_BONUS')),
  reference_id TEXT NOT NULL,
  memo TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ledger_user_created ON ledger_entries(user_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_type ON ledger_entries(entry_type);

CREATE TABLE IF NOT EXISTS deposit_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT UNIQUE NOT NULL,
  payment_id TEXT UNIQUE NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset TEXT NOT NULL DEFAULT 'USDT',
  network TEXT NOT NULL DEFAULT 'BSC_BEP20',
  deposit_address TEXT NOT NULL,
  tx_hash TEXT,
  amount REAL NOT NULL CHECK (amount > 0),
  fee REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMING', 'COMPLETED', 'FAILED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_deposit_user ON deposit_orders(user_id, id DESC);

CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_code TEXT UNIQUE NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wallet_type TEXT NOT NULL DEFAULT 'SPOT' CHECK (wallet_type IN ('SPOT', 'FUTURES', 'PERPETUAL')),
  asset TEXT NOT NULL DEFAULT 'USDT',
  network TEXT NOT NULL DEFAULT 'BSC_BEP20',
  destination_address TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount > 0),
  fee REAL NOT NULL CHECK (fee >= 0),
  net_amount REAL NOT NULL CHECK (net_amount > 0),
  status TEXT NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED', 'VERIFIED', 'PAID', 'REFUNDED', 'REJECTED')),
  batch_id TEXT,
  payout_id TEXT,
  admin_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  verified_at TEXT,
  settled_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_withdrawal_user ON withdrawal_requests(user_id, id DESC);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT UNIQUE NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  terminal_type TEXT NOT NULL CHECK (terminal_type IN ('FUTURES', 'PERPETUAL')),
  symbol TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('LONG', 'SHORT')),
  order_type TEXT NOT NULL CHECK (order_type IN ('LIMIT', 'MARKET', 'STOP_LIMIT', 'TP_SL')),
  leverage INTEGER NOT NULL CHECK (leverage BETWEEN 1 AND 125),
  price REAL NOT NULL DEFAULT 0,
  stop_price REAL,
  tp_price REAL,
  sl_price REAL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  filled_quantity REAL NOT NULL DEFAULT 0,
  margin_locked REAL NOT NULL DEFAULT 0,
  fee_paid REAL NOT NULL DEFAULT 0,
  exec_price REAL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'FILLED', 'CANCELLED', 'REJECTED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_user_status ON orders(user_id, status, id DESC);
CREATE INDEX IF NOT EXISTS idx_orders_open_symbol ON orders(status, symbol);

CREATE TABLE IF NOT EXISTS positions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  terminal_type TEXT NOT NULL CHECK (terminal_type IN ('FUTURES', 'PERPETUAL')),
  symbol TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('LONG', 'SHORT')),
  leverage INTEGER NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  entry_price REAL NOT NULL,
  margin REAL NOT NULL CHECK (margin > 0),
  liquidation_price REAL NOT NULL,
  tp_price REAL,
  sl_price REAL,
  realized_pnl REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED', 'LIQUIDATED')),
  opened_at TEXT NOT NULL DEFAULT (datetime('now')),
  closed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_positions_user_status ON positions(user_id, status);

CREATE TABLE IF NOT EXISTS trades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trade_code TEXT UNIQUE NOT NULL,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  terminal_type TEXT NOT NULL,
  symbol TEXT NOT NULL,
  side TEXT NOT NULL,
  price REAL NOT NULL,
  quantity REAL NOT NULL,
  fee REAL NOT NULL,
  realized_pnl REAL NOT NULL DEFAULT 0,
  executed_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_trades_user ON trades(user_id, id DESC);

CREATE TABLE IF NOT EXISTS support_tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_code TEXT UNIQUE NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'GENERAL',
  priority TEXT NOT NULL DEFAULT 'NORMAL',
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
  admin_reply TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

export function getDb(): DatabaseSyncLike {
  if (!globalForDb.__rmWealthDb) {
    const dbDir = process.env.VERCEL
      ? path.join(os.tmpdir(), "rm-wealth-data")
      : path.join(process.cwd(), "data");
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    const dbPath = process.env.SQLITE_PATH || path.join(dbDir, "rm-wealth.db");
    const { DatabaseSync } = getSqliteModule();
    const db = new DatabaseSync(dbPath);
    db.exec(SQLITE_SCHEMA);
    globalForDb.__rmWealthDb = db;
    globalForDb.__rmWealthDbInitialized = true;
  }
  return globalForDb.__rmWealthDb;
}

/**
 * Executes a callback inside an ACID SQLite immediate transaction so concurrent
 * order executions, conversions, and payouts never suffer race conditions.
 */
export function withTransaction<T>(fn: (db: DatabaseSyncLike) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Ignore rollback errors if connection already rolled back
    }
    throw err;
  }
}

export function ensureUserWallets(db: DatabaseSyncLike, userId: number): void {
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO wallets (user_id, account_type, asset, available, locked) VALUES (?, ?, 'USDT', 0, 0)`
  );
  stmt.run(userId, "SPOT");
  stmt.run(userId, "FUTURES");
  stmt.run(userId, "PERPETUAL");
}

export interface LedgerMutationInput {
  db: DatabaseSyncLike;
  userId: number;
  walletType: WalletType;
  asset?: string;
  direction: LedgerDirection;
  amount: number;
  entryType: LedgerEntryType;
  referenceId: string;
  memo: string;
}

/**
 * Atomically mutates a wallet balance and appends an immutable double-entry ledger record.
 * Must always be called inside a `withTransaction` block.
 */
export function applyLedgerMutation({
  db,
  userId,
  walletType,
  asset = "USDT",
  direction,
  amount,
  entryType,
  referenceId,
  memo,
}: LedgerMutationInput): { availableAfter: number; lockedAfter: number } {
  const cleanAmount = round8(amount);
  if (cleanAmount < 0 || !Number.isFinite(cleanAmount)) {
    throw new Error(`Invalid ledger mutation amount: ${amount}`);
  }

  ensureUserWallets(db, userId);

  const wallet = db
    .prepare(`SELECT id, available, locked FROM wallets WHERE user_id = ? AND account_type = ? AND asset = ?`)
    .get(userId, walletType, asset) as { id: number; available: number; locked: number } | undefined;

  if (!wallet) {
    throw new Error(`Wallet missing for user ${userId} (${walletType}/${asset})`);
  }

  const availableBefore = round8(wallet.available);
  const lockedBefore = round8(wallet.locked);
  const totalBefore = round8(availableBefore + lockedBefore);

  let availableAfter = availableBefore;
  let lockedAfter = lockedBefore;

  switch (direction) {
    case "CREDIT":
      availableAfter = round8(availableBefore + cleanAmount);
      break;
    case "DEBIT":
      if (availableBefore + 1e-8 < cleanAmount) {
        throw new Error(`Insufficient ${walletType} available balance (${availableBefore.toFixed(4)} < ${cleanAmount.toFixed(4)})`);
      }
      availableAfter = Math.max(0, round8(availableBefore - cleanAmount));
      break;
    case "LOCK":
      if (availableBefore + 1e-8 < cleanAmount) {
        throw new Error(`Insufficient ${walletType} balance to lock (${availableBefore.toFixed(4)} < ${cleanAmount.toFixed(4)})`);
      }
      availableAfter = Math.max(0, round8(availableBefore - cleanAmount));
      lockedAfter = round8(lockedBefore + cleanAmount);
      break;
    case "UNLOCK":
      if (lockedBefore + 1e-8 < cleanAmount) {
        throw new Error(`Insufficient ${walletType} locked balance to unlock (${lockedBefore.toFixed(4)} < ${cleanAmount.toFixed(4)})`);
      }
      lockedAfter = Math.max(0, round8(lockedBefore - cleanAmount));
      availableAfter = round8(availableBefore + cleanAmount);
      break;
    case "SETTLE_LOCKED_DEBIT":
      if (lockedBefore + 1e-8 < cleanAmount) {
        throw new Error(`Insufficient ${walletType} locked balance to settle (${lockedBefore.toFixed(4)} < ${cleanAmount.toFixed(4)})`);
      }
      lockedAfter = Math.max(0, round8(lockedBefore - cleanAmount));
      break;
  }

  const totalAfter = round8(availableAfter + lockedAfter);

  db.prepare(
    `UPDATE wallets SET available = ?, locked = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(availableAfter, lockedAfter, wallet.id);

  db.prepare(
    `INSERT INTO ledger_entries (user_id, wallet_type, asset, direction, amount, balance_before, balance_after, entry_type, reference_id, memo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(userId, walletType, asset, direction, cleanAmount, totalBefore, totalAfter, entryType, referenceId, memo);

  return { availableAfter, lockedAfter };
}

export interface ReconciliationRow {
  userId: number;
  uid: number;
  email: string;
  walletType: WalletType;
  walletAvailable: number;
  walletLocked: number;
  walletTotal: number;
  ledgerTotal: number;
  ledgerLocked: number;
  diffTotal: number;
  diffLocked: number;
  balanced: boolean;
}

/**
 * Verifies that every wallet's stored balance equals the exact algebraic sum
 * of its append-only double-entry ledger records.
 */
export function reconcileAllWallets(): {
  ok: boolean;
  checkedCount: number;
  mismatches: number;
  rows: ReconciliationRow[];
} {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
         w.user_id,
         u.uid,
         u.email,
         w.account_type AS wallet_type,
         w.available AS wallet_available,
         w.locked AS wallet_locked,
         COALESCE((
           SELECT SUM(
             CASE
               WHEN l.direction = 'CREDIT' THEN l.amount
               WHEN l.direction IN ('DEBIT', 'SETTLE_LOCKED_DEBIT') THEN -l.amount
               ELSE 0
             END
           )
           FROM ledger_entries l
           WHERE l.user_id = w.user_id AND l.wallet_type = w.account_type AND l.asset = w.asset
         ), 0) AS ledger_total,
         COALESCE((
           SELECT SUM(
             CASE
               WHEN l.direction = 'LOCK' THEN l.amount
               WHEN l.direction IN ('UNLOCK', 'SETTLE_LOCKED_DEBIT') THEN -l.amount
               ELSE 0
             END
           )
           FROM ledger_entries l
           WHERE l.user_id = w.user_id AND l.wallet_type = w.account_type AND l.asset = w.asset
         ), 0) AS ledger_locked
       FROM wallets w
       JOIN users u ON u.id = w.user_id
       ORDER BY u.uid ASC, w.account_type ASC`
    )
    .all() as Array<Record<string, unknown>>;

  const mapped: ReconciliationRow[] = rows.map((r) => {
    const walletAvailable = round8(Number(r.wallet_available));
    const walletLocked = round8(Number(r.wallet_locked));
    const walletTotal = round8(walletAvailable + walletLocked);
    const ledgerTotal = round8(Number(r.ledger_total));
    const ledgerLocked = round8(Number(r.ledger_locked));
    const diffTotal = round8(walletTotal - ledgerTotal);
    const diffLocked = round8(walletLocked - ledgerLocked);
    const balanced = Math.abs(diffTotal) < 0.0001 && Math.abs(diffLocked) < 0.0001;
    return {
      userId: Number(r.user_id),
      uid: Number(r.uid),
      email: String(r.email),
      walletType: String(r.wallet_type) as WalletType,
      walletAvailable,
      walletLocked,
      walletTotal,
      ledgerTotal,
      ledgerLocked,
      diffTotal,
      diffLocked,
      balanced,
    };
  });

  const mismatches = mapped.filter((r) => !r.balanced).length;
  return { ok: mismatches === 0, checkedCount: mapped.length, mismatches, rows: mapped };
}
