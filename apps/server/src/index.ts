import { createServer } from "node:http";
import path from "node:path";
import { DEATHMATCH_RULESET } from "@bmbdm/game-core";
import { REACTOR_DEATHMATCH_ARENA_V0 } from "@bmbdm/maps";
import {
  MAX_CLIENT_MESSAGE_BYTES,
  MAX_ROOM_PLAYERS,
  NET_PROTOCOL_VERSION,
  SNAPSHOT_INTERVAL_TICKS,
  clampInputAxis,
  parseClientMessage,
  serializeServerMessage,
  type RoomEvent,
  type ServerMessage,
} from "@bmbdm/net-protocol";
import { WebSocket, WebSocketServer, type RawData } from "ws";
import { ChatService } from "./chat-service.js";
import { ConnectionGate } from "./connection-gate.js";
import { RoomManager, safeName, type Admission, type RoomHandle } from "./room-manager.js";
import { serveStaticFile } from "./static-files.js";

const DEFAULT_PORT = 2567;
const DEFAULT_MAX_ROOMS = 12;
const MAX_MESSAGES_PER_SECOND = 120;
const CONNECTION_WINDOW_MS = 60_000;

const host = process.env.HOST ?? "127.0.0.1";
const port = Number.parseInt(process.env.PORT ?? String(DEFAULT_PORT), 10);
const maxRooms = Number.parseInt(process.env.MAX_ROOMS ?? String(DEFAULT_MAX_ROOMS), 10);
const staticRoot = process.env.STATIC_ROOT ? path.resolve(process.env.STATIC_ROOT) : null;
const maxConnectionsPerIpPerMinute = Number.parseInt(process.env.MAX_CONNECTIONS_PER_IP_PER_MINUTE ?? "12", 10);
const helloTimeoutMs = Number.parseInt(process.env.HELLO_TIMEOUT_MS ?? "10000", 10);
if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  throw new Error(`invalid PORT ${process.env.PORT ?? ""}`);
}
if (!Number.isInteger(maxRooms) || maxRooms <= 0 || maxRooms > 256) {
  throw new Error(`invalid MAX_ROOMS ${process.env.MAX_ROOMS ?? ""}`);
}

const manager = new RoomManager(maxRooms, undefined, (line) => console.log(line));
let chat: ChatService | null = null;
const startedAt = Date.now();
const httpServer = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  if (request.method === "GET" && url.pathname === "/health") {
    response.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    response.end(
      JSON.stringify({
        ok: true,
        protocolVersion: NET_PROTOCOL_VERSION,
        players: manager.playerCount(),
        rooms: manager.roomCount(),
        maxRooms,
        queued: manager.queueLength(),
        chatConnections: chat?.connectionCount() ?? 0,
        uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      }),
    );
    return;
  }
  if (staticRoot && (request.method === "GET" || request.method === "HEAD")) {
    const served = await serveStaticFile(request, response, staticRoot, url.pathname);
    if (served) return;
  }
  response.writeHead(404, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify({ ok: false, error: "not-found" }));
});

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: MAX_CLIENT_MESSAGE_BYTES,
  perMessageDeflate: true,
});

const connectionGate = new ConnectionGate(maxConnectionsPerIpPerMinute, CONNECTION_WINDOW_MS);

httpServer.on("upgrade", (request, socket, head) => {
  let pathname: string;
  try {
    pathname = new URL(request.url ?? "/", "http://localhost").pathname;
  } catch {
    socket.destroy();
    return;
  }
  if (pathname === "/ws") {
    const ip = request.socket.remoteAddress ?? "unknown";
    if (!connectionGate.admit(ip)) {
      console.log(`[rate-limit] connection refused ip=${ip} (${maxConnectionsPerIpPerMinute}/min)`);
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (upgraded) => {
      wss.emit("connection", upgraded, request);
    });
    return;
  }
  if (pathname === "/chat" && chat) {
    chat.handleUpgrade(request, socket, head);
    return;
  }
  socket.destroy();
});

function send(socket: WebSocket, message: ServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) socket.send(serializeServerMessage(message));
}

function broadcastToRoom(code: string, message: ServerMessage, except?: WebSocket): void {
  const members = roomSockets.get(code);
  if (!members) return;
  const serialized = serializeServerMessage(message);
  for (const socket of members) {
    if (socket !== except && socket.readyState === WebSocket.OPEN) socket.send(serialized);
  }
}

function rawText(data: RawData): string {
  if (typeof data === "string") return data;
  if (Buffer.isBuffer(data)) return data.toString("utf8");
  if (Array.isArray(data)) return Buffer.concat(data).toString("utf8");
  return Buffer.from(data).toString("utf8");
}

function buildWelcome(slot: number, handle: RoomHandle, reconnectToken: string): ServerMessage {
  return {
    type: "welcome",
    protocolVersion: NET_PROTOCOL_VERSION,
    playerSlot: slot,
    room: handle.code,
    reconnectToken,
    roster: handle.room.roster(),
    mapId: REACTOR_DEATHMATCH_ARENA_V0.id,
    mapVersion: REACTOR_DEATHMATCH_ARENA_V0.version,
    rules: {
      tickRate: DEATHMATCH_RULESET.tickRate,
      timeLimitSeconds: DEATHMATCH_RULESET.timeLimitSeconds,
      playerRespawnTicks: DEATHMATCH_RULESET.playerRespawnTicks,
      playerSpawnProtectionTicks: DEATHMATCH_RULESET.playerSpawnProtectionTicks,
      monsterRespawnTicks: DEATHMATCH_RULESET.monsterRespawnTicks,
    },
    state: handle.room.snapshot(),
  };
}

interface InRoomState {
  kind: "in-room";
  slot: number;
  roomCode: string;
  name: string;
}
interface QueuedState {
  kind: "queued";
  queueId: number;
}
type ConnectionState = InRoomState | QueuedState | null;

const roomSockets = new Map<string, Set<WebSocket>>();
const queuedSockets = new Map<number, WebSocket>();
const aliveSockets = new WeakSet<WebSocket>();

function attachToRoom(socket: WebSocket, code: string): void {
  let members = roomSockets.get(code);
  if (!members) {
    members = new Set();
    roomSockets.set(code, members);
  }
  members.add(socket);
}

function detachFromRoom(socket: WebSocket, code: string): void {
  const members = roomSockets.get(code);
  if (!members) return;
  members.delete(socket);
  if (members.size === 0) roomSockets.delete(code);
}

function admitPlayers(admissions: Admission[]): void {
  for (const admission of admissions) {
    const socket = queuedSockets.get(admission.entry.id);
    if (!socket) {
      admission.handle.room.removePlayer(admission.player.slot);
      continue;
    }
    queuedSockets.delete(admission.entry.id);
    connectionStates.set(socket, {
      kind: "in-room",
      slot: admission.player.slot,
      roomCode: admission.handle.code,
      name: admission.entry.name,
    });
    attachToRoom(socket, admission.handle.code);
    send(socket, buildWelcome(admission.player.slot, admission.handle, admission.handle.room.playerToken(admission.player.slot) ?? ""));
    broadcastToRoom(admission.handle.code, { type: "player-joined", player: admission.player }, socket);
  }
  refreshQueuePositions();
}

function refreshQueuePositions(): void {
  for (const [queueId, socket] of queuedSockets) {
    const position = manager.queuePosition(queueId);
    if (position > 0) send(socket, { type: "queued", position });
  }
}

const connectionStates = new Map<WebSocket, ConnectionState>();

wss.on("connection", (socket, request) => {
  aliveSockets.add(socket);
  socket.on("pong", () => aliveSockets.add(socket));
  let state: ConnectionState = null;
  connectionStates.set(socket, null);
  const remoteIp = request.socket.remoteAddress ?? "unknown";
  const helloTimer = setTimeout(() => {
    if (state === null) {
      console.log(`[rate-limit] hello timeout ip=${remoteIp}`);
      socket.close(1008, "hello-timeout");
    }
  }, helloTimeoutMs);
  const setState = (next: ConnectionState): void => {
    if (next !== null) clearTimeout(helloTimer);
    state = next;
    connectionStates.set(socket, next);
  };
  let windowStartedAt = Date.now();
  let messagesInWindow = 0;

  const rejectAndClose = (reason: string): void => {
    send(socket, { type: "reject", reason });
    socket.close(1008, reason.slice(0, 120));
  };

  socket.on("message", (data) => {
    const now = Date.now();
    if (now - windowStartedAt >= 1000) {
      windowStartedAt = now;
      messagesInWindow = 0;
    }
    messagesInWindow += 1;
    if (messagesInWindow > MAX_MESSAGES_PER_SECOND) {
      rejectAndClose("message-rate-exceeded");
      return;
    }

    const message = parseClientMessage(rawText(data));
    if (!message) {
      rejectAndClose("malformed-message");
      return;
    }

    if (message.type === "hello") {
      if (state !== null) {
        rejectAndClose("already-joined");
        return;
      }
      if (message.protocolVersion !== NET_PROTOCOL_VERSION) {
        rejectAndClose("protocol-version-mismatch");
        return;
      }
      if (message.reconnectToken) {
        const found = manager.findReconnectSlot(message.reconnectToken);
        if (found) {
          const token = found.handle.room.reconnect(found.slot);
          if (token) {
            attachToRoom(socket, found.handle.code);
            setState({ kind: "in-room", slot: found.slot, roomCode: found.handle.code, name: message.name });
            console.log(`[rejoin] ${safeName(message.name)} -> ${found.handle.code} slot=${found.slot}`);
            send(socket, buildWelcome(found.slot, found.handle, token));
            return;
          }
        }
      }
      const outcome = manager.tryJoin(message.name, message.room);
      if (outcome.outcome === "invalid-code") {
        rejectAndClose("invalid-room-code");
        return;
      }
      if (outcome.outcome === "queued") {
        queuedSockets.set(outcome.entry.id, socket);
        setState({ kind: "queued", queueId: outcome.entry.id });
        send(socket, { type: "queued", position: outcome.position });
        return;
      }
      attachToRoom(socket, outcome.handle.code);
      setState({ kind: "in-room", slot: outcome.player.slot, roomCode: outcome.handle.code, name: message.name });
      console.log(`[join] ${safeName(message.name)} -> ${outcome.handle.code} (${outcome.handle.room.playerCount()}/${MAX_ROOM_PLAYERS}) rooms=${manager.roomCount()}/${maxRooms} players=${manager.playerCount()}`);
      send(socket, buildWelcome(outcome.player.slot, outcome.handle, outcome.handle.room.playerToken(outcome.player.slot) ?? ""));
      broadcastToRoom(outcome.handle.code, { type: "player-joined", player: outcome.player }, socket);
      return;
    }

    if (state === null) {
      rejectAndClose("hello-required");
      return;
    }
    if (state.kind === "queued") {
      // Waiting players may keep sending input/ping until admitted — harmless, ignore.
      return;
    }

    const handle = manager.room(state.roomCode);
    if (!handle) {
      rejectAndClose("room-gone");
      return;
    }

    if (message.type === "input") {
      handle.room.setInput(state.slot, message.seq, {
        moveX: clampInputAxis(message.moveX),
        moveY: clampInputAxis(message.moveY),
        placeBomb: message.placeBomb,
        sprint: message.sprint,
      }, message.yaw);
      return;
    }

    if (message.type === "ready") {
      handle.room.markReady(state.slot);
      return;
    }

    if (message.type === "ping") {
      send(socket, { type: "pong", clientTime: message.clientTime, serverTime: Date.now() });
      return;
    }

    if (message.type === "perf-report") {
      const r = message.report;
      console.log(
        `[perf] ${safeName(state.name)} <- ${state.roomCode} fps=${r.fpsAvg.toFixed(1)} low1%=${r.fpsLow1.toFixed(1)} ` +
        `frame=${r.frameMsAvg.toFixed(1)}ms dc=${r.drawCalls} tris=${r.triangles} heap=${r.heapMb === null ? "n/a" : r.heapMb.toFixed(0) + "MB"} ` +
        `frames=${r.frames} ua=${r.userAgent.slice(0, 120)}`,
      );
    }
  });

  socket.on("close", () => {
    clearTimeout(helloTimer);
    connectionStates.delete(socket);
    if (state === null) return;
    if (state.kind === "queued") {
      manager.cancelQueued(state.queueId);
      queuedSockets.delete(state.queueId);
      console.log(`[queue] id=${state.queueId} left while waiting`);
      refreshQueuePositions();
      return;
    }
    const { slot, roomCode, name } = state;
    setState(null);
    detachFromRoom(socket, roomCode);
    const handle = manager.room(roomCode);
    if (handle?.room.markDisconnected(slot)) {
      console.log(`[disconnect] ${safeName(name)} <- ${roomCode} slot=${slot} held for reconnect`);
    }
  });
});

const HEARTBEAT_INTERVAL_MS = 30000;
const heartbeat = setInterval(() => {
  for (const socket of wss.clients) {
    if (!aliveSockets.has(socket)) {
      socket.terminate();
      continue;
    }
    aliveSockets.delete(socket);
    socket.ping();
  }
}, HEARTBEAT_INTERVAL_MS);

const roomEventBuffers = new Map<string, RoomEvent[]>();
let loopTick = 0;
const tickMillis = 1000 / DEATHMATCH_RULESET.tickRate;
const interval = setInterval(() => {
  loopTick += 1;
  const isSnapshotTick = loopTick % SNAPSHOT_INTERVAL_TICKS === 0;
  for (const handle of manager.allRooms()) {
    let buffer = roomEventBuffers.get(handle.code);
    if (!buffer) {
      buffer = [];
      roomEventBuffers.set(handle.code, buffer);
    }
    buffer.push(...handle.room.step());
    for (const slot of handle.room.drainExpiredSlots()) {
      console.log(`[expire] slot=${slot} <- ${handle.code} reconnect grace elapsed`);
      broadcastToRoom(handle.code, { type: "player-left", slot });
    }
    if (!isSnapshotTick) continue;
    if (handle.room.playerCount() === 0) {
      buffer.length = 0;
      continue;
    }
    broadcastToRoom(handle.code, {
      type: "snapshot",
      state: handle.room.snapshot(),
      events: buffer.slice(),
    });
    buffer.length = 0;
  }
  if (isSnapshotTick) {
    admitPlayers(manager.reapEmptyRooms());
    for (const code of roomEventBuffers.keys()) {
      if (!manager.room(code)) roomEventBuffers.delete(code);
    }
  }
}, tickMillis);

function shutdown(): void {
  clearInterval(heartbeat);
  clearInterval(interval);
  for (const socket of wss.clients) socket.close(1001, "server-shutdown");
  wss.close();
  httpServer.close();
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

chat = new ChatService();
httpServer.listen(port, host, () => {
  const address = httpServer.address();
  const display = typeof address === "object" && address ? `${address.address}:${address.port}` : `${host}:${port}`;
  console.log(`Deathmatch server listening at http://${display}/health and ws://${display}/ws (maxRooms=${maxRooms})`);
});
