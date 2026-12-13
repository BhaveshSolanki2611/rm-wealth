import WebSocket from "ws";

const BASE_URL = process.env.LOAD_TEST_URL || "http://localhost:3000";
const WS_URL = BASE_URL.replace(/^http/, "ws") + "/ws";

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[idx].toFixed(2));
}

async function runHttpBurst(name: string, path: string, totalRequests: number, concurrency: number) {
  const latencies: number[] = [];
  let okCount = 0;
  let rateLimitedCount = 0;
  let errorCount = 0;

  let cursor = 0;
  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= totalRequests) break;
      const t0 = performance.now();
      try {
        const res = await fetch(`${BASE_URL}${path}`, { cache: "no-store" });
        await res.arrayBuffer();
        const dt = performance.now() - t0;
        latencies.push(dt);
        if (res.ok) okCount++;
        else if (res.status === 429) rateLimitedCount++;
        else errorCount++;
      } catch {
        errorCount++;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const totalSec = (performance.now() - startedAt) / 1000;
  latencies.sort((a, b) => a - b);

  console.log(`[HTTP Burst: ${name}]`, {
    totalRequests,
    concurrency,
    rps: Math.round(totalRequests / totalSec),
    okCount,
    rateLimitedCount,
    errorCount,
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
  });

  if (errorCount > 0) {
    throw new Error(`HTTP Burst ${name} had ${errorCount} unexpected 5xx/network errors`);
  }
}

async function runWebSocketFanoutTest(clientsCount: number, durationMs: number) {
  let connected = 0;
  let framesReceived = 0;
  const sockets: WebSocket[] = [];

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    for (let i = 0; i < clientsCount; i++) {
      const ws = new WebSocket(WS_URL);
      sockets.push(ws);
      ws.on("open", () => {
        connected++;
        ws.send(JSON.stringify({ type: "subscribe", symbol: "BTCUSDT" }));
        if (connected === clientsCount && !settled) {
          settled = true;
          resolve();
        }
      });
      ws.on("message", () => {
        framesReceived++;
      });
      ws.on("error", (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      });
    }
    setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve();
      }
    }, 4000);
  });

  await new Promise((r) => setTimeout(r, durationMs));
  for (const s of sockets) s.close();

  console.log("[WebSocket Pub/Sub Fan-out]", {
    targetClients: clientsCount,
    connectedClients: connected,
    durationMs,
    framesReceived,
  });

  if (connected < clientsCount * 0.9 || framesReceived === 0) {
    throw new Error("WebSocket fan-out test did not receive expected frames.");
  }
}

async function runConcurrentMutationIntegrityTest() {
  // Sign in as Demo Trader and run parallel convert operations + verify reconciliation
  const loginRes = await fetch(`${BASE_URL}/api/auth/signin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "demo@rmwealth.com", password: "Demo@12345" }),
  });
  const loginJson = await loginRes.json();
  const token = loginJson?.data?.token as string;
  if (!token) throw new Error("Demo login failed in load test");

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  // Run 10 parallel 10 USDT Spot -> Futures converts, then check health reconciliation
  const results = await Promise.all(
    Array.from({ length: 10 }, () =>
      fetch(`${BASE_URL}/api/convert`, {
        method: "POST",
        headers,
        body: JSON.stringify({ fromWallet: "SPOT", toWallet: "FUTURES", amount: 10 }),
      })
    )
  );
  const okConverts = results.filter((r) => r.ok).length;

  // Return the 100 USDT back to keep demo balance tidy
  if (okConverts > 0) {
    await fetch(`${BASE_URL}/api/convert`, {
      method: "POST",
      headers,
      body: JSON.stringify({ fromWallet: "FUTURES", toWallet: "SPOT", amount: okConverts * 10 }),
    });
  }

  const healthRes = await fetch(`${BASE_URL}/api/health`);
  const healthJson = await healthRes.json();
  const balanced = healthJson?.data?.ledgerIntegrity?.balanced;

  console.log("[Concurrent ACID Ledger Integrity]", {
    parallelConvertsAttempted: 10,
    okConverts,
    ledgerBalanced: balanced,
    walletsChecked: healthJson?.data?.ledgerIntegrity?.walletsChecked,
  });

  if (!balanced) {
    throw new Error("CRITICAL: Ledger reconciliation failed after concurrent writes!");
  }
}

async function main() {
  console.log(`Starting RM Wealth Load & Integrity Suite against ${BASE_URL}...`);
  await runHttpBurst("Live Markets Cache", "/api/markets", 400, 50);
  await runHttpBurst("Candles Ring Cache", "/api/markets/klines?symbol=BTCUSDT&interval=15m", 250, 40);
  await runHttpBurst("Order Book Depth", "/api/markets/depth?symbol=BTCUSDT", 250, 40);
  await runWebSocketFanoutTest(50, 3000);
  await runConcurrentMutationIntegrityTest();
  console.log("ALL LOAD & INTEGRITY TESTS PASSED!");
}

main().catch((err) => {
  console.error("Load test failed:", err);
  process.exit(1);
});
