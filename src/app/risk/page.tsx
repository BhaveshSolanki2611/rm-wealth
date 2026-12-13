import { LegalLayout } from "@/components/LegalLayout";

export default function RiskPage() {
  return (
    <LegalLayout
      title="Derivatives & Leverage Risk Disclosure"
      effectiveDate="13 December 2026"
      sections={[
        { heading: "1. Substantial Risk of Loss", body: "Trading leveraged Futures and Perpetual contracts up to 125x amplifies both potential gains and potential losses. Small adverse price moves can result in rapid liquidation of locked margin." },
        { heading: "2. No Guaranteed Returns", body: "RM Wealth never guarantees daily trading income, fixed percentage yields, or automatic compounding profits. Any Compounding Calculator shown on the platform is strictly an educational mathematical projection tool." },
        { heading: "3. Market Feed & Slippage Risk", body: "Real-world cryptocurrency markets experience extreme volatility, rapid spread expansion, and liquidity gaps. Market orders execute at best available reference prices and may differ from displayed quotes during sudden volatility." },
        { heading: "4. Automatic Liquidation Mechanics", body: "When live Mark Price crosses a position's calculated liquidation price based on leverage and maintenance margin rate (0.4%–1.0%), the risk engine automatically closes the position." },
        { heading: "5. Independent Decision Responsibility", body: "All trading actions, leverage choices, and position sizing are solely your responsibility. Nothing on RM Wealth constitutes investment, legal, or tax advice." },
      ]}
    />
  );
}
