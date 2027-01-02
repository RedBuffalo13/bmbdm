import type { EnemyType, Vec2 } from "@bmbdm/game-core";

export interface AudioWorldState {
  tick: number;
  running: boolean;
  bombs: readonly { id?: number; remainingTicks: number; sliding?: { dx: number; dy: number; progress: number } | null }[];
  enemies: readonly {
    id: number;
    type: EnemyType;
    position: Vec2;
    alive?: boolean;
  }[];
  listenerPosition: Vec2;
}

interface EnemyVoice {
  oscillator: OscillatorNode;
  gain: GainNode;
  pan: StereoPannerNode;
}

export class AudioDirector {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientStarted = false;
  private nextBombPulseTick = 0;
  private readonly enemyVoices = new Map<number, EnemyVoice>();

  constructor() {
    const unlock = (): void => {
      void this.unlock().catch(() => undefined);
    };
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
  }

  reset(): void {
    this.nextBombPulseTick = 0;
    this.clearEnemyVoices();
  }

  private readonly slidingBombs = new Set<number>();

  update(state: AudioWorldState, yaw: number): void {
    const context = this.readyContext();
    if (!context) return;
    const nowSliding = new Set<number>();
    for (const bomb of state.bombs) {
      if (bomb.id === undefined) continue;
      if (!bomb.sliding) continue;
      nowSliding.add(bomb.id);
      if (!this.slidingBombs.has(bomb.id)) this.pulse(150, 0.1, 0.14);
    }
    this.slidingBombs.clear();
    for (const id of nowSliding) this.slidingBombs.add(id);
    this.updateEnemyVoices(state, yaw);
    if (!state.running || state.bombs.length === 0) {
      if (state.bombs.length === 0) this.nextBombPulseTick = 0;
      return;
    }

    const soonestFuse = Math.min(...state.bombs.map((bomb) => bomb.remainingTicks));
    const interval = Math.max(4, Math.ceil(soonestFuse / 5));
    if (this.nextBombPulseTick < state.tick) this.nextBombPulseTick = state.tick;
    if (state.tick < this.nextBombPulseTick) return;

    const urgency = 1 - Math.min(1, soonestFuse / 75);
    this.pulse(620 + urgency * 420, 0.032 + urgency * 0.028, 0.045);
    this.nextBombPulseTick = state.tick + interval;
  }

  handleEvents(events: readonly { type: string }[]): void {
    const context = this.readyContext();
    if (!context) return;
    for (const event of events) {
      if (event.type === "bomb-placed") this.pulse(520, 0.07, 0.06);
      else if (event.type === "explosion-started") this.explosion();
      else if (event.type === "powerup-collected") this.powerup();
      else if (event.type === "exit-unlocked") this.exitUnlocked();
      else if (event.type === "exit-locked") this.pulse(180, 0.07, 0.18);
      else if (event.type === "player-killed") this.playerKilled();
      else if (event.type === "player-respawned") this.pulse(660, 0.045, 0.1);
      else if (event.type === "frag-awarded") this.pulse(880, 0.055, 0.11);
      else if (event.type === "monster-killed") this.pulse(150, 0.07, 0.16);
      else if (event.type === "monster-hit") this.pulse(210, 0.09, 0.12);
      else if (event.type === "slime-bomb-dropped") this.pulse(95, 0.08, 0.14);
      else if (event.type === "boss-spawned") this.bossAwakens();
      else if (event.type === "victory" || event.type === "round-finished") this.victory();
    }
  }

  private async unlock(): Promise<void> {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.42;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === "suspended") await this.context.resume();
    this.startAmbient();
  }

  private readyContext(): AudioContext | null {
    if (!this.context || !this.master || this.context.state !== "running") return null;
    return this.context;
  }

  private updateEnemyVoices(state: AudioWorldState, yaw: number): void {
    const context = this.readyContext();
    if (!context || !this.master) return;
    const audible = new Set<number>();
    const right = { x: Math.cos(yaw), y: -Math.sin(yaw) };

    for (const enemy of state.enemies) {
      if (enemy.alive === false || !state.running) continue;
      const dx = enemy.position.x - state.listenerPosition.x;
      const dy = enemy.position.y - state.listenerPosition.y;
      const distance = Math.hypot(dx, dy);
      const audibleDistance = enemy.type === "crawler" ? 8 : 6.5;
      if (distance >= audibleDistance) continue;

      audible.add(enemy.id);
      let voice = this.enemyVoices.get(enemy.id);
      if (!voice) {
        const oscillator = context.createOscillator();
        oscillator.type = enemy.type === "crawler" ? "triangle" : "sawtooth";
        oscillator.frequency.value = enemy.type === "crawler" ? 118 : 57;
        const gain = context.createGain();
        gain.gain.value = 0;
        const pan = context.createStereoPanner();
        oscillator.connect(gain);
        gain.connect(pan);
        pan.connect(this.master);
        oscillator.start();
        voice = { oscillator, gain, pan };
        this.enemyVoices.set(enemy.id, voice);
      }

      const closeness = 1 - distance / audibleDistance;
      const volume = closeness * closeness * (enemy.type === "crawler" ? 0.042 : 0.052);
      const localRight = distance > 0.001 ? (dx * right.x + dy * right.y) / distance : 0;
      voice.gain.gain.setTargetAtTime(volume, context.currentTime, 0.09);
      voice.pan.pan.setTargetAtTime(Math.max(-0.82, Math.min(0.82, localRight)), context.currentTime, 0.06);
    }

    for (const [id, voice] of this.enemyVoices) {
      if (audible.has(id)) continue;
      voice.gain.gain.setTargetAtTime(0, context.currentTime, 0.05);
      this.releaseEnemyVoice(id);
    }
  }

  private clearEnemyVoices(): void {
    for (const id of [...this.enemyVoices.keys()]) this.disposeEnemyVoice(id);
  }

  private releaseEnemyVoice(id: number): void {
    const voice = this.enemyVoices.get(id);
    const context = this.context;
    if (!voice || !context) return;
    this.enemyVoices.delete(id);
    voice.gain.gain.setTargetAtTime(0, context.currentTime, 0.04);
    voice.oscillator.onended = () => {
      voice.oscillator.disconnect();
      voice.gain.disconnect();
      voice.pan.disconnect();
    };
    voice.oscillator.stop(context.currentTime + 0.16);
  }

  private disposeEnemyVoice(id: number): void {
    const voice = this.enemyVoices.get(id);
    if (!voice) return;
    this.enemyVoices.delete(id);
    voice.oscillator.onended = null;
    voice.oscillator.stop();
    voice.oscillator.disconnect();
    voice.gain.disconnect();
    voice.pan.disconnect();
  }

  private startAmbient(): void {
    const context = this.readyContext();
    if (!context || !this.master || this.ambientStarted) return;
    this.ambientStarted = true;

    const hum = context.createOscillator();
    hum.type = "sine";
    hum.frequency.value = 43;
    const humGain = context.createGain();
    humGain.gain.value = 0.035;
    hum.connect(humGain);
    humGain.connect(this.master);
    hum.start();

    const noise = this.noiseSource(2);
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 160;
    const noiseGain = context.createGain();
    noiseGain.gain.value = 0.018;
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.master);
    noise.start();
  }

  private pulse(frequency: number, volume: number, duration: number): void {
    const context = this.readyContext();
    if (!context || !this.master) return;
    const oscillator = context.createOscillator();
    oscillator.type = "square";
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    const now = context.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.01);
  }

  private explosion(): void {
    const context = this.readyContext();
    if (!context || !this.master) return;
    const noise = this.noiseSource(0.55);
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    const now = context.currentTime;
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.5);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(now);
    noise.stop(now + 0.56);
  }

  private powerup(): void {
    this.pulse(740, 0.055, 0.08);
    window.setTimeout(() => this.pulse(990, 0.045, 0.09), 65);
  }

  private exitUnlocked(): void {
    this.pulse(392, 0.055, 0.12);
    window.setTimeout(() => this.pulse(588, 0.055, 0.16), 130);
  }

  private playerKilled(): void {
    this.pulse(110, 0.12, 0.35);
  }

  private bossAwakens(): void {
    this.pulse(98, 0.14, 0.28);
    window.setTimeout(() => this.pulse(73, 0.14, 0.32), 180);
    window.setTimeout(() => this.pulse(55, 0.16, 0.45), 380);
  }

  private victory(): void {
    this.pulse(523, 0.06, 0.13);
    window.setTimeout(() => this.pulse(784, 0.06, 0.22), 150);
  }

  private noiseSource(durationSeconds: number): AudioBufferSourceNode {
    const context = this.context;
    if (!context) throw new Error("audio context is not initialized");
    const frameCount = Math.max(1, Math.floor(context.sampleRate * durationSeconds));
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < frameCount; index += 1) samples[index] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = durationSeconds > 1;
    return source;
  }
}
