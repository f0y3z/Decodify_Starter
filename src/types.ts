/**
 * Shared, framework-free types.
 *
 * Everything here is data only. Nothing in this file imports Phaser, which is
 * why the level validator and the unit tests can use it in plain Node.
 */

/** The kinds of tile the level loader understands. */
export type TileKind = 'solid' | 'oneway' | 'spike' | 'spring';

/** A point in **tile** units (fractional values are allowed). */
export interface TilePoint {
  x: number;
  y: number;
}

/**
 * One thing to place in a level. `type` is looked up in the entity registry,
 * so participants add new object types without touching the loader.
 */
export interface SpawnSpec {
  type: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

/**
 * A level is plain JSON: a rectangular ASCII map plus a list of objects.
 * See docs/LEVEL_FORMAT.md for a guided tour.
 */
export interface LevelDef {
  id: string;
  world: number;
  name: string;
  /** Visual theme. */
  theme?: ThemeName;
  /** Optional override; defaults to GAME.TILE_SIZE (32). */
  tileSize?: number;
  /** Where the player appears, in tile units. */
  playerStart: TilePoint;
  /** Maps single characters in `map` to a tile kind. Unlisted chars are empty. */
  legend: Record<string, TileKind>;
  /** Equal-length rows of characters. */
  map: string[];
  /** Enemies, pickups, boss, the goal, platforms… */
  objects?: SpawnSpec[];
  /** Short line shown when the level starts. */
  hint?: string;
}

export type ThemeName =
  | 'meadow'
  | 'cave'
  | 'dusk'
  | 'gate'
  | 'desert'
  | 'tempest'
  | 'sanctum';

/** Theme colours + parallax accent direction. */
export interface Theme {
  sky: number;
  hillFar: number;
  hillNear: number;
  cloud: number;
  accent: number;
  tileTopKey?: string;
  tileFillKey?: string;
}

export type WeatherMode = 'clear' | 'gathering' | 'cloudy' | 'locked_clear';

export type BossId = 'stormguard' | 'thunderlord' | 'stormlord' | 'thundergod';

export type MinionType =
  | 'enemy.sentry'
  | 'enemy.conduit'
  | 'enemy.ravager'
  | 'enemy.seraph';

export interface SealReward {
  label: string;
  maxHpBonus: number;
  maxPowerBonus: number;
  killPowerBonus: number;
  isTrueEnding?: boolean;
}

export interface WeatherSchedule {
  clearMs: number;
  cloudyMs: number;
  gatheringMs?: number;
  startMode: 'clear' | 'cloudy';
}

export interface BossConfig {
  id: BossId;
  name: string;
  rank: string;
  subordinateTo: string;
  texture: string;
  minionType: MinionType;
  maxHp: number;
  speed: number;
  attackCooldownMs: number;
  summonIntervalMs: number;
  minionsPerWave: number;
  maxActiveMinions: number;
  persuasionThreshold: number;
  persuasionTheme: string;
  persuasionHint: string;
  signatureAttackName: string;
  openingLine: string;
  systemPrompt: string;
  quickPrompts: string[];
  positiveKeywords: string[];
  negativeKeywords: string[];
  sealName: string;
  reward: SealReward;
}

export interface LevelMetaConfig {
  levelId: string;
  stageNumber: number;
  title: string;
  subtitle: string;
  loreBriefing: string;
  arenaStartTile: number;
  weather: WeatherSchedule;
  pickupDensity: 'generous' | 'scarce' | 'moderate' | 'storm';
  boss: BossConfig;
}

export interface PersuasionTurn {
  role: 'player' | 'boss';
  text: string;
  scoreDelta?: number;
}

export interface PersuasionResult {
  boss_reply: string;
  persuasion_score: number;
  convinced: boolean;
  source: 'llm' | 'offline';
}

/** Payloads for the global event bus. Add your own events here. */
export interface GameEvents {
  'coins:changed': { coins: number };
  'lives:changed': { lives: number };
  'score:changed': { score: number };
  'hp:changed': { hp: number; maxHp: number };
  'power:changed': { power: number; maxPower: number; perKill: number };
  'weather:changed': {
    mode: WeatherMode;
    remainingMs: number;
    totalMs: number;
    lockedByBoss?: boolean;
  };
  'skills:changed': {
    hammerCooldownMs: number;
    thunderCooldownMs: number;
    ultimateCooldownMs: number;
    power: number;
    isCloudy: boolean;
    lockedByBoss?: boolean;
  };
  'boss:spawned': { bossId: BossId; name: string; rank: string; hp: number; maxHp: number };
  'boss:hp': { hp: number; maxHp: number; stunned: boolean; shielded?: boolean };
  'boss:defeated': { bossId: BossId; levelId: string };
  'seals:changed': { sealsYielded: string[] };
  'level:started': {
    levelId: string;
    name: string;
    hint?: string;
    lives: number;
    coins: number;
    score: number;
  };
  'level:complete': { levelId: string; coins: number; score: number; lives: number };
  'game:over': { levelId: string; coins: number; score: number };
  toast: { text: string };
  'tuning:changed': { key: string; value: number };
}

/** Result handed to the ResultScene. */
export interface RunResult {
  outcome: 'complete' | 'gameover';
  levelId: string;
  coins: number;
  score: number;
  lives: number;
  sealYielded?: string;
  rewardLabel?: string;
  trueEnding?: boolean;
}
