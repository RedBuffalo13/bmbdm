import type { RosterEntry } from "@bmbdm/net-protocol";
import { MAX_ROOM_PLAYERS, MAX_ROOM_CODE_LENGTH } from "@bmbdm/net-protocol";
import { DeathmatchRoom } from "./deathmatch-room.js";

const GENERATED_CODE_LENGTH = 4;
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function normalizeRoomCode(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, MAX_ROOM_CODE_LENGTH);
}

export interface RoomHandle {
  code: string;
  room: DeathmatchRoom;
  createdAt: number;
  /** Coded rooms are joinable by code only; auto-matchmaking never fills them. */
  coded: boolean;
}

export interface QueueEntry {
  id: number;
  name: string;
  roomCode: string | null;
  enqueuedAt: number;
}

export type JoinOutcome =
  | { outcome: "joined"; handle: RoomHandle; player: RosterEntry }
  | { outcome: "queued"; entry: QueueEntry; position: number }
  | { outcome: "invalid-code" };

export interface Admission {
  entry: QueueEntry;
  handle: RoomHandle;
  player: RosterEntry;
}

/**
 * Owns the lifecycle of deathmatch rooms: on-demand creation, coded or automatic
 * matchmaking, capacity enforcement and the FIFO waiting queue.
 */
/** Names come from clients; strip control characters so log lines cannot be forged. */
export function safeName(name: string): string {
  return name.replace(/[^\x20-\x7e]/g, "?").slice(0, 24) || "?";
}

export class RoomManager {
  private readonly rooms = new Map<string, RoomHandle>();
  private readonly queue: QueueEntry[] = [];
  private nextQueueId = 1;

  constructor(
    private readonly maxRooms: number,
    private readonly createRoom: () => DeathmatchRoom = () => new DeathmatchRoom(),
    private readonly log: (line: string) => void = () => {},
  ) {}

  roomCount(): number {
    return this.rooms.size;
  }

  playerCount(): number {
    let total = 0;
    for (const handle of this.rooms.values()) total += handle.room.playerCount();
    return total;
  }

  queueLength(): number {
    return this.queue.length;
  }

  queuePosition(id: number): number {
    return this.queue.findIndex((entry) => entry.id === id) + 1;
  }

  room(code: string): RoomHandle | null {
    return this.rooms.get(code) ?? null;
  }

  allRooms(): IterableIterator<RoomHandle> {
    return this.rooms.values();
  }

  tryJoin(rawName: string, rawRoomCode?: string): JoinOutcome {
    const requestedCode = normalizeRoomCode(rawRoomCode);
    if (rawRoomCode && requestedCode.length < 2) return { outcome: "invalid-code" };

    if (requestedCode) {
      const existing = this.rooms.get(requestedCode);
      if (existing) {
        return this.joinRoom(existing, rawName, requestedCode);
      }
      const created = this.createRoomWithCode(requestedCode, true);
      if (created) return this.joinRoom(created, rawName, requestedCode);
      return this.enqueue(rawName, requestedCode);
    }

    const target = this.bestAutoRoom();
    if (target) return this.joinRoom(target, rawName, null);
    const created = this.createRoomWithCode(this.generateCode(), false);
    if (created) return this.joinRoom(created, rawName, null);
    return this.enqueue(rawName, null);
  }

  leave(code: string, slot: number): Admission[] {
    const handle = this.rooms.get(code);
    if (!handle) return [];
    handle.room.removePlayer(slot);
    if (handle.room.playerCount() === 0) {
      this.rooms.delete(code);
      this.log(`[room] ${code} destroyed (rooms=${this.rooms.size}/${this.maxRooms})`);
    }
    return this.drainQueue();
  }

  /** Locates a disconnected slot held for a reconnect token across all rooms. */
  findReconnectSlot(token: string): { handle: RoomHandle; slot: number } | null {
    for (const handle of this.rooms.values()) {
      const slot = handle.room.disconnectedSlotForToken(token);
      if (slot !== null) return { handle, slot };
    }
    return null;
  }

  /** Destroys rooms whose last held slot expired. Returns queue admissions. */
  reapEmptyRooms(): Admission[] {
    let destroyed = false;
    for (const handle of [...this.rooms.values()]) {
      if (handle.room.playerCount() !== 0) continue;
      this.rooms.delete(handle.code);
      destroyed = true;
      this.log(`[room] ${handle.code} destroyed (rooms=${this.rooms.size}/${this.maxRooms})`);
    }
    return destroyed ? this.drainQueue() : [];
  }

  cancelQueued(id: number): boolean {
    const index = this.queue.findIndex((entry) => entry.id === id);
    if (index < 0) return false;
    this.queue.splice(index, 1);
    return true;
  }

  /** Admits waiting players while capacity allows. Returns the admissions in order. */
  drainQueue(): Admission[] {
    const admissions: Admission[] = [];
    for (;;) {
      const index = this.queue.findIndex((entry) => this.canPlace(entry));
      if (index < 0) break;
      const entry = this.queue[index]!;
      this.queue.splice(index, 1);
      const handle = this.placementFor(entry);
      if (!handle) break;
      const player = handle.room.addPlayer(entry.name);
      if (!player) break;
      const waitedMs = Date.now() - entry.enqueuedAt;
      this.log(`[queue] ${safeName(entry.name)} admitted -> ${handle.code} after ${Math.round(waitedMs / 1000)}s`);
      admissions.push({ entry, handle, player });
    }
    return admissions;
  }

  private canPlace(entry: QueueEntry): boolean {
    if (entry.roomCode) {
      const existing = this.rooms.get(entry.roomCode);
      if (existing) return existing.room.playerCount() < MAX_ROOM_PLAYERS;
      return this.rooms.size < this.maxRooms;
    }
    if (this.bestAutoRoom()) return true;
    return this.rooms.size < this.maxRooms;
  }

  private placementFor(entry: QueueEntry): RoomHandle | null {
    if (entry.roomCode) {
      const existing = this.rooms.get(entry.roomCode);
      if (existing && existing.room.playerCount() < MAX_ROOM_PLAYERS) return existing;
      if (!existing) return this.createRoomWithCode(entry.roomCode, true);
      return null;
    }
    return this.bestAutoRoom() ?? this.createRoomWithCode(this.generateCode(), false);
  }

  private joinRoom(handle: RoomHandle, name: string, roomCode: string | null): JoinOutcome {
    if (handle.room.playerCount() >= MAX_ROOM_PLAYERS) {
      return this.enqueue(name, roomCode);
    }
    const player = handle.room.addPlayer(name);
    if (!player) return this.enqueue(name, roomCode);
    return { outcome: "joined", handle, player };
  }

  private enqueue(name: string, roomCode: string | null): JoinOutcome {
    const entry: QueueEntry = {
      id: this.nextQueueId++,
      name,
      roomCode,
      enqueuedAt: Date.now(),
    };
    this.queue.push(entry);
    this.log(`[queue] id=${entry.id} ${safeName(name)} queued pos=${this.queue.length} rooms=${this.rooms.size}/${this.maxRooms} players=${this.playerCount()}`);
    return { outcome: "queued", entry, position: this.queue.length };
  }

  /** Fills the non-full AUTO room with the most players first. Coded rooms are joinable by code only; empty rooms are destroyed, never picked. */
  private bestAutoRoom(): RoomHandle | null {
    let best: RoomHandle | null = null;
    for (const handle of this.rooms.values()) {
      if (handle.coded) continue;
      const count = handle.room.playerCount();
      if (count === 0 || count >= MAX_ROOM_PLAYERS) continue;
      if (!best || count > best.room.playerCount()) best = handle;
    }
    return best;
  }

  private createRoomWithCode(code: string, coded: boolean): RoomHandle | null {
    if (!code) return null;
    if (this.rooms.size >= this.maxRooms) return null;
    if (this.rooms.has(code)) return this.rooms.get(code)!;
    const room = this.createRoom();
    room.setLabel(code);
    const handle: RoomHandle = { code, room, createdAt: Date.now(), coded };
    this.rooms.set(code, handle);
    this.log(`[room] ${code} created (${coded ? "coded" : "auto"}) rooms=${this.rooms.size}/${this.maxRooms}`);
    return handle;
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 64; attempt++) {
      let code = "";
      for (let i = 0; i < GENERATED_CODE_LENGTH; i++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `${Date.now() % 1e6 | 0}`.slice(0, GENERATED_CODE_LENGTH);
  }
}
