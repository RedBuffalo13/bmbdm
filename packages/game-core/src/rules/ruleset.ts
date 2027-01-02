export interface Ruleset {
  tickRate: number;
  playerRadius: number;
  enemyRadius: number;
  initialBombCapacity: number;
  initialBlastRange: number;
  initialSpeedTilesPerSecond: number;
  speedPowerUpStep: number;
  sprintSpeedMultiplier: number;
  maxBombCapacity: number;
  maxBlastRange: number;
  maxSpeedTilesPerSecond: number;
  bombFuseTicks: number;
  explosionDurationTicks: number;
  timeLimitSeconds: number;
  shamblerSpeedTilesPerSecond: number;
  crawlerSpeedTilesPerSecond: number;
  crawlerChaseSpeedMultiplier: number;
  broodmassSpeedTilesPerSecond: number;
  broodmassHitPoints: number;
  slimeTrailLength: number;
  slimeBombMoveTiles: number;
  slimeBombBlastRange: number;
  bombKickSpeedTilesPerSecond: number;
  playerBodyBlocking: boolean;
}

export const CLASSIC_RULESET: Ruleset = Object.freeze({
  tickRate: 30,
  playerRadius: 0.32,
  enemyRadius: 0.34,
  initialBombCapacity: 1,
  initialBlastRange: 2,
  initialSpeedTilesPerSecond: 3.4,
  speedPowerUpStep: 0.45,
  sprintSpeedMultiplier: 1.45,
  maxBombCapacity: 6,
  maxBlastRange: 7,
  maxSpeedTilesPerSecond: 5,
  bombFuseTicks: 75,
  explosionDurationTicks: 12,
  timeLimitSeconds: 420,
  shamblerSpeedTilesPerSecond: 1.15,
  crawlerSpeedTilesPerSecond: 1.55,
  crawlerChaseSpeedMultiplier: 1.5,
  broodmassSpeedTilesPerSecond: 0.85,
  broodmassHitPoints: 3,
  slimeTrailLength: 2,
  slimeBombMoveTiles: 5,
  slimeBombBlastRange: 2,
  bombKickSpeedTilesPerSecond: 5.5,
  playerBodyBlocking: true,
});
