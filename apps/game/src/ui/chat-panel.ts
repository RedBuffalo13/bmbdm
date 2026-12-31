import { CHAT_MAX_MESSAGE_LENGTH, type ChatMessage, type ChatScope } from "@bmbdm/net-protocol";
import type { ChatConnectionStatus } from "../net/chat-socket.js";

const UNREAD_CAP = 99;

function formatTime(at: number): string {
  const date = new Date(at);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export class ChatPanel {
  private readonly root: HTMLElement;
  private readonly header: HTMLButtonElement;
  private readonly badge: HTMLElement;
  private readonly messagesEl: HTMLElement;
  private readonly input: HTMLInputElement;
  private readonly statusEl: HTMLElement;
  private collapsed = true;
  private unread = 0;
  private currentScope: ChatScope = "general";
  private roomCode = "";

  onSend?: (text: string) => void;
  onInputFocusChange?: (focused: boolean) => void;

  constructor() {
    this.root = document.createElement("div");
    this.root.className = "chat-panel chat-panel--collapsed";

    this.header = document.createElement("button");
    this.header.type = "button";
    this.header.className = "chat-panel__header";

    const title = document.createElement("span");
    title.className = "chat-panel__title";
    title.textContent = "CHAT";
    this.statusEl = document.createElement("span");
    this.statusEl.className = "chat-panel__status";
    this.badge = document.createElement("span");
    this.badge.className = "chat-panel__badge";
    this.badge.hidden = true;
    this.header.append(title, this.statusEl, this.badge);
    this.header.addEventListener("click", () => this.toggle());

    const body = document.createElement("div");
    body.className = "chat-panel__body";
    this.messagesEl = document.createElement("div");
    this.messagesEl.className = "chat-panel__messages";

    const form = document.createElement("form");
    form.className = "chat-panel__form";
    this.input = document.createElement("input");
    this.input.className = "chat-panel__input";
    this.input.maxLength = CHAT_MAX_MESSAGE_LENGTH;
    this.input.placeholder = "message…";
    this.input.spellcheck = false;
    this.input.autocomplete = "off";
    const sendButton = document.createElement("button");
    sendButton.type = "submit";
    sendButton.className = "chat-panel__send";
    sendButton.textContent = "›";
    form.append(this.input, sendButton);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = this.input.value.trim();
      if (!text) {
        this.input.blur();
        return;
      }
      this.onSend?.(text);
      this.input.value = "";
      this.input.blur();
    });

    this.input.addEventListener("focus", () => this.onInputFocusChange?.(true));
    this.input.addEventListener("blur", () => this.onInputFocusChange?.(false));
    this.input.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        this.input.value = "";
        this.input.blur();
      }
      event.stopPropagation();
    });

    body.append(this.messagesEl, form);
    this.root.append(this.header, body);
    document.body.append(this.root);
    this.refreshStatus("offline");
  }

  get scope(): ChatScope {
    return this.currentScope;
  }

  setScope(scope: ChatScope, room = ""): void {
    this.currentScope = scope;
    this.roomCode = room;
    this.root.dataset.scope = scope;
    this.refreshHeader();
  }

  setStatus(status: ChatConnectionStatus): void {
    this.refreshStatus(status);
  }

  replaceMessages(messages: ChatMessage[]): void {
    this.messagesEl.textContent = "";
    for (const message of messages) this.appendMessage(message, false);
    this.scrollToEnd();
  }

  appendMessage(message: ChatMessage, countUnread = true): void {
    const row = document.createElement("div");
    row.className = "chat-panel__message";
    const time = document.createElement("span");
    time.className = "chat-panel__time";
    time.textContent = formatTime(message.at);
    const from = document.createElement("span");
    from.className = "chat-panel__from";
    from.textContent = message.from;
    const text = document.createElement("span");
    text.className = "chat-panel__text";
    text.textContent = message.text;
    row.append(time, from, text);
    this.messagesEl.append(row);
    this.scrollToEnd();
    if (countUnread && this.collapsed) {
      this.unread = Math.min(UNREAD_CAP, this.unread + 1);
      this.refreshHeader();
    }
  }

  focusInput(): void {
    if (this.collapsed) this.toggle();
    this.input.focus();
  }

  get inputFocused(): boolean {
    return document.activeElement === this.input;
  }

  dispose(): void {
    this.root.remove();
  }

  private toggle(): void {
    this.collapsed = !this.collapsed;
    this.root.classList.toggle("chat-panel--collapsed", this.collapsed);
    if (!this.collapsed) {
      this.unread = 0;
      this.refreshHeader();
      this.scrollToEnd();
    }
  }

  private refreshHeader(): void {
    this.badge.hidden = this.unread === 0;
    this.badge.textContent = this.unread >= UNREAD_CAP ? `${UNREAD_CAP}+` : String(this.unread);
    const scopeLabel = this.scope === "room" ? `ARENA${this.roomCode ? " " + this.roomCode : ""}` : "LOBBY";
    const title = this.header.querySelector(".chat-panel__title");
    if (title) title.textContent = `CHAT · ${scopeLabel}`;
  }

  private refreshStatus(status: ChatConnectionStatus): void {
    this.statusEl.textContent = status === "online" ? "●" : status === "connecting" ? "◌" : "○";
    this.statusEl.className = `chat-panel__status chat-panel__status--${status}`;
    this.refreshHeader();
  }

  private scrollToEnd(): void {
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
  }
}
