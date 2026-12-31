import {
  CHAT_PROTOCOL_VERSION,
  parseChatServerMessage,
  serializeChatClientMessage,
  type ChatMessage,
  type ChatScope,
} from "@bmbdm/net-protocol";

export type ChatConnectionStatus = "connecting" | "online" | "offline";

export interface ChatSocketCallbacks {
  onMessage?: (scope: ChatScope, message: ChatMessage) => void;
  onHistory?: (scope: ChatScope, messages: ChatMessage[]) => void;
  onStatus?: (status: ChatConnectionStatus) => void;
}

const RECONNECT_BASE_MS = 1000;
const RECONNECT_CAP_MS = 8000;

export class ChatSocket {
  private socket: WebSocket | null = null;
  private url: string | null = null;
  private name = "Runner";
  private scope: ChatScope = "general";
  private room = "";
  private reconnectDelay = RECONNECT_BASE_MS;
  private reconnectTimer: number | null = null;
  private disposed = false;
  private status: ChatConnectionStatus = "offline";

  constructor(private readonly callbacks: ChatSocketCallbacks) {}

  connect(url: string, name: string): void {
    this.url = url;
    this.name = name || "Runner";
    this.disposed = false;
    this.openSocket();
  }

  updateName(name: string): void {
    this.name = name || "Runner";
  }

  setScope(scope: ChatScope, room = ""): void {
    if (this.scope === scope && this.room === room) return;
    this.scope = scope;
    this.room = room;
    const payload: Parameters<typeof serializeChatClientMessage>[0] = { type: "subscribe", scope };
    if (room) payload.room = room;
    this.sendPayload(payload);
  }

  send(text: string): void {
    this.sendPayload({ type: "message", text });
  }

  dispose(): void {
    this.disposed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.socket?.close();
    this.socket = null;
    this.setStatus("offline");
  }

  private sendPayload(payload: Parameters<typeof serializeChatClientMessage>[0]): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(serializeChatClientMessage(payload));
    }
  }

  private openSocket(): void {
    if (this.disposed || !this.url) return;
    if (this.socket) {
      this.socket.onclose = null;
      this.socket.close();
      this.socket = null;
    }
    this.setStatus("connecting");
    const socket = new WebSocket(this.url);
    this.socket = socket;

    socket.onopen = () => {
      this.reconnectDelay = RECONNECT_BASE_MS;
      socket.send(
        serializeChatClientMessage({
          type: "hello",
          protocolVersion: CHAT_PROTOCOL_VERSION,
          name: this.name,
        }),
      );
      const subscribe: Parameters<typeof serializeChatClientMessage>[0] = { type: "subscribe", scope: this.scope };
      if (this.room) subscribe.room = this.room;
      socket.send(serializeChatClientMessage(subscribe));
    };
    socket.onmessage = (event) => {
      const parsed = parseChatServerMessage(typeof event.data === "string" ? event.data : "");
      if (!parsed) return;
      if (parsed.type === "welcome") {
        this.setStatus("online");
        return;
      }
      if (parsed.type === "history") {
        this.callbacks.onHistory?.(parsed.scope, parsed.messages);
        return;
      }
      if (parsed.type === "message") {
        this.callbacks.onMessage?.(parsed.scope, parsed.message);
      }
    };
    socket.onclose = () => {
      if (this.socket === socket) this.socket = null;
      if (this.disposed) return;
      this.setStatus("offline");
      this.scheduleReconnect();
    };
    socket.onerror = () => {
      socket.close();
    };
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, this.reconnectDelay);
    this.reconnectDelay = Math.min(RECONNECT_CAP_MS, this.reconnectDelay * 2);
  }

  private setStatus(status: ChatConnectionStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.callbacks.onStatus?.(status);
  }
}
