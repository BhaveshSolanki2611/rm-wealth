import { reconcileAllWallets } from "./db";
import { ensureSeeded } from "./seed";

ensureSeeded();
const report = reconcileAllWallets();
console.log("Seed & Reconciliation Check:", {
  ok: report.ok,
  checkedCount: report.checkedCount,
  mismatches: report.mismatches,
});
