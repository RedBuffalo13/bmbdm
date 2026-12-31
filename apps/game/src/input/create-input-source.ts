import { GamepadInput } from "./gamepad-input.js";
import type { InputKind, InputSource } from "./input-source.js";
import { PointerLockInput } from "./pointer-lock-input.js";
import { TouchInput } from "./touch-input.js";

export function createInputSource(kind: InputKind, canvas: HTMLElement, host: HTMLElement): InputSource {
  if (kind === "gamepad") return new GamepadInput();
  if (kind === "touch") return new TouchInput(host);
  return new PointerLockInput(canvas);
}

export function detectDefaultInputKind(): InputKind {
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  if (coarse || "ontouchstart" in window) return "touch";
  return "keyboard";
}
