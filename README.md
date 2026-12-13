# RM Wealth — Synchronized Crypto Derivatives & Double-Entry Portfolio Platform

RM Wealth is a full-stack crypto futures & perpetual trading simulation platform powered by real-world live Binance market streams, TradingView Lightweight Charts, GSAP animations, and an ACID double-entry ledger engine.

## Highlights
- **Synchronized Live Market Engine (`17 Pairs`):** Single authoritative WebSocket + REST ring-buffered feed (`BTC, ETH, SOL, XRP, BNB, DOGE, LINK, TRX, ADA, LTC, FIL, BCH, DOT, ZEC, DASH, SHIB, YFI`) with automatic Binance Vision cloud fallback.
- **Double-Entry ACID Ledger:** Immutable `ledger_entries` across `SPOT`, `FUTURES`, and `PERPETUAL` sub-wallets with automated wallet-vs-ledger reconciliation (`reconcileAllWallets()`).
- **Pro Trading Terminals (`/Futures` & `/Market_Data`):** Live candlestick charts (`1m`–`1d`), cumulative depth curves, L2 order book, `Limit / Market / Stop-Limit / TP-SL` orders (`1x–125x` leverage), real-time unrealized PnL, and liquidation engine.
- **Transparent Cashier & Operations Console (`/Admin`):** `0%` deposits/converts, flat `1.00 USDT` withdrawal simulation, non-freezing account policy, strict KYC duplicate-document checks, and real-time telemetry.
- **High-Traffic Ready:** O(1) upstream WebSocket pub/sub multiplexer, token-bucket rate limits, TTL caches, and Docker Compose (`Nginx + Node cluster + PostgreSQL 16 + Redis 7`) configuration.

## Quick Start
```bash
npm install
npm run dev       # Unified Next.js + WebSocket server at http://localhost:3000
npm run build     # Production Next.js build
npm start         # Production unified server
npm run load-test # HTTP burst + 50-client WS fan-out + ACID concurrency test
```

## Demo Credentials
- **Trader:** `demo@rmwealth.com` / `Demo@12345`
- **Admin:** `admin@rmwealth.com` / `Admin@12345`
