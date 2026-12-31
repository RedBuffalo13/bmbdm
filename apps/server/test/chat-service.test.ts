import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CHAT_PROTOCOL_VERSION,
  serializeChatClientMessage,
  type ChatServerMessage,
} from "@bmbdm/net-protocol";
import WebSocket from "ws";
import { ChatService } from "../src/chat-service.js";

let server: Server;
let port: number;

function chatUrl(): string {
  return `ws://127.0.0.1:${port}/chat`;
}

interface TestClient {
  socket: WebSocket;
  received: ChatServerMessage[];
  waitFor: (predicate: (m: ChatServerMessage) => boolean, timeoutMs?: number) => Promise<ChatServerMessage>;
}

async function connectClient(name: string, scope: "general" | "room" = "general", room = "TEST"): Promise<TestClient> {
  const received: ChatServerMessage[] = [];
  const socket = new WebSocket(chatUrl());
  const waiters: Array<{ predicate: (m: ChatServerMessage) => boolean; resolve: (m: ChatServerMessage) => void }> = [];
  socket.on("message", (data) => {
    const parsed = JSON.parse(data.toString()) as ChatServerMessage;
    received.push(parsed);
    for (let i = waiters.length - 1; i >= 0; i--) {
      const waiter = waiters[i]!;
      if (waiter.predicate(parsed)) {
        waiters.splice(i, 1);
        waiter.resolve(parsed);
      }
    }
  });
  const waitFor = (predicate: (m: ChatServerMessage) => boolean, timeoutMs = 2000) =>
    new Promise<ChatServerMessage>((resolve, reject) => {
      const existing = received.find(predicate);
      if (existing) {
        resolve(existing);
        return;
      }
      const timer = setTimeout(() => reject(new Error("timed out waiting for chat message")), timeoutMs);
      waiters.push({
        predicate,
        resolve: (m) => {
          clearTimeout(timer);
          resolve(m);
        },
      });
    });
  await new Promise<void>((resolve, reject) => {
    socket.once("open", () => resolve());
    socket.once("error", reject);
  });
  socket.send(serializeChatClientMessage({ type: "hello", protocolVersion: CHAT_PROTOCOL_VERSION, name }));
  const subscribe: Parameters<typeof serializeChatClientMessage>[0] = { type: "subscribe", scope };
  if (scope === "room") subscribe.room = room;
  socket.send(serializeChatClientMessage(subscribe));
  return { socket, received, waitFor };
}

const settle = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));

beforeAll(async () => {
  server = createServer();
  const chatService = new ChatService();
  server.on("upgrade", (request, socket, head) => {
    chatService.handleUpgrade(request, socket, head);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("ChatService", () => {
  it("answers hello+subscribe with welcome and history", async () => {
    const client = await connectClient("SoloTester");
    const welcome = await client.waitFor((m) => m.type === "welcome");
    expect(welcome.type).toBe("welcome");
    const history = await client.waitFor((m) => m.type === "history");
    expect(history.type).toBe("history");
    if (history.type === "history") expect(history.scope).toBe("general");
    client.socket.close();
  });

  it("broadcasts messages only inside the sender scope", async () => {
    const general = await connectClient("LobbyPlayer", "general");
    const room = await connectClient("ArenaPlayer", "room");
    await general.waitFor((m) => m.type === "welcome");
    await room.waitFor((m) => m.type === "welcome");

    general.socket.send(serializeChatClientMessage({ type: "message", text: "hello lobby" }));
    const echo = await general.waitFor((m) => m.type === "message" && m.message.text === "hello lobby");
    if (echo.type === "message") {
      expect(echo.message.from).toBe("LobbyPlayer");
      expect(echo.scope).toBe("general");
    }
    await settle();
    expect(room.received.some((m) => m.type === "message")).toBe(false);

    room.socket.send(serializeChatClientMessage({ type: "message", text: "arena only" }));
    await room.waitFor((m) => m.type === "message" && m.message.text === "arena only");
    await settle();
    expect(general.received.filter((m) => m.type === "message").map((m) => m.type === "message" && m.message.text)).not.toContain("arena only");
    general.socket.close();
    room.socket.close();
  });

  it("serves scope-specific history after resubscribing", async () => {
    const client = await connectClient("Switcher", "general");
    await client.waitFor((m) => m.type === "welcome");
    client.socket.send(serializeChatClientMessage({ type: "message", text: "general memo" }));
    await client.waitFor((m) => m.type === "message" && m.message.text === "general memo");

    client.socket.send(serializeChatClientMessage({ type: "subscribe", scope: "room", room: "TEST" }));
    const history = await client.waitFor((m) => m.type === "history" && m.scope === "room");
    if (history.type === "history") {
      expect(history.messages.every((m) => m.text !== "general memo")).toBe(true);
    }
    client.socket.close();
  });

  it("isolates different room channels from each other", async () => {
    const cats = await connectClient("CatsPlayer", "room", "CATS");
    const dogs = await connectClient("DogsPlayer", "room", "DOGS");
    await cats.waitFor((m) => m.type === "welcome");
    await dogs.waitFor((m) => m.type === "welcome");

    cats.socket.send(serializeChatClientMessage({ type: "message", text: "cats only" }));
    const echo = await cats.waitFor((m) => m.type === "message" && m.message.text === "cats only");
    if (echo.type === "message") expect(echo.room).toBe("CATS");
    await settle();
    expect(dogs.received.some((m) => m.type === "message")).toBe(false);

    // history served per-room on subscribe
    const lateCats = await connectClient("LateCats", "room", "CATS");
    const history = await lateCats.waitFor((m) => m.type === "history" && m.scope === "room");
    if (history.type === "history") {
      expect(history.messages.some((msg) => msg.text === "cats only")).toBe(true);
    }
    cats.socket.close();
    dogs.socket.close();
    lateCats.socket.close();
  });

  it("drops whitespace-only messages", async () => {
    const client = await connectClient("Spammer");
    await client.waitFor((m) => m.type === "welcome");
    const before = client.received.filter((m) => m.type === "message").length;
    client.socket.send(serializeChatClientMessage({ type: "message", text: "   " }));
    await settle();
    expect(client.received.filter((m) => m.type === "message").length).toBe(before);
    client.socket.close();
  });

  it("rate-limits bursts beyond the allowance", async () => {
    const client = await connectClient("Burst");
    await client.waitFor((m) => m.type === "welcome");
    for (let i = 0; i < 10; i++) {
      client.socket.send(serializeChatClientMessage({ type: "message", text: `burst-${i}` }));
    }
    await settle(500);
    const seen = client.received.filter((m) => m.type === "message" && m.message.text.startsWith("burst-"));
    expect(seen.length).toBeLessThanOrEqual(5);
    expect(seen.length).toBeGreaterThanOrEqual(4);
    client.socket.close();
  });

  it("disconnects malformed payloads", async () => {
    const socket = new WebSocket(chatUrl());
    await new Promise<void>((resolve) => socket.once("open", () => resolve()));
    socket.send("not json at all");
    await new Promise<void>((resolve) => socket.once("close", () => resolve()));
  });

  it("sanitizes names and caps message length", async () => {
    const client = await connectClient("  Evil\nName  ");
    await client.waitFor((m) => m.type === "welcome");
    client.socket.send(serializeChatClientMessage({ type: "message", text: "x".repeat(500) }));
    const message = await client.waitFor((m) => m.type === "message");
    if (message.type === "message") {
      expect(message.message.text.length).toBeLessThanOrEqual(240);
      expect(message.message.from.includes("\n")).toBe(false);
    }
    client.socket.close();
  });
});
