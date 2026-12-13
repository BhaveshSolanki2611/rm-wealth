import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["ws", "ioredis", "pg", "bcryptjs"],
  images: {
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      { source: "/privacy.html", destination: "/privacy" },
      { source: "/terms.html", destination: "/terms" },
      { source: "/risk.html", destination: "/risk" },
      { source: "/cookies.html", destination: "/cookies" },
      { source: "/Withdrawal", destination: "/WithdrawalNow" },
      { source: "/register", destination: "/Register" },
      { source: "/signin", destination: "/Signin" },
      { source: "/home", destination: "/Home" },
      { source: "/futures", destination: "/Futures" },
      { source: "/assets", destination: "/Assets" },
      { source: "/admin", destination: "/Admin" },
    ];
  },
};

export default nextConfig;
