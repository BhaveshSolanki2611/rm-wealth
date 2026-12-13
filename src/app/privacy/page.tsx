import { LegalLayout } from "@/components/LegalLayout";

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      effectiveDate="13 December 2026"
      sections={[
        { heading: "1. Scope & Data Controller", body: "RM Wealth collects only the minimum personal information necessary to operate user accounts, paper-trading wallets, KYC compliance workflows, and support desks. Data is processed transparently under strict least-privilege access controls." },
        { heading: "2. Information We Collect", body: "Account credentials (email, mobile, salted bcrypt password hash), Basic Verification details (full name, country, BEP20 payout wallet address), Advanced KYC metadata (document numbers and uploaded file identifiers), and immutable ledger transaction records." },
        { heading: "3. Password & Document Security", body: "Passwords are never stored in plain text and are hashed using salted bcrypt (cost factor 10). Identity document submissions undergo uniqueness validation and are accessible only to authorized compliance reviewers." },
        { heading: "4. Operational Logs & Telemetry", body: "Server-side sliding-window rate limiters process IP addresses ephemerally in memory/Redis solely to prevent abuse and maintain uptime during high-traffic spikes." },
        { heading: "5. No Unauthorized Third-Party Sale", body: "RM Wealth does not sell, rent, or trade user contact records, wallet addresses, or KYC submissions to external marketing brokers." },
        { heading: "6. Data Retention & User Rights", body: "You may request export of your ledger history in CSV format via /WalletHistory at any time or contact support@rmwealth.io for account review, correction, or deletion inquiries." },
      ]}
    />
  );
}
