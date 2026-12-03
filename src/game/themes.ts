import type { EnemyArchetype, EnemyRole, LevelThemeId } from './types';

export interface LevelThemeConfig {
  id: LevelThemeId;
  themeName: string;
  factionName: string;
  factionPlural: string;
  badgeColor: string;
  outerRockBg: string;
  outerRockStrata: string;
  floorCenter: string;
  floorMid: string;
  floorEdge: string;
  seamColor: string;
  fleckDark: string;
  fleckLight: string;
  obstacleTop: string;
  obstacleBottom: string;
  obstacleHighlight: string;
  torchPoolInner: [number, number, number];
  torchPoolMid: [number, number, number];
  torchPoolOuter: [number, number, number];
  torchFlameColor: string;
  torchCoreColor: string;
  torchHaloRgba: string;
  auraColor: string;
  roster: Record<EnemyRole, EnemyArchetype>;
  waveTitles: {
    default: string;
    wave1: string;
    wave4: string;
    wave5: string;
    wave7: string;
    wave15: string;
    boss: string;
    endlessBoss: string;
    endless: string;
  };
}

export const LEVEL_THEMES: Record<LevelThemeId, LevelThemeConfig> = {
  cavern: {
    id: 'cavern',
    themeName: 'Caverna de Piedra',
    factionName: 'Horda de Orcos',
    factionPlural: 'Orcos',
    badgeColor: '#d9a441',
    outerRockBg: '#242a35',
    outerRockStrata: 'rgba(10, 13, 19, 0.28)',
    floorCenter: '#78849a',
    floorMid: '#687489',
    floorEdge: '#586377',
    seamColor: 'rgba(20, 26, 36, 0.08)',
    fleckDark: 'rgba(18, 22, 30, 0.42)',
    fleckLight: 'rgba(205, 215, 232, 0.22)',
    obstacleTop: '#374050',
    obstacleBottom: '#282e3a',
    obstacleHighlight: 'rgba(255, 255, 255, 0.06)',
    torchPoolInner: [255, 208, 148],
    torchPoolMid: [255, 182, 120],
    torchPoolOuter: [242, 152, 98],
    torchFlameColor: '#f5a623',
    torchCoreColor: '#fff0be',
    torchHaloRgba: 'rgba(255, 198, 118, 0.18)',
    auraColor: '#f5a623',
    roster: {
      grunt: 'orc_grunt',
      runner: 'orc_runner',
      shield: 'orc_shield',
      brute: 'orc_brute',
      caster: 'orc_shaman',
      boss: 'orc_warlord',
    },
    waveTitles: {
      default: 'Horda de Orcos',
      wave1: 'Vanguardia Orca',
      wave4: 'Muro de Escudos',
      wave5: 'Brutos de Guerra',
      wave7: 'Tambores de Chamán',
      wave15: 'Asalto del Jefe de Guerra',
      boss: 'Señor de la Horda',
      endlessBoss: 'Marea Imparable',
      endless: 'Asedio Interminable',
    },
  },
  crypt: {
    id: 'crypt',
    themeName: 'Cripta Maldita',
    factionName: 'Legión No-Muerta',
    factionPlural: 'No-Muertos',
    badgeColor: '#45e0a8',
    outerRockBg: '#192123',
    outerRockStrata: 'rgba(7, 13, 14, 0.36)',
    floorCenter: '#61716c',
    floorMid: '#50605b',
    floorEdge: '#3e4c49',
    seamColor: 'rgba(10, 18, 16, 0.14)',
    fleckDark: 'rgba(14, 22, 20, 0.45)',
    fleckLight: 'rgba(205, 220, 210, 0.28)',
    obstacleTop: '#2f3b3c',
    obstacleBottom: '#20282a',
    obstacleHighlight: 'rgba(110, 235, 190, 0.10)',
    torchPoolInner: [148, 255, 214],
    torchPoolMid: [76, 218, 172],
    torchPoolOuter: [44, 156, 128],
    torchFlameColor: '#45e0a8',
    torchCoreColor: '#d9fff1',
    torchHaloRgba: 'rgba(92, 240, 186, 0.20)',
    auraColor: '#45e0a8',
    roster: {
      grunt: 'skeleton_footman',
      runner: 'ghoul_stalker',
      shield: 'bone_sentinel',
      brute: 'crypt_abomination',
      caster: 'necromancer',
      boss: 'lich_king',
    },
    waveTitles: {
      default: 'Legión de los Caídos',
      wave1: 'Alzamiento de Huesos',
      wave4: 'Falange Ósea',
      wave5: 'Abominaciones de Cripta',
      wave7: 'Coro de Nigromantes',
      wave15: 'Despertar del Rey Exánime',
      boss: 'Soberano Espectral',
      endlessBoss: 'Eclipse Necrótico',
      endless: 'Plaga Interminable',
    },
  },
  glacier: {
    id: 'glacier',
    themeName: 'Fortaleza Helada',
    factionName: 'Tribus del Hielo',
    factionPlural: 'Hielo',
    badgeColor: '#66d9ff',
    outerRockBg: '#182433',
    outerRockStrata: 'rgba(9, 17, 29, 0.34)',
    floorCenter: '#90aec7',
    floorMid: '#7795b0',
    floorEdge: '#5e7a96',
    seamColor: 'rgba(20, 42, 68, 0.12)',
    fleckDark: 'rgba(26, 48, 72, 0.32)',
    fleckLight: 'rgba(235, 248, 255, 0.45)',
    obstacleTop: '#36506b',
    obstacleBottom: '#23364b',
    obstacleHighlight: 'rgba(175, 230, 255, 0.22)',
    torchPoolInner: [175, 238, 255],
    torchPoolMid: [102, 206, 248],
    torchPoolOuter: [68, 154, 214],
    torchFlameColor: '#5cd6ff',
    torchCoreColor: '#e8fbff',
    torchHaloRgba: 'rgba(110, 220, 255, 0.22)',
    auraColor: '#66d9ff',
    roster: {
      grunt: 'frost_raider',
      runner: 'ice_wolf',
      shield: 'glacier_guard',
      brute: 'frost_yeti',
      caster: 'cryomancer',
      boss: 'frost_titan',
    },
    waveTitles: {
      default: 'Horda del Invierno',
      wave1: 'Tormenta del Norte',
      wave4: 'Muralla Glacial',
      wave5: 'Estampida de Yetis',
      wave7: 'Vientos de Criomante',
      wave15: 'Furia del Titán Helado',
      boss: 'Coloso de Escarcha',
      endlessBoss: 'Era Glacial Eterna',
      endless: 'Ventisca Interminable',
    },
  },
  jungle: {
    id: 'jungle',
    themeName: 'Ruinas de la Selva',
    factionName: 'Horda Silvana y Arácnida',
    factionPlural: 'Selva',
    badgeColor: '#a8de4b',
    outerRockBg: '#1c2419',
    outerRockStrata: 'rgba(10, 16, 9, 0.36)',
    floorCenter: '#74845e',
    floorMid: '#62724e',
    floorEdge: '#4e5c3e',
    seamColor: 'rgba(22, 32, 16, 0.14)',
    fleckDark: 'rgba(24, 34, 18, 0.42)',
    fleckLight: 'rgba(202, 224, 146, 0.26)',
    obstacleTop: '#3a4630',
    obstacleBottom: '#273020',
    obstacleHighlight: 'rgba(164, 214, 92, 0.14)',
    torchPoolInner: [215, 248, 134],
    torchPoolMid: [164, 214, 86],
    torchPoolOuter: [108, 158, 58],
    torchFlameColor: '#b5e853',
    torchCoreColor: '#f2ffd1',
    torchHaloRgba: 'rgba(178, 232, 86, 0.20)',
    auraColor: '#b5e853',
    roster: {
      grunt: 'goblin_skirmisher',
      runner: 'venom_spider',
      shield: 'bark_guardian',
      brute: 'swamp_troll',
      caster: 'spores_druid',
      boss: 'brood_queen',
    },
    waveTitles: {
      default: 'Enjambre de la Espesura',
      wave1: 'Emboscada de Trasgos',
      wave4: 'Guardianes de Corteza',
      wave5: 'Trols del Pantano',
      wave7: 'Esporas de Druida',
      wave15: 'Matriarca de la Telaraña',
      boss: 'Reina del Nido',
      endlessBoss: 'Plaga Primordial',
      endless: 'Jungla Interminable',
    },
  },
  volcano: {
    id: 'volcano',
    themeName: 'Abismo Volcánico',
    factionName: 'Legión Demoníaca',
    factionPlural: 'Demonios',
    badgeColor: '#ff5e3a',
    outerRockBg: '#1c1518',
    outerRockStrata: 'rgba(10, 6, 8, 0.42)',
    floorCenter: '#614d50',
    floorMid: '#4f3d41',
    floorEdge: '#3d2e32',
    seamColor: 'rgba(255, 92, 42, 0.14)',
    fleckDark: 'rgba(16, 10, 12, 0.48)',
    fleckLight: 'rgba(255, 130, 66, 0.28)',
    obstacleTop: '#2e2228',
    obstacleBottom: '#1c1419',
    obstacleHighlight: 'rgba(255, 104, 52, 0.18)',
    torchPoolInner: [255, 168, 96],
    torchPoolMid: [255, 102, 48],
    torchPoolOuter: [204, 52, 32],
    torchFlameColor: '#ff5a26',
    torchCoreColor: '#ffe3a8',
    torchHaloRgba: 'rgba(255, 96, 44, 0.24)',
    auraColor: '#ff5a26',
    roster: {
      grunt: 'imp_raider',
      runner: 'hellhound',
      shield: 'obsidian_knight',
      brute: 'magma_golem',
      caster: 'chaos_warlock',
      boss: 'archdemon_lord',
    },
    waveTitles: {
      default: 'Legión de las Cenizas',
      wave1: 'Incursión de Diablillos',
      wave4: 'Caballeros de Obsidiana',
      wave5: 'Gólems de Magma',
      wave7: 'Aquellarre del Caos',
      wave15: 'Advenimiento del Archidemonio',
      boss: 'Señor del Abismo',
      endlessBoss: 'Apocalipsis Infernal',
      endless: 'Infierno Interminable',
    },
  },
};

export const LEVEL_THEME_ORDER: LevelThemeId[] = [
  'cavern',
  'crypt',
  'glacier',
  'jungle',
  'volcano',
];

export function getThemeForMapIndex(mapIndex: number): LevelThemeConfig {
  const id = LEVEL_THEME_ORDER[Math.max(0, Math.min(LEVEL_THEME_ORDER.length - 1, mapIndex))];
  return LEVEL_THEMES[id];
}
