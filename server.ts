import "./src/lib/node-shim";
import http from "node:http";
import { WebSocketServer } from "ws";
import { ensureAppBootstrapped } from "./src/lib/bootstrap";
import { handleWebSocketConnection } from "./src/lib/ws-hub";

const isProd = process.argv.includes("--prod") || process.env.NODE_ENV === "production";
const port = Number(process.env.PORT || 3000);
const hostname = process.env.HOSTNAME || "0.0.0.0";

async function main() {
  (globalThis as unknown as { __rmWealthCustomServer?: boolean }).__rmWealthCustomServer = true;
  if (isProd && !process.env.NODE_ENV) {
    (process.env as Record<string, string>).NODE_ENV = "production";
  }

  await ensureAppBootstrapped();

  const nextModule = await import("next");
  const nextFn = nextModule.default as unknown as (opts: {
    dev: boolean;
    hostname: string;
    port: number;
  }) => {
    prepare: () => Promise<void>;
    getRequestHandler: () => (req: http.IncomingMessage, res: http.ServerResponse) => Promise<void>;
    getUpgradeHandler: () => (req: http.IncomingMessage, socket: unknown, head: Buffer) => Promise<void>;
  };

  const app = nextFn({ dev: !isProd, hostname, port });
  const handle = app.getRequestHandler();
  await app.prepare();

  const upgradeHandler = app.getUpgradeHandler();
  const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });

  const server = http.createServer((req, res) => {
    void handle(req, res);
  });

  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  server.on("upgrade", (req, socket, head) => {
    const reqUrl = req.url || "/";
    if (reqUrl.startsWith("/ws")) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        void handleWebSocketConnection(ws, req.headers.cookie, reqUrl);
      });
      return;
    }
    void upgradeHandler(req, socket, head);
  });

  server.listen(port, hostname, () => {
    console.log(
      `[RM Wealth] Ready on http://localhost:${port} (${isProd ? "production" : "development"})`
    );
  });

  const shutdown = () => {
    console.log("[RM Wealth] Graceful shutdown initiated...");
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[RM Wealth] Fatal server error:", err);
  process.exit(1);
});
