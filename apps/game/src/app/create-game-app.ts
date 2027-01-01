import { MAX_PLAYER_NAME_LENGTH, MAX_ROOM_CODE_LENGTH } from "@bmbdm/net-protocol";
import { detectDefaultInputKind } from "../input/create-input-source.js";
import type { InputKind } from "../input/input-source.js";
import { ChatSocket } from "../net/chat-socket.js";
import { ChatPanel } from "../ui/chat-panel.js";

type SoloModeFactory = typeof import("./solo-mode.js").createSoloMode;
type DeathmatchModeFactory = typeof import("./deathmatch-mode.js").createDeathmatchMode;

let soloModePromise: Promise<SoloModeFactory> | null = null;
function loadSoloMode(): Promise<SoloModeFactory> {
  soloModePromise ??= import("./solo-mode.js").then(
    (module) => module.createSoloMode,
    (error: unknown) => {
      soloModePromise = null;
      throw error;
    },
  );
  return soloModePromise;
}

let deathmatchModePromise: Promise<DeathmatchModeFactory> | null = null;
function loadDeathmatchMode(): Promise<DeathmatchModeFactory> {
  deathmatchModePromise ??= import("./deathmatch-mode.js").then(
    (module) => module.createDeathmatchMode,
    (error: unknown) => {
      deathmatchModePromise = null;
      throw error;
    },
  );
  return deathmatchModePromise;
}

function defaultServerUrl(): string {
  const host = window.location.hostname || "localhost";
  if (import.meta.env.DEV) return `ws://${host}:2567/ws`;
  const protocol = window.location.protocol === "https:" ? "wss" : "ws";
  const port = window.location.port ? `:${window.location.port}` : "";
  return `${protocol}://${host}${port}/ws`;
}

function deriveChatUrl(serverUrl: string): string {
  try {
    const url = new URL(serverUrl);
    url.pathname = "/chat";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return serverUrl.replace(/\/ws$/, "/chat");
  }
}

function validWebSocketUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "ws:" || url.protocol === "wss:") && url.pathname.length > 0;
  } catch {
    return false;
  }
}

export function createGameApp(root: HTMLElement): void {
  const params = new URLSearchParams(window.location.search);
  const menu = document.createElement("div");
  menu.className = "menu";

  const panel = document.createElement("div");
  panel.className = "menu__panel";

  const eyebrow = document.createElement("div");
  eyebrow.className = "menu__eyebrow";
  eyebrow.textContent = "REACTOR SERVICE ACCESS // BUILD 0.1";

  const title = document.createElement("h1");
  title.textContent = "MELTDOWN";

  const description = document.createElement("p");
  description.className = "menu__description";
  description.textContent =
    "First-person horror Bomberman in a molten reactor complex. Solo sweep or four-suit deathmatch with respawning hostiles.";

  const controlsLabel = document.createElement("div");
  controlsLabel.className = "menu__controls-label";
  controlsLabel.textContent = "CONTROLS";
  const controlsRow = document.createElement("div");
  controlsRow.className = "menu__controls";
  const storedKind = window.localStorage.getItem("bmbdm-input-kind");
  const initialKind: InputKind =
    storedKind === "keyboard" || storedKind === "gamepad" || storedKind === "touch"
      ? storedKind
      : detectDefaultInputKind();
  const inputChoices: { kind: InputKind; label: string }[] = [
    { kind: "keyboard", label: "KEYBOARD + MOUSE" },
    { kind: "gamepad", label: "GAMEPAD" },
    { kind: "touch", label: "TOUCH" },
  ];
  for (const choice of inputChoices) {
    const optionLabel = document.createElement("label");
    optionLabel.className = "menu__controls-option";
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "input-kind";
    radio.value = choice.kind;
    radio.checked = choice.kind === initialKind;
    const text = document.createElement("span");
    text.textContent = choice.label;
    optionLabel.append(radio, text);
    controlsRow.append(optionLabel);
  }
  const controlsHint = document.createElement("div");
  controlsHint.className = "menu__controls-hint";
  const INPUT_HINTS: Record<InputKind, string> = {
    keyboard: "WASD move · SHIFT sprint · SPACE / CLICK bomb · R restart",
    gamepad: "LEFT STICK move · LB / L3 sprint · A / RT bomb · START restart",
    touch: "LEFT zone stick move · push stick to edge to sprint · BOMB button",
  };

  function selectedInputKind(): InputKind {
    const checked = controlsRow.querySelector<HTMLInputElement>("input:checked");
    const value = checked?.value;
    return value === "gamepad" || value === "touch" ? value : "keyboard";
  }

  function refreshControlsHint(): void {
    controlsHint.textContent = INPUT_HINTS[selectedInputKind()];
  }
  controlsRow.addEventListener("change", refreshControlsHint);
  refreshControlsHint();

  const soloButton = document.createElement("button");
  soloButton.type = "button";
  soloButton.className = "menu__button menu__button--secondary";
  soloButton.textContent = "SOLO SERVICE DECK";

  const divider = document.createElement("div");
  divider.className = "menu__divider";
  divider.textContent = "MULTIPLAYER DEATHMATCH · 1–4 PLAYERS";

  const form = document.createElement("form");
  form.className = "menu__form";

  const serverLabel = document.createElement("label");
  serverLabel.textContent = "ARENA SERVER";
  const serverInput = document.createElement("input");
  serverInput.value = params.get("server") ?? defaultServerUrl();
  serverInput.spellcheck = false;
  serverInput.autocomplete = "off";
  serverLabel.append(serverInput);

  const nameLabel = document.createElement("label");
  nameLabel.textContent = "CALLSIGN";
  const nameInput = document.createElement("input");
  nameInput.value = params.get("name") ?? `Runner ${Math.floor(Math.random() * 90 + 10)}`;
  nameInput.maxLength = MAX_PLAYER_NAME_LENGTH;
  nameInput.spellcheck = false;
  nameInput.autocomplete = "off";
  nameLabel.append(nameInput);

  const roomLabel = document.createElement("label");
  roomLabel.textContent = "ROOM CODE (optional)";
  const roomInput = document.createElement("input");
  roomInput.value = params.get("room") ?? "";
  roomInput.maxLength = MAX_ROOM_CODE_LENGTH;
  roomInput.spellcheck = false;
  roomInput.autocomplete = "off";
  roomInput.placeholder = "friends code";
  roomLabel.append(roomInput);

  const deathmatchButton = document.createElement("button");
  deathmatchButton.type = "submit";
  deathmatchButton.className = "menu__button menu__button--primary";
  deathmatchButton.textContent = "ENTER DEATHMATCH ARENA";

  const error = document.createElement("div");
  error.className = "menu__error";
  error.hidden = true;

  form.append(serverLabel, nameLabel, roomLabel, deathmatchButton, error);
  panel.append(eyebrow, title, description, controlsLabel, controlsRow, controlsHint, soloButton, divider, form);
  menu.append(panel);
  root.append(menu);

  void loadSoloMode().catch(() => undefined);
  void loadDeathmatchMode().catch(() => undefined);

  const chatPanel = new ChatPanel();
  const chatSocket = new ChatSocket({
    onMessage: (scope, message) => {
      if (scope === chatPanel.scope) chatPanel.appendMessage(message);
    },
    onHistory: (scope, messages) => {
      if (scope === chatPanel.scope) chatPanel.replaceMessages(messages);
    },
    onStatus: (status) => chatPanel.setStatus(status),
  });
  chatPanel.onSend = (text) => chatSocket.send(text);
  chatPanel.onInputFocusChange = (focused) => {
    if (focused) document.exitPointerLock();
  };
  chatPanel.setScope("general");

  function connectChat(): void {
    chatSocket.connect(deriveChatUrl(serverInput.value.trim()), nameInput.value.trim() || "Runner");
  }
  connectChat();
  nameInput.addEventListener("change", () => {
    chatSocket.updateName(nameInput.value.trim() || "Runner");
  });
  serverInput.addEventListener("change", connectChat);

  document.addEventListener("keydown", (event) => {
    if (event.code !== "KeyT" && event.code !== "Enter") return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (event.repeat) return;
    event.preventDefault();
    chatPanel.focusInput();
  });

  soloButton.addEventListener("click", () => {
    const inputKind = selectedInputKind();
    window.localStorage.setItem("bmbdm-input-kind", inputKind);
    soloButton.disabled = true;
    void loadSoloMode().then(
      (createSoloMode) => {
        menu.remove();
        createSoloMode(root, { inputKind });
      },
      () => {
        soloButton.disabled = false;
      },
    );
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const serverUrl = serverInput.value.trim();
    const playerName = nameInput.value.trim() || "Runner";
    if (!validWebSocketUrl(serverUrl)) {
      error.textContent = "Server must be a valid ws:// or wss:// URL.";
      error.hidden = false;
      return;
    }
    const inputKind = selectedInputKind();
    window.localStorage.setItem("bmbdm-input-kind", inputKind);
    deathmatchButton.disabled = true;
    void loadDeathmatchMode().then(
      (createDeathmatchMode) => {
        menu.remove();
        chatPanel.setScope("room");
        createDeathmatchMode(root, {
          serverUrl,
          playerName,
          inputKind,
          ...(roomInput.value.trim() ? { roomCode: roomInput.value.trim() } : {}),
          onRoomJoined: (code) => {
            chatPanel.setScope("room", code);
            chatSocket.setScope("room", code);
          },
        });
      },
      () => {
        deathmatchButton.disabled = false;
      },
    );
  });

  const queryInput = params.get("input");
  const directKind: InputKind =
    queryInput === "keyboard" || queryInput === "gamepad" || queryInput === "touch"
      ? queryInput
      : initialKind;
  if (params.get("mode") === "solo") {
    void loadSoloMode().then((createSoloMode) => {
      menu.remove();
      createSoloMode(root, { inputKind: directKind });
    });
  } else if (params.get("mode") === "deathmatch") {
    const serverUrl = serverInput.value.trim();
    if (validWebSocketUrl(serverUrl)) {
      void loadDeathmatchMode().then((createDeathmatchMode) => {
        menu.remove();
        chatPanel.setScope("room");
        createDeathmatchMode(root, {
          serverUrl,
          playerName: nameInput.value.trim() || "Runner",
          inputKind: directKind,
          ...(roomInput.value.trim() ? { roomCode: roomInput.value.trim() } : {}),
          onRoomJoined: (code) => {
            chatPanel.setScope("room", code);
            chatSocket.setScope("room", code);
          },
        });
      });
    }
  }
}
