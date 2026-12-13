import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { RMProvider } from "@/context/RMContext";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "RM Wealth | Synchronized Crypto Derivatives & Portfolio Platform",
  description:
    "Real-time crypto futures & perpetual trading engine with synchronized live market streams, double-entry ledger accounting, and high-concurrency WebSocket infrastructure.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/rm-icon.svg", type: "image/svg+xml" }],
    shortcut: [{ url: "/rm-icon.svg", type: "image/svg+xml" }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrains.variable} dark h-full antialiased`}>
      <body className="min-h-full bg-[#06060C] text-slate-100 selection:bg-violet-500/30 selection:text-amber-200">
        <RMProvider>{children}</RMProvider>
      </body>
    </html>
  );
}
