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
  | 'central_keep'
  | 'twin_staggered'
  | 'triple_pillars'
  | 'horseshoe_vault'
  | 'quad_bastions';

function pickArchetype(mapIndex: number, rng: () => number): LayoutArchetype {
  const poolByLevel: LayoutArchetype[][] = [
    ['central_keep', 'twin_staggered', 'horseshoe_vault'],
    ['twin_staggered', 'central_keep', 'triple_pillars'],
    ['triple_pillars', 'horseshoe_vault', 'twin_staggered'],
    ['triple_pillars', 'quad_bastions', 'horseshoe_vault'],
    ['quad_bastions', 'triple_pillars', 'twin_staggered'],
  ];
  const pool = poolByLevel[Math.max(0, Math.min(poolByLevel.length - 1, mapIndex))];
  return pool[Math.floor(rng() * pool.length)];
}

function buildProceduralCavernPolygon(
  rng: () => number,
  goalX: number
): Vec2[] {
  const topLeftX = Math.round(randRange(rng, 115, 210));
  const topRightX = Math.round(randRange(rng, 1070, 1165));
  const leftWallX = Math.round(randRange(rng, 38, 68));
  const rightWallX = Math.round(randRange(rng, 1212, 1244));
  const upperCornerY = Math.round(randRange(rng, 95, 145));
  const lowerCornerY = Math.round(randRange(rng, 520, 625));
  const midIndentLeft = Math.round(randRange(rng, -10, 18));
  const midIndentRight = Math.round(randRange(rng, -18, 10));

  const gateHalfW = Math.round(randRange(rng, 155, 215));
  const pocketLeft = Math.max(leftWallX + 115, Math.min(WORLD_WIDTH - 460, Math.round(goalX - gateHalfW)));
  const pocketRight = Math.min(rightWallX - 115, Math.max(460, Math.round(goalX + gateHalfW)));
  const shelfY = Math.round(randRange(rng, 645, 690));

  return [
    { x: topLeftX, y: 0 },
    { x: topRightX, y: 0 },
    { x: rightWallX, y: upperCornerY },
    { x: rightWallX + midIndentRight, y: Math.round((upperCornerY + lowerCornerY) * 0.5) },
    { x: rightWallX, y: lowerCornerY },
    { x: Math.min(rightWallX - 45, pocketRight + 95), y: shelfY },
    { x: pocketRight, y: shelfY },
    { x: pocketRight, y: WORLD_HEIGHT },
    { x: pocketLeft, y: WORLD_HEIGHT },
    { x: pocketLeft, y: shelfY },
    { x: Math.max(leftWallX + 45, pocketLeft - 95), y: shelfY },
    { x: leftWallX, y: lowerCornerY },
    { x: leftWallX + midIndentLeft, y: Math.round((upperCornerY + lowerCornerY) * 0.5) },
    { x: leftWallX, y: upperCornerY },
  ];
}

function buildProceduralObstacles(
  archetype: LayoutArchetype,
  rng: () => number
): RectObstacle[] {
  const obstacles: RectObstacle[] = [];

  if (archetype === 'central_keep') {
    const w = Math.round(randRange(rng, 390, 500));
    const h = Math.round(randRange(rng, 215, 275));
    const x = Math.round(randRange(rng, 285, WORLD_WIDTH - 285 - w));
    const y = Math.round(randRange(rng, 200, 265));
    const hasNotch = rng() < 0.72;
    obstacles.push({
      x,
      y,
      w,
      h,
      chamfer: randInt(rng, 20, 28),
      notch: hasNotch
        ? { w: Math.round(randRange(rng, 95, 140)), h: Math.round(randRange(rng, 48, 72)) }
        : undefined,
    });
    // Optional flanking lower bastion block for extra tactical variety
    if (rng() < 0.55) {
      const sideLeft = x > 380;
      const fw = Math.round(randRange(rng, 165, 220));
      const fh = Math.round(randRange(rng, 105, 135));
      obstacles.push({
        x: sideLeft ? Math.round(randRange(rng, 175, 230)) : Math.round(randRange(rng, 855, 925)),
        y: Math.round(randRange(rng, 475, 515)),
        w: fw,
        h: fh,
        chamfer: 20,
      });
    }
  } else if (archetype === 'twin_staggered') {
    const flip = rng() < 0.5;
    const w1 = Math.round(randRange(rng, 420, 520));
    const h1 = Math.round(randRange(rng, 130, 160));
    const w2 = Math.round(randRange(rng, 420, 520));
    const h2 = Math.round(randRange(rng, 130, 160));
    const x1 = flip ? Math.round(randRange(rng, 580, 660)) : Math.round(randRange(rng, 150, 225));
    const x2 = flip ? Math.round(randRange(rng, 150, 225)) : Math.round(randRange(rng, 580, 660));
    obstacles.push(
      { x: x1, y: Math.round(randRange(rng, 175, 210)), w: w1, h: h1, chamfer: 22 },
      { x: x2, y: Math.round(randRange(rng, 435, 470)), w: w2, h: h2, chamfer: 22 }
    );
  } else if (archetype === 'triple_pillars') {
    const leftW = Math.round(randRange(rng, 200, 255));
    const rightW = Math.round(randRange(rng, 200, 255));
    const pillarH = Math.round(randRange(rng, 210, 265));
    const topY = Math.round(randRange(rng, 175, 225));
    obstacles.push(
      { x: Math.round(randRange(rng, 205, 265)), y: topY, w: leftW, h: pillarH, chamfer: 22 },
      {
        x: Math.round(randRange(rng, 775, 845)),
        y: topY + randInt(rng, -18, 18),
        w: rightW,
        h: pillarH,
        chamfer: 22,
      },
      {
        x: Math.round(randRange(rng, 480, 555)),
        y: Math.round(randRange(rng, 465, 505)),
        w: Math.round(randRange(rng, 210, 280)),
        h: Math.round(randRange(rng, 105, 132)),
        chamfer: 20,
      }
    );
  } else if (archetype === 'horseshoe_vault') {
    const topW = Math.round(randRange(rng, 230, 280));
    const topH = Math.round(randRange(rng, 155, 195));
    const midY = Math.round(randRange(rng, 180, 215));
    obstacles.push(
      { x: Math.round(randRange(rng, 240, 290)), y: midY, w: topW, h: topH, chamfer: 22 },
      { x: Math.round(randRange(rng, 725, 785)), y: midY, w: topW, h: topH, chamfer: 22 },
      {
        x: Math.round(randRange(rng, 420, 470)),
        y: Math.round(randRange(rng, 445, 480)),
        w: Math.round(randRange(rng, 355, 425)),
        h: Math.round(randRange(rng, 125, 150)),
        chamfer: 22,
        notch: { w: 105, h: 46 },
      }
    );
  } else {
    // quad_bastions: four carved basalt pillars creating an asymmetric crossroad
    const shiftX = randInt(rng, -35, 35);
    const shiftY = randInt(rng, -15, 15);
    const pw = Math.round(randRange(rng, 200, 245));
    const ph = Math.round(randRange(rng, 130, 155));
    obstacles.push(
      { x: 225 + shiftX, y: 175 + shiftY, w: pw, h: ph, chamfer: 20 },
      { x: 800 + shiftX, y: 175 - shiftY, w: pw, h: ph, chamfer: 20 },
      { x: 225 - shiftX, y: 445 - shiftY, w: pw, h: ph, chamfer: 20 },
      { x: 800 - shiftX, y: 445 + shiftY, w: pw, h: ph, chamfer: 20 }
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
  const topLeftX = cavernPolygon[0].x + 35;
  const topRightX = cavernPolygon[1].x - 35;
  const topSpan = Math.max(300, topRightX - topLeftX);

  const topCount = mapIndex >= 2 ? 3 : 2;
  const segW = topSpan / topCount;

  for (let i = 0; i < topCount; i++) {
    const w = Math.round(randRange(rng, 130, Math.min(200, segW - 45)));
    const minX = topLeftX + i * segW + 14;
    const maxX = Math.max(minX, topLeftX + (i + 1) * segW - w - 14);
    const x = Math.round(randRange(rng, minX, maxX));
    spawns.push({
      x,
      y: 12,
      w,
      h: 36,
      dirX: Number(randRange(rng, -0.2, 0.25).toFixed(2)),
      dirY: 1,
    });
  }

  // Higher fortresses (Nivel 4-5) can add a dramatic flank breach if walkable
  if (mapIndex >= 3) {
    const flankLeft = rng() < 0.5;
    const fx = flankLeft ? cavernPolygon[cavernPolygon.length - 1].x + 12 : cavernPolygon[2].x - 48;
    const fy = Math.round(randRange(rng, 250, 360));
    const clearOfObs = obstacles.every(
      (o) => fx + 36 < o.x - 40 || fx > o.x + o.w + 40 || fy + 140 < o.y - 30 || fy > o.y + o.h + 30
    );
    if (clearOfObs) {
      spawns.push({
        x: fx,
        y: fy,
        w: 36,
        h: 145,
        dirX: flankLeft ? 1 : -1,
        dirY: 0.1,
      });
    }
  }

  return spawns;
}

function buildProceduralTorches(cavernPolygon: Vec2[], rng: () => number): WallTorch[] {
  const leftWallX = cavernPolygon[cavernPolygon.length - 1].x + 12;
  const rightWallX = cavernPolygon[2].x - 12;

  const y1 = Math.round(randRange(rng, 145, 225));
  const y2 = Math.round(randRange(rng, 420, 520));
  const y3 = Math.round(randRange(rng, 145, 235));
  const y4 = Math.round(randRange(rng, 445, 555));

  const torches: WallTorch[] = [
    { x: leftWallX, y: y1, angle: 0.35, radius: 310, spread: 0.88, intensity: 0.72 },
    { x: leftWallX, y: y2, angle: -0.15, radius: 400, spread: 0.92, intensity: 0.96 },
    { x: rightWallX, y: y3, angle: Math.PI - 0.35, radius: 310, spread: 0.88, intensity: 0.74 },
    { x: rightWallX, y: y4, angle: Math.PI + 0.25, radius: 415, spread: 0.95, intensity: 1.0 },
  ];

  // Add a 5th torch near bottom gate flank for dramatic chiaroscuro
  if (rng() < 0.8) {
    const onLeft = rng() < 0.5;
    torches.push({
      x: onLeft ? Math.round(randRange(rng, 200, 320)) : Math.round(randRange(rng, 960, 1080)),
      y: Math.round(randRange(rng, 635, 670)),
      angle: onLeft ? -0.9 : -2.2,
      radius: 340,
      spread: 0.88,
      intensity: 0.82,
    });
  }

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

  // 1. Elevated parapet pads cleanly inset inside every procedural monolith
  for (const obs of map.obstacles) {
    const poly = getObstaclePolygon({
      ...obs,
      x: obs.x + 26,
      y: obs.y + 26,
      w: Math.max(20, obs.w - 52),
      h: Math.max(20, obs.h - 52),
      chamfer: Math.max(8, obs.chamfer - 8),
    });

    const cols = Math.max(2, Math.min(4, Math.floor((obs.w - 40) / 112)));
    const rows = Math.max(1, Math.min(2, Math.floor((obs.h - 40) / 108)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = Math.round(
          obs.x + 48 + (cols === 1 ? (obs.w - 96) * 0.5 : (c / (cols - 1)) * (obs.w - 96))
        );
        const py = Math.round(
          obs.y + 48 + (rows === 1 ? (obs.h - 96) * 0.5 : (r / (rows - 1)) * (obs.h - 96))
        );
        if (pointInPolygon(px, py, poly) && isFarEnoughFromPads(px, py, 74)) {
          pads.push({ id: `p${padCounter++}`, x: px, y: py, elevated: true });
        }
      }
    }
  }

  // 2. Floor flanking pads along cavern walls & chokepoints (away from spawns, goal & monolith edges)
  const tempMap = {
    ...map,
    id: 'tmp',
    index: 0,
    name: '',
    subtitle: '',
    difficultyLabel: '',
    unlocksTower: 'ballista' as const,
    gridCols: GRID_COLS,
    gridRows: GRID_ROWS,
    torches: [],
    buildPads: [],
    startingGold: 185,
    startingLives: 20,
    unlockWaveTarget: 15,
  };

  const candidates: Vec2[] = [];
  const leftEdge = map.cavernPolygon[map.cavernPolygon.length - 1].x + 56;
  const rightEdge = map.cavernPolygon[2].x - 56;

  // Wall-hugging flanking sockets
  for (const y of [225, 355, 485]) {
    candidates.push({ x: leftEdge, y: y + randInt(rng, -18, 18) });
    candidates.push({ x: rightEdge, y: y + randInt(rng, -18, 18) });
  }
  // Lower approaches defending the gate
  for (const x of [245, 415, 585, 755, 925, 1045]) {
    candidates.push({ x: x + randInt(rng, -24, 24), y: Math.round(randRange(rng, 575, 645)) });
  }
  // Mid-corridor tactical pads
  for (const x of [360, 640, 920]) {
    candidates.push({ x: x + randInt(rng, -30, 30), y: Math.round(randRange(rng, 355, 425)) });
  }

  // Shuffle candidates deterministically
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  for (const pt of candidates) {
    if (pads.length >= 16) break;
    if (!isPointWalkable(tempMap, pt.x, pt.y, 28)) continue;
    const goalDist = Math.hypot(pt.x - map.goal.x, pt.y - map.goal.y);
    if (goalDist < map.goal.radius + 78) continue;
    const tooCloseToSpawn = map.spawns.some((sp) => {
      const cx = sp.x + sp.w * 0.5;
      const cy = sp.y + sp.h * 0.5;
      return Math.hypot(pt.x - cx, pt.y - cy) < 120;
    });
    if (tooCloseToSpawn) continue;
    if (!isFarEnoughFromPads(pt.x, pt.y, 92)) continue;

    pads.push({ id: `p${padCounter++}`, x: Math.round(pt.x), y: Math.round(pt.y) });
  }

  return pads;
}

function isMapPlayable(map: MapDefinition): boolean {
  if (map.buildPads.length < 10) return false;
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
 * Generates a deterministic procedural medieval cavern map for the given fortress template & seed.
 * Guarantees spawn-to-gate flow-field connectivity and at least 10 well-spaced build pads.
 */
export function generateProceduralMap(mapIdOrTemplate: string | MapDefinition, seed: number): MapDefinition {
  const template = typeof mapIdOrTemplate === 'string' ? getMapById(mapIdOrTemplate) : mapIdOrTemplate;
  const baseSeed = Math.abs(Math.floor(seed)) || 1337;

  for (let attempt = 0; attempt < 10; attempt++) {
    const attemptSeed = (baseSeed + attempt * 7919) >>> 0;
    const rng = mulberry32(attemptSeed);
    const archetype = pickArchetype(template.index, rng);

    const goalX = Math.round(randRange(rng, 450, 830));
    const goal = {
      x: goalX,
      y: 720,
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

  // Fallback to canonical template if all attempts failed (extremely unlikely)
  return { ...template, seed: baseSeed };
}
