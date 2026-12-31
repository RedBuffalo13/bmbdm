export interface InputFrame {
  moveX: number;
  moveY: number;
  placeBomb: boolean;
  sprint: boolean;
}

export type InputKind = "keyboard" | "gamepad" | "touch";

/**
 * A control source driving the first-person suit. `engaged` mirrors the
 * pointer-lock gate for keyboard/mouse; gamepad and touch are always engaged
 * once selected. `update` runs once per rendered frame for rate-based sources.
 */
export interface InputSource {
  yaw: number;
  pitch: number;
  readonly engaged: boolean;
  sampleMovement(): { moveX: number; moveY: number };
  sample(): InputFrame;
  consumeRestart(): boolean;
  update?(elapsedSeconds: number): void;
  destroy?(): void;
}

export function rotateMovement(yaw: number, forward: number, right: number): { moveX: number; moveY: number } {
  const forwardX = -Math.sin(yaw);
  const forwardY = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightY = -Math.sin(yaw);
  return {
    moveX: forwardX * forward + rightX * right,
    moveY: forwardY * forward + rightY * right,
  };
}
