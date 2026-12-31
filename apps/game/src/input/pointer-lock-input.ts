import { rotateMovement, type InputFrame, type InputSource } from "./input-source.js";

export type { InputFrame } from "./input-source.js";

const KEY_MOVE_SCALE: Record<string, { forward?: number; right?: number }> = {
  KeyW: { forward: 1 },
  KeyS: { forward: -1 },
  KeyD: { right: 1 },
  KeyA: { right: -1 },
};

export class PointerLockInput implements InputSource {
  yaw = -Math.PI / 2;
  pitch = 0;
  private readonly keys = new Set<string>();
  private bombQueued = false;
  private restartQueued = false;
  private readonly element: HTMLElement;

  get engaged(): boolean {
    return document.pointerLockElement === this.element;
  }

  constructor(element: HTMLElement) {
    this.element = element;
    element.addEventListener("click", () => {
      if (document.pointerLockElement !== element) element.requestPointerLock();
    });
    document.addEventListener("mousemove", (event) => {
      if (document.pointerLockElement !== element) return;
      this.yaw -= event.movementX * 0.0022;
      this.pitch -= event.movementY * 0.0022;
      this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch));
    });
    document.addEventListener("mousedown", (event) => {
      if (document.pointerLockElement === element && event.button === 0) this.bombQueued = true;
    });
    document.addEventListener("keydown", (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.code === "Space") {
        if (!event.repeat) this.bombQueued = true;
        event.preventDefault();
      }
      if (event.code === "KeyR" && !event.repeat) this.restartQueued = true;
      this.keys.add(event.code);
    });
    document.addEventListener("keyup", (event) => {
      this.keys.delete(event.code);
    });
  }

  consumeRestart(): boolean {
    const queued = this.restartQueued;
    this.restartQueued = false;
    return queued;
  }

  sampleMovement(): { moveX: number; moveY: number } {
    let forward = 0;
    let right = 0;
    for (const key of this.keys) {
      const binding = KEY_MOVE_SCALE[key];
      forward += binding?.forward ?? 0;
      right += binding?.right ?? 0;
    }

    return rotateMovement(this.yaw, forward, right);
  }

  sample(): InputFrame {
    const movement = this.sampleMovement();
    const frame: InputFrame = {
      ...movement,
      placeBomb: this.bombQueued,
      sprint: this.keys.has("ShiftLeft") || this.keys.has("ShiftRight"),
    };
    this.bombQueued = false;
    return frame;
  }
}
