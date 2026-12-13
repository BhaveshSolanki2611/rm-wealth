import { WebSocket } from "ws";
import { verifySessionToken } from "./auth";
import { getOrderBook, getRecentMarketTrades, subscribeTicks, type MarketTicker } from "./market-engine";

interface ClientMeta {
  ws: WebSocket;
  userId: number | null;
  activeSymbol: string | null;
  isAlive: boolean;
}

interface HubState {
  clients: Set<ClientMeta>;
  userSockets: Map<number, Set<WebSocket>>;
  totalMessagesSent: number;
  started: boolean;
}

const globalForHub = globalThis as unknown as {
  __rmWealthHub?: HubState;
};

function getHub(): HubState {
  if (!globalForHub.__rmWealthHub) {
    globalForHub.__rmWealthHub = {
      clients: new Set(),
      userSockets: new Map(),
      totalMessagesSent: 0,
      started: false,
    };
  }
  return globalForHub.__rmWealthHub;
}

function safeSend(ws: WebSocket, serializedPayload: string): boolean {
  if (ws.readyState !== WebSocket.OPEN) return false;
  // Backpressure protection: skip frame if slow consumer has > 256 KB buffered
  if (ws.bufferedAmount > 262_144) return false;
  ws.send(serializedPayload);
  getHub().totalMessagesSent++;
  return true;
}

export function startWebSocketHub(): void {
  const hub = getHub();
  if (hub.started) return;
  hub.started = true;

  // Subscribe once to MarketEngine ticks and fan out pre-serialized JSON to all clients
  subscribeTicks((tickers: MarketTicker[]) => {
    if (hub.clients.size === 0) return;
    const compact = tickers.map((t) => ({
      s: t.symbol,
      p: t.lastPrice,
      m: t.markPrice,
      i: t.indexPrice,
      c: t.priceChange24h,
      cp: t.priceChangePercent24h,
      h: t.high24h,
      l: t.low24h,
      qv: t.quoteVolume24h,
      fr: t.fundingRate,
      nft: t.nextFundingTime,
      oi: t.openInterest,
    }));
    const payload = JSON.stringify({ type: "tickers", data: compact, ts: Date.now() });
    for (const client of hub.clients) {
      safeSend(client.ws, payload);
    }
  });

  // Active-symbol depth & trades fan-out loop (every 1000ms only for symbols actually watched!)
  setInterval(async () => {
    if (hub.clients.size === 0) return;
    const bySymbol = new Map<string, ClientMeta[]>();
    for (const client of hub.clients) {
      if (client.activeSymbol && client.ws.readyState === WebSocket.OPEN) {
        const list = bySymbol.get(client.activeSymbol) || [];
        list.push(client);
        bySymbol.set(client.activeSymbol, list);
      }
    }

    for (const [symbol, listeners] of bySymbol.entries()) {
      try {
        const [depth, trades] = await Promise.all([
          getOrderBook(symbol),
          getRecentMarketTrades(symbol),
        ]);
        const depthPayload = JSON.stringify({ type: "depth", symbol, data: depth });
        const tradesPayload = JSON.stringify({ type: "trades", symbol, data: trades.slice(0, 18) });
        for (const c of listeners) {
          safeSend(c.ws, depthPayload);
          safeSend(c.ws, tradesPayload);
        }
      } catch {
        // ignore transient depth errors
      }
    }
  }, 1000);

  // Heartbeat reaper every 25s
  setInterval(() => {
    for (const client of hub.clients) {
      if (!client.isAlive) {
        client.ws.terminate();
        hub.clients.delete(client);
        if (client.userId) {
          hub.userSockets.get(client.userId)?.delete(client.ws);
        }
        continue;
      }
      client.isAlive = false;
      try {
        client.ws.ping();
      } catch {
        // ignore
      }
    }
  }, 25_000);
}

export async function handleWebSocketConnection(
  ws: WebSocket,
  cookieHeader?: string,
  urlPath?: string
): Promise<void> {
  startWebSocketHub();
  const hub = getHub();

  let userId: number | null = null;
  try {
    let token: string | undefined;
    if (cookieHeader) {
      const parts = cookieHeader.split(";").map((s) => s.trim());
      const found = parts.find((p) => p.startsWith("rmw_session="));
      if (found) token = decodeURIComponent(found.slice("rmw_session=".length));
    }
    if (!token && urlPath) {
      const u = new URL(urlPath, "http://localhost");
      token = u.searchParams.get("token") || undefined;
    }
    if (token) {
      const payload = await verifySessionToken(token);
      if (payload?.sub) userId = Number(payload.sub);
    }
  } catch {
    userId = null;
  }

  const meta: ClientMeta = {
    ws,
    userId,
    activeSymbol: null,
    isAlive: true,
  };
  hub.clients.add(meta);

  if (userId) {
    let set = hub.userSockets.get(userId);
    if (!set) {
      set = new Set();
      hub.userSockets.set(userId, set);
    }
    set.add(ws);
  }

  ws.on("pong", () => {
    meta.isAlive = true;
  });

  ws.on("message", async (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { type?: string; symbol?: string };
      if (msg.type === "subscribe" && msg.symbol) {
        meta.activeSymbol = msg.symbol.toUpperCase();
        const [depth, trades] = await Promise.all([
          getOrderBook(meta.activeSymbol),
          getRecentMarketTrades(meta.activeSymbol),
        ]);
        safeSend(ws, JSON.stringify({ type: "depth", symbol: meta.activeSymbol, data: depth }));
        safeSend(ws, JSON.stringify({ type: "trades", symbol: meta.activeSymbol, data: trades.slice(0, 18) }));
      } else if (msg.type === "unsubscribe") {
        meta.activeSymbol = null;
      } else if (msg.type === "ping") {
        safeSend(ws, JSON.stringify({ type: "pong", ts: Date.now() }));
      }
    } catch {
      // ignore invalid frames
    }
  });

  ws.on("close", () => {
    hub.clients.delete(meta);
    if (meta.userId) {
      hub.userSockets.get(meta.userId)?.delete(ws);
    }
  });
}

export function emitUserUpdate(userId: number, event: string, data: unknown): void {
  const hub = getHub();
  const sockets = hub.userSockets.get(userId);
  if (!sockets || sockets.size === 0) return;
  const payload = JSON.stringify({ type: "user_event", event, data, ts: Date.now() });
  for (const ws of sockets) {
    safeSend(ws, payload);
  }
}

export function getWsHubStats() {
  const hub = getHub();
  return {
    connectedClients: hub.clients.size,
    authenticatedUsersOnline: hub.userSockets.size,
    totalMessagesSent: hub.totalMessagesSent,
  };
}
