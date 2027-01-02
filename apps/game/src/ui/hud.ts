import { CLASSIC_RULESET, type SimulationState } from "@bmbdm/game-core";

function formatTime(ticks: number): string {
  const seconds = Math.ceil(ticks / CLASSIC_RULESET.tickRate);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

export class Hud {
  private readonly stats: HTMLElement;
  private readonly objective: HTMLElement;
  private readonly message: HTMLElement;
  private readonly lockHint: HTMLElement;

  constructor(root: HTMLElement) {
    const hud = document.createElement("div");
    hud.className = "hud";
    this.stats = document.createElement("div");
    this.stats.className = "hud__stats";
    this.objective = document.createElement("div");
    this.objective.className = "hud__objective";
    this.message = document.createElement("div");
    this.message.className = "hud__message";
    this.lockHint = document.createElement("div");
    this.lockHint.className = "hud__lock-hint";
    this.lockHint.textContent = "Click to enter the service deck";
    hud.append(this.stats, this.objective, this.message, this.lockHint);
    root.append(hud);
  }

  update(state: SimulationState, pointerLocked: boolean): void {
    const enemies = state.enemies.filter((enemy) => enemy.alive).length;
    this.stats.textContent = [
      `TIME ${formatTime(state.timeRemainingTicks)}`,
      `BOMBS ${state.player.bombCapacity - state.bombs.filter((bomb) => bomb.kind !== "slime").length}/${state.player.bombCapacity}`,
      `BLAST ${state.player.blastRange}`,
      `SPEED ${state.player.speedTilesPerSecond.toFixed(1)}`,
      ...(state.player.bombKick ? ["KICK"] : []),
      `LIVES ${state.player.lives}`,
      `HOSTILES ${enemies}`,
    ].join("  ·  ");

    const bossAlive = state.enemies.some((enemy) => enemy.type === "broodmass" && enemy.alive);
    if (bossAlive) this.objective.textContent = "THE BROODMASS STIRS. Destroy it.";
    else if (!state.exit.revealed) this.objective.textContent = "Clear cargo blockages. Find the maintenance exit.";
    else if (!state.exit.unlocked) this.objective.textContent = "Exit located. Destroy all hostiles.";
    else this.objective.textContent = "Exit unlocked. Reach the maintenance hatch.";

    if (state.status === "victory") this.message.textContent = "SERVICE DECK CLEARED — PRESS R TO RESTART";
    else if (state.status === "defeat") this.message.textContent = "SIGNAL LOST — PRESS R TO RESTART";
    else this.message.textContent = "";
    this.lockHint.textContent = state.tick === 0
      ? "Click to enter the service deck"
      : "Paused — click to re-enter the service deck";
    this.lockHint.hidden = pointerLocked;
  }
}
