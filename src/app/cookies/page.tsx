import { LegalLayout } from "@/components/LegalLayout";

export default function CookiesPage() {
  return (
    <LegalLayout
      title="Cookie & Session Policy"
      effectiveDate="13 December 2026"
      sections={[
        { heading: "1. Essential Authentication Cookie", body: "RM Wealth sets one strictly necessary HttpOnly, SameSite=Lax cookie (rmw_session) containing a signed JWT to maintain your authenticated session securely across routes." },
        { heading: "2. Functional Preferences", body: "Your chosen interface language (11 options) and display currency (USD, INR, EUR, GBP) are stored in your user profile database so preferences sync across devices." },
        { heading: "3. Security & Anti-Abuse", body: "Session tokens are verified on every protected REST endpoint and WebSocket upgrade to prevent CSRF and unauthorized access." },
        { heading: "4. Managing Cookies", body: "Clearing cookies in your browser immediately ends your active session; you can sign back in anytime via /Signin." },
      ]}
    />
  );
}
