import { MAPS } from './maps';
import { getThemeForMapIndex } from './themes';
import type {
  ComputedTowerStats,
  EnemyArchetype,
  EnemySpec,
  MapDefinition,
  ProfileSaveData,
  RectObstacle,
  SavedRunState,
  SkillTreeState,
  SpecBranch,
  TowerSkillRanks,
  TowerSpec,
  TowerType,
  Vec2,
  WavePlan,
  WaveSpawnGroup,
} from './types';

export const SAVE_STORAGE_KEY = 'bastion_de_hierro_save_v1';
export const UNLOCK_WAVE_THRESHOLD = 15;
export const SELL_REFUND_RATIO = 0.7;
export const BASE_MAX_TOWER_LEVEL = 5;
export const ABSOLUTE_MAX_TOWER_LEVEL = 10;

export const TOWER_ORDER: TowerType[] = ['ballista', 'catapult', 'tar', 'cannon', 'brazier'];

export const SKILL_COSTS = {
  levelCap: [3, 5, 8, 12, 16],
  damage: [2, 4, 6, 9, 13],
  fireRate: [2, 4, 6, 9, 13],
  mastery: [3, 5, 7, 10, 14],
  startingGoldRank: [4, 7, 11, 16],
  bountyRank: [5, 9, 14, 20],
} as const;

export const TOWER_SPECS: Record<TowerType, TowerSpec> = {
  ballista: {
    type: 'ballista',
    name: 'Ballesta',
    shortRole: 'Precisión · Objetivo único',
    hotkey: '1',
    requiredLevelIndex: 0,
    cost: 50,
    baseRange: 215,
    baseDamage: 20,
    baseFireRate: 1.75,
    accentColor: '#d9a441',
    tier5Specs: [
      {
        branch: 'A',
        tier: 5,
        name: 'Doble Virote',
        summary: 'Dispara 2 virotes simultáneos (68% daño c/u)',
        accentColor: '#f5c451',
      },
      {
        branch: 'B',
        tier: 5,
        name: 'Punta de Acero',
        summary: '+42% daño y perforación de armadura',
        accentColor: '#9fb4d4',
      },
    ],
    tier10Specs: [
      {
        branch: 'A',
        tier: 10,
        name: 'Andanada Real',
        summary: '3 virotes en abanico y +22% cadencia',
        accentColor: '#f5a623',
      },
      {
        branch: 'B',
        tier: 10,
        name: 'Asesina de Jefes',
        summary: '+85% daño vs Brutos/Jefes y +45 alcance',
        accentColor: '#e05a5a',
      },
    ],
  },
  catapult: {
    type: 'catapult',
    name: 'Trabuco',
    shortRole: 'Área · Control de hordas',
    hotkey: '2',
    requiredLevelIndex: 1,
    cost: 95,
    baseRange: 265,
    baseDamage: 46,
    baseFireRate: 0.56,
    baseSplashRadius: 68,
    accentColor: '#e07a3d',
    tier5Specs: [
      {
        branch: 'A',
        tier: 5,
        name: 'Roca Incendiaria',
        summary: 'Incendia la zona con quemadura continua',
        accentColor: '#f59e3d',
      },
      {
        branch: 'B',
        tier: 5,
        name: 'Contrapeso Gigante',
        summary: '+32% radio de impacto y +28% daño',
        accentColor: '#b59a72',
      },
    ],
    tier10Specs: [
      {
        branch: 'A',
        tier: 10,
        name: 'Lluvia de Metralla',
        summary: '+30% cadencia y explosión secundaria',
        accentColor: '#ffae42',
      },
      {
        branch: 'B',
        tier: 10,
        name: 'Terremoto de Asedio',
        summary: '+52% daño en área y frena 35% al impactar',
        accentColor: '#d96b43',
      },
    ],
  },
  tar: {
    type: 'tar',
    name: 'Alquitrán',
    shortRole: 'Ralentiza y desgasta',
    hotkey: '3',
    requiredLevelIndex: 2,
    cost: 80,
    baseRange: 200,
    baseDamage: 14,
    baseFireRate: 0.85,
    baseSplashRadius: 62,
    baseSlowFactor: 0.4,
    slowDuration: 3.5,
    accentColor: '#8d99ae',
    tier5Specs: [
      {
        branch: 'A',
        tier: 5,
        name: 'Brea Pegajosa',
        summary: '+16% lentitud extra y +40% duración',
        accentColor: '#9fb0c9',
      },
      {
        branch: 'B',
        tier: 5,
        name: 'Aceite Hirviente',
        summary: 'Duplica el daño por quemadura del charco',
        accentColor: '#f59e3d',
      },
    ],
    tier10Specs: [
      {
        branch: 'A',
        tier: 10,
        name: 'Pantano Negro',
        summary: '+38% radio de charco y frenado intenso',
        accentColor: '#7b8ea8',
      },
      {
        branch: 'B',
        tier: 10,
        name: 'Fuego Griego',
        summary: 'Quemadura perforante + +45% daño ígneo',
        accentColor: '#ff7b3b',
      },
    ],
  },
  cannon: {
    type: 'cannon',
    name: 'Cañón Pesado',
    shortRole: 'Perfora filas y armadura',
    hotkey: '4',
    requiredLevelIndex: 3,
    cost: 130,
    baseRange: 250,
    baseDamage: 64,
    baseFireRate: 0.7,
    basePierceCount: 3,
    armorPiercing: true,
    accentColor: '#c95d4c',
    tier5Specs: [
      {
        branch: 'A',
        tier: 5,
        name: 'Bala Encadenada',
        summary: '+3 enemigos perforados en línea',
        accentColor: '#d49a6a',
      },
      {
        branch: 'B',
        tier: 5,
        name: 'Calibre Real',
        summary: '+44% daño directo y mayor empuje',
        accentColor: '#e06352',
      },
    ],
    tier10Specs: [
      {
        branch: 'A',
        tier: 10,
        name: 'Metralla de Hierro',
        summary: '+38% cadencia y +2 perforaciones',
        accentColor: '#f5b841',
      },
      {
        branch: 'B',
        tier: 10,
        name: 'Demolición Explosiva',
        summary: 'Añade explosión de 56px y +40% daño',
        accentColor: '#e8483c',
      },
    ],
  },
  brazier: {
    type: 'brazier',
    name: 'Brasero Rúnico',
    shortRole: 'Anillo ígneo cercano',
    hotkey: '5',
    requiredLevelIndex: 4,
    cost: 115,
    baseRange: 148,
    baseDamage: 28,
    baseFireRate: 1.05,
    armorPiercing: true,
    accentColor: '#f5a623',
    tier5Specs: [
      {
        branch: 'A',
        tier: 5,
        name: 'Llama Expansiva',
        summary: '+38 alcance del anillo ígneo',
        accentColor: '#ffbe55',
      },
      {
        branch: 'B',
        tier: 5,
        name: 'Núcleo Fundido',
        summary: '+42% daño y quemadura prolongada',
        accentColor: '#f57c23',
      },
    ],
    tier10Specs: [
      {
        branch: 'A',
        tier: 10,
        name: 'Nova Solar',
        summary: '+28% cadencia y ralentiza 25% al quemar',
        accentColor: '#ffd466',
      },
      {
        branch: 'B',
        tier: 10,
        name: 'Infierno Rúnico',
        summary: '+68% daño ígneo y doble quemadura',
        accentColor: '#e84c22',
      },
    ],
  },
};

export const ENEMY_SPECS: Record<EnemyArchetype, EnemySpec> = {
  // === NIVEL 1: Caverna de Piedra — Horda de Orcos ===
  orc_grunt: {
    archetype: 'orc_grunt',
    themeId: 'cavern',
    role: 'grunt',
    visualKind: 'humanoid',
    name: 'Orco Saqueador',
    baseHp: 56,
    speed: 62,
    radius: 10.5,
    armor: 0,
    bounty: 6,
    gateDamage: 1,
    bodyColor: '#7d927f',
    shoulderColor: '#667a69',
    helmColor: '#374239',
    accentColor: '#d9a441',
    deathParticleColor: '#566d56',
  },
  orc_runner: {
    archetype: 'orc_runner',
    themeId: 'cavern',
    role: 'runner',
    visualKind: 'humanoid',
    name: 'Orco Explorador',
    baseHp: 34,
    speed: 96,
    radius: 8.5,
    armor: 0,
    bounty: 6,
    gateDamage: 1,
    bodyColor: '#8ba389',
    shoulderColor: '#70876f',
    helmColor: '#414f41',
    accentColor: '#e2b659',
    deathParticleColor: '#677d66',
  },
  orc_shield: {
    archetype: 'orc_shield',
    themeId: 'cavern',
    role: 'shield',
    visualKind: 'humanoid',
    name: 'Orco Escudero',
    baseHp: 135,
    speed: 50,
    radius: 12.2,
    armor: 0.36,
    bounty: 10,
    gateDamage: 1,
    bodyColor: '#6d8075',
    shoulderColor: '#52615b',
    helmColor: '#2d363a',
    accentColor: '#8d99a8',
    deathParticleColor: '#54645c',
  },
  orc_brute: {
    archetype: 'orc_brute',
    themeId: 'cavern',
    role: 'brute',
    visualKind: 'humanoid',
    name: 'Orco Bruto',
    baseHp: 280,
    speed: 44,
    radius: 16.5,
    armor: 0.18,
    bounty: 17,
    gateDamage: 2,
    bodyColor: '#6c8170',
    shoulderColor: '#556859',
    helmColor: '#252e27',
    accentColor: '#c98a3b',
    deathParticleColor: '#4c5e4f',
  },
  orc_shaman: {
    archetype: 'orc_shaman',
    themeId: 'cavern',
    role: 'caster',
    visualKind: 'humanoid',
    name: 'Chamán Orco',
    baseHp: 120,
    speed: 56,
    radius: 11.5,
    armor: 0.08,
    bounty: 14,
    gateDamage: 1,
    bodyColor: '#6c7963',
    shoulderColor: '#53433b',
    helmColor: '#8f4f28',
    accentColor: '#f5a623',
    deathParticleColor: '#7c5c43',
  },
  orc_warlord: {
    archetype: 'orc_warlord',
    themeId: 'cavern',
    role: 'boss',
    visualKind: 'humanoid',
    name: 'Jefe de Guerra Orco',
    baseHp: 1450,
    speed: 36,
    radius: 23,
    armor: 0.28,
    bounty: 85,
    gateDamage: 5,
    bodyColor: '#4b5c4d',
    shoulderColor: '#363f38',
    helmColor: '#1f2428',
    accentColor: '#f5a623',
    deathParticleColor: '#d9a441',
    isBoss: true,
  },

  // === NIVEL 2: Cripta Maldita — Legión No-Muerta ===
  skeleton_footman: {
    archetype: 'skeleton_footman',
    themeId: 'crypt',
    role: 'grunt',
    visualKind: 'skeleton',
    name: 'Esqueleto Soldado',
    baseHp: 54,
    speed: 65,
    radius: 10,
    armor: 0.04,
    bounty: 6,
    gateDamage: 1,
    bodyColor: '#d9d5c5',
    shoulderColor: '#6d7873',
    helmColor: '#ece8d8',
    accentColor: '#45e0a8',
    deathParticleColor: '#cfc9b4',
  },
  ghoul_stalker: {
    archetype: 'ghoul_stalker',
    themeId: 'crypt',
    role: 'runner',
    visualKind: 'humanoid',
    name: 'Necrófago Veloz',
    baseHp: 32,
    speed: 102,
    radius: 8.5,
    armor: 0,
    bounty: 6,
    gateDamage: 1,
    bodyColor: '#748f82',
    shoulderColor: '#4d6159',
    helmColor: '#364741',
    accentColor: '#5cf2bd',
    deathParticleColor: '#5a7d6d',
  },
  bone_sentinel: {
    archetype: 'bone_sentinel',
    themeId: 'crypt',
    role: 'shield',
    visualKind: 'skeleton',
    name: 'Centinela Óseo',
    baseHp: 142,
    speed: 49,
    radius: 12.4,
    armor: 0.4,
    bounty: 11,
    gateDamage: 1,
    bodyColor: '#d4ceb8',
    shoulderColor: '#4b5959',
    helmColor: '#e6e0cc',
    accentColor: '#45e0a8',
    deathParticleColor: '#c9c2ab',
  },
  crypt_abomination: {
    archetype: 'crypt_abomination',
    themeId: 'crypt',
    role: 'brute',
    visualKind: 'golem',
    name: 'Abominación de Cripta',
    baseHp: 305,
    speed: 42,
    radius: 17.2,
    armor: 0.16,
    bounty: 18,
    gateDamage: 2,
    bodyColor: '#5e7369',
    shoulderColor: '#41524a',
    helmColor: '#2d3b35',
    accentColor: '#53f2b6',
    deathParticleColor: '#4f7a68',
  },
  necromancer: {
    archetype: 'necromancer',
    themeId: 'crypt',
    role: 'caster',
    visualKind: 'skeleton',
    name: 'Nigromante',
    baseHp: 118,
    speed: 57,
    radius: 11.5,
    armor: 0.1,
    bounty: 15,
    gateDamage: 1,
    bodyColor: '#3c314d',
    shoulderColor: '#292238',
    helmColor: '#dfd9c5',
    accentColor: '#45e0a8',
    deathParticleColor: '#45e0a8',
  },
  lich_king: {
    archetype: 'lich_king',
    themeId: 'crypt',
    role: 'boss',
    visualKind: 'skeleton',
    name: 'Rey Exánime',
    baseHp: 1520,
    speed: 37,
    radius: 23.5,
    armor: 0.3,
    bounty: 90,
    gateDamage: 5,
    bodyColor: '#2c3d42',
    shoulderColor: '#1d292e',
    helmColor: '#ebe6d5',
    accentColor: '#45e0a8',
    deathParticleColor: '#45e0a8',
    isBoss: true,
  },

  // === NIVEL 3: Fortaleza Helada — Tribus del Hielo ===
  frost_raider: {
    archetype: 'frost_raider',
    themeId: 'glacier',
    role: 'grunt',
    visualKind: 'humanoid',
    name: 'Asaltante Glacial',
    baseHp: 60,
    speed: 62,
    radius: 10.6,
    armor: 0.06,
    bounty: 7,
    gateDamage: 1,
    bodyColor: '#7ea6c4',
    shoulderColor: '#527391',
    helmColor: '#2e465e',
    accentColor: '#7ae2ff',
    deathParticleColor: '#8cd4f5',
  },
  ice_wolf: {
    archetype: 'ice_wolf',
    themeId: 'glacier',
    role: 'runner',
    visualKind: 'quadruped',
    name: 'Lobo Invernal',
    baseHp: 38,
    speed: 105,
    radius: 9.4,
    armor: 0,
    bounty: 7,
    gateDamage: 1,
    bodyColor: '#b9d6ea',
    shoulderColor: '#8eb1cc',
    helmColor: '#e2f2fc',
    accentColor: '#5cd6ff',
    deathParticleColor: '#bde6ff',
  },
  glacier_guard: {
    archetype: 'glacier_guard',
    themeId: 'glacier',
    role: 'shield',
    visualKind: 'humanoid',
    name: 'Guardia de Escarcha',
    baseHp: 150,
    speed: 48,
    radius: 12.5,
    armor: 0.42,
    bounty: 11,
    gateDamage: 1,
    bodyColor: '#6992b3',
    shoulderColor: '#426480',
    helmColor: '#274059',
    accentColor: '#9be9ff',
    deathParticleColor: '#7ac7eb',
  },
  frost_yeti: {
    archetype: 'frost_yeti',
    themeId: 'glacier',
    role: 'brute',
    visualKind: 'golem',
    name: 'Yeti del Glaciar',
    baseHp: 315,
    speed: 45,
    radius: 17.5,
    armor: 0.2,
    bounty: 19,
    gateDamage: 2,
    bodyColor: '#c9e0f0',
    shoulderColor: '#9dbbd4',
    helmColor: '#e6f5ff',
    accentColor: '#5cd6ff',
    deathParticleColor: '#c4e8ff',
  },
  cryomancer: {
    archetype: 'cryomancer',
    themeId: 'glacier',
    role: 'caster',
    visualKind: 'humanoid',
    name: 'Criomante',
    baseHp: 126,
    speed: 55,
    radius: 11.5,
    armor: 0.12,
    bounty: 15,
    gateDamage: 1,
    bodyColor: '#46749e',
    shoulderColor: '#2c4f73',
    helmColor: '#bce9ff',
    accentColor: '#66d9ff',
    deathParticleColor: '#66d9ff',
  },
  frost_titan: {
    archetype: 'frost_titan',
    themeId: 'glacier',
    role: 'boss',
    visualKind: 'golem',
    name: 'Titán de Escarcha',
    baseHp: 1620,
    speed: 35,
    radius: 24,
    armor: 0.34,
    bounty: 95,
    gateDamage: 5,
    bodyColor: '#5d93bd',
    shoulderColor: '#3a688f',
    helmColor: '#c2ecff',
    accentColor: '#7ae6ff',
    deathParticleColor: '#7ae6ff',
    isBoss: true,
  },

  // === NIVEL 4: Ruinas de la Selva — Horda Silvana y Arácnida ===
  goblin_skirmisher: {
    archetype: 'goblin_skirmisher',
    themeId: 'jungle',
    role: 'grunt',
    visualKind: 'humanoid',
    name: 'Trasgo de la Espesura',
    baseHp: 58,
    speed: 68,
    radius: 9.8,
    armor: 0.02,
    bounty: 7,
    gateDamage: 1,
    bodyColor: '#7aa352',
    shoulderColor: '#5a7d39',
    helmColor: '#483b28',
    accentColor: '#c2f05d',
    deathParticleColor: '#7da84c',
  },
  venom_spider: {
    archetype: 'venom_spider',
    themeId: 'jungle',
    role: 'runner',
    visualKind: 'spider',
    name: 'Araña Venenosa',
    baseHp: 40,
    speed: 106,
    radius: 10.2,
    armor: 0.04,
    bounty: 7,
    gateDamage: 1,
    bodyColor: '#2d3b27',
    shoulderColor: '#1d261a',
    helmColor: '#151c13',
    accentColor: '#b5e853',
    deathParticleColor: '#9ad642',
  },
  bark_guardian: {
    archetype: 'bark_guardian',
    themeId: 'jungle',
    role: 'shield',
    visualKind: 'golem',
    name: 'Guardián de Corteza',
    baseHp: 160,
    speed: 47,
    radius: 13.2,
    armor: 0.44,
    bounty: 12,
    gateDamage: 1,
    bodyColor: '#695439',
    shoulderColor: '#4d3d28',
    helmColor: '#5a7a3a',
    accentColor: '#a8de4b',
    deathParticleColor: '#7c6240',
  },
  swamp_troll: {
    archetype: 'swamp_troll',
    themeId: 'jungle',
    role: 'brute',
    visualKind: 'humanoid',
    name: 'Trol del Pantano',
    baseHp: 330,
    speed: 44,
    radius: 17.5,
    armor: 0.2,
    bounty: 20,
    gateDamage: 2,
    bodyColor: '#5d7d57',
    shoulderColor: '#415c3d',
    helmColor: '#30452d',
    accentColor: '#b8e35b',
    deathParticleColor: '#658a59',
  },
  spores_druid: {
    archetype: 'spores_druid',
    themeId: 'jungle',
    role: 'caster',
    visualKind: 'humanoid',
    name: 'Druida de Esporas',
    baseHp: 132,
    speed: 57,
    radius: 11.5,
    armor: 0.1,
    bounty: 16,
    gateDamage: 1,
    bodyColor: '#546b3e',
    shoulderColor: '#3c4f2b',
    helmColor: '#8db846',
    accentColor: '#c6f562',
    deathParticleColor: '#b5e853',
  },
  brood_queen: {
    archetype: 'brood_queen',
    themeId: 'jungle',
    role: 'boss',
    visualKind: 'spider',
    name: 'Reina Arácnida',
    baseHp: 1700,
    speed: 39,
    radius: 24.5,
    armor: 0.3,
    bounty: 100,
    gateDamage: 5,
    bodyColor: '#2c3824',
    shoulderColor: '#1b2416',
    helmColor: '#141c10',
    accentColor: '#c2f556',
    deathParticleColor: '#b5e853',
    isBoss: true,
  },

  // === NIVEL 5: Abismo Volcánico — Legión Demoníaca ===
  imp_raider: {
    archetype: 'imp_raider',
    themeId: 'volcano',
    role: 'grunt',
    visualKind: 'demon',
    name: 'Diablillo del Abismo',
    baseHp: 64,
    speed: 68,
    radius: 10.4,
    armor: 0.06,
    bounty: 7,
    gateDamage: 1,
    bodyColor: '#b54535',
    shoulderColor: '#852e24',
    helmColor: '#471a18',
    accentColor: '#ff7733',
    deathParticleColor: '#e05734',
  },
  hellhound: {
    archetype: 'hellhound',
    themeId: 'volcano',
    role: 'runner',
    visualKind: 'quadruped',
    name: 'Sabueso Infernal',
    baseHp: 44,
    speed: 110,
    radius: 9.8,
    armor: 0.05,
    bounty: 8,
    gateDamage: 1,
    bodyColor: '#4a2426',
    shoulderColor: '#2e1619',
    helmColor: '#1f0e11',
    accentColor: '#ff6429',
    deathParticleColor: '#ff6429',
  },
  obsidian_knight: {
    archetype: 'obsidian_knight',
    themeId: 'volcano',
    role: 'shield',
    visualKind: 'demon',
    name: 'Caballero de Obsidiana',
    baseHp: 172,
    speed: 49,
    radius: 13,
    armor: 0.46,
    bounty: 13,
    gateDamage: 1,
    bodyColor: '#362933',
    shoulderColor: '#241a22',
    helmColor: '#1a1118',
    accentColor: '#ff6338',
    deathParticleColor: '#d95032',
  },
  magma_golem: {
    archetype: 'magma_golem',
    themeId: 'volcano',
    role: 'brute',
    visualKind: 'golem',
    name: 'Gólem de Magma',
    baseHp: 360,
    speed: 42,
    radius: 18.2,
    armor: 0.24,
    bounty: 22,
    gateDamage: 2,
    bodyColor: '#3b292b',
    shoulderColor: '#291c1e',
    helmColor: '#1f1416',
    accentColor: '#ff6e26',
    deathParticleColor: '#ff7029',
  },
  chaos_warlock: {
    archetype: 'chaos_warlock',
    themeId: 'volcano',
    role: 'caster',
    visualKind: 'demon',
    name: 'Brujo del Caos',
    baseHp: 145,
    speed: 58,
    radius: 12,
    armor: 0.14,
    bounty: 17,
    gateDamage: 1,
    bodyColor: '#592335',
    shoulderColor: '#3b1523',
    helmColor: '#240c16',
    accentColor: '#ff622e',
    deathParticleColor: '#ff5a26',
  },
  archdemon_lord: {
    archetype: 'archdemon_lord',
    themeId: 'volcano',
    role: 'boss',
    visualKind: 'demon',
    name: 'Señor Archidemonio',
    baseHp: 1880,
    speed: 38,
    radius: 25,
    armor: 0.34,
    bounty: 115,
    gateDamage: 5,
    bodyColor: '#7a2026',
    shoulderColor: '#451218',
    helmColor: '#21090d',
    accentColor: '#ff702e',
    deathParticleColor: '#ff5a26',
    isBoss: true,
  },
};

export function createDefaultTowerSkills(): TowerSkillRanks {
  return { levelCap: 0, damage: 0, fireRate: 0, mastery: 0 };
}

export function createDefaultSkillTree(): SkillTreeState {
  return {
    startingGoldRank: 0,
    bountyRank: 0,
    towers: {
      ballista: createDefaultTowerSkills(),
      catapult: createDefaultTowerSkills(),
      tar: createDefaultTowerSkills(),
      cannon: createDefaultTowerSkills(),
      brazier: createDefaultTowerSkills(),
    },
  };
}

export function isTowerUnlocked(type: TowerType, unlockedLevelIndex: number): boolean {
  return TOWER_SPECS[type].requiredLevelIndex <= unlockedLevelIndex;
}

export function getTowerMaxInGameLevel(type: TowerType, skillTree: SkillTreeState): number {
  const capRank = Math.max(0, Math.min(5, skillTree.towers[type]?.levelCap ?? 0));
  return Math.min(ABSOLUTE_MAX_TOWER_LEVEL, BASE_MAX_TOWER_LEVEL + capRank);
}

export function getTowerUpgradeCost(
  type: TowerType,
  currentLevel: number,
  maxLevel: number
): number | null {
  if (currentLevel >= maxLevel || currentLevel >= ABSOLUTE_MAX_TOWER_LEVEL) {
    return null;
  }
  const spec = TOWER_SPECS[type];
  const nextLevel = currentLevel + 1;
  const specPremium = nextLevel === 5 || nextLevel === 10 ? 1.24 : 1.0;
  return Math.round(spec.cost * (0.56 + currentLevel * 0.34) * specPremium);
}

export function getPendingSpecializationTier(
  currentLevel: number,
  maxLevel: number
): 5 | 10 | null {
  if (currentLevel >= maxLevel) return null;
  if (currentLevel === 4) return 5;
  if (currentLevel === 9) return 10;
  return null;
}

export function computeTowerStats(
  type: TowerType,
  level: number,
  spec5: SpecBranch | null,
  spec10: SpecBranch | null,
  skillTree: SkillTreeState
): ComputedTowerStats {
  const spec = TOWER_SPECS[type];
  const skills = skillTree.towers[type] ?? createDefaultTowerSkills();
  const lvl = Math.max(1, Math.min(ABSOLUTE_MAX_TOWER_LEVEL, Math.floor(level)));
  const lvlSteps = lvl - 1;

  // Restored punchy tower damage & fire-rate scaling across levels 1..10
  let damage = spec.baseDamage * (1 + lvlSteps * 0.24) * (1 + skills.damage * 0.08);
  let fireRate = spec.baseFireRate * (1 + lvlSteps * 0.06) * (1 + skills.fireRate * 0.06);
  let range = (spec.baseRange + lvlSteps * 7) * (1 + skills.mastery * 0.04);
  let splashRadius = spec.baseSplashRadius
    ? (spec.baseSplashRadius + lvlSteps * 3.5) * (1 + skills.mastery * 0.05)
    : 0;
  let slowFactor = spec.baseSlowFactor
    ? Math.min(0.76, spec.baseSlowFactor + lvlSteps * 0.02 + skills.mastery * 0.02)
    : 0;
  let slowDuration = (spec.slowDuration ?? 0) * (1 + skills.mastery * 0.05);
  let pierceCount = spec.basePierceCount
    ? spec.basePierceCount + Math.floor(lvlSteps / 3)
    : 0;
  let armorPiercing = Boolean(spec.armorPiercing);
  let multiShot = 1;
  let burnDps =
    type === 'brazier'
      ? (8 + lvl * 3.0) * (1 + skills.mastery * 0.08)
      : type === 'tar'
      ? (6 + lvl * 2.0) * (1 + skills.mastery * 0.08)
      : 0;
  let bossDamageMultiplier = 1;
  let impactSlowFactor = 0;
  let knockbackForce = type === 'cannon' ? 90 : 0;

  // Apply Level 5 Specialization
  if (lvl >= 5 && spec5) {
    if (type === 'ballista') {
      if (spec5 === 'A') {
        multiShot = 2;
        damage *= 0.68;
      } else {
        damage *= 1.42;
        armorPiercing = true;
      }
    } else if (type === 'catapult') {
      if (spec5 === 'A') {
        burnDps += 11 + lvl * 1.5;
      } else {
        splashRadius *= 1.32;
        damage *= 1.28;
      }
    } else if (type === 'tar') {
      if (spec5 === 'A') {
        slowFactor = Math.min(0.78, slowFactor + 0.16);
        slowDuration *= 1.4;
      } else {
        burnDps *= 2.0;
      }
    } else if (type === 'cannon') {
      if (spec5 === 'A') {
        pierceCount += 3;
      } else {
        damage *= 1.44;
        knockbackForce += 45;
      }
    } else if (type === 'brazier') {
      if (spec5 === 'A') {
        range += 38;
      } else {
        damage *= 1.42;
        burnDps *= 1.5;
      }
    }
  }

  // Apply Level 10 Master Specialization
  if (lvl >= 10 && spec10) {
    if (type === 'ballista') {
      if (spec10 === 'A') {
        multiShot = Math.max(multiShot, 3);
        if (spec5 === 'B') damage *= 0.62;
        fireRate *= 1.22;
      } else {
        bossDamageMultiplier = 1.85;
        range += 45;
      }
    } else if (type === 'catapult') {
      if (spec10 === 'A') {
        fireRate *= 1.3;
      } else {
        damage *= 1.52;
        impactSlowFactor = 0.35;
      }
    } else if (type === 'tar') {
      if (spec10 === 'A') {
        splashRadius *= 1.38;
        slowFactor = Math.min(0.82, slowFactor + 0.08);
      } else {
        damage *= 1.45;
        burnDps *= 1.65;
        armorPiercing = true;
      }
    } else if (type === 'cannon') {
      if (spec10 === 'A') {
        fireRate *= 1.38;
        pierceCount += 2;
      } else {
        splashRadius = 56;
        damage *= 1.4;
      }
    } else if (type === 'brazier') {
      if (spec10 === 'A') {
        fireRate *= 1.28;
        impactSlowFactor = 0.25;
      } else {
        damage *= 1.68;
        burnDps *= 2.0;
      }
    }
  }

  return {
    damage: Math.max(1, Math.round(damage)),
    range: Math.round(range),
    fireRate: Number(fireRate.toFixed(2)),
    splashRadius: Math.round(splashRadius),
    slowFactor,
    slowDuration,
    pierceCount,
    armorPiercing,
    multiShot,
    burnDps: Number(burnDps.toFixed(1)),
    bossDamageMultiplier,
    impactSlowFactor,
    knockbackForce,
  };
}

export function getSkillNodeCost(
  category: 'startingGoldRank' | 'bountyRank' | keyof TowerSkillRanks,
  currentRank: number
): number | null {
  const table = SKILL_COSTS[category];
  if (currentRank < 0 || currentRank >= table.length) return null;
  return table[currentRank];
}

export function purchaseGlobalSkill(
  profile: ProfileSaveData,
  skill: 'startingGoldRank' | 'bountyRank'
): ProfileSaveData | null {
  const currentRank = profile.skillTree[skill];
  const cost = getSkillNodeCost(skill, currentRank);
  if (cost === null || profile.masteryPoints < cost) return null;

  return {
    ...profile,
    masteryPoints: profile.masteryPoints - cost,
    skillTree: {
      ...profile.skillTree,
      [skill]: currentRank + 1,
    },
  };
}

export function purchaseTowerSkill(
  profile: ProfileSaveData,
  towerType: TowerType,
  skill: keyof TowerSkillRanks
): ProfileSaveData | null {
  if (!isTowerUnlocked(towerType, profile.unlockedLevelIndex)) return null;
  const towerSkills = profile.skillTree.towers[towerType];
  const currentRank = towerSkills[skill];
  const cost = getSkillNodeCost(skill, currentRank);
  if (cost === null || profile.masteryPoints < cost) return null;

  return {
    ...profile,
    masteryPoints: profile.masteryPoints - cost,
    skillTree: {
      ...profile.skillTree,
      towers: {
        ...profile.skillTree.towers,
        [towerType]: {
          ...towerSkills,
          [skill]: currentRank + 1,
        },
      },
    },
  };
}

export function getEffectiveStartingGold(map: MapDefinition, skillTree: SkillTreeState): number {
  return map.startingGold + skillTree.startingGoldRank * 15;
}

export function getEffectiveBounty(baseBounty: number, skillTree: SkillTreeState): number {
  return Math.max(1, Math.round(baseBounty * (1 + skillTree.bountyRank * 0.08)));
}

export function getObstaclePolygon(obs: RectObstacle): Vec2[] {
  const { x, y, w, h, chamfer: c, notch } = obs;
  const pts: Vec2[] = [
    { x: x + c, y },
    { x: x + w - c, y },
    { x: x + w, y: y + c },
  ];
  if (notch) {
    const ny = y + h - notch.h;
    const nx = x + w - notch.w;
    const nc = Math.min(c, notch.h * 0.45);
    pts.push(
      { x: x + w, y: ny - nc },
      { x: x + w - nc, y: ny },
      { x: nx + nc * 0.4, y: ny },
      { x: nx, y: ny + nc * 0.4 },
      { x: nx, y: y + h - nc },
      { x: nx - nc, y: y + h }
    );
  } else {
    pts.push({ x: x + w, y: y + h - c }, { x: x + w - c, y: y + h });
  }
  pts.push({ x: x + c, y: y + h }, { x, y: y + h - c }, { x, y: y + c });
  return pts;
}

export function pointInPolygon(px: number, py: number, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointWalkable(map: MapDefinition, x: number, y: number, margin = 6): boolean {
  if (x < margin || y < margin || x > map.width - margin || y > map.height - margin) {
    return false;
  }
  if (!pointInPolygon(x, y, map.cavernPolygon)) {
    return false;
  }
  for (const obs of map.obstacles) {
    if (
      x >= obs.x - margin &&
      x <= obs.x + obs.w + margin &&
      y >= obs.y - margin &&
      y <= obs.y + obs.h + margin
    ) {
      const poly = getObstaclePolygon({
        ...obs,
        x: obs.x - margin,
        y: obs.y - margin,
        w: obs.w + margin * 2,
        h: obs.h + margin * 2,
      });
      if (pointInPolygon(x, y, poly)) {
        return false;
      }
    }
  }
  return true;
}

export interface FlowField {
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  walkable: Uint8Array;
  dist: Float32Array;
  dirX: Float32Array;
  dirY: Float32Array;
}

export function buildFlowField(map: MapDefinition): FlowField {
  const cols = map.gridCols;
  const rows = map.gridRows;
  const cellW = map.width / cols;
  const cellH = map.height / rows;
  const total = cols * rows;
  const walkable = new Uint8Array(total);
  const dist = new Float32Array(total);
  const dirX = new Float32Array(total);
  const dirY = new Float32Array(total);

  dist.fill(1e9);

  for (let r = 0; r < rows; r++) {
    const cy = (r + 0.5) * cellH;
    for (let c = 0; c < cols; c++) {
      const cx = (c + 0.5) * cellW;
      walkable[r * cols + c] = isPointWalkable(map, cx, cy, 4) ? 1 : 0;
    }
  }

  const goalCol = Math.max(0, Math.min(cols - 1, Math.floor(map.goal.x / cellW)));
  const goalRow = Math.max(0, Math.min(rows - 1, Math.floor(map.goal.y / cellH)));
  const queue: number[] = [];

  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const rr = goalRow + dr;
      const cc = goalCol + dc;
      if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) {
        const idx = rr * cols + cc;
        const dx = (cc + 0.5) * cellW - map.goal.x;
        const dy = (rr + 0.5) * cellH - map.goal.y;
        if (dx * dx + dy * dy <= (map.goal.radius + 14) * (map.goal.radius + 14)) {
          walkable[idx] = 1;
          dist[idx] = Math.hypot(dx, dy) / cellW;
          queue.push(idx);
        }
      }
    }
  }

  const neighbors: [number, number, number][] = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.4142],
    [1, -1, 1.4142],
    [-1, 1, 1.4142],
    [-1, -1, 1.4142],
  ];

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cr = Math.floor(cur / cols);
    const cc = cur % cols;
    const curDist = dist[cur];

    for (const [dc, dr, cost] of neighbors) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nIdx = nr * cols + nc;
      if (!walkable[nIdx]) continue;
      if (dc !== 0 && dr !== 0) {
        if (!walkable[cr * cols + nc] || !walkable[nr * cols + cc]) continue;
      }
      const nextDist = curDist + cost;
      if (nextDist + 1e-4 < dist[nIdx]) {
        dist[nIdx] = nextDist;
        queue.push(nIdx);
      }
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (!walkable[idx] || dist[idx] > 1e8) {
        let bestD = 1e9;
        let bx = 0;
        let by = 0;
        for (const [dc, dr] of neighbors) {
          const nc = c + dc;
          const nr = r + dr;
          if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
          const nIdx = nr * cols + nc;
          if (walkable[nIdx] && dist[nIdx] < bestD) {
            bestD = dist[nIdx];
            bx = dc;
            by = dr;
          }
        }
        const len = Math.hypot(bx, by) || 1;
        dirX[idx] = bx / len;
        dirY[idx] = by / len;
        continue;
      }

      const left = c > 0 && walkable[idx - 1] ? dist[idx - 1] : dist[idx] + 1.2;
      const right = c < cols - 1 && walkable[idx + 1] ? dist[idx + 1] : dist[idx] + 1.2;
      const up = r > 0 && walkable[idx - cols] ? dist[idx - cols] : dist[idx] + 1.2;
      const down = r < rows - 1 && walkable[idx + cols] ? dist[idx + cols] : dist[idx] + 1.2;

      let gx = left - right;
      let gy = up - down;
      const mag = Math.hypot(gx, gy);
      if (mag > 0.001) {
        gx /= mag;
        gy /= mag;
      } else {
        const dx = map.goal.x - (c + 0.5) * cellW;
        const dy = map.goal.y - (r + 0.5) * cellH;
        const dlen = Math.hypot(dx, dy) || 1;
        gx = dx / dlen;
        gy = dy / dlen;
      }
      dirX[idx] = gx;
      dirY[idx] = gy;
    }
  }

  return { cols, rows, cellW, cellH, walkable, dist, dirX, dirY };
}

export function sampleFlowField(
  field: FlowField,
  x: number,
  y: number
): { vx: number; vy: number; dist: number } {
  const c = Math.max(0, Math.min(field.cols - 1, Math.floor(x / field.cellW)));
  const r = Math.max(0, Math.min(field.rows - 1, Math.floor(y / field.cellH)));
  const idx = r * field.cols + c;
  return { vx: field.dirX[idx], vy: field.dirY[idx], dist: field.dist[idx] };
}

export function generateWavePlan(waveNumber: number, mapIndex: number): WavePlan {
  const w = Math.max(1, Math.floor(waveNumber));
  const theme = getThemeForMapIndex(mapIndex);
  const { grunt, runner, shield, brute, caster, boss } = theme.roster;

  const mapBonus = 1 + mapIndex * 0.16;
  const groups: WaveSpawnGroup[] = [];
  const isBossWave = w >= 10 && w % 5 === 0;

  const gruntCount = Math.round((20 + w * 7 + Math.min(w, 22) * 1.8) * mapBonus);
  const gruntInterval = Math.max(0.085, 0.38 - w * 0.015);

  if (w === 1) {
    groups.push({
      archetype: grunt,
      count: Math.round(22 * mapBonus),
      interval: 0.38,
      delayStart: 0,
    });
  } else if (w === 2) {
    groups.push(
      { archetype: grunt, count: Math.round(25 * mapBonus), interval: 0.32, delayStart: 0 },
      { archetype: runner, count: Math.round(12 * mapBonus), interval: 0.25, delayStart: 4.0 }
    );
  } else if (w === 3) {
    groups.push(
      { archetype: grunt, count: Math.round(32 * mapBonus), interval: 0.26, delayStart: 0 },
      { archetype: runner, count: Math.round(18 * mapBonus), interval: 0.22, delayStart: 3.2 }
    );
  } else {
    groups.push({
      archetype: grunt,
      count: gruntCount,
      interval: gruntInterval,
      delayStart: 0,
    });

    const runnerCount = Math.round((10 + w * 2.6) * mapBonus);
    groups.push({
      archetype: runner,
      count: runnerCount,
      interval: Math.max(0.08, 0.24 - w * 0.008),
      delayStart: 2.4,
    });

    if (w >= 4) {
      const shieldCount = Math.round((6 + (w - 3) * 2.4) * mapBonus);
      groups.push({
        archetype: shield,
        count: shieldCount,
        interval: Math.max(0.22, 0.55 - w * 0.015),
        delayStart: 1.4,
      });
    }

    if (w >= 5) {
      const bruteCount = Math.round((3 + (w - 4) * 1.4) * mapBonus);
      groups.push({
        archetype: brute,
        count: bruteCount,
        interval: Math.max(0.45, 1.15 - w * 0.025),
        delayStart: 3.5,
      });
    }

    if (w >= 7) {
      const casterCount = Math.round((2 + Math.floor((w - 5) * 0.75)) * mapBonus);
      groups.push({
        archetype: caster,
        count: casterCount,
        interval: Math.max(0.7, 1.6 - w * 0.03),
        delayStart: 4.5,
      });
    }

    if (isBossWave) {
      const bossCount = Math.max(1, Math.floor((w - 5) / 5));
      groups.push({
        archetype: boss,
        count: bossCount,
        interval: 2.8,
        delayStart: 5.0,
      });
    }
  }

  const totalEnemies = groups.reduce((acc, g) => acc + g.count, 0);
  const clearBonus = Math.round((26 + w * 7) * (isBossWave ? 1.45 : 1));

  let title = theme.waveTitles.default;
  if (w === 1) title = theme.waveTitles.wave1;
  else if (w === 4) title = theme.waveTitles.wave4;
  else if (w === 5) title = theme.waveTitles.wave5;
  else if (w === 7) title = theme.waveTitles.wave7;
  else if (w === UNLOCK_WAVE_THRESHOLD) title = theme.waveTitles.wave15;
  else if (w > UNLOCK_WAVE_THRESHOLD && isBossWave) title = theme.waveTitles.endlessBoss;
  else if (isBossWave) title = theme.waveTitles.boss;
  else if (w > UNLOCK_WAVE_THRESHOLD) title = theme.waveTitles.endless;

  return {
    waveNumber: w,
    title,
    isBossWave,
    totalEnemies,
    groups,
    clearBonus,
  };
}

export function getEnemyScaledHp(archetype: EnemyArchetype, waveNumber: number, mapIndex: number): number {
  const base = ENEMY_SPECS[archetype].baseHp;
  const w = Math.max(1, waveNumber);
  const linear = 1 + (w - 1) * 0.16;
  const expBoost = w > 12 ? Math.pow(1.075, w - 12) : 1;
  const mapScale = 1 + mapIndex * 0.15;
  return Math.round(base * linear * expBoost * mapScale);
}

export function getEnemyScaledSpeed(archetype: EnemyArchetype, waveNumber: number): number {
  const base = ENEMY_SPECS[archetype].speed;
  const speedRamp = 1 + Math.min(0.48, Math.max(0, waveNumber - 1) * 0.015);
  return base * speedRamp;
}

export function calculateDamageAfterArmor(
  rawDamage: number,
  armor: number,
  armorPiercing: boolean
): number {
  const effectiveArmor = armorPiercing ? armor * 0.15 : armor;
  return Math.max(1, Math.round(rawDamage * (1 - Math.max(0, Math.min(0.8, effectiveArmor)))));
}

export function getTowerSellRefund(totalInvested: number): number {
  return Math.round(totalInvested * SELL_REFUND_RATIO);
}

export function computeProgressionAfterWaveClear(
  profile: ProfileSaveData,
  mapId: string,
  mapIndex: number,
  clearedWave: number,
  totalMapsCount = MAPS.length
): {
  updatedProfile: ProfileSaveData;
  newlyUnlockedMapIndex: number | null;
  masteryReward: number;
} {
  const prevBest = profile.bestWaveByMap[mapId] ?? 0;
  const nextBest = Math.max(prevBest, clearedWave);

  let nextUnlocked = profile.unlockedLevelIndex;
  let newlyUnlockedMapIndex: number | null = null;

  if (
    clearedWave >= UNLOCK_WAVE_THRESHOLD &&
    mapIndex >= profile.unlockedLevelIndex &&
    mapIndex + 1 < totalMapsCount
  ) {
    nextUnlocked = mapIndex + 1;
    newlyUnlockedMapIndex = nextUnlocked;
  }

  const isBoss = clearedWave >= 5 && clearedWave % 5 === 0;
  const masteryReward = 2 + (isBoss ? 3 : 0) + (newlyUnlockedMapIndex !== null ? 8 : 0);

  return {
    updatedProfile: {
      ...profile,
      unlockedLevelIndex: nextUnlocked,
      masteryPoints: profile.masteryPoints + masteryReward,
      bestWaveByMap: {
        ...profile.bestWaveByMap,
        [mapId]: nextBest,
      },
    },
    newlyUnlockedMapIndex,
    masteryReward,
  };
}

export function createDefaultProfile(): ProfileSaveData {
  return {
    version: 2,
    unlockedLevelIndex: 0,
    masteryPoints: 0,
    skillTree: createDefaultSkillTree(),
    bestWaveByMap: {},
    totalKills: 0,
    muted: false,
    activeRun: null,
  };
}

function sanitizeTowerSkillRanks(raw: unknown): TowerSkillRanks {
  const obj = raw && typeof raw === 'object' ? (raw as Partial<TowerSkillRanks>) : {};
  const clamp = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(5, Math.floor(v))) : 0;
  return {
    levelCap: clamp(obj.levelCap),
    damage: clamp(obj.damage),
    fireRate: clamp(obj.fireRate),
    mastery: clamp(obj.mastery),
  };
}

export function parseProfileJson(raw: string | null): ProfileSaveData {
  if (!raw) return createDefaultProfile();
  try {
    const parsed = JSON.parse(raw) as Partial<ProfileSaveData>;
    const unlocked =
      typeof parsed.unlockedLevelIndex === 'number'
        ? Math.max(0, Math.min(MAPS.length - 1, Math.floor(parsed.unlockedLevelIndex)))
        : 0;

    const bestWaveByMap: Record<string, number> = {};
    if (parsed.bestWaveByMap && typeof parsed.bestWaveByMap === 'object') {
      for (const [k, v] of Object.entries(parsed.bestWaveByMap)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          bestWaveByMap[k] = Math.floor(v);
        }
      }
    }

    const rawTree =
      parsed.skillTree && typeof parsed.skillTree === 'object'
        ? (parsed.skillTree as Partial<SkillTreeState>)
        : {};
    const rawTowers =
      rawTree.towers && typeof rawTree.towers === 'object'
        ? (rawTree.towers as Partial<Record<TowerType, unknown>>)
        : {};

    const clampGlobal = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(4, Math.floor(v))) : 0;

    const skillTree: SkillTreeState = {
      startingGoldRank: clampGlobal(rawTree.startingGoldRank),
      bountyRank: clampGlobal(rawTree.bountyRank),
      towers: {
        ballista: sanitizeTowerSkillRanks(rawTowers.ballista),
        catapult: sanitizeTowerSkillRanks(rawTowers.catapult),
        tar: sanitizeTowerSkillRanks(rawTowers.tar),
        cannon: sanitizeTowerSkillRanks(rawTowers.cannon),
        brazier: sanitizeTowerSkillRanks(rawTowers.brazier),
      },
    };

    let activeRun: SavedRunState | null = null;
    if (
      parsed.activeRun &&
      typeof parsed.activeRun === 'object' &&
      typeof parsed.activeRun.mapId === 'string' &&
      typeof parsed.activeRun.wave === 'number' &&
      typeof parsed.activeRun.gold === 'number' &&
      typeof parsed.activeRun.lives === 'number' &&
      Array.isArray(parsed.activeRun.towers)
    ) {
      activeRun = parsed.activeRun;
    }

    return {
      version: 2,
      unlockedLevelIndex: unlocked,
      masteryPoints:
        typeof parsed.masteryPoints === 'number' && Number.isFinite(parsed.masteryPoints)
          ? Math.max(0, Math.floor(parsed.masteryPoints))
          : 0,
      skillTree,
      bestWaveByMap,
      totalKills:
        typeof parsed.totalKills === 'number' && Number.isFinite(parsed.totalKills)
          ? Math.max(0, Math.floor(parsed.totalKills))
          : 0,
      muted: Boolean(parsed.muted),
      activeRun,
    };
  } catch {
    return createDefaultProfile();
  }
}

export function loadProfileFromStorage(): ProfileSaveData {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultProfile();
  }
  try {
    return parseProfileJson(window.localStorage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfileToStorage(profile: ProfileSaveData): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
