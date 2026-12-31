import {
  NET_PROTOCOL_VERSION,
  parseServerMessage,
  serializeClientMessage,
  type DeathmatchSnapshotState,
  type RoomEvent,
  type RosterEntry,
  type ServerMessage,
} from "@bmbdm/net-protocol";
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

export class DeathmatchSocket {
  private socket: WebSocket | null = null;
  private inputSeq = 0;
  private terminalState: DeathmatchConnectionState | null = null;

  constructor(
    private readonly url: string,
    private readonly playerName: string,
    private readonly handlers: DeathmatchSocketHandlers,
    private readonly roomCode?: string,
  ) {}

  connect(): void {
    this.handlers.onConnectionState("connecting");
    const socket = new WebSocket(this.url);
    this.socket = socket;

    socket.addEventListener("open", () => {
      this.send({
        type: "hello",
        protocolVersion: NET_PROTOCOL_VERSION,
        name: this.playerName,
        ...(this.roomCode ? { room: this.roomCode } : {}),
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
      if (this.terminalState) {
        this.handlers.onConnectionState(this.terminalState);
        return;
      }
      this.handlers.onConnectionState("disconnected");
    });

    socket.addEventListener("error", () => {
      if (!this.terminalState) this.handlers.onConnectionState("error", "websocket-error");
    });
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

  close(): void {
    this.socket?.close();
    this.socket = null;
  }

  private send(message: Parameters<typeof serializeClientMessage>[0]): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(serializeClientMessage(message));
    }
  }

  private handleMessage(message: ServerMessage): void {
    if (message.type === "welcome") {
      this.terminalState = null;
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
