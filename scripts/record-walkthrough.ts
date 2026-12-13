import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright-core";

const BASE_URL = process.env.RECORD_URL || "http://localhost:3000";
const CHROME_PATH =
  process.env.CHROME_PATH ||
  path.join(
    process.env.LOCALAPPDATA || "",
    "ms-playwright",
    "chromium-1223",
    "chrome-win64",
    "chrome.exe"
  );

const OUTPUT_DIR = path.join(process.cwd(), "recordings");
const RAW_DIR = path.join(OUTPUT_DIR, "raw");

async function pause(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

async function smoothScrollTo(page: Page, targetY: number, steps = 18) {
  const startY = await page.evaluate(() => window.scrollY);
  const delta = targetY - startY;
  for (let i = 1; i <= steps; i++) {
    const progress = i / steps;
    const ease = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(startY + delta * ease));
    await pause(30);
  }
}

async function glideClick(page: Page, selector: string, waitAfterMs = 900) {
  const loc = page.locator(selector).first();
  await loc.scrollIntoViewIfNeeded();
  const box = await loc.boundingBox();
  if (box) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy, { steps: 16 });
    await pause(180);
    await page.mouse.click(cx, cy);
  } else {
    await loc.click();
  }
  await pause(waitAfterMs);
}

async function main() {
  fs.mkdirSync(RAW_DIR, { recursive: true });

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    recordVideo: {
      dir: RAW_DIR,
      size: { width: 1440, height: 900 },
    },
  });

  // Inject a subtle animated gold pointer indicator + click ripple so viewers can follow every step cleanly
  await context.addInitScript(() => {
    const installCursor = () => {
      if (document.getElementById("__rm-demo-cursor")) return;
      const dot = document.createElement("div");
      dot.id = "__rm-demo-cursor";
      Object.assign(dot.style, {
        position: "fixed",
        left: "-40px",
        top: "-40px",
        width: "18px",
        height: "18px",
        borderRadius: "9999px",
        border: "2.5px solid #FBBF24",
        background: "rgba(139, 92, 246, 0.38)",
        boxShadow: "0 0 14px rgba(245, 158, 11, 0.7)",
        pointerEvents: "none",
        zIndex: "2147483647",
        transform: "translate(-50%, -50%)",
        transition: "transform 0.08s ease-out, width 0.12s, height 0.12s",
      });
      document.documentElement.appendChild(dot);

      window.addEventListener(
        "mousemove",
        (e) => {
          dot.style.left = `${e.clientX}px`;
          dot.style.top = `${e.clientY}px`;
        },
        { passive: true }
      );
      window.addEventListener(
        "mousedown",
        () => {
          dot.style.width = "26px";
          dot.style.height = "26px";
          dot.style.background = "rgba(251, 191, 36, 0.55)";
        },
        { passive: true }
      );
      window.addEventListener(
        "mouseup",
        () => {
          dot.style.width = "18px";
          dot.style.height = "18px";
          dot.style.background = "rgba(139, 92, 246, 0.38)";
        },
        { passive: true }
      );
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", installCursor);
    } else {
      installCursor();
    }
  });

  const page = await context.newPage();
  const video = page.video();

  try {
    // 1. LANDING PAGE
    console.log("Scene 1: Landing Page (/)");
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await pause(2600);
    await smoothScrollTo(page, 760);
    await pause(1800);
    await smoothScrollTo(page, 1480);
    await pause(1800);

    // Interactive Compounding Simulator
    await smoothScrollTo(page, 2120);
    await pause(1200);
    const rangeSlider = page.locator('#simulator input[type="range"]').first();
    const sBox = await rangeSlider.boundingBox();
    if (sBox) {
      await page.mouse.move(sBox.x + sBox.width * 0.3, sBox.y + sBox.height / 2, { steps: 12 });
      await page.mouse.down();
      await page.mouse.move(sBox.x + sBox.width * 0.62, sBox.y + sBox.height / 2, { steps: 18 });
      await page.mouse.up();
    }
    await pause(900);
    const capInput = page.locator('#simulator input[type="number"]').first();
    await capInput.click();
    await capInput.fill("5000");
    await pause(1800);

    await smoothScrollTo(page, 2900);
    await pause(1800);
    await smoothScrollTo(page, 0);
    await pause(800);

    // 2. SIGN IN -> DEMO TRADER
    console.log("Scene 2: Sign In -> Demo Trader");
    await glideClick(page, 'a[href="/Signin"]', 1200);
    await page.waitForURL("**/Signin");
    await pause(1000);
    await glideClick(page, 'button:has-text("Demo Trader")', 2200);
    await page.waitForURL("**/Home");
    await pause(2200);

    // 3. HOME DASHBOARD & MARKETS
    console.log("Scene 3: Home Dashboard & 17-Pair Table");
    await glideClick(page, 'button:has-text("Compounding")', 1500);
    await smoothScrollTo(page, 620);
    await pause(1500);
    await glideClick(page, 'button:has-text("Top Change")', 1200);
    await glideClick(page, 'button:has-text("24h Turnover")', 1000);
    const searchBox = page.locator('input[placeholder*="17 pairs"]').first();
    await searchBox.click();
    await searchBox.type("SOL", { delay: 120 });
    await pause(1100);
    await searchBox.fill("");
    await pause(900);

    // Markets Directory
    await glideClick(page, 'aside a[href="/MarketsReports"]', 2000);
    await page.waitForURL("**/MarketsReports");
    await glideClick(page, 'button:has-text("Perpetual")', 1400);
    await glideClick(page, 'button:has-text("Futures")', 1200);

    // 4. FUTURES TRADING TERMINAL (Chart, Depth, Live Order Book, Market Order + Close)
    console.log("Scene 4: Futures Trading Terminal (/Futures?s=BTCUSDT)");
    await glideClick(page, 'aside a[href="/Futures"]', 2400);
    await page.waitForURL("**/Futures**");
    await pause(1800);

    // Show 17-pair modal briefly
    await glideClick(page, 'button:has-text("BTCUSDT")', 1400);
    await glideClick(page, 'button:has-text("BTCUSDT") >> nth=1', 900);

    await glideClick(page, 'button:text-is("1h")', 1500);
    await glideClick(page, 'button:text-is("Depth")', 1700);
    await glideClick(page, 'button:text-is("Candles")', 1200);
    await glideClick(page, 'button:text-is("Trades")', 1200);
    await glideClick(page, 'button:text-is("Order Book")', 1000);

    // Execute Market Long 0.02 BTC at 25x
    await glideClick(page, 'button:text-is("25x")', 700);
    await glideClick(page, 'button:text-is("Market")', 600);
    const qtyField = page.locator('input[placeholder^="0."]').first();
    await qtyField.click();
    await qtyField.fill("0.02");
    await pause(800);
    await glideClick(page, 'button:has-text("Buy / Long")', 2200);

    // Show open position live PnL, then Market Close
    await smoothScrollTo(page, 460);
    await pause(2600);
    await glideClick(page, 'button:has-text("Market Close")', 1800);
    await glideClick(page, 'button:has-text("Order History")', 1300);
    await glideClick(page, 'button:has-text("Trade Fills")', 1300);
    await smoothScrollTo(page, 0);

    // 5. PERPETUAL TERMINAL
    console.log("Scene 5: Perpetual Terminal (/Market_Data)");
    await glideClick(page, 'aside a[href="/Market_Data"]', 2400);
    await page.waitForURL("**/Market_Data**");
    await pause(1500);

    // 6. ASSETS, CONVERT, DEPOSIT, WITHDRAWAL & DOUBLE-ENTRY LEDGER
    console.log("Scene 6: Assets & Cashier Suite");
    await glideClick(page, 'aside a[href="/Assets"]', 2200);
    await page.waitForURL("**/Assets");
    await smoothScrollTo(page, 380);
    await pause(1600);
    await smoothScrollTo(page, 0);

    // Convert
    await glideClick(page, 'aside a[href="/Convert"]', 1600);
    await page.waitForURL("**/Convert");
    const convInput = page.locator('input[placeholder="0.00"]').first();
    await convInput.click();
    await convInput.fill("100");
    await glideClick(page, 'button:has-text("Confirm Instant Transfer")', 1800);

    // Deposit
    await glideClick(page, 'aside a[href="/DepositNow"]', 1600);
    await page.waitForURL("**/DepositNow");
    const depInput = page.locator('input[type="number"]').first();
    await depInput.fill("250");
    await glideClick(page, 'button:has-text("Create Deposit Order")', 1800);
    await glideClick(page, 'a[href="/DepositOrderRecord"]', 1500);

    // Withdrawal
    await glideClick(page, 'aside a[href="/WithdrawalNow"]', 1600);
    await page.waitForURL("**/WithdrawalNow");
    const wdlInput = page.locator('input[placeholder="0.00"]').first();
    await wdlInput.fill("50");
    await pause(800);
    await glideClick(page, 'button:has-text("Confirm Withdrawal")', 1800);
    await glideClick(page, 'a[href="/WithdrawalRecord"]', 1800);

    // Wallet Ledger History
    await glideClick(page, 'aside a[href="/WalletHistory"]', 2000);
    await page.waitForURL("**/WalletHistory");
    await pause(1500);

    // 7. KYC, REFERRALS, SUPPORT & SETTINGS
    console.log("Scene 7: KYC, Referrals, FAQ & Settings");
    await glideClick(page, 'aside a[href="/Verification"]', 1600);
    await glideClick(page, 'aside a[href="/ShareFriends"]', 1600);
    await glideClick(page, 'button:has-text("Published Tier Economics")', 1400);
    await glideClick(page, 'aside a[href="/SupportCenter"]', 1600);
    await glideClick(page, 'aside a[href="/Settings"]', 1400);
    const curSelect = page.locator("header select").first();
    await curSelect.selectOption("INR");
    await pause(1000);
    await curSelect.selectOption("USD");
    await pause(600);

    // 8. ADMIN OPERATIONS & LEDGER RECONCILIATION CONSOLE
    console.log("Scene 8: Admin & Risk Console");
    await glideClick(page, 'button[title="Sign Out"]', 1400);
    await page.waitForURL("**/Signin");
    await glideClick(page, 'button:has-text("Demo Admin")', 2200);
    await page.waitForURL("**/Admin");
    await pause(2200);

    await glideClick(page, 'button:has-text("Withdrawals")', 1500);
    const markPaidBtn = page.locator('button:has-text("Mark Paid")').first();
    if ((await markPaidBtn.count()) > 0) {
      await glideClick(page, 'button:has-text("Mark Paid")', 1600);
    }
    await glideClick(page, 'button:has-text("KYC Queue")', 1300);
    await glideClick(page, 'button:has-text("Ledger Auditor")', 2200);

    console.log("Walkthrough recording finished cleanly!");
  } finally {
    await context.close();
    await browser.close();
  }

  if (video) {
    const rawPath = await video.path();
    const targetWebm = path.join(OUTPUT_DIR, "rm-wealth-raw.webm");
    fs.copyFileSync(rawPath, targetWebm);
    console.log("Saved raw recording:", targetWebm);
  }
}

main().catch((err) => {
  console.error("Recording failed:", err);
  process.exit(1);
});
