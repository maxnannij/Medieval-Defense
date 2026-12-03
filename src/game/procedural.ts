import { GRID_COLS, GRID_ROWS, WORLD_HEIGHT, WORLD_WIDTH, getMapById } from './maps';
import { buildFlowField, getObstaclePolygon, isPointWalkable, pointInPolygon } from './rules';
import type { BuildPad, MapDefinition, RectObstacle, SpawnZone, Vec2, WallTorch } from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(randRange(rng, min, max + 1));
}

export function createRandomMapSeed(): number {
  return Math.floor(1000 + Math.random() * 899999);
}

type LayoutArchetype =
  | 'grand_citadel'
  | 'serpentine_bastions'
  | 'pillar_halls'
  | 'twin_courtyards'
  | 'obsidian_labyrinth';

function pickArchetype(mapIndex: number, rng: () => number): LayoutArchetype {
  const poolByLevel: LayoutArchetype[][] = [
    ['grand_citadel', 'serpentine_bastions', 'twin_courtyards'],
    ['serpentine_bastions', 'grand_citadel', 'pillar_halls'],
    ['pillar_halls', 'twin_courtyards', 'serpentine_bastions'],
    ['pillar_halls', 'obsidian_labyrinth', 'twin_courtyards'],
    ['obsidian_labyrinth', 'pillar_halls', 'serpentine_bastions'],
  ];
  const pool = poolByLevel[Math.max(0, Math.min(poolByLevel.length - 1, mapIndex))];
  return pool[Math.floor(rng() * pool.length)];
}

function buildProceduralCavernPolygon(rng: () => number, goalX: number): Vec2[] {
  const topLeftX = Math.round(randRange(rng, 210, 410));
  const topRightX = Math.round(randRange(rng, 2150, 2350));
  const leftWallX = Math.round(randRange(rng, 75, 135));
  const rightWallX = Math.round(randRange(rng, 2425, 2485));
  const upperCornerY = Math.round(randRange(rng, 185, 285));
  const midUpperY = Math.round(randRange(rng, 520, 620));
  const midLowerY = Math.round(randRange(rng, 880, 990));
  const lowerCornerY = Math.round(randRange(rng, 1140, 1265));

  const indentL1 = Math.round(randRange(rng, -24, 48));
  const indentL2 = Math.round(randRange(rng, -20, 52));
  const indentR1 = Math.round(randRange(rng, -48, 24));
  const indentR2 = Math.round(randRange(rng, -52, 20));

  const gateHalfW = Math.round(randRange(rng, 280, 390));
  const pocketLeft = Math.max(
    leftWallX + 210,
    Math.min(WORLD_WIDTH - 860, Math.round(goalX - gateHalfW))
  );
  const pocketRight = Math.min(
    rightWallX - 210,
    Math.max(860, Math.round(goalX + gateHalfW))
  );
  const shelfY = Math.round(randRange(rng, 1295, 1380));

  return [
    { x: topLeftX, y: 0 },
    { x: topRightX, y: 0 },
    { x: rightWallX, y: upperCornerY },
    { x: rightWallX + indentR1, y: midUpperY },
    { x: rightWallX + indentR2, y: midLowerY },
    { x: rightWallX, y: lowerCornerY },
    { x: Math.min(rightWallX - 90, pocketRight + 190), y: shelfY },
    { x: pocketRight, y: shelfY },
    { x: pocketRight, y: WORLD_HEIGHT },
    { x: pocketLeft, y: WORLD_HEIGHT },
    { x: pocketLeft, y: shelfY },
    { x: Math.max(leftWallX + 90, pocketLeft - 190), y: shelfY },
    { x: leftWallX, y: lowerCornerY },
    { x: leftWallX + indentL2, y: midLowerY },
    { x: leftWallX + indentL1, y: midUpperY },
    { x: leftWallX, y: upperCornerY },
  ];
}

function buildProceduralObstacles(archetype: LayoutArchetype, rng: () => number): RectObstacle[] {
  const obstacles: RectObstacle[] = [];

  if (archetype === 'grand_citadel') {
    // Upper iconic massive notched fortress bastion + 2 lower flanking citadels + optional outer bulwark
    const w = Math.round(randRange(rng, 680, 860));
    const h = Math.round(randRange(rng, 320, 410));
    const x = Math.round(randRange(rng, 760, WORLD_WIDTH - 760 - w));
    const y = Math.round(randRange(rng, 260, 340));
    obstacles.push({
      x,
      y,
      w,
      h,
      chamfer: randInt(rng, 30, 42),
      notch:
        rng() < 0.78
          ? { w: Math.round(randRange(rng, 160, 240)), h: Math.round(randRange(rng, 85, 125)) }
          : undefined,
    });

    // Twin lower flanking keeps guarding the southern corridors
    const fw1 = Math.round(randRange(rng, 440, 560));
    const fh1 = Math.round(randRange(rng, 250, 320));
    const fw2 = Math.round(randRange(rng, 440, 560));
    const fh2 = Math.round(randRange(rng, 250, 320));
    const lowerY = Math.round(randRange(rng, 835, 925));
    obstacles.push(
      { x: Math.round(randRange(rng, 310, 440)), y: lowerY, w: fw1, h: fh1, chamfer: 32 },
      {
        x: Math.round(randRange(rng, WORLD_WIDTH - 440 - fw2, WORLD_WIDTH - 310 - fw2)),
        y: lowerY + randInt(rng, -35, 35),
        w: fw2,
        h: fh2,
        chamfer: 32,
      }
    );

    // Optional upper flank bastion on the wider side
    if (rng() < 0.65) {
      const onLeft = x > 920;
      obstacles.push({
        x: onLeft ? Math.round(randRange(rng, 260, 340)) : Math.round(randRange(rng, 1920, 2020)),
        y: Math.round(randRange(rng, 330, 420)),
        w: Math.round(randRange(rng, 240, 310)),
        h: Math.round(randRange(rng, 210, 260)),
        chamfer: 26,
      });
    }
  } else if (archetype === 'serpentine_bastions') {
    // 3 staggered elongated fortress walls forcing sweeping zig-zag marches across the huge cavern
    const flip = rng() < 0.5;
    const w1 = Math.round(randRange(rng, 920, 1140));
    const h1 = Math.round(randRange(rng, 210, 255));
    const w2 = Math.round(randRange(rng, 920, 1140));
    const h2 = Math.round(randRange(rng, 210, 255));
    const w3 = Math.round(randRange(rng, 820, 1020));
    const h3 = Math.round(randRange(rng, 195, 235));

    const x1 = flip ? Math.round(randRange(rng, 1120, 1280)) : Math.round(randRange(rng, 250, 380));
    const x2 = flip ? Math.round(randRange(rng, 250, 380)) : Math.round(randRange(rng, 1120, 1280));
    const x3 = flip ? Math.round(randRange(rng, 1160, 1340)) : Math.round(randRange(rng, 290, 440));

    obstacles.push(
      { x: x1, y: Math.round(randRange(rng, 245, 290)), w: w1, h: h1, chamfer: 32 },
      { x: x2, y: Math.round(randRange(rng, 625, 680)), w: w2, h: h2, chamfer: 32 },
      { x: x3, y: Math.round(randRange(rng, 1005, 1060)), w: w3, h: h3, chamfer: 30 }
    );
  } else if (archetype === 'pillar_halls') {
    // Upper 3-monolith colonnade + lower 2-monolith sanctum creating 4 interlocking avenues
    const colW = Math.round(randRange(rng, 340, 420));
    const colH = Math.round(randRange(rng, 330, 410));
    const topY = Math.round(randRange(rng, 240, 310));
    const shift = randInt(rng, -45, 45);
    obstacles.push(
      { x: 320 + shift, y: topY, w: colW, h: colH, chamfer: 30 },
      { x: 1080 + shift, y: topY + randInt(rng, -25, 35), w: colW, h: colH, chamfer: 30 },
      { x: 1840 + shift, y: topY + randInt(rng, -20, 25), w: colW, h: colH, chamfer: 30 }
    );

    const lowW = Math.round(randRange(rng, 450, 560));
    const lowH = Math.round(randRange(rng, 240, 300));
    const lowY = Math.round(randRange(rng, 860, 940));
    obstacles.push(
      { x: Math.round(randRange(rng, 520, 640)), y: lowY, w: lowW, h: lowH, chamfer: 30 },
      { x: Math.round(randRange(rng, 1380, 1520)), y: lowY, w: lowW, h: lowH, chamfer: 30 }
    );
  } else if (archetype === 'twin_courtyards') {
    // Two upper outer halls + wide central horseshoe vault + southern gatehouse block
    const topW = Math.round(randRange(rng, 460, 560));
    const topH = Math.round(randRange(rng, 270, 330));
    const topY = Math.round(randRange(rng, 240, 305));
    obstacles.push(
      { x: Math.round(randRange(rng, 340, 440)), y: topY, w: topW, h: topH, chamfer: 32 },
      { x: Math.round(randRange(rng, 1660, 1760)), y: topY, w: topW, h: topH, chamfer: 32 },
      {
        x: Math.round(randRange(rng, 880, 990)),
        y: Math.round(randRange(rng, 640, 710)),
        w: Math.round(randRange(rng, 600, 740)),
        h: Math.round(randRange(rng, 240, 290)),
        chamfer: 34,
        notch: { w: 170, h: 80 },
      },
      {
        x: Math.round(randRange(rng, 320, 430)),
        y: Math.round(randRange(rng, 980, 1055)),
        w: Math.round(randRange(rng, 320, 410)),
        h: Math.round(randRange(rng, 185, 225)),
        chamfer: 26,
      },
      {
        x: Math.round(randRange(rng, 1820, 1930)),
        y: Math.round(randRange(rng, 980, 1055)),
        w: Math.round(randRange(rng, 320, 410)),
        h: Math.round(randRange(rng, 185, 225)),
        chamfer: 26,
      }
    );
  } else {
    // obsidian_labyrinth: 6 carved basalt pillars in an asymmetric 3x2 grid
    const shiftX = randInt(rng, -55, 55);
    const shiftY = randInt(rng, -30, 30);
    const pw = Math.round(randRange(rng, 350, 430));
    const ph = Math.round(randRange(rng, 250, 310));
    const row1Y = 265 + shiftY;
    const row2Y = 825 - shiftY;
    obstacles.push(
      { x: 310 + shiftX, y: row1Y, w: pw, h: ph, chamfer: 28 },
      { x: 1070 + shiftX, y: row1Y + 25, w: pw, h: ph, chamfer: 28 },
      { x: 1830 + shiftX, y: row1Y, w: pw, h: ph, chamfer: 28 },
      { x: 310 - shiftX, y: row2Y, w: pw, h: ph, chamfer: 28 },
      { x: 1070 - shiftX, y: row2Y - 25, w: pw, h: ph, chamfer: 28 },
      { x: 1830 - shiftX, y: row2Y, w: pw, h: ph, chamfer: 28 }
    );
  }

  return obstacles;
}

function buildProceduralSpawns(
  mapIndex: number,
  cavernPolygon: Vec2[],
  obstacles: RectObstacle[],
  rng: () => number
): SpawnZone[] {
  const spawns: SpawnZone[] = [];
  const topLeftX = cavernPolygon[0].x + 65;
  const topRightX = cavernPolygon[1].x - 65;
  const topSpan = Math.max(700, topRightX - topLeftX);

  const topCount = mapIndex >= 2 ? 4 : 3;
  const segW = topSpan / topCount;

  for (let i = 0; i < topCount; i++) {
    const w = Math.round(randRange(rng, 210, Math.min(340, segW - 75)));
    const minX = topLeftX + i * segW + 24;
    const maxX = Math.max(minX, topLeftX + (i + 1) * segW - w - 24);
    const x = Math.round(randRange(rng, minX, maxX));
    spawns.push({
      x,
      y: 22,
      w,
      h: 48,
      dirX: Number(randRange(rng, -0.22, 0.24).toFixed(2)),
      dirY: 1,
    });
  }

  // Higher fortresses (Nivel 4-5) can add dramatic east/west flank assault breaches
  if (mapIndex >= 3) {
    const flankLeft = rng() < 0.5;
    const fx = flankLeft ? cavernPolygon[cavernPolygon.length - 1].x + 28 : cavernPolygon[2].x - 76;
    const fy = Math.round(randRange(rng, 480, 740));
    const clearOfObs = obstacles.every(
      (o) =>
        fx + 54 < o.x - 65 || fx > o.x + o.w + 65 || fy + 240 < o.y - 50 || fy > o.y + o.h + 50
    );
    if (clearOfObs) {
      spawns.push({
        x: fx,
        y: fy,
        w: 48,
        h: 240,
        dirX: flankLeft ? 1 : -1,
        dirY: 0.12,
      });
    }
  }

  return spawns;
}

function buildProceduralTorches(cavernPolygon: Vec2[], rng: () => number): WallTorch[] {
  const leftWallX = cavernPolygon[cavernPolygon.length - 1].x + 22;
  const rightWallX = cavernPolygon[2].x - 22;

  const torches: WallTorch[] = [
    { x: leftWallX, y: Math.round(randRange(rng, 230, 360)), angle: 0.32, radius: 480, spread: 0.9, intensity: 0.78 },
    { x: leftWallX, y: Math.round(randRange(rng, 660, 810)), angle: 0.02, radius: 560, spread: 0.92, intensity: 0.94 },
    { x: leftWallX, y: Math.round(randRange(rng, 1020, 1180)), angle: -0.22, radius: 580, spread: 0.94, intensity: 0.96 },
    { x: rightWallX, y: Math.round(randRange(rng, 230, 360)), angle: Math.PI - 0.32, radius: 480, spread: 0.9, intensity: 0.78 },
    { x: rightWallX, y: Math.round(randRange(rng, 660, 810)), angle: Math.PI, radius: 560, spread: 0.92, intensity: 0.94 },
    { x: rightWallX, y: Math.round(randRange(rng, 1020, 1180)), angle: Math.PI + 0.25, radius: 600, spread: 0.95, intensity: 1.0 },
    {
      x: Math.round(randRange(rng, 520, 820)),
      y: Math.round(randRange(rng, 1295, 1365)),
      angle: -1.1,
      radius: 520,
      spread: 0.88,
      intensity: 0.84,
    },
    {
      x: Math.round(randRange(rng, 1740, 2040)),
      y: Math.round(randRange(rng, 1295, 1365)),
      angle: -2.05,
      radius: 520,
      spread: 0.88,
      intensity: 0.84,
    },
  ];

  return torches;
}

function buildProceduralPads(
  map: Pick<MapDefinition, 'width' | 'height' | 'cavernPolygon' | 'obstacles' | 'spawns' | 'goal'>,
  rng: () => number
): BuildPad[] {
  const pads: BuildPad[] = [];
  let padCounter = 1;

  const isFarEnoughFromPads = (x: number, y: number, minDist: number) =>
    pads.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 >= minDist * minDist);

  // 1. Elevated parapet pads inset cleanly inside every procedural monolith
  for (const obs of map.obstacles) {
    const poly = getObstaclePolygon({
      ...obs,
      x: obs.x + 34,
      y: obs.y + 34,
      w: Math.max(24, obs.w - 68),
      h: Math.max(24, obs.h - 68),
      chamfer: Math.max(10, obs.chamfer - 10),
    });

    const cols = Math.max(2, Math.min(5, Math.floor((obs.w - 50) / 165)));
    const rows = Math.max(1, Math.min(2, Math.floor((obs.h - 50) / 135)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = Math.round(
          obs.x + 64 + (cols === 1 ? (obs.w - 128) * 0.5 : (c / (cols - 1)) * (obs.w - 128))
        );
        const py = Math.round(
          obs.y + 64 + (rows === 1 ? (obs.h - 128) * 0.5 : (r / (rows - 1)) * (obs.h - 128))
        );
        if (pointInPolygon(px, py, poly) && isFarEnoughFromPads(px, py, 108)) {
          pads.push({ id: `p${padCounter++}`, x: px, y: py, elevated: true });
        }
      }
    }
  }

  // 2. Floor flanking pads along cavern walls, mid-corridors & southern citadel approaches
  const tempMap: MapDefinition = {
    ...map,
    id: 'tmp',
    index: 0,
    themeId: 'cavern',
    themeName: '',
    factionName: '',
    name: '',
    subtitle: '',
    difficultyLabel: '',
    unlocksTower: 'ballista',
    gridCols: GRID_COLS,
    gridRows: GRID_ROWS,
    torches: [],
    buildPads: [],
    startingGold: 185,
    startingLives: 20,
    unlockWaveTarget: 15,
  };

  const candidates: Vec2[] = [];
  const leftEdge = map.cavernPolygon[map.cavernPolygon.length - 1].x + 95;
  const rightEdge = map.cavernPolygon[2].x - 95;

  // Flanking wall sockets along left and right cliffs
  for (const y of [320, 560, 800, 1040]) {
    candidates.push({ x: leftEdge, y: y + randInt(rng, -28, 28) });
    candidates.push({ x: rightEdge, y: y + randInt(rng, -28, 28) });
  }
  // Mid-cavern tactical choke pads
  for (const x of [520, 920, 1280, 1640, 2040]) {
    candidates.push({ x: x + randInt(rng, -45, 45), y: Math.round(randRange(rng, 540, 660)) });
    candidates.push({ x: x + randInt(rng, -45, 45), y: Math.round(randRange(rng, 890, 1020)) });
  }
  // Southern kill-box pads guarding the citadel gate
  for (const x of [420, 720, 1020, 1280, 1540, 1840, 2140]) {
    candidates.push({ x: x + randInt(rng, -35, 35), y: Math.round(randRange(rng, 1185, 1305)) });
  }

  // Deterministic Fisher-Yates shuffle
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  for (const pt of candidates) {
    if (pads.length >= 34) break;
    if (!isPointWalkable(tempMap, pt.x, pt.y, 44)) continue;
    const goalDist = Math.hypot(pt.x - map.goal.x, pt.y - map.goal.y);
    if (goalDist < map.goal.radius + 115) continue;
    const tooCloseToSpawn = map.spawns.some((sp) => {
      const cx = sp.x + sp.w * 0.5;
      const cy = sp.y + sp.h * 0.5;
      return Math.hypot(pt.x - cx, pt.y - cy) < 180;
    });
    if (tooCloseToSpawn) continue;
    if (!isFarEnoughFromPads(pt.x, pt.y, 135)) continue;

    pads.push({ id: `p${padCounter++}`, x: Math.round(pt.x), y: Math.round(pt.y) });
  }

  return pads;
}

function isMapPlayable(map: MapDefinition): boolean {
  if (map.buildPads.length < 22) return false;
  const field = buildFlowField(map);
  for (const sp of map.spawns) {
    const cx = sp.x + sp.w * 0.5;
    const cy = sp.y + sp.h * 0.5;
    const c = Math.max(0, Math.min(field.cols - 1, Math.floor(cx / field.cellW)));
    const r = Math.max(0, Math.min(field.rows - 1, Math.floor(cy / field.cellH)));
    if (field.dist[r * field.cols + c] >= 1e7) {
      return false;
    }
  }
  return true;
}

/**
 * Generates a deterministic double-sized (2560x1520) procedural medieval cavern map.
 * Guarantees spawn-to-gate flow-field connectivity and at least 22 well-spaced build pads.
 */
export function generateProceduralMap(
  mapIdOrTemplate: string | MapDefinition,
  seed: number
): MapDefinition {
  const template =
    typeof mapIdOrTemplate === 'string' ? getMapById(mapIdOrTemplate) : mapIdOrTemplate;
  const baseSeed = Math.abs(Math.floor(seed)) || 1337;

  for (let attempt = 0; attempt < 10; attempt++) {
    const attemptSeed = (baseSeed + attempt * 7919) >>> 0;
    const rng = mulberry32(attemptSeed);
    const archetype = pickArchetype(template.index, rng);

    const goalX = Math.round(randRange(rng, 900, 1660));
    const goal = {
      x: goalX,
      y: 1444,
      radius: template.goal.radius,
    };

    const cavernPolygon = buildProceduralCavernPolygon(rng, goalX);
    const obstacles = buildProceduralObstacles(archetype, rng);
    const spawns = buildProceduralSpawns(template.index, cavernPolygon, obstacles, rng);
    const torches = buildProceduralTorches(cavernPolygon, rng);
    const buildPads = buildProceduralPads(
      {
        width: WORLD_WIDTH,
        height: WORLD_HEIGHT,
        cavernPolygon,
        obstacles,
        spawns,
        goal,
      },
      rng
    );

    const candidate: MapDefinition = {
      ...template,
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
      gridCols: GRID_COLS,
      gridRows: GRID_ROWS,
      cavernPolygon,
      obstacles,
      torches,
      spawns,
      goal,
      buildPads,
      seed: baseSeed,
    };

    if (isMapPlayable(candidate)) {
      return candidate;
    }
  }

  return { ...template, seed: baseSeed };
}
