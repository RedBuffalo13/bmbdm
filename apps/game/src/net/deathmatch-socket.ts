import {
  NET_PROTOCOL_VERSION,
  parseServerMessage,
  serializeClientMessage,
  type DeathmatchSnapshotState,
  type RoomEvent,
  type RosterEntry,
  type ServerMessage,
} from "@bmbdm/net-protocol";
import type { PerfReport } from "@bmbdm/net-protocol";
import type { InputFrame } from "../input/pointer-lock-input.js";

export type DeathmatchConnectionState =
  | "connecting"
  | "connected"
  | "rejected"
  | "disconnected"
  | "error";

export interface DeathmatchSocketHandlers {
  onWelcome(message: Extract<ServerMessage, { type: "welcome" }>): void;
  onQueued(position: number): void;
  onSnapshot(state: DeathmatchSnapshotState, events: RoomEvent[]): void;
  onPlayerJoined(player: RosterEntry): void;
  onPlayerLeft(slot: number): void;
  onPong(clientTime: number, serverTime: number): void;
  onConnectionState(state: DeathmatchConnectionState, detail?: string): void;
}

const RECONNECT_STORAGE_KEY = "bmbdm:reconnect";
const RECONNECT_BUDGET_MS = 90000;

interface StoredReconnect {
  room: string;
  token: string;
}

function readStoredReconnect(): StoredReconnect | null {
  try {
    const raw = localStorage.getItem(RECONNECT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredReconnect>;
    if (typeof parsed.room !== "string" || typeof parsed.token !== "string") return null;
    return { room: parsed.room, token: parsed.token };
  } catch {
    return null;
  }
}

function writeStoredReconnect(entry: StoredReconnect): void {
  try {
    localStorage.setItem(RECONNECT_STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // storage unavailable — reconnect degrades to a fresh join
  }
}

export function clearStoredReconnect(): void {
  try {
    localStorage.removeItem(RECONNECT_STORAGE_KEY);
  } catch {
    // storage unavailable
  }
}

export class DeathmatchSocket {
  private socket: WebSocket | null = null;
  private inputSeq = 0;
  private terminalState: DeathmatchConnectionState | null = null;
  private manuallyClosed = false;
  private reconnectAttempt = 0;
  private reconnectStartedAt = 0;
  private reconnectTimer: number | null = null;
  private room: string | null;
  private token: string | null;

  constructor(
    private readonly url: string,
    private readonly playerName: string,
    private readonly handlers: DeathmatchSocketHandlers,
    private readonly roomCode?: string,
  ) {
    const stored = readStoredReconnect();
    this.room = roomCode ?? stored?.room ?? null;
    this.token = stored && stored.room === this.room ? stored.token : null;
  }

  connect(): void {
    this.reconnectStartedAt = 0;
    this.openSocket();
  }

  private openSocket(): void {
    this.handlers.onConnectionState("connecting", this.reconnectAttempt > 0 ? "reconnecting" : undefined);
    const socket = new WebSocket(this.url);
    this.socket = socket;

    socket.addEventListener("open", () => {
      this.send({
        type: "hello",
        protocolVersion: NET_PROTOCOL_VERSION,
        name: this.playerName,
        ...(this.room ? { room: this.room } : {}),
        ...(this.token ? { reconnectToken: this.token } : {}),
      });
    });

    socket.addEventListener("message", (event) => {
      if (typeof event.data !== "string") {
        this.fail("binary-server-message");
        return;
      }
      const message = parseServerMessage(event.data);
      if (!message) {
        this.fail("malformed-server-message");
        return;
      }
      this.handleMessage(message);
    });

    socket.addEventListener("close", () => {
      if (this.socket !== socket) return;
      this.socket = null;
      if (this.manuallyClosed) return;
      if (this.terminalState) {
        this.handlers.onConnectionState(this.terminalState);
        return;
      }
      this.scheduleReconnect();
    });

    socket.addEventListener("error", () => {
      // the close event follows and drives the reconnect decision
    });
  }

  private scheduleReconnect(): void {
    const now = performance.now();
    if (this.reconnectStartedAt === 0) this.reconnectStartedAt = now;
    if (now - this.reconnectStartedAt >= RECONNECT_BUDGET_MS) {
      this.handlers.onConnectionState("disconnected");
      return;
    }
    const delay = Math.min(1000 * 2 ** this.reconnectAttempt, 8000);
    this.reconnectAttempt += 1;
    this.handlers.onConnectionState("connecting", "reconnecting");
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manuallyClosed) this.openSocket();
    }, delay);
  }

  sendInput(input: InputFrame, yaw: number): void {
    this.inputSeq += 1;
    this.send({
      type: "input",
      seq: this.inputSeq,
      moveX: input.moveX,
      moveY: input.moveY,
      placeBomb: input.placeBomb,
      sprint: input.sprint,
      yaw,
    });
  }

  sendPing(clientTime: number): void {
    this.send({ type: "ping", clientTime });
  }

  sendPerfReport(report: PerfReport): void {
    this.send({ type: "perf-report", report });
  }

  close(): void {
    this.manuallyClosed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const socket = this.socket;
    this.socket = null;
    socket?.close();
  }

  sendReady(): void {
    this.send({ type: "ready" });
  }

  private send(message: Parameters<typeof serializeClientMessage>[0]): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(serializeClientMessage(message));
    }
  }

  private handleMessage(message: ServerMessage): void {
    if (message.type === "welcome") {
      this.terminalState = null;
      this.reconnectAttempt = 0;
      this.reconnectStartedAt = 0;
      this.room = message.room;
      this.token = message.reconnectToken || null;
      if (this.token) writeStoredReconnect({ room: message.room, token: this.token });
      this.handlers.onConnectionState("connected");
      this.handlers.onWelcome(message);
      return;
    }
    if (message.type === "queued") {
      this.handlers.onQueued(message.position);
      return;
    }
    if (message.type === "reject") {
      this.terminalState = "rejected";
      this.handlers.onConnectionState("rejected", message.reason);
      return;
    }
    if (message.type === "snapshot") {
      this.handlers.onSnapshot(message.state, message.events);
      return;
    }
    if (message.type === "player-joined") {
      this.handlers.onPlayerJoined(message.player);
      return;
    }
    if (message.type === "player-left") {
      this.handlers.onPlayerLeft(message.slot);
      return;
    }
    this.handlers.onPong(message.clientTime, message.serverTime);
  }

  private fail(reason: string): void {
    this.terminalState = "error";
    this.handlers.onConnectionState("error", reason);
    this.socket?.close();
  }
}
