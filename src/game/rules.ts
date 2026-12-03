import { MAPS } from './maps';
import type {
  EnemyArchetype,
  EnemySpec,
  MapDefinition,
  ProfileSaveData,
  RectObstacle,
  SavedRunState,
  TowerSpec,
  TowerType,
  Vec2,
  WavePlan,
  WaveSpawnGroup,
} from './types';

export const SAVE_STORAGE_KEY = 'bastion_de_hierro_save_v1';
export const UNLOCK_WAVE_THRESHOLD = 15;
export const SELL_REFUND_RATIO = 0.7;

export const TOWER_ORDER: TowerType[] = ['ballista', 'catapult', 'tar', 'cannon', 'brazier'];

export const TOWER_SPECS: Record<TowerType, TowerSpec> = {
  ballista: {
    type: 'ballista',
    name: 'Ballesta',
    shortRole: 'Rápida · Objetivo único',
    hotkey: '1',
    cost: 50,
    upgradeCosts: [65, 115],
    range: [215, 245, 280],
    damage: [22, 38, 62],
    fireRate: [2.1, 2.7, 3.4],
    accentColor: '#d9a441',
  },
  catapult: {
    type: 'catapult',
    name: 'Trabuco',
    shortRole: 'Área masiva · Hordas',
    hotkey: '2',
    cost: 95,
    upgradeCosts: [110, 175],
    range: [265, 295, 330],
    damage: [48, 84, 138],
    fireRate: [0.58, 0.68, 0.8],
    splashRadius: [68, 82, 98],
    accentColor: '#e07a3d',
  },
  tar: {
    type: 'tar',
    name: 'Alquitrán',
    shortRole: 'Ralentiza y quema',
    hotkey: '3',
    cost: 75,
    upgradeCosts: [85, 135],
    range: [195, 225, 255],
    damage: [14, 24, 38],
    fireRate: [0.85, 1.0, 1.15],
    splashRadius: [60, 74, 88],
    slowFactor: [0.42, 0.52, 0.62],
    slowDuration: 3.4,
    accentColor: '#8d99ae',
  },
  cannon: {
    type: 'cannon',
    name: 'Cañón Pesado',
    shortRole: 'Perfora filas y armadura',
    hotkey: '4',
    cost: 125,
    upgradeCosts: [145, 225],
    range: [250, 280, 315],
    damage: [68, 118, 190],
    fireRate: [0.72, 0.85, 1.0],
    pierceCount: [3, 4, 6],
    armorPiercing: true,
    accentColor: '#c95d4c',
  },
  brazier: {
    type: 'brazier',
    name: 'Brasero Rúnico',
    shortRole: 'Anillo ígneo cercano',
    hotkey: '5',
    cost: 110,
    upgradeCosts: [125, 195],
    range: [145, 168, 192],
    damage: [30, 52, 86],
    fireRate: [1.1, 1.32, 1.55],
    armorPiercing: true,
    accentColor: '#f5a623',
  },
};

export const ENEMY_SPECS: Record<EnemyArchetype, EnemySpec> = {
  orc_grunt: {
    archetype: 'orc_grunt',
    name: 'Orco Saqueador',
    baseHp: 58,
    speed: 64,
    radius: 10.5,
    armor: 0.05,
    bounty: 6,
    gateDamage: 1,
    bodyColor: '#7d927f',
    shoulderColor: '#667a69',
    helmColor: '#374239',
  },
  orc_runner: {
    archetype: 'orc_runner',
    name: 'Orco Explorador',
    baseHp: 38,
    speed: 98,
    radius: 8.5,
    armor: 0,
    bounty: 6,
    gateDamage: 1,
    bodyColor: '#8ba389',
    shoulderColor: '#70876f',
    helmColor: '#414f41',
  },
  orc_shield: {
    archetype: 'orc_shield',
    name: 'Orco Escudero',
    baseHp: 130,
    speed: 52,
    radius: 12.2,
    armor: 0.42,
    bounty: 11,
    gateDamage: 1,
    bodyColor: '#6d8075',
    shoulderColor: '#52615b',
    helmColor: '#2d363a',
  },
  orc_brute: {
    archetype: 'orc_brute',
    name: 'Orco Bruto',
    baseHp: 265,
    speed: 45,
    radius: 16.5,
    armor: 0.24,
    bounty: 18,
    gateDamage: 2,
    bodyColor: '#6c8170',
    shoulderColor: '#556859',
    helmColor: '#252e27',
  },
  orc_shaman: {
    archetype: 'orc_shaman',
    name: 'Chamán Orco',
    baseHp: 120,
    speed: 58,
    radius: 11.5,
    armor: 0.1,
    bounty: 15,
    gateDamage: 1,
    bodyColor: '#6c7963',
    shoulderColor: '#53433b',
    helmColor: '#8f4f28',
  },
  orc_warlord: {
    archetype: 'orc_warlord',
    name: 'Jefe de Guerra Orco',
    baseHp: 1250,
    speed: 37,
    radius: 23,
    armor: 0.35,
    bounty: 85,
    gateDamage: 5,
    bodyColor: '#4b5c4d',
    shoulderColor: '#363f38',
    helmColor: '#1f2428',
    isBoss: true,
  },
};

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
    // Quick AABB reject with margin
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

  // Ensure goal cells and spawn cells are walkable so BFS always connects cleanly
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

  // Dijkstra-like weighted BFS (8-directional with 1 and sqrt(2) costs)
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
      // Prevent diagonal corner cutting across solid walls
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

  // Compute smooth normalized flow vectors from distance gradient
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (!walkable[idx] || dist[idx] > 1e8) {
        // Push gently toward nearest walkable neighbor if slightly clipped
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

/**
 * Generates endless, massive medieval orc waves.
 * Wave 1 is pure Orc Grunts; waves scale dramatically in count, mix, and HP.
 * Every 5 waves brings heavy elites; every 5th wave from 10 onward includes a Warlord Boss.
 */
export function generateWavePlan(waveNumber: number, mapIndex: number): WavePlan {
  const w = Math.max(1, Math.floor(waveNumber));
  const mapBonus = 1 + mapIndex * 0.14;
  const groups: WaveSpawnGroup[] = [];
  const isBossWave = w >= 10 && w % 5 === 0;

  // Base massive orc pack count escalates steadily and endlessly
  const gruntCount = Math.round((20 + w * 7 + Math.min(w, 20) * 1.8) * mapBonus);
  const gruntInterval = Math.max(0.085, 0.38 - w * 0.015);

  if (w === 1) {
    groups.push({
      archetype: 'orc_grunt',
      count: Math.round(24 * mapBonus),
      interval: 0.34,
      delayStart: 0,
    });
  } else if (w === 2) {
    groups.push(
      { archetype: 'orc_grunt', count: Math.round(26 * mapBonus), interval: 0.3, delayStart: 0 },
      { archetype: 'orc_runner', count: Math.round(12 * mapBonus), interval: 0.24, delayStart: 4.0 }
    );
  } else if (w === 3) {
    groups.push(
      { archetype: 'orc_grunt', count: Math.round(34 * mapBonus), interval: 0.25, delayStart: 0 },
      { archetype: 'orc_runner', count: Math.round(18 * mapBonus), interval: 0.2, delayStart: 3.2 }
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
  const clearBonus = Math.round((28 + w * 8) * (isBossWave ? 1.5 : 1));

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
  // Smooth early ramp up to wave 15, steeper endless ramp beyond wave 15
  const linear = 1 + (w - 1) * 0.14;
  const expBoost = w > 12 ? Math.pow(1.075, w - 12) : 1;
  const mapScale = 1 + mapIndex * 0.16;
  return Math.round(base * linear * expBoost * mapScale);
}

export function getEnemyScaledSpeed(archetype: EnemyArchetype, waveNumber: number): number {
  const base = ENEMY_SPECS[archetype].speed;
  const speedRamp = 1 + Math.min(0.45, Math.max(0, waveNumber - 1) * 0.014);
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

export function getTowerUpgradeCost(type: TowerType, currentLevel: 1 | 2 | 3): number | null {
  if (currentLevel >= 3) return null;
  return TOWER_SPECS[type].upgradeCosts[currentLevel - 1];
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

  return {
    updatedProfile: {
      ...profile,
      unlockedLevelIndex: nextUnlocked,
      bestWaveByMap: {
        ...profile.bestWaveByMap,
        [mapId]: nextBest,
      },
    },
    newlyUnlockedMapIndex,
  };
}

export function createDefaultProfile(): ProfileSaveData {
  return {
    version: 1,
    unlockedLevelIndex: 0,
    bestWaveByMap: {},
    totalKills: 0,
    muted: false,
    activeRun: null,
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
      version: 1,
      unlockedLevelIndex: unlocked,
      bestWaveByMap,
      totalKills: typeof parsed.totalKills === 'number' ? Math.max(0, Math.floor(parsed.totalKills)) : 0,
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
