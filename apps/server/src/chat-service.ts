import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import {
  CHAT_HISTORY_LIMIT,
  CHAT_PROTOCOL_VERSION,
  parseChatClientMessage,
  sanitizeChatName,
  sanitizeChatRoom,
  sanitizeChatText,
  serializeChatServerMessage,
  type ChatMessage,
  type ChatScope,
} from "@bmbdm/net-protocol";
import { WebSocket, WebSocketServer, type RawData } from "ws";

const RATE_LIMIT_WINDOW_MS = 4000;
const RATE_LIMIT_MAX_MESSAGES = 5;
const MAX_CHAT_PAYLOAD_BYTES = 2048;
const MAX_ROOM_CHANNELS = 512;

interface ChatConnection {
  socket: WebSocket;
  name: string;
  channel: string;
  scope: ChatScope;
  room: string;
  greeted: boolean;
  sentAtWindowStart: number;
  sentInWindow: number;
}

function rawText(data: RawData): string {
  if (typeof data === "string") return data;
  if (Buffer.isBuffer(data)) return data.toString("utf8");
  if (Array.isArray(data)) return Buffer.concat(data).toString("utf8");
  return Buffer.from(data).toString("utf8");
}

function channelKey(scope: ChatScope, room: string): string {
  return scope === "room" ? `room:${room}` : "general";
}

export class ChatService {
  private readonly wss: WebSocketServer;
  private readonly connections = new Set<ChatConnection>();
  private readonly history = new Map<string, ChatMessage[]>();
  private nextMessageId = 1;

  constructor() {
    this.wss = new WebSocketServer({
      noServer: true,
      maxPayload: MAX_CHAT_PAYLOAD_BYTES,
      perMessageDeflate: true,
    });
    this.wss.on("connection", (socket) => this.handleConnection(socket));
  }

  handleUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer): void {
    this.wss.handleUpgrade(request, socket, head, (upgraded) => {
      this.wss.emit("connection", upgraded, request);
    });
  }

  connectionCount(): number {
    return this.connections.size;
  }

  private channelHistory(channel: string): ChatMessage[] {
    return this.history.get(channel) ?? [];
  }

  private handleConnection(socket: WebSocket): void {
    const connection: ChatConnection = {
      socket,
      name: "",
      channel: "general",
      scope: "general",
      room: "",
      greeted: false,
      sentAtWindowStart: 0,
      sentInWindow: 0,
    };
    socket.on("message", (data: RawData) => this.handleMessage(connection, rawText(data)));
    socket.on("close", () => this.connections.delete(connection));
    socket.on("error", () => this.connections.delete(connection));
  }

  private send(connection: ChatConnection, message: Parameters<typeof serializeChatServerMessage>[0]): void {
    if (connection.socket.readyState === WebSocket.OPEN) {
      connection.socket.send(serializeChatServerMessage(message));
    }
  }

  private reject(connection: ChatConnection, reason: string): void {
    this.send(connection, { type: "reject", reason });
    connection.socket.close();
    this.connections.delete(connection);
  }

  private handleMessage(connection: ChatConnection, raw: string): void {
    const message = parseChatClientMessage(raw);
    if (!message) {
      this.reject(connection, "malformed-message");
      return;
    }

    if (message.type === "hello") {
      const name = sanitizeChatName(message.name);
      if (message.protocolVersion !== CHAT_PROTOCOL_VERSION) {
        this.reject(connection, "protocol-mismatch");
        return;
      }
      if (!name) {
        this.reject(connection, "invalid-name");
        return;
      }
      connection.name = name;
      connection.greeted = true;
      this.connections.add(connection);
      this.send(connection, { type: "welcome", protocolVersion: CHAT_PROTOCOL_VERSION });
      this.pushHistory(connection);
      return;
    }

    if (!connection.greeted) {
      this.reject(connection, "hello-required");
      return;
    }

    if (message.type === "subscribe") {
      const room = message.scope === "room" ? sanitizeChatRoom(message.room ?? "") : "";
      if (message.scope === "room" && !room) {
        this.send(connection, { type: "reject", reason: "room-code-required" });
        return;
      }
      connection.scope = message.scope;
      connection.room = room;
      connection.channel = channelKey(message.scope, room);
      this.pushHistory(connection);
      return;
    }

    const text = sanitizeChatText(message.text);
    if (!text) return;
    if (!this.consumeRateAllowance(connection)) return;

    const entry: ChatMessage = {
      id: this.nextMessageId++,
      from: connection.name,
      text,
      at: Date.now(),
    };
    const channel = connection.channel;
    let log = this.history.get(channel);
    if (!log) {
      if (this.history.size >= MAX_ROOM_CHANNELS) {
        // Evict the coldest channel rather than growing history without bound.
        const oldest = this.history.keys().next();
        if (!oldest.done) this.history.delete(oldest.value);
      }
      log = [];
      this.history.set(channel, log);
    }
    log.push(entry);
    if (log.length > CHAT_HISTORY_LIMIT) log.splice(0, log.length - CHAT_HISTORY_LIMIT);

    const serialized = serializeChatServerMessage(
      connection.scope === "room"
        ? { type: "message", scope: connection.scope, room: connection.room, message: entry }
        : { type: "message", scope: connection.scope, message: entry },
    );
    for (const peer of this.connections) {
      if (peer.channel !== channel) continue;
      if (peer.socket.readyState === WebSocket.OPEN) peer.socket.send(serialized);
    }
  }

  private pushHistory(connection: ChatConnection): void {
    this.send(
      connection,
      connection.scope === "room"
        ? { type: "history", scope: connection.scope, room: connection.room, messages: this.channelHistory(connection.channel) }
        : { type: "history", scope: connection.scope, messages: this.channelHistory(connection.channel) },
    );
  }

  private consumeRateAllowance(connection: ChatConnection): boolean {
    const now = Date.now();
    if (now - connection.sentAtWindowStart > RATE_LIMIT_WINDOW_MS) {
      connection.sentAtWindowStart = now;
      connection.sentInWindow = 0;
    }
    connection.sentInWindow += 1;
    return connection.sentInWindow <= RATE_LIMIT_MAX_MESSAGES;
  }
}
