import { MAX_PLAYER_NAME_LENGTH, MAX_ROOM_CODE_LENGTH } from "./types.js";

export const CHAT_PROTOCOL_VERSION = 2;
export const CHAT_MAX_MESSAGE_LENGTH = 240;
export const CHAT_HISTORY_LIMIT = 50;

export type ChatScope = "general" | "room";

export interface ChatMessage {
  id: number;
  from: string;
  text: string;
  at: number;
}

export type ChatClientMessage =
  | { type: "hello"; protocolVersion: number; name: string }
  | { type: "subscribe"; scope: ChatScope; room?: string }
  | { type: "message"; text: string };

export type ChatServerMessage =
  | { type: "welcome"; protocolVersion: number }
  | { type: "history"; scope: ChatScope; room?: string; messages: ChatMessage[] }
  | { type: "message"; scope: ChatScope; room?: string; message: ChatMessage }
  | { type: "reject"; reason: string };

const SCOPES = new Set(["general", "room"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function sanitizeChatName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f]/g, "")
    .trim()
    .slice(0, MAX_PLAYER_NAME_LENGTH);
}

export function sanitizeChatText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, CHAT_MAX_MESSAGE_LENGTH);
}

/** Normalizes a room discriminator: uppercase alphanumerics only. Empty when nothing valid remains. */
export function sanitizeChatRoom(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, MAX_ROOM_CODE_LENGTH);
}

function chatMessageShape(value: unknown): value is ChatMessage {
  return (
    isRecord(value) &&
    Number.isSafeInteger(value.id) &&
    typeof value.from === "string" &&
    typeof value.text === "string" &&
    typeof value.at === "number" &&
    Number.isFinite(value.at)
  );
}

function roomField(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === "string" && value.length <= MAX_ROOM_CODE_LENGTH + 8);
}

export function parseChatClientMessage(raw: string): ChatClientMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || typeof value.type !== "string") return null;
  if (value.type === "hello") {
    if (typeof value.protocolVersion !== "number" || !Number.isSafeInteger(value.protocolVersion) || typeof value.name !== "string") return null;
    return { type: "hello", protocolVersion: value.protocolVersion, name: value.name };
  }
  if (value.type === "subscribe") {
    if (typeof value.scope !== "string" || !SCOPES.has(value.scope)) return null;
    if (!roomField(value.room)) return null;
    const subscribe: ChatClientMessage = { type: "subscribe", scope: value.scope as ChatScope };
    if (typeof value.room === "string") subscribe.room = value.room;
    return subscribe;
  }
  if (value.type === "message") {
    if (typeof value.text !== "string") return null;
    return { type: "message", text: value.text };
  }
  return null;
}

export function parseChatServerMessage(raw: string): ChatServerMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || typeof value.type !== "string") return null;
  if (value.type === "welcome") {
    if (typeof value.protocolVersion !== "number" || !Number.isSafeInteger(value.protocolVersion)) return null;
    return { type: "welcome", protocolVersion: value.protocolVersion };
  }
  if (value.type === "history") {
    if (typeof value.scope !== "string" || !SCOPES.has(value.scope)) return null;
    if (!roomField(value.room)) return null;
    if (!Array.isArray(value.messages) || value.messages.length > CHAT_HISTORY_LIMIT) return null;
    if (!value.messages.every(chatMessageShape)) return null;
    const history: ChatServerMessage = { type: "history", scope: value.scope as ChatScope, messages: value.messages };
    if (typeof value.room === "string") history.room = value.room;
    return history;
  }
  if (value.type === "message") {
    if (typeof value.scope !== "string" || !SCOPES.has(value.scope)) return null;
    if (!roomField(value.room)) return null;
    if (!chatMessageShape(value.message)) return null;
    const message: ChatServerMessage = { type: "message", scope: value.scope as ChatScope, message: value.message };
    if (typeof value.room === "string") message.room = value.room;
    return message;
  }
  if (value.type === "reject") {
    if (typeof value.reason !== "string") return null;
    return { type: "reject", reason: value.reason };
  }
  return null;
}

export function serializeChatServerMessage(message: ChatServerMessage): string {
  return JSON.stringify(message);
}

export function serializeChatClientMessage(message: ChatClientMessage): string {
  return JSON.stringify(message);
}
