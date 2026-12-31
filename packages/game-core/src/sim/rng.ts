export function nextRngState(state: number): number {
  return (Math.imul(state, 1664525) + 1013904223) >>> 0;
}

export function rngUnit(state: number): number {
  return state / 0x100000000;
}
