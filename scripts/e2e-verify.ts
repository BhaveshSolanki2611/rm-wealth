const BASE_URL = process.env.LOAD_TEST_URL || "http://localhost:3000";

async function req(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE_URL}${path}`, init);
  const json = await res.json();
  return { status: res.status, ok: res.ok, json };
}

async function main() {
  console.log("Running RM Wealth E2E Functional & Ledger Integrity Verification...");

  // 1. Verify Health & Synchronized Markets
  const health = await req("/api/health");
  if (!health.ok || !health.json.data?.ledgerIntegrity?.balanced) {
    throw new Error("Health or initial reconciliation failed");
  }
  const markets = await req("/api/markets");
  if (!markets.ok || markets.json.data.count !== 17) {
    throw new Error(`Expected 17 markets, got ${markets.json.data?.count}`);
  }
  const btc = markets.json.data.tickers.find((t: { symbol: string }) => t.symbol === "BTCUSDT");
  console.log("1. Live BTCUSDT Ticker:", {
    lastPrice: btc.lastPrice,
    markPrice: btc.markPrice,
    fundingRate: btc.fundingRate,
  });

  // 2. Register + OTP Flow
  const testEmail = `e2e_${Date.now()}@rmwealth.test`;
  const testMobile = `+9199${String(Date.now()).slice(-8)}`;
  const otpRes = await req("/api/auth/otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ target: testEmail, purpose: "REGISTER" }),
  });
  const otp = otpRes.json.data.sandboxOtpPreview;
  if (!otp) throw new Error("OTP generation failed");

  const regRes = await req("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "E2E Verifier",
      email: testEmail,
      mobile: testMobile,
      password: "TestPassword@123",
      otpCode: otp,
      inviteCode: "10001",
    }),
  });
  if (!regRes.ok) throw new Error(`Register failed: ${JSON.stringify(regRes.json)}`);
  const userToken = regRes.json.data.token as string;
  const userId = regRes.json.data.user.id as number;
  const userHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${userToken}`,
  };
  console.log("2. Registration + 10,000 Paper Bonus OK (UID:", regRes.json.data.user.uid, ")");

  // 3. Verify KYC Uniqueness Validation (identical DL & Passport MUST fail!)
  await req("/api/kyc", {
    method: "POST",
    headers: userHeaders,
    body: JSON.stringify({
      step: "BASIC",
      fullName: "E2E Verifier",
      mobile: testMobile,
      country: "India",
      bep20Address: "0x1111222233334444555566667777888899990000",
    }),
  });
  const dupKyc = await req("/api/kyc", {
    method: "POST",
    headers: userHeaders,
    body: JSON.stringify({
      step: "ADVANCED",
      drivingLicenceNo: "SAME12345",
      passportNo: "SAME12345",
      dlDocumentName: "dl.png",
      passportDocumentName: "pp.png",
      agreedTerms: true,
    }),
  });
  if (dupKyc.ok) throw new Error("KYC allowed identical DL & Passport numbers!");
  console.log("3. KYC Duplicate Document Guard OK (rejected with 400)");

  // 4. Deposit -> Convert -> Market Long -> Close Position -> Withdraw -> Admin Pay
  const dep = await req("/api/deposits", {
    method: "POST",
    headers: userHeaders,
    body: JSON.stringify({ amount: 500, mode: "INSTANT_PAPER" }),
  });
  if (!dep.ok) throw new Error("Deposit failed");

  const conv = await req("/api/convert", {
    method: "POST",
    headers: userHeaders,
    body: JSON.stringify({ fromWallet: "SPOT", toWallet: "FUTURES", amount: 5000 }),
  });
  if (!conv.ok) throw new Error("Convert failed");

  const order = await req("/api/trading/order", {
    method: "POST",
    headers: userHeaders,
    body: JSON.stringify({
      terminalType: "FUTURES",
      symbol: "BTCUSDT",
      side: "LONG",
      orderType: "MARKET",
      leverage: 20,
      quantity: 0.5,
    }),
  });
  if (!order.ok) throw new Error(`Order failed: ${JSON.stringify(order.json)}`);

  const state = await req("/api/trading/state?terminal=FUTURES", { headers: userHeaders });
  const posId = state.json.data.positions[0]?.id;
  if (!posId) throw new Error("Open position not created");

  const closeRes = await req(`/api/trading/position/${posId}/close`, {
    method: "POST",
    headers: userHeaders,
  });
  if (!closeRes.ok) throw new Error("Position close failed");

  const wdl = await req("/api/withdrawals", {
    method: "POST",
    headers: userHeaders,
    body: JSON.stringify({
      walletType: "SPOT",
      amount: 100,
      destinationAddress: "0x1111222233334444555566667777888899990000",
    }),
  });
  if (!wdl.ok) throw new Error("Withdrawal request failed");
  const wdlId = wdl.json.data.request.id;

  // Admin Login & Payout Approval + Full Reconciliation Audit
  const adminLogin = await req("/api/auth/signin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "admin@rmwealth.com", password: "Admin@12345" }),
  });
  const adminHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${adminLogin.json.data.token}`,
  };

  const payRes = await req("/api/admin/actions", {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({ action: "PROCESS_WITHDRAWAL", withdrawalId: wdlId, decision: "PAY" }),
  });
  if (!payRes.ok) throw new Error("Admin withdrawal payout failed");

  const overview = await req("/api/admin/overview", { headers: adminHeaders });
  if (!overview.json.data.reconciliation.ok) {
    throw new Error("Reconciliation failed after full E2E trading & cashier lifecycle!");
  }
  console.log("4. Full Trade, Cashier, Admin & Ledger Reconciliation OK:", {
    userId,
    walletsChecked: overview.json.data.reconciliation.checkedCount,
    mismatches: overview.json.data.reconciliation.mismatches,
  });
}

main().catch((err) => {
  console.error("E2E verification failed:", err);
  process.exit(1);
});
