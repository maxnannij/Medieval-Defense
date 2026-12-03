export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type TowerType = 'ballista' | 'catapult' | 'tar' | 'cannon' | 'brazier';

export type TargetPriority = 'first' | 'strong' | 'close';

export type EnemyArchetype =
  | 'orc_grunt'
  | 'orc_runner'
  | 'orc_shield'
  | 'orc_brute'
  | 'orc_shaman'
  | 'orc_warlord';

export interface Vec2 {
  x: number;
  y: number;
}

export interface RectObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  chamfer: number;
  /** Optional notch cut out from bottom-right like the reference monolith */
  notch?: { w: number; h: number };
}

export interface WallTorch {
  x: number;
  y: number;
  /** Direction in radians the warm torchlight cone points into the cavern */
  angle: number;
  radius: number;
  spread: number;
  intensity?: number;
}

export interface BuildPad {
  id: string;
  x: number;
  y: number;
  elevated?: boolean;
}

export interface SpawnZone {
  x: number;
  y: number;
  w: number;
  h: number;
  dirX: number;
  dirY: number;
}

export interface MapDefinition {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  difficultyLabel: string;
  width: number;
  height: number;
  gridCols: number;
  gridRows: number;
  /** Outer cavern wall polygon (everything outside is solid dark cavern rock) */
  cavernPolygon: Vec2[];
  /** Interior chamfered stone obstacles (monoliths/pillars) */
  obstacles: RectObstacle[];
  /** Wall-mounted glowing braziers casting warm amber cones */
  torches: WallTorch[];
  /** Spawn breaches where massive orc hordes enter */
  spawns: SpawnZone[];
  /** Citadel Iron Gate position where enemies try to breach */
  goal: { x: number; y: number; radius: number };
  /** Strategic stone pads where medieval towers can be erected */
  buildPads: BuildPad[];
  startingGold: number;
  startingLives: number;
  unlockWaveTarget: number;
}

export interface TowerSpec {
  type: TowerType;
  name: string;
  shortRole: string;
  hotkey: string;
  cost: number;
  upgradeCosts: [number, number];
  range: [number, number, number];
  damage: [number, number, number];
  fireRate: [number, number, number]; // shots per second
  splashRadius?: [number, number, number];
  slowFactor?: [number, number, number];
  slowDuration?: number;
  pierceCount?: [number, number, number];
  armorPiercing?: boolean;
  accentColor: string;
}

export interface TowerInstance {
  id: string;
  padId: string;
  type: TowerType;
  x: number;
  y: number;
  level: 1 | 2 | 3;
  priority: TargetPriority;
  angle: number;
  cooldown: number;
  recoil: number;
  totalInvested: number;
  kills: number;
  pulseTimer: number;
}

export interface EnemySpec {
  archetype: EnemyArchetype;
  name: string;
  baseHp: number;
  speed: number;
  radius: number;
  armor: number; // 0..0.6 fraction damage reduced against non-piercing
  bounty: number;
  gateDamage: number;
  bodyColor: string;
  shoulderColor: string;
  helmColor: string;
  isBoss?: boolean;
}

export interface EnemyInstance {
  id: number;
  archetype: EnemyArchetype;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  armor: number;
  bounty: number;
  gateDamage: number;
  gaitPhase: number;
  hitFlash: number;
  slowTimer: number;
  slowAmount: number;
  burnTimer: number;
  burnDps: number;
  hasteTimer: number;
  abilityCooldown: number;
  telegraphTimer: number;
  dying: boolean;
  deathTimer: number;
  deathAngle: number;
  flowDist: number;
  isBoss?: boolean;
}

export interface Projectile {
  id: number;
  towerType: TowerType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetId: number | null;
  damage: number;
  speed: number;
  progress: number;
  flightTime: number;
  elapsed: number;
  splashRadius: number;
  slowFactor: number;
  slowDuration: number;
  pierceLeft: number;
  hitIds: number[];
  armorPiercing: boolean;
  isVolleyArrow?: boolean;
}

export interface TarPuddle {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  slowFactor: number;
  burnDps: number;
}

export interface WaveSpawnGroup {
  archetype: EnemyArchetype;
  count: number;
  interval: number;
  delayStart: number;
  spawnIndex?: number;
}

export interface WavePlan {
  waveNumber: number;
  title: string;
  isBossWave: boolean;
  totalEnemies: number;
  groups: WaveSpawnGroup[];
  clearBonus: number;
}

export interface SavedTowerState {
  padId: string;
  type: TowerType;
  level: 1 | 2 | 3;
  priority: TargetPriority;
  totalInvested: number;
  kills: number;
}

export interface SavedRunState {
  mapId: string;
  wave: number;
  gold: number;
  lives: number;
  maxLives: number;
  kills: number;
  score: number;
  towers: SavedTowerState[];
  timestamp: number;
}

export interface ProfileSaveData {
  version: number;
  unlockedLevelIndex: number; // 0 = map 1 unlocked, 1 = maps 1..2 unlocked, etc.
  bestWaveByMap: Record<string, number>;
  totalKills: number;
  muted: boolean;
  activeRun: SavedRunState | null;
}

export interface HudSnapshot {
  mapId: string;
  mapIndex: number;
  mapName: string;
  wave: number;
  waveTitle: string;
  unlockWaveTarget: number;
  waveActive: boolean;
  nextWaveCountdown: number;
  enemiesAlive: number;
  enemiesPending: number;
  gold: number;
  lives: number;
  maxLives: number;
  kills: number;
  score: number;
  speedMultiplier: 1 | 2;
  volleyCooldown: number;
  volleyMaxCooldown: number;
  selectedBuildType: TowerType | null;
  volleyAiming: boolean;
  selectedTower: {
    id: string;
    padId: string;
    type: TowerType;
    level: 1 | 2 | 3;
    priority: TargetPriority;
    kills: number;
    upgradeCost: number | null;
    sellRefund: number;
    damage: number;
    range: number;
    fireRate: number;
    screenX: number;
    screenY: number;
  } | null;
  nextLevelUnlockedJustNow: {
    unlockedMapIndex: number;
    unlockedMapName: string;
  } | null;
}

export interface EndRunSnapshot {
  mapId: string;
  mapName: string;
  waveReached: number;
  bestWave: number;
  kills: number;
  score: number;
  unlockedNextLevel: boolean;
}
