import { MAPS } from './maps';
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
    cost: 55,
    baseRange: 205,
    baseDamage: 11,
    baseFireRate: 1.45,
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
    cost: 105,
    baseRange: 255,
    baseDamage: 24,
    baseFireRate: 0.46,
    baseSplashRadius: 62,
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
    cost: 85,
    baseRange: 190,
    baseDamage: 7,
    baseFireRate: 0.72,
    baseSplashRadius: 56,
    baseSlowFactor: 0.34,
    slowDuration: 3.1,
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
    cost: 140,
    baseRange: 240,
    baseDamage: 34,
    baseFireRate: 0.58,
    basePierceCount: 2,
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
    cost: 125,
    baseRange: 138,
    baseDamage: 15,
    baseFireRate: 0.88,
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
  orc_grunt: {
    archetype: 'orc_grunt',
    name: 'Orco Saqueador',
    baseHp: 92,
    speed: 64,
    radius: 10.5,
    armor: 0.08,
    bounty: 5,
    gateDamage: 1,
    bodyColor: '#7d927f',
    shoulderColor: '#667a69',
    helmColor: '#374239',
  },
  orc_runner: {
    archetype: 'orc_runner',
    name: 'Orco Explorador',
    baseHp: 58,
    speed: 98,
    radius: 8.5,
    armor: 0,
    bounty: 5,
    gateDamage: 1,
    bodyColor: '#8ba389',
    shoulderColor: '#70876f',
    helmColor: '#414f41',
  },
  orc_shield: {
    archetype: 'orc_shield',
    name: 'Orco Escudero',
    baseHp: 215,
    speed: 52,
    radius: 12.2,
    armor: 0.48,
    bounty: 9,
    gateDamage: 1,
    bodyColor: '#6d8075',
    shoulderColor: '#52615b',
    helmColor: '#2d363a',
  },
  orc_brute: {
    archetype: 'orc_brute',
    name: 'Orco Bruto',
    baseHp: 440,
    speed: 45,
    radius: 16.5,
    armor: 0.28,
    bounty: 15,
    gateDamage: 2,
    bodyColor: '#6c8170',
    shoulderColor: '#556859',
    helmColor: '#252e27',
  },
  orc_shaman: {
    archetype: 'orc_shaman',
    name: 'Chamán Orco',
    baseHp: 195,
    speed: 58,
    radius: 11.5,
    armor: 0.14,
    bounty: 12,
    gateDamage: 1,
    bodyColor: '#6c7963',
    shoulderColor: '#53433b',
    helmColor: '#8f4f28',
  },
  orc_warlord: {
    archetype: 'orc_warlord',
    name: 'Jefe de Guerra Orco',
    baseHp: 2200,
    speed: 37,
    radius: 23,
    armor: 0.38,
    bounty: 75,
    gateDamage: 5,
    bodyColor: '#4b5c4d',
    shoulderColor: '#363f38',
    helmColor: '#1f2428',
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

  // Measured linear-ish scaling so upgrades matter without trivializing hordes
  let damage = spec.baseDamage * (1 + lvlSteps * 0.16) * (1 + skills.damage * 0.06);
  let fireRate = spec.baseFireRate * (1 + lvlSteps * 0.05) * (1 + skills.fireRate * 0.05);
  let range = (spec.baseRange + lvlSteps * 6) * (1 + skills.mastery * 0.04);
  let splashRadius = spec.baseSplashRadius
    ? (spec.baseSplashRadius + lvlSteps * 3) * (1 + skills.mastery * 0.05)
    : 0;
  let slowFactor = spec.baseSlowFactor
    ? Math.min(0.74, spec.baseSlowFactor + lvlSteps * 0.02 + skills.mastery * 0.02)
    : 0;
  let slowDuration = (spec.slowDuration ?? 0) * (1 + skills.mastery * 0.05);
  let pierceCount = spec.basePierceCount
    ? spec.basePierceCount + Math.floor(lvlSteps / 3)
    : 0;
  let armorPiercing = Boolean(spec.armorPiercing);
  let multiShot = 1;
  let burnDps =
    type === 'brazier'
      ? (4 + lvl * 1.6) * (1 + skills.mastery * 0.08)
      : type === 'tar'
      ? (3.5 + lvl * 1.1) * (1 + skills.mastery * 0.08)
      : 0;
  let bossDamageMultiplier = 1;
  let impactSlowFactor = 0;
  let knockbackForce = type === 'cannon' ? 85 : 0;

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
  const mapBonus = 1 + mapIndex * 0.16;
  const groups: WaveSpawnGroup[] = [];
  const isBossWave = w >= 10 && w % 5 === 0;

  const gruntCount = Math.round((20 + w * 7 + Math.min(w, 22) * 1.8) * mapBonus);
  const gruntInterval = Math.max(0.085, 0.38 - w * 0.015);

  if (w === 1) {
    groups.push({
      archetype: 'orc_grunt',
      count: Math.round(22 * mapBonus),
      interval: 0.38,
      delayStart: 0,
    });
  } else if (w === 2) {
    groups.push(
      { archetype: 'orc_grunt', count: Math.round(25 * mapBonus), interval: 0.32, delayStart: 0 },
      { archetype: 'orc_runner', count: Math.round(12 * mapBonus), interval: 0.25, delayStart: 4.0 }
    );
  } else if (w === 3) {
    groups.push(
      { archetype: 'orc_grunt', count: Math.round(32 * mapBonus), interval: 0.26, delayStart: 0 },
      { archetype: 'orc_runner', count: Math.round(18 * mapBonus), interval: 0.22, delayStart: 3.2 }
    );
  } else {
    groups.push({
      archetype: 'orc_grunt',
      count: gruntCount,
      interval: gruntInterval,
      delayStart: 0,
    });

    const runnerCount = Math.round((10 + w * 2.6) * mapBonus);
    groups.push({
      archetype: 'orc_runner',
      count: runnerCount,
      interval: Math.max(0.08, 0.24 - w * 0.008),
      delayStart: 2.4,
    });

    if (w >= 4) {
      const shieldCount = Math.round((6 + (w - 3) * 2.4) * mapBonus);
      groups.push({
        archetype: 'orc_shield',
        count: shieldCount,
        interval: Math.max(0.22, 0.55 - w * 0.015),
        delayStart: 1.4,
      });
    }

    if (w >= 5) {
      const bruteCount = Math.round((3 + (w - 4) * 1.4) * mapBonus);
      groups.push({
        archetype: 'orc_brute',
        count: bruteCount,
        interval: Math.max(0.45, 1.15 - w * 0.025),
        delayStart: 3.5,
      });
    }

    if (w >= 7) {
      const shamanCount = Math.round((2 + Math.floor((w - 5) * 0.75)) * mapBonus);
      groups.push({
        archetype: 'orc_shaman',
        count: shamanCount,
        interval: Math.max(0.7, 1.6 - w * 0.03),
        delayStart: 4.5,
      });
    }

    if (isBossWave) {
      const bossCount = Math.max(1, Math.floor((w - 5) / 5));
      groups.push({
        archetype: 'orc_warlord',
        count: bossCount,
        interval: 2.8,
        delayStart: 5.0,
      });
    }
  }

  const totalEnemies = groups.reduce((acc, g) => acc + g.count, 0);
  const clearBonus = Math.round((26 + w * 7) * (isBossWave ? 1.45 : 1));

  let title = 'Horda de Orcos';
  if (w === 1) title = 'Vanguardia Orca';
  else if (w === 4) title = 'Muro de Escudos';
  else if (w === 5) title = 'Brutos de Guerra';
  else if (w === 7) title = 'Tambores de Chamán';
  else if (w === UNLOCK_WAVE_THRESHOLD) title = 'Asalto del Jefe de Guerra';
  else if (w > UNLOCK_WAVE_THRESHOLD && isBossWave) title = 'Marea Imparable';
  else if (isBossWave) title = 'Señor de la Horda';
  else if (w > UNLOCK_WAVE_THRESHOLD) title = 'Asedio Interminable';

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
  const linear = 1 + (w - 1) * 0.19;
  const expBoost = w > 10 ? Math.pow(1.095, w - 10) : 1;
  const mapScale = 1 + mapIndex * 0.2;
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
