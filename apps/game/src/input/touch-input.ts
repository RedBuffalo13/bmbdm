import { rotateMovement, type InputFrame, type InputSource } from "./input-source.js";

const STICK_RADIUS_PX = 64;
const LOOK_SENSITIVITY = 0.0052;
const PITCH_LIMIT = 1.35;

interface StickState {
  touchId: number;
  baseX: number;
  baseY: number;
  forward: number;
  right: number;
  baseElement: HTMLElement;
  knobElement: HTMLElement;
}

/**
 * Dual-zone touch controls: left half of the screen is a floating virtual stick
 * for movement, right half drags the view, with explicit bomb/restart buttons.
 */
export class TouchInput implements InputSource {
  yaw = -Math.PI / 2;
  pitch = 0;
  readonly engaged = true;

  private bombQueued = false;
  private restartQueued = false;
  private stick: StickState | null = null;
  private lookTouchId: number | null = null;
  private lookLastX = 0;
  private lookLastY = 0;
  private readonly overlay: HTMLElement;
  private readonly disposers: (() => void)[] = [];

  constructor(host: HTMLElement) {
    this.overlay = document.createElement("div");
    this.overlay.className = "touch-controls";

    const bombButton = document.createElement("button");
    bombButton.type = "button";
    bombButton.className = "touch-controls__bomb";
    bombButton.textContent = "BOMB";
    const restartButton = document.createElement("button");
    restartButton.type = "button";
    restartButton.className = "touch-controls__restart";
    restartButton.textContent = "R";

    this.overlay.append(bombButton, restartButton);
    host.append(this.overlay);

    const listen = (target: HTMLElement | Document, type: string, handler: (event: TouchEvent) => void, options?: AddEventListenerOptions) => {
      target.addEventListener(type, handler as EventListener, options);
      this.disposers.push(() => target.removeEventListener(type, handler as EventListener, options));
    };

    listen(bombButton, "touchstart", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.bombQueued = true;
    }, { passive: false });
    listen(restartButton, "touchstart", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.restartQueued = true;
    }, { passive: false });

    listen(this.overlay, "touchstart", (event) => this.onTouchStart(event), { passive: false });
    listen(this.overlay, "touchmove", (event) => this.onTouchMove(event), { passive: false });
    listen(this.overlay, "touchend", (event) => this.onTouchEnd(event), { passive: false });
    listen(this.overlay, "touchcancel", (event) => this.onTouchEnd(event), { passive: false });
  }

  private onTouchStart(event: TouchEvent): void {
    event.preventDefault();
    for (const touch of Array.from(event.changedTouches)) {
      const isLeftHalf = touch.clientX < window.innerWidth * 0.45;
      if (isLeftHalf && !this.stick) {
        const baseElement = document.createElement("div");
        baseElement.className = "touch-controls__stick-base";
        baseElement.style.left = `${touch.clientX}px`;
        baseElement.style.top = `${touch.clientY}px`;
        const knobElement = document.createElement("div");
        knobElement.className = "touch-controls__stick-knob";
        baseElement.append(knobElement);
        this.overlay.append(baseElement);
        this.stick = {
          touchId: touch.identifier,
          baseX: touch.clientX,
          baseY: touch.clientY,
          forward: 0,
          right: 0,
          baseElement,
          knobElement,
        };
      } else if (!isLeftHalf && this.lookTouchId === null) {
        this.lookTouchId = touch.identifier;
        this.lookLastX = touch.clientX;
        this.lookLastY = touch.clientY;
      }
    }
  }

  private onTouchMove(event: TouchEvent): void {
    event.preventDefault();
    for (const touch of Array.from(event.changedTouches)) {
      if (this.stick && touch.identifier === this.stick.touchId) {
        let dx = touch.clientX - this.stick.baseX;
        let dy = touch.clientY - this.stick.baseY;
        const length = Math.hypot(dx, dy);
        if (length > STICK_RADIUS_PX) {
          dx = (dx / length) * STICK_RADIUS_PX;
          dy = (dy / length) * STICK_RADIUS_PX;
        }
        this.stick.right = dx / STICK_RADIUS_PX;
        this.stick.forward = -dy / STICK_RADIUS_PX;
        this.stick.knobElement.style.transform = `translate(${dx}px, ${dy}px)`;
      } else if (touch.identifier === this.lookTouchId) {
        this.yaw -= (touch.clientX - this.lookLastX) * LOOK_SENSITIVITY;
        this.pitch -= (touch.clientY - this.lookLastY) * LOOK_SENSITIVITY;
        this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch));
        this.lookLastX = touch.clientX;
        this.lookLastY = touch.clientY;
      }
    }
  }

  private onTouchEnd(event: TouchEvent): void {
    for (const touch of Array.from(event.changedTouches)) {
      if (this.stick && touch.identifier === this.stick.touchId) {
        this.stick.baseElement.remove();
        this.stick = null;
      }
      if (touch.identifier === this.lookTouchId) this.lookTouchId = null;
    }
  }

  consumeRestart(): boolean {
    const queued = this.restartQueued;
    this.restartQueued = false;
    return queued;
  }

  sampleMovement(): { moveX: number; moveY: number } {
    if (!this.stick) return { moveX: 0, moveY: 0 };
    return rotateMovement(this.yaw, this.stick.forward, this.stick.right);
  }

  sample(): InputFrame {
    const movement = this.sampleMovement();
    const stickMagnitude = this.stick ? Math.hypot(this.stick.forward, this.stick.right) : 0;
    const frame: InputFrame = { ...movement, placeBomb: this.bombQueued, sprint: stickMagnitude >= 0.92 };
    this.bombQueued = false;
    return frame;
  }

  destroy(): void {
    for (const dispose of this.disposers) dispose();
    this.overlay.remove();
  }
}
