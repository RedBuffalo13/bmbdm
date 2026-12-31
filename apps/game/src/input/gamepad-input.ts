import { rotateMovement, type InputFrame, type InputSource } from "./input-source.js";

const DEADZONE = 0.18;
const LOOK_RATE_RADIANS_PER_SECOND = 2.6;
const PITCH_LIMIT = 1.35;

function applyDeadzone(value: number): number {
  if (Math.abs(value) < DEADZONE) return 0;
  const sign = Math.sign(value);
  return sign * ((Math.abs(value) - DEADZONE) / (1 - DEADZONE));
}

function firstGamepad(): Gamepad | null {
  for (const gamepad of navigator.getGamepads()) {
    if (gamepad?.connected) return gamepad;
  }
  return null;
}

/** Standard-mapping gamepad: left stick moves, right stick looks, A/RT bombs, Start restarts. */
export class GamepadInput implements InputSource {
  yaw = -Math.PI / 2;
  pitch = 0;
  private bombQueued = false;
  private restartQueued = false;
  private bombHeld = false;
  private restartHeld = false;

  get engaged(): boolean {
    return firstGamepad() !== null;
  }

  update(elapsedSeconds: number): void {
    const gamepad = firstGamepad();
    if (!gamepad) return;
    const lookX = applyDeadzone(gamepad.axes[2] ?? 0);
    const lookY = applyDeadzone(gamepad.axes[3] ?? 0);
    this.yaw -= lookX * LOOK_RATE_RADIANS_PER_SECOND * elapsedSeconds;
    this.pitch -= lookY * LOOK_RATE_RADIANS_PER_SECOND * elapsedSeconds;
    this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch));

    const bombPressed = (gamepad.buttons[0]?.pressed ?? false) || (gamepad.buttons[7]?.pressed ?? false);
    if (bombPressed && !this.bombHeld) this.bombQueued = true;
    this.bombHeld = bombPressed;

    const restartPressed = gamepad.buttons[9]?.pressed ?? false;
    if (restartPressed && !this.restartHeld) this.restartQueued = true;
    this.restartHeld = restartPressed;
  }

  consumeRestart(): boolean {
    const queued = this.restartQueued;
    this.restartQueued = false;
    return queued;
  }

  sampleMovement(): { moveX: number; moveY: number } {
    const gamepad = firstGamepad();
    if (!gamepad) return { moveX: 0, moveY: 0 };
    const right = applyDeadzone(gamepad.axes[0] ?? 0);
    const forward = -applyDeadzone(gamepad.axes[1] ?? 0);
    return rotateMovement(this.yaw, forward, right);
  }

  sample(): InputFrame {
    const movement = this.sampleMovement();
    const gamepad = firstGamepad();
    const sprint = (gamepad?.buttons[10]?.pressed ?? false) || (gamepad?.buttons[4]?.pressed ?? false);
    const frame: InputFrame = { ...movement, placeBomb: this.bombQueued, sprint };
    this.bombQueued = false;
    return frame;
  }
}
