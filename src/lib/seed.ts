import bcrypt from "bcryptjs";
import { applyLedgerMutation, ensureUserWallets, getDb, withTransaction } from "./db";

const globalForSeed = globalThis as unknown as { __rmWealthSeeded?: boolean };

export function ensureSeeded(): void {
  if (globalForSeed.__rmWealthSeeded) return;
  const db = getDb();
  const existing = db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number };
  if (existing && Number(existing.cnt) > 0) {
    globalForSeed.__rmWealthSeeded = true;
    return;
  }

  const demoHash = bcrypt.hashSync("Demo@12345", 10);
  const adminHash = bcrypt.hashSync("Admin@12345", 10);

  withTransaction((tx) => {
    // 1. Seed Admin Account (UID 10000)
    const adminRes = tx
      .prepare(
        `INSERT INTO users (uid, email, mobile, full_name, password_hash, country, bep20_address, role, tier_level)
         VALUES (10000, 'admin@rmwealth.com', '+919900000000', 'RM Wealth Operations', ?, 'India', '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', 'ADMIN', 'L3')`
      )
      .run(adminHash);
    const adminId = Number(adminRes.lastInsertRowid);
    ensureUserWallets(tx, adminId);
    tx.prepare(`INSERT INTO kyc_profiles (user_id, basic_completed, advanced_status) VALUES (?, 1, 'APPROVED')`).run(adminId);

    // 2. Seed Demo Trader Account (UID 10001)
    const demoRes = tx
      .prepare(
        `INSERT INTO users (uid, email, mobile, full_name, password_hash, country, bep20_address, role, referred_by, tier_level)
         VALUES (10001, 'demo@rmwealth.com', '+919876543210', 'Aarav Mehta', ?, 'India', '0x9a1B3fE2d714C8094B1aC2c4E56bE93f10A7d82F', 'USER', 10000, 'L2')`
      )
      .run(demoHash);
    const demoId = Number(demoRes.lastInsertRowid);
    ensureUserWallets(tx, demoId);
    tx.prepare(
      `INSERT INTO kyc_profiles (
         user_id, basic_completed, advanced_status, driving_licence_no, passport_no,
         dl_document_name, passport_document_name, reviewer_id, review_note, submitted_at, reviewed_at
       ) VALUES (?, 1, 'APPROVED', 'DL-MH14-20210049182', 'Z4918204', 'dl_front_verified.png', 'passport_bio_verified.png', ?, 'Verified in paper-trading sandbox seed', datetime('now', '-5 days'), datetime('now', '-4 days'))`
    ).run(demoId, adminId);

    // 3. Seed Referred Sub-Trader Account (UID 10002)
    const refRes = tx
      .prepare(
        `INSERT INTO users (uid, email, mobile, full_name, password_hash, country, bep20_address, role, referred_by, tier_level)
         VALUES (10002, 'trader2@rmwealth.com', '+919811112222', 'Riya Kapoor', ?, 'India', '0x4E8a22B9F01D7730c64b0F127c3912b5a8E410Cc', 'USER', 10001, 'L1')`
      )
      .run(demoHash);
    const refId = Number(refRes.lastInsertRowid);
    ensureUserWallets(tx, refId);
    tx.prepare(`INSERT INTO kyc_profiles (user_id, basic_completed, advanced_status) VALUES (?, 1, 'PENDING')`).run(refId);

    // 4. Populate Demo Trader's Double-Entry Ledger cleanly (every dollar reconciles!)
    // Deposit 10,000 USDT into SPOT
    tx.prepare(
      `INSERT INTO deposit_orders (order_code, payment_id, user_id, asset, network, deposit_address, tx_hash, amount, fee, status, completed_at)
       VALUES ('DEP_20261201_1001', 'PAY-RMW-8841201', ?, 'USDT', 'BSC_BEP20', '0x3b7C9A1e41B72e29C12b71eA08dE41B10001aF90', '0x6a9f0c2e77c918b3d1e2b45a11f90c33d08a41e82c92017d1122334455667788', 10000, 0, 'COMPLETED', datetime('now', '-7 days'))`
    ).run(demoId);
    applyLedgerMutation({
      db: tx,
      userId: demoId,
      walletType: "SPOT",
      direction: "CREDIT",
      amount: 10000,
      entryType: "DEPOSIT",
      referenceId: "DEP_20261201_1001",
      memo: "Paper BEP20 Deposit Confirmed (0% fee)",
    });

    // Convert 6,500 USDT from SPOT -> FUTURES
    applyLedgerMutation({
      db: tx,
      userId: demoId,
      walletType: "SPOT",
      direction: "DEBIT",
      amount: 6500,
      entryType: "CONVERT",
      referenceId: "CNV_20261202_1001",
      memo: "Internal transfer Spot -> Futures",
    });
    applyLedgerMutation({
      db: tx,
      userId: demoId,
      walletType: "FUTURES",
      direction: "CREDIT",
      amount: 6500,
      entryType: "CONVERT",
      referenceId: "CNV_20261202_1001",
      memo: "Internal transfer Spot -> Futures",
    });

    // Convert 1,500 USDT from SPOT -> PERPETUAL
    applyLedgerMutation({
      db: tx,
      userId: demoId,
      walletType: "SPOT",
      direction: "DEBIT",
      amount: 1500,
      entryType: "CONVERT",
      referenceId: "CNV_20261203_1002",
      memo: "Internal transfer Spot -> Perpetual",
    });
    applyLedgerMutation({
      db: tx,
      userId: demoId,
      walletType: "PERPETUAL",
      direction: "CREDIT",
      amount: 1500,
      entryType: "CONVERT",
      referenceId: "CNV_20261203_1002",
      memo: "Internal transfer Spot -> Perpetual",
    });

    // Realized trade PnL credit (+142.50 USDT) & transparent referral fee rebate (+18.25 USDT)
    applyLedgerMutation({
      db: tx,
      userId: demoId,
      walletType: "FUTURES",
      direction: "CREDIT",
      amount: 142.5,
      entryType: "TRADE_PNL",
      referenceId: "TRD_20261208_001",
      memo: "Closed BTCUSDT 10x Long realized PnL",
    });
    applyLedgerMutation({
      db: tx,
      userId: demoId,
      walletType: "SPOT",
      direction: "CREDIT",
      amount: 18.25,
      entryType: "REFERRAL_REBATE",
      referenceId: "REF_20261210_10002",
      memo: "20% fee rebate from UID 10002 trading fees",
    });

    // Completed Withdrawal (200 USDT requested, 1.00 USDT transparent flat fee, 199.00 USDT net)
    tx.prepare(
      `INSERT INTO withdrawal_requests (request_code, user_id, wallet_type, asset, network, destination_address, amount, fee, net_amount, status, batch_id, payout_id, admin_note, created_at, verified_at, settled_at)
       VALUES ('WDL_20261211_1001', ?, 'SPOT', 'USDT', 'BSC_BEP20', '0x9a1B3fE2d714C8094B1aC2c4E56bE93f10A7d82F', 200, 1, 199, 'PAID', 'BATCH-RMW-409', 'PAYOUT-RMW-99102', 'Processed cleanly via transparent flat 1 USDT fee', datetime('now', '-2 days'), datetime('now', '-2 days'), datetime('now', '-2 days'))`
    ).run(demoId);
    applyLedgerMutation({
      db: tx,
      userId: demoId,
      walletType: "SPOT",
      direction: "LOCK",
      amount: 200,
      entryType: "WITHDRAWAL",
      referenceId: "WDL_20261211_1001",
      memo: "Withdrawal requested (199 net + 1.00 flat fee)",
    });
    applyLedgerMutation({
      db: tx,
      userId: demoId,
      walletType: "SPOT",
      direction: "SETTLE_LOCKED_DEBIT",
      amount: 200,
      entryType: "WITHDRAWAL",
      referenceId: "WDL_20261211_1001",
      memo: "Withdrawal paid (BATCH-RMW-409 / PAYOUT-RMW-99102)",
    });

    // Seed an active trader2 deposit so pending admin queue has sample data
    tx.prepare(
      `INSERT INTO deposit_orders (order_code, payment_id, user_id, asset, network, deposit_address, amount, fee, status)
       VALUES ('DEP_20261213_1002', 'PAY-RMW-8841990', ?, 'USDT', 'BSC_BEP20', '0x3b7C9A1e41B72e29C12b71eA08dE41B10002bA11', 500, 0, 'PENDING')`
    ).run(refId);
    applyLedgerMutation({
      db: tx,
      userId: refId,
      walletType: "SPOT",
      direction: "CREDIT",
      amount: 2000,
      entryType: "DEPOSIT",
      referenceId: "DEP_20261205_1003",
      memo: "Initial Paper BEP20 Deposit Confirmed",
    });

    // Seed a sample support ticket
    tx.prepare(
      `INSERT INTO support_tickets (ticket_code, user_id, category, priority, subject, description, status, admin_reply)
       VALUES ('TKT-9012', ?, 'TRADING', 'NORMAL', 'Confirming taker fee rebate schedule', 'Can you confirm how the L2 20% fee rebate is credited to Spot?', 'RESOLVED', 'L2 fee rebates are calculated on verified trading fees paid by referred users and credited transparently to your Spot wallet ledger.')`
    ).run(demoId);
  });

  globalForSeed.__rmWealthSeeded = true;
}
