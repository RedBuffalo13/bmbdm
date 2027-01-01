# Multiplayer DeathMatch rules baseline

**Status:** confirmed design baseline v1.0, first slice implemented · 2026-12-22;
**amendments adopted 2027-01-01** (megaplan M0–M7): player-player body blocking is **enabled**
(ruleset flag retained for playtest rollback); bomb kicking joins as the fourth classic powerup
type; reconnect preserves the slot and round progress (frags/deaths) with a base loadout on
return — the sections below describe the original slice and are superseded in these three points
**Scope:** 1–4 player browser DeathMatch mode with recurring monster hazards in the molten reactor setting

## Confirmed player direction

- Mode: DeathMatch while monsters occupy the arena.
- Capacity: 1–4 players in one room.
- Arena target: approximately 26×22 tiles, four times the area of the 13×11 solo map.
- Player fantasy: a human in a white armored suit with colored stripes/helmet accents and a dark reflective visor.
- Players respawn until the round timer ends.
- The winner is determined by player-kill frags.
- Monsters interfere as recurring hazards and respawn.

## Round structure

1. A room supports up to four player slots.
2. The first implementation uses one active room per server process; matchmaking, lobbies and multiple concurrent rooms are later work.
3. A round starts when the first player enters the room.
4. Late joiners may enter empty slots while the round is running.
5. The initial round timer is 240 seconds.
6. When the timer ends, the round finishes immediately.
7. The player with the highest player-kill frag count wins. Equal highest counts are a draw; there is no sudden-death overtime in the first implementation.
8. After a short results pause, the server may reset the arena for another round. Exact lobby/ready flow is intentionally deferred.

Solo rooms are valid training/sandbox rooms. A solo player can practice movement, bombing, powerups and monster avoidance, but player-kill frags require opponents.

## Player rules

- Movement remains continuous first-person movement with circular collision against solid tiles and solid bombs.
- Bomb placement remains tile-authoritative.
- Every explosion is dangerous to every player, including the bomb owner.
- Players start with the same loadout as the solo baseline: one active bomb, blast range two, base movement speed.
- Hidden powerups under soft blocks increase bomb capacity, blast range or movement speed.
- Players do not physically block each other in the first implementation. This is a deliberate prototype simplification; body blocking can be evaluated after network playtesting.

## Respawn rules

- A dead player respawns after 3 seconds while the round is running.
- Each player returns to the spawn point assigned to their player slot.
- Respawned players keep their frag count and deaths, but return to the base loadout. Collected powerup bonuses do not survive death.
- Respawned players receive 2 seconds of spawn protection.
- Spawn protection prevents blast damage and monster contact death. It does not prevent movement, bomb placement or powerup pickup.
- No respawn occurs after the round timer has ended.

These timings are initial balance constants, not final tuned values.

## Frag scoring

- A player-kill frag is awarded only when the lethal active explosion belongs to a bomb owned by another player.
- A self-kill awards no frag.
- A monster contact kill awards no frag.
- A death caused by a monster in any indirect way awards no frag unless the lethal damage source is another player's bomb.
- Chain reactions credit the owner of the bomb whose explosion is lethal. The first implementation does not redirect credit to the player who started the chain.
- Player deaths are tracked separately for scoreboard context.
- Monster kills may be shown as statistics later, but they do not affect the winner.

## Monster hazard rules

- Monsters kill unprotected players on contact.
- Crawlers leave a poisonous slime trail on their last two occupied tiles; touching the trail kills an unprotected player like contact does.
- Broodmass monsters drop ownerless slime bombs after every five tiles of movement. Slime bombs explode with normal bomb mechanics, kill players in the blast, but award no frag to anyone.
- Broodmass durability is three explosion hits counted per contributing bomb explosion; simultaneous hits from distinct bombs count as distinct hits.
- Other monsters die in active explosion tiles.
- Monsters respawn while the round is running with trail and hit state reset.
- Each monster respawns 5 seconds after death at a deterministic monster spawn point.
- Monster spawn points must be far enough from player spawn points that normal spawn protection is not the only defense.
- Timeout does not end the world state early; the round itself ends at the timer and winners are scored.

## Arena rules

- The arena remains tile-authoritative for bombs, blast propagation, destruction and powerups.
- Hard reactor/hull blocks stop blast rays.
- Soft cargo/organic blocks block movement and stop the same blast after destruction.
- Bomb chain reactions remain enabled.
- There is no hidden exit objective in DeathMatch; the objective is player-kill scoring before timer end.
- The first arena uses four spawn zones, one per player slot, distributed far enough apart to avoid immediate spawn combat.
- Powerups remain hidden under selected soft blocks.

## Suit color slots

The base suit is white/off-white. Accent colors identify players on stripes, helmet details, visor rim lighting and the scoreboard:

| Slot | Accent |
|---|---|
| 0 | cyan |
| 1 | orange |
| 2 | violet |
| 3 | lime |

The visor itself remains dark and reflective for every player; accent color must not replace the visor silhouette.

## First-slice simplifications

- No player-player physical body blocking.
- No accounts, persistence, matchmaking rating, chat, spectator mode or reconnect state recovery.
- No multiple concurrent rooms in the first server implementation.
- No Web3 or monetization.
- No final animated character mesh requirement for the first networked playable slice; silhouette and color readability come first.
