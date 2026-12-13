-- Production PostgreSQL 16 Schema for RM Wealth
-- Mirrors local SQLite schema 1:1 with strict ACID constraints and indexes for high concurrency

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  uid INTEGER UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  mobile TEXT UNIQUE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  bep20_address TEXT,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
  referred_by INTEGER REFERENCES users(uid),
  tier_level TEXT NOT NULL DEFAULT 'L1',
  preferred_language TEXT NOT NULL DEFAULT 'en',
  preferred_currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'LOCKED', 'SUSPENDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id BIGSERIAL PRIMARY KEY,
  target TEXT NOT NULL,
  purpose TEXT NOT NULL,
  code TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_otp_target_purpose ON otp_codes(target, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS kyc_profiles (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  basic_completed BOOLEAN NOT NULL DEFAULT FALSE,
  advanced_status TEXT NOT NULL DEFAULT 'NOT_SUBMITTED' CHECK (advanced_status IN ('NOT_SUBMITTED', 'PENDING', 'APPROVED', 'REJECTED')),
  driving_licence_no TEXT,
  passport_no TEXT,
  dl_document_name TEXT,
  passport_document_name TEXT,
  dl_document_data TEXT,
  passport_document_data TEXT,
  reviewer_id BIGINT REFERENCES users(id),
  review_note TEXT,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS wallets (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_type TEXT NOT NULL CHECK (account_type IN ('SPOT', 'FUTURES', 'PERPETUAL')),
  asset TEXT NOT NULL DEFAULT 'USDT',
  available NUMERIC(24, 8) NOT NULL DEFAULT 0 CHECK (available >= 0),
  locked NUMERIC(24, 8) NOT NULL DEFAULT 0 CHECK (locked >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, account_type, asset)
);
CREATE INDEX IF NOT EXISTS idx_wallets_user ON wallets(user_id);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wallet_type TEXT NOT NULL CHECK (wallet_type IN ('SPOT', 'FUTURES', 'PERPETUAL')),
  asset TEXT NOT NULL DEFAULT 'USDT',
  direction TEXT NOT NULL CHECK (direction IN ('CREDIT', 'DEBIT', 'LOCK', 'UNLOCK')),
  amount NUMERIC(24, 8) NOT NULL CHECK (amount >= 0),
  balance_before NUMERIC(24, 8) NOT NULL,
  balance_after NUMERIC(24, 8) NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('DEPOSIT', 'WITHDRAWAL', 'TRADE_PNL', 'MARGIN_LOCK', 'MARGIN_RELEASE', 'FEE', 'CONVERT', 'REFERRAL_REBATE', 'FUNDING', 'REFUND', 'PAPER_BONUS')),
  reference_id TEXT NOT NULL,
  memo TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ledger_user_created ON ledger_entries(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_type ON ledger_entries(entry_type);

CREATE TABLE IF NOT EXISTS deposit_orders (
  id BIGSERIAL PRIMARY KEY,
  order_code TEXT UNIQUE NOT NULL,
  payment_id TEXT UNIQUE NOT NULL,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset TEXT NOT NULL DEFAULT 'USDT',
  network TEXT NOT NULL DEFAULT 'BSC_BEP20',
  deposit_address TEXT NOT NULL,
  tx_hash TEXT,
  amount NUMERIC(24, 8) NOT NULL CHECK (amount > 0),
  fee NUMERIC(24, 8) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMING', 'COMPLETED', 'FAILED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_deposit_user ON deposit_orders(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id BIGSERIAL PRIMARY KEY,
  request_code TEXT UNIQUE NOT NULL,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wallet_type TEXT NOT NULL DEFAULT 'SPOT' CHECK (wallet_type IN ('SPOT', 'FUTURES', 'PERPETUAL')),
  asset TEXT NOT NULL DEFAULT 'USDT',
  network TEXT NOT NULL DEFAULT 'BSC_BEP20',
  destination_address TEXT NOT NULL,
  amount NUMERIC(24, 8) NOT NULL CHECK (amount > 0),
  fee NUMERIC(24, 8) NOT NULL CHECK (fee >= 0),
  net_amount NUMERIC(24, 8) NOT NULL CHECK (net_amount > 0),
  status TEXT NOT NULL DEFAULT 'REQUESTED' CHECK (status IN ('REQUESTED', 'VERIFIED', 'PAID', 'REFUNDED', 'REJECTED')),
  batch_id TEXT,
  payout_id TEXT,
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ,
  settled_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_withdrawal_user ON withdrawal_requests(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS orders (
  id BIGSERIAL PRIMARY KEY,
  order_code TEXT UNIQUE NOT NULL,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  terminal_type TEXT NOT NULL CHECK (terminal_type IN ('FUTURES', 'PERPETUAL')),
  symbol TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('LONG', 'SHORT')),
  order_type TEXT NOT NULL CHECK (order_type IN ('LIMIT', 'MARKET', 'STOP_LIMIT', 'TP_SL')),
  leverage INTEGER NOT NULL CHECK (leverage BETWEEN 1 AND 125),
  price NUMERIC(24, 8) NOT NULL DEFAULT 0,
  stop_price NUMERIC(24, 8),
  tp_price NUMERIC(24, 8),
  sl_price NUMERIC(24, 8),
  quantity NUMERIC(24, 8) NOT NULL CHECK (quantity > 0),
  filled_quantity NUMERIC(24, 8) NOT NULL DEFAULT 0,
  margin_locked NUMERIC(24, 8) NOT NULL DEFAULT 0,
  fee_paid NUMERIC(24, 8) NOT NULL DEFAULT 0,
  exec_price NUMERIC(24, 8),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'FILLED', 'CANCELLED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_orders_user_status ON orders(user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_open_symbol ON orders(status, symbol) WHERE status = 'OPEN';

CREATE TABLE IF NOT EXISTS positions (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  terminal_type TEXT NOT NULL CHECK (terminal_type IN ('FUTURES', 'PERPETUAL')),
  symbol TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('LONG', 'SHORT')),
  leverage INTEGER NOT NULL,
  quantity NUMERIC(24, 8) NOT NULL CHECK (quantity > 0),
  entry_price NUMERIC(24, 8) NOT NULL,
  margin NUMERIC(24, 8) NOT NULL CHECK (margin > 0),
  liquidation_price NUMERIC(24, 8) NOT NULL,
  tp_price NUMERIC(24, 8),
  sl_price NUMERIC(24, 8),
  realized_pnl NUMERIC(24, 8) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED', 'LIQUIDATED')),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_positions_user_status ON positions(user_id, status);

CREATE TABLE IF NOT EXISTS trades (
  id BIGSERIAL PRIMARY KEY,
  trade_code TEXT UNIQUE NOT NULL,
  order_id BIGINT NOT NULL REFERENCES orders(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  terminal_type TEXT NOT NULL,
  symbol TEXT NOT NULL,
  side TEXT NOT NULL,
  price NUMERIC(24, 8) NOT NULL,
  quantity NUMERIC(24, 8) NOT NULL,
  fee NUMERIC(24, 8) NOT NULL,
  realized_pnl NUMERIC(24, 8) NOT NULL DEFAULT 0,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_trades_user ON trades(user_id, executed_at DESC);

CREATE TABLE IF NOT EXISTS support_tickets (
  id BIGSERIAL PRIMARY KEY,
  ticket_code TEXT UNIQUE NOT NULL,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'GENERAL',
  priority TEXT NOT NULL DEFAULT 'NORMAL',
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
  admin_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
