import { ensureMarketEngineStarted, registerRiskTickHook } from "./market-engine";
import { ensureSeeded } from "./seed";
import { processMarketTickForRisk } from "./trading-engine";
import { startWebSocketHub } from "./ws-hub";

const globalBoot = globalThis as unknown as { __rmWealthBootstrapped?: boolean };

export async function ensureAppBootstrapped(): Promise<void> {
  ensureSeeded();
  if (!globalBoot.__rmWealthBootstrapped) {
    globalBoot.__rmWealthBootstrapped = true;
    registerRiskTickHook(processMarketTickForRisk);
    startWebSocketHub();
  }
  await ensureMarketEngineStarted();
}
