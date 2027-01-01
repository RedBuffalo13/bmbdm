import type { DeathmatchSnapshotState, RosterEntry, SuitAccent } from "@bmbdm/net-protocol";

export type DeathmatchHudConnectionState =
  | "connecting"
  | "connected"
  | "rejected"
  | "disconnected"
  | "error";

export interface DeathmatchHudParams {
  state: DeathmatchSnapshotState | null;
  localSlot: number | null;
  roster: readonly RosterEntry[];
  tickRate: number;
  connectionState: DeathmatchHudConnectionState;
  connectionDetail?: string | undefined;
  pointerLocked: boolean;
  pingMs: number | null;
}

function formatTime(ticks: number, tickRate: number): string {
  const seconds = Math.ceil(ticks / tickRate);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

export class DeathmatchHud {
  private readonly stats: HTMLElement;
  private readonly objective: HTMLElement;
  private readonly message: HTMLElement;
  private readonly lockHint: HTMLElement;
  private readonly connection: HTMLElement;
  private roomCode = "";
  private readonly scoreRows: {
    row: HTMLElement;
    name: HTMLElement;
    score: HTMLElement;
  }[] = [];

  constructor(root: HTMLElement) {
    const hud = document.createElement("div");
    hud.className = "hud";
    this.stats = document.createElement("div");
    this.stats.className = "hud__stats";
    this.objective = document.createElement("div");
    this.objective.className = "hud__objective";
    this.refreshObjective();
    this.message = document.createElement("div");
    this.message.className = "hud__message";
    this.lockHint = document.createElement("div");
    this.lockHint.className = "hud__lock-hint";
    this.connection = document.createElement("div");
    this.connection.className = "hud__connection";

    const scoreboard = document.createElement("div");
    scoreboard.className = "hud__scoreboard";
    for (let slot = 0; slot < 4; slot += 1) {
      const row = document.createElement("div");
      const name = document.createElement("span");
      const score = document.createElement("span");
      row.append(name, score);
      row.hidden = true;
      scoreboard.append(row);
      this.scoreRows.push({ row, name, score });
    }

    hud.append(this.stats, this.objective, scoreboard, this.message, this.lockHint, this.connection);
    root.append(hud);
  }

  setRoomCode(code: string): void {
    this.roomCode = code;
    this.refreshObjective();
  }

  private refreshObjective(): void {
    this.objective.textContent = `Deathmatch — most player-kill frags wins. Monsters respawn.${this.roomCode ? ` · ROOM ${this.roomCode}` : ""}`;
  }

  update(params: DeathmatchHudParams): void {
    this.updateStats(params);
    this.updateScoreboard(params);
    this.updateMessage(params);
    this.updateConnection(params);

    this.lockHint.textContent = params.state
      ? "Click to re-enter the reactor arena"
      : "Click to enter the reactor arena";
    this.lockHint.hidden = params.pointerLocked || params.connectionState !== "connected";
  }

  private updateStats(params: DeathmatchHudParams): void {
    const state = params.state;
    const local = state?.players.find((player) => player.slot === params.localSlot);
    if (!state || !local) {
      this.stats.textContent = "WAITING FOR ARENA STATE";
      return;
    }

    const ownedBombs = state.bombs.filter((bomb) => bomb.ownerSlot === local.slot).length;
    const hostiles = state.enemies.filter((enemy) => enemy.alive).length;
    const parts = [
      `TIME ${formatTime(state.timeRemainingTicks, params.tickRate)}`,
      `FRAGS ${local.frags}`,
      `DEATHS ${local.deaths}`,
      `BOMBS ${local.bombCapacity - ownedBombs}/${local.bombCapacity}`,
      `BLAST ${local.blastRange}`,
      `SPEED ${local.speedTilesPerSecond.toFixed(1)}`,
      ...(local.bombKick ? ["KICK"] : []),
      `HOSTILES ${hostiles}`,
    ];
    if (params.pingMs !== null) parts.push(`PING ${Math.round(params.pingMs)}ms`);
    this.stats.textContent = parts.join("  ·  ");
  }

  private updateScoreboard(params: DeathmatchHudParams): void {
    for (let slot = 0; slot < this.scoreRows.length; slot += 1) {
      const row = this.scoreRows[slot];
      const rosterEntry = params.roster.find((candidate) => candidate.slot === slot);
      if (!row || !rosterEntry) {
        if (row) row.row.hidden = true;
        continue;
      }
      const player = params.state?.players.find((candidate) => candidate.slot === slot);
      row.row.hidden = false;
      row.row.className = `hud__score-row hud__score-row--${rosterEntry.accent}`;
      if (slot === params.localSlot) row.row.classList.add("hud__score-row--local");
      const disconnected = player !== undefined && player.connected === false;
      row.row.classList.toggle("hud__score-row--offline", disconnected);
      row.name.textContent = disconnected ? `${rosterEntry.name} (offline)` : rosterEntry.name;
      row.score.textContent = `${player?.frags ?? 0} / ${player?.deaths ?? 0}`;
    }
  }

  private updateMessage(params: DeathmatchHudParams): void {
    const state = params.state;
    if (!state) {
      this.message.textContent = "";
      return;
    }

    if ((state.status === "finished" || state.status === "waiting-ready") && state.result) {
      let headline: string;
      if (state.result.draw) {
        headline = `ROUND DRAW — ${state.result.highestFrags} FRAGS`;
      } else {
        const winners = state.result.winnerSlots
          .map((slot) => params.roster.find((entry) => entry.slot === slot)?.name ?? `Player ${slot + 1}`)
          .join(", ");
        headline = `${winners} WINS`;
      }
      if (state.status === "waiting-ready") {
        const connected = state.players.filter((player) => player.connected).length;
        const ready = state.readySlots.length;
        const localReady = params.localSlot !== null && state.readySlots.includes(params.localSlot);
        const prompt = localReady ? "WAITING FOR OTHERS" : "PRESS ENTER WHEN READY";
        this.message.textContent = `${headline} — ${prompt} · READY ${ready}/${connected}`;
      } else {
        this.message.textContent = `${headline} — NEXT ROUND SOON`;
      }
      return;
    }

    const local = state.players.find((player) => player.slot === params.localSlot);
    if (local && !local.alive) {
      const seconds = Math.ceil((local.respawnTicksRemaining / params.tickRate) * 10) / 10;
      this.message.textContent = `SUIT DESTROYED — RESPAWN IN ${seconds.toFixed(1)}`;
      return;
    }
    this.message.textContent = "";
  }

  private updateConnection(params: DeathmatchHudParams): void {
    if (params.connectionState === "connected") {
      this.connection.hidden = true;
      return;
    }
    this.connection.hidden = false;
    const suffix = params.connectionDetail ? ` — ${params.connectionDetail}` : "";
    const label: Record<DeathmatchHudConnectionState, string> = {
      connecting: "CONNECTING TO ARENA SERVER",
      connected: "CONNECTED",
      rejected: "CONNECTION REJECTED",
      disconnected: "CONNECTION LOST",
      error: "CONNECTION ERROR",
    };
    const text = params.connectionState === "connecting" && params.connectionDetail === "reconnecting"
      ? "RECONNECTING TO ARENA SERVER"
      : `${label[params.connectionState]}${suffix}`;
    this.connection.textContent = text;
  }
}

export function accentColor(accent: SuitAccent): number {
  if (accent === "orange") return 0xff7a24;
  if (accent === "violet") return 0xa765ff;
  if (accent === "lime") return 0x8cff3d;
  return 0x35e6ff;
}
