export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type TowerType = 'ballista' | 'catapult' | 'tar' | 'cannon' | 'brazier';

export type TargetPriority = 'first' | 'strong' | 'close';

export type SpecBranch = 'A' | 'B';

export type LevelThemeId = 'cavern' | 'crypt' | 'glacier' | 'jungle' | 'volcano';

export type EnemyRole = 'grunt' | 'runner' | 'shield' | 'brute' | 'caster' | 'boss';

export type EnemyVisualKind = 'humanoid' | 'skeleton' | 'quadruped' | 'spider' | 'golem' | 'demon';

export type EnemyArchetype =
  // Nivel 1: Caverna de Piedra — Horda de Orcos
  | 'orc_grunt'
  | 'orc_runner'
  | 'orc_shield'
  | 'orc_brute'
  | 'orc_shaman'
  | 'orc_warlord'
  // Nivel 2: Cripta Maldita — Legión de No-Muertos
  | 'skeleton_footman'
  | 'ghoul_stalker'
  | 'bone_sentinel'
  | 'crypt_abomination'
  | 'necromancer'
  | 'lich_king'
  // Nivel 3: Fortaleza Helada — Tribus del Hielo
  | 'frost_raider'
  | 'ice_wolf'
  | 'glacier_guard'
  | 'frost_yeti'
  | 'cryomancer'
  | 'frost_titan'
  // Nivel 4: Ruinas de la Selva — Horda Silvana & Arácnida
  | 'goblin_skirmisher'
  | 'venom_spider'
  | 'bark_guardian'
  | 'swamp_troll'
  | 'spores_druid'
  | 'brood_queen'
  // Nivel 5: Abismo Volcánico — Legión Demoníaca
  | 'imp_raider'
  | 'hellhound'
  | 'obsidian_knight'
  | 'magma_golem'
  | 'chaos_warlock'
  | 'archdemon_lord';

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
  notch?: { w: number; h: number };
}

export interface WallTorch {
  x: number;
  y: number;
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
  themeId: LevelThemeId;
  themeName: string;
  factionName: string;
  name: string;
  subtitle: string;
  difficultyLabel: string;
  unlocksTower: TowerType;
  width: number;
  height: number;
  gridCols: number;
  gridRows: number;
  cavernPolygon: Vec2[];
  obstacles: RectObstacle[];
  torches: WallTorch[];
  spawns: SpawnZone[];
  goal: { x: number; y: number; radius: number };
  buildPads: BuildPad[];
  startingGold: number;
  startingLives: number;
  unlockWaveTarget: number;
  seed?: number;
}

export interface SpecializationOption {
  branch: SpecBranch;
  tier: 5 | 10;
  name: string;
  summary: string;
  accentColor: string;
}

export interface TowerSpec {
  type: TowerType;
  name: string;
  shortRole: string;
  hotkey: string;
  requiredLevelIndex: number;
  cost: number;
  baseRange: number;
  baseDamage: number;
  baseFireRate: number;
  baseSplashRadius?: number;
  baseSlowFactor?: number;
  slowDuration?: number;
  basePierceCount?: number;
  armorPiercing?: boolean;
  accentColor: string;
  tier5Specs: [SpecializationOption, SpecializationOption];
  tier10Specs: [SpecializationOption, SpecializationOption];
}

export interface ComputedTowerStats {
  damage: number;
  range: number;
  fireRate: number;
  splashRadius: number;
  slowFactor: number;
  slowDuration: number;
  pierceCount: number;
  armorPiercing: boolean;
  multiShot: number;
  burnDps: number;
  bossDamageMultiplier: number;
  impactSlowFactor: number;
  knockbackForce: number;
}

export interface TowerSkillRanks {
  /** Raises max in-game upgrade level from 5 up to 10 (0..5) */
  levelCap: number;
  /** +6% base damage per rank (0..5) */
  damage: number;
  /** +5% fire rate per rank (0..5) */
  fireRate: number;
  /** +4% range & special power per rank (0..5) */
  mastery: number;
}

export interface SkillTreeState {
  /** Global fortress upgrades */
  startingGoldRank: number; // 0..4 (+15 starting gold per rank)
  bountyRank: number; // 0..4 (+8% gold per kill)
  towers: Record<TowerType, TowerSkillRanks>;
}

export interface TowerInstance {
  id: string;
  padId: string;
  type: TowerType;
  x: number;
  y: number;
  level: number; // 1..10
  spec5: SpecBranch | null;
  spec10: SpecBranch | null;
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
  themeId: LevelThemeId;
  role: EnemyRole;
  visualKind: EnemyVisualKind;
  name: string;
  baseHp: number;
  speed: number;
  radius: number;
  armor: number;
  bounty: number;
  gateDamage: number;
  bodyColor: string;
  shoulderColor: string;
  helmColor: string;
  accentColor: string;
  deathParticleColor: string;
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
  sourceTowerId: string | null;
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
  bossDamageMultiplier: number;
  speed: number;
  progress: number;
  flightTime: number;
  elapsed: number;
  splashRadius: number;
  slowFactor: number;
  slowDuration: number;
  burnDps: number;
  pierceLeft: number;
  knockbackForce: number;
  hitIds: number[];
  armorPiercing: boolean;
  isVolleyArrow?: boolean;
  shrapnel?: boolean;
}

export interface TarPuddle {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  slowFactor: number;
  burnDps: number;
  armorPiercingBurn?: boolean;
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
  level: number;
  spec5?: SpecBranch | null;
  spec10?: SpecBranch | null;
  priority: TargetPriority;
  totalInvested: number;
  kills: number;
}

export interface SavedRunState {
  mapId: string;
  mapSeed?: number;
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
  unlockedLevelIndex: number; // 0..4
  masteryPoints: number;
  skillTree: SkillTreeState;
  bestWaveByMap: Record<string, number>;
  totalKills: number;
  muted: boolean;
  activeRun: SavedRunState | null;
}

export interface HudSnapshot {
  mapId: string;
  mapIndex: number;
  mapName: string;
  themeId: LevelThemeId;
  themeName: string;
  factionPlural: string;
  mapSeed: number;
  wave: number;
  waveTitle: string;
  unlockWaveTarget: number;
  waveActive: boolean;
  nextWaveCountdown: number;
  enemiesAlive: number;
  enemiesPending: number;
  gold: number;
  masteryPoints: number;
  lives: number;
  maxLives: number;
  kills: number;
  score: number;
  speedMultiplier: 1 | 2;
  volleyCooldown: number;
  volleyMaxCooldown: number;
  selectedBuildType: TowerType | null;
  volleyAiming: boolean;
  cameraZoom: number;
  unlockedLevelIndex: number;
  selectedTower: {
    id: string;
    padId: string;
    type: TowerType;
    level: number;
    maxLevel: number;
    spec5: SpecBranch | null;
    spec10: SpecBranch | null;
    pendingSpecTier: 5 | 10 | null;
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
    unlockedTowerName: string;
  } | null;
}

export interface EndRunSnapshot {
  mapId: string;
  mapName: string;
  factionPlural: string;
  waveReached: number;
  bestWave: number;
  kills: number;
  score: number;
  masteryEarned: number;
  unlockedNextLevel: boolean;
}
