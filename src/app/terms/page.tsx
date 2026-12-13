import { LegalLayout } from "@/components/LegalLayout";

export default function TermsPage() {
  return (
    <LegalLayout
      title="Terms and Conditions"
      effectiveDate="13 December 2026"
      sections={[
        { heading: "1. Platform Scope (Paper-Trading & Simulation MVP)", body: "RM Wealth operates as a live-market paper-trading and derivatives portfolio simulation environment using real-world public market data. Simulated USDT balances carry no real-money monetary value unless explicitly connected to licensed custody infrastructure." },
        { heading: "2. Eligibility & Account Integrity", body: "Users must be 18+ years of age and provide accurate registration details. Creating duplicate accounts to abuse referral fee rebates or paper allocations is prohibited." },
        { heading: "3. Double-Entry Ledger Accuracy", body: "Every balance movement across Spot, Futures, and Perpetual wallets is governed by append-only double-entry accounting. Any detected reconciliation discrepancy will be corrected transparently." },
        { heading: "4. Published Fee Schedule", body: "Maker fees are 0.02%, Taker fees are 0.04%, internal Convert transfers are 0%, Paper Deposits are 0%, and Withdrawal simulations carry a flat 1.00 USDT network fee." },
        { heading: "5. Non-Freezing Account Policy", body: "Submitting a withdrawal request locks only the requested USDT amount in the source wallet. RM Wealth does not freeze or lock unrelated trading functions while a request is pending review." },
        { heading: "6. Regulatory & Tax Notice (India VDA Orientation)", body: "Should RM Wealth be deployed into production custody in India, Virtual Digital Asset (VDA) operations require FIU-IND registration, PMLA KYC/AML compliance, and applicable statutory tax withholding (30% gains tax / 1% TDS) prior to handling real user funds." },
      ]}
    />
  );
}
