import { getThemeForMapIndex } from './themes';
import type { BuildPad, MapDefinition } from './types';

export const WORLD_WIDTH = 2560;
export const WORLD_HEIGHT = 1520;
export const GRID_COLS = 104;
export const GRID_ROWS = 62;

type BaseMapSeed = Omit<
  MapDefinition,
  'width' | 'height' | 'gridCols' | 'gridRows' | 'themeId' | 'themeName' | 'factionName'
>;

/**
 * Doubles legacy 1280x760 coordinates into the expansive 2560x1520 battlefield
 * and enriches elevated parapets + corridors with additional tactical build pads.
 */
function expandTemplateToDoubleSize(base: BaseMapSeed): MapDefinition {
  const sx = 2;
  const sy = 2;

  const obstacles = base.obstacles.map((o) => ({
    x: Math.round(o.x * sx),
    y: Math.round(o.y * sy),
    w: Math.round(o.w * sx),
    h: Math.round(o.h * sy),
    chamfer: Math.round(o.chamfer * 1.45),
    notch: o.notch
      ? { w: Math.round(o.notch.w * sx), h: Math.round(o.notch.h * sy) }
      : undefined,
  }));

  const buildPads: BuildPad[] = [];
  let padIdx = 1;
  const pushPad = (x: number, y: number, elevated?: boolean) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    if (buildPads.some((p) => (p.x - rx) ** 2 + (p.y - ry) ** 2 < 115 * 115)) {
      return;
    }
    buildPads.push({ id: `p${padIdx++}`, x: rx, y: ry, elevated });
  };

  for (const p of base.buildPads) {
    pushPad(p.x * sx, p.y * sy, p.elevated);
  }

  // Add intermediate elevated parapet pads on the enlarged monoliths so defenses span the 2x bastions
  for (const o of obstacles) {
    const cols = Math.max(2, Math.min(5, Math.floor((o.w - 80) / 175)));
    const rows = Math.max(1, Math.min(3, Math.floor((o.h - 70) / 160)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = o.x + 68 + (cols === 1 ? (o.w - 136) * 0.5 : (c / (cols - 1)) * (o.w - 136));
        const py = o.y + 68 + (rows === 1 ? (o.h - 136) * 0.5 : (r / (rows - 1)) * (o.h - 136));
        if (
          o.notch &&
          px > o.x + o.w - o.notch.w - 38 &&
          py > o.y + o.h - o.notch.h - 38
        ) {
          continue;
        }
        pushPad(px, py, true);
      }
    }
  }

  const theme = getThemeForMapIndex(base.index);

  return {
    ...base,
    themeId: theme.id,
    themeName: theme.themeName,
    factionName: theme.factionName,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    gridCols: GRID_COLS,
    gridRows: GRID_ROWS,
    cavernPolygon: base.cavernPolygon.map((pt) => ({
      x: Math.round(pt.x * sx),
      y: Math.round(pt.y * sy),
    })),
    obstacles,
    torches: base.torches.map((t) => ({
      ...t,
      x: Math.round(t.x * sx),
      y: Math.round(t.y * sy),
      radius: Math.round(t.radius * 1.55),
    })),
    spawns: base.spawns.map((s) => ({
      ...s,
      x: Math.round(s.x * sx),
      y: Math.round(s.y * sy),
      w: Math.round(s.w * sx),
      h: Math.round(s.h * sy),
    })),
    goal: {
      x: Math.round(base.goal.x * sx),
      y: Math.round(base.goal.y * sy),
      radius: Math.round(base.goal.radius * 1.28),
    },
    buildPads,
  };
}

const RAW_MAPS: BaseMapSeed[] = [
  {
    id: 'desfiladero-piedra',
    index: 0,
    name: 'Desfiladero de Piedra',
    subtitle: 'Bóveda central con doble corredor de asalto',
    difficultyLabel: 'Estándar',
    unlocksTower: 'ballista',
    cavernPolygon: [
      { x: 185, y: 0 },
      { x: 1095, y: 0 },
      { x: 1215, y: 120 },
      { x: 1215, y: 495 },
      { x: 1085, y: 635 },
      { x: 960, y: 635 },
      { x: 960, y: 760 },
      { x: 510, y: 760 },
      { x: 510, y: 665 },
      { x: 145, y: 665 },
      { x: 55, y: 550 },
      { x: 55, y: 130 },
    ],
    obstacles: [
      {
        x: 350,
        y: 225,
        w: 445,
        h: 245,
        chamfer: 26,
        notch: { w: 125, h: 60 },
      },
    ],
    torches: [
      { x: 64, y: 488, angle: -0.08, radius: 390, spread: 0.92, intensity: 0.95 },
      { x: 1118, y: 560, angle: Math.PI + 0.42, radius: 420, spread: 0.95, intensity: 1.0 },
      { x: 105, y: 110, angle: 0.55, radius: 280, spread: 0.85, intensity: 0.65 },
      { x: 1155, y: 125, angle: Math.PI - 0.52, radius: 290, spread: 0.85, intensity: 0.68 },
      { x: 64, y: 290, angle: 0.1, radius: 320, spread: 0.88, intensity: 0.78 },
      { x: 1200, y: 315, angle: Math.PI, radius: 320, spread: 0.88, intensity: 0.78 },
    ],
    spawns: [
      { x: 255, y: 12, w: 130, h: 36, dirX: 0, dirY: 1 },
      { x: 530, y: 12, w: 230, h: 36, dirX: 0.35, dirY: 1 },
    ],
    goal: { x: 735, y: 726, radius: 52 },
    buildPads: [
      { id: 'p1', x: 405, y: 278, elevated: true },
      { id: 'p2', x: 525, y: 278, elevated: true },
      { id: 'p3', x: 645, y: 278, elevated: true },
      { id: 'p4', x: 740, y: 315, elevated: true },
      { id: 'p5', x: 420, y: 412, elevated: true },
      { id: 'p6', x: 575, y: 412, elevated: true },
      { id: 'p7', x: 125, y: 270 },
      { id: 'p8', x: 125, y: 415 },
      { id: 'p9', x: 245, y: 585 },
      { id: 'p10', x: 455, y: 600 },
      { id: 'p11', x: 1142, y: 255 },
      { id: 'p12', x: 1142, y: 415 },
      { id: 'p13', x: 965, y: 565 },
      { id: 'p14', x: 895, y: 690 },
    ],
    startingGold: 185,
    startingLives: 20,
    unlockWaveTarget: 15,
  },
  {
    id: 'bastion-dos-antorchas',
    index: 1,
    name: 'Cripta de las Antorchas',
    subtitle: 'Catacumbas malditas infestadas de no-muertos',
    difficultyLabel: 'Veterano',
    unlocksTower: 'catapult',
    cavernPolygon: [
      { x: 120, y: 0 },
      { x: 1160, y: 0 },
      { x: 1235, y: 95 },
      { x: 1235, y: 650 },
      { x: 1125, y: 760 },
      { x: 155, y: 760 },
      { x: 45, y: 650 },
      { x: 45, y: 95 },
    ],
    obstacles: [
      { x: 150, y: 185, w: 540, h: 145, chamfer: 24 },
      { x: 585, y: 445, w: 545, h: 145, chamfer: 24 },
    ],
    torches: [
      { x: 55, y: 380, angle: 0, radius: 410, spread: 0.9, intensity: 0.95 },
      { x: 1225, y: 310, angle: Math.PI, radius: 410, spread: 0.9, intensity: 0.95 },
      { x: 1225, y: 620, angle: Math.PI + 0.3, radius: 360, spread: 0.85, intensity: 0.85 },
      { x: 55, y: 635, angle: -0.25, radius: 360, spread: 0.85, intensity: 0.82 },
    ],
    spawns: [
      { x: 190, y: 14, w: 220, h: 36, dirX: 0.5, dirY: 1 },
      { x: 860, y: 14, w: 210, h: 36, dirX: 0, dirY: 1 },
    ],
    goal: { x: 1030, y: 695, radius: 52 },
    buildPads: [
      { id: 'b1', x: 230, y: 258, elevated: true },
      { id: 'b2', x: 385, y: 258, elevated: true },
      { id: 'b3', x: 545, y: 258, elevated: true },
      { id: 'b4', x: 645, y: 258, elevated: true },
      { id: 'b5', x: 650, y: 518, elevated: true },
      { id: 'b6', x: 805, y: 518, elevated: true },
      { id: 'b7', x: 960, y: 518, elevated: true },
      { id: 'b8', x: 1080, y: 518, elevated: true },
      { id: 'b9', x: 105, y: 405 },
      { id: 'b10', x: 255, y: 520 },
      { id: 'b11', x: 425, y: 520 },
      { id: 'b12', x: 1170, y: 210 },
      { id: 'b13', x: 1170, y: 360 },
      { id: 'b14', x: 465, y: 695 },
      { id: 'b15', x: 750, y: 695 },
    ],
    startingGold: 205,
    startingLives: 20,
    unlockWaveTarget: 15,
  },
  {
    id: 'catacumbas-yunque',
    index: 2,
    name: 'Glaciar del Yunque',
    subtitle: 'Fortaleza helada asediada por lobos y yetis',
    difficultyLabel: 'Difícil',
    unlocksTower: 'tar',
    cavernPolygon: [
      { x: 140, y: 0 },
      { x: 1140, y: 0 },
      { x: 1235, y: 120 },
      { x: 1235, y: 580 },
      { x: 1070, y: 760 },
      { x: 210, y: 760 },
      { x: 45, y: 580 },
      { x: 45, y: 120 },
    ],
    obstacles: [
      { x: 255, y: 215, w: 225, h: 280, chamfer: 24 },
      { x: 800, y: 215, w: 225, h: 280, chamfer: 24 },
      { x: 545, y: 475, w: 190, h: 115, chamfer: 20 },
    ],
    torches: [
      { x: 55, y: 350, angle: 0, radius: 370, spread: 0.9, intensity: 0.9 },
      { x: 1225, y: 350, angle: Math.PI, radius: 370, spread: 0.9, intensity: 0.9 },
      { x: 230, y: 745, angle: -1.1, radius: 360, spread: 0.88, intensity: 0.85 },
      { x: 1050, y: 745, angle: -2.04, radius: 360, spread: 0.88, intensity: 0.85 },
    ],
    spawns: [
      { x: 180, y: 14, w: 180, h: 36, dirX: 0, dirY: 1 },
      { x: 550, y: 14, w: 180, h: 36, dirX: 0, dirY: 1 },
      { x: 920, y: 14, w: 180, h: 36, dirX: 0, dirY: 1 },
    ],
    goal: { x: 640, y: 718, radius: 56 },
    buildPads: [
      { id: 'c1', x: 315, y: 270, elevated: true },
      { id: 'c2', x: 425, y: 270, elevated: true },
      { id: 'c3', x: 315, y: 435, elevated: true },
      { id: 'c4', x: 425, y: 435, elevated: true },
      { id: 'c5', x: 855, y: 270, elevated: true },
      { id: 'c6', x: 965, y: 270, elevated: true },
      { id: 'c7', x: 855, y: 435, elevated: true },
      { id: 'c8', x: 965, y: 435, elevated: true },
      { id: 'c9', x: 595, y: 532, elevated: true },
      { id: 'c10', x: 685, y: 532, elevated: true },
      { id: 'c11', x: 105, y: 350 },
      { id: 'c12', x: 1175, y: 350 },
      { id: 'c13', x: 375, y: 650 },
      { id: 'c14', x: 905, y: 650 },
    ],
    startingGold: 225,
    startingLives: 20,
    unlockWaveTarget: 15,
  },
  {
    id: 'ciudadela-eterna',
    index: 3,
    name: 'Ciudadela de la Selva',
    subtitle: 'Ruinas antiguas invadidas por trasgos y arañas',
    difficultyLabel: 'Implacable',
    unlocksTower: 'cannon',
    cavernPolygon: [
      { x: 0, y: 140 },
      { x: 250, y: 0 },
      { x: 1120, y: 0 },
      { x: 1245, y: 125 },
      { x: 1245, y: 635 },
      { x: 1110, y: 760 },
      { x: 185, y: 760 },
      { x: 0, y: 590 },
    ],
    obstacles: [
      { x: 280, y: 190, w: 290, h: 175, chamfer: 22 },
      { x: 745, y: 190, w: 265, h: 175, chamfer: 22 },
      { x: 465, y: 470, w: 365, h: 145, chamfer: 22 },
    ],
    torches: [
      { x: 1235, y: 205, angle: Math.PI + 0.15, radius: 420, spread: 0.92, intensity: 0.95 },
      { x: 1235, y: 545, angle: Math.PI - 0.15, radius: 420, spread: 0.92, intensity: 0.98 },
      { x: 210, y: 745, angle: -1.0, radius: 370, spread: 0.9, intensity: 0.88 },
      { x: 645, y: 15, angle: Math.PI / 2, radius: 350, spread: 0.88, intensity: 0.82 },
    ],
    spawns: [
      { x: 14, y: 280, w: 36, h: 200, dirX: 1, dirY: 0 },
      { x: 560, y: 14, w: 180, h: 36, dirX: 0, dirY: 1 },
      { x: 960, y: 14, w: 145, h: 36, dirX: 0, dirY: 1 },
    ],
    goal: { x: 1148, y: 420, radius: 56 },
    buildPads: [
      { id: 'd1', x: 345, y: 245, elevated: true },
      { id: 'd2', x: 495, y: 245, elevated: true },
      { id: 'd3', x: 420, y: 315, elevated: true },
      { id: 'd4', x: 805, y: 245, elevated: true },
      { id: 'd5', x: 945, y: 245, elevated: true },
      { id: 'd6', x: 875, y: 315, elevated: true },
      { id: 'd7', x: 530, y: 542, elevated: true },
      { id: 'd8', x: 648, y: 542, elevated: true },
      { id: 'd9', x: 765, y: 542, elevated: true },
      { id: 'd10', x: 225, y: 635 },
      { id: 'd11', x: 355, y: 670 },
      { id: 'd12', x: 950, y: 660 },
      { id: 'd13', x: 1090, y: 215 },
      { id: 'd14', x: 1090, y: 605 },
      { id: 'd15', x: 648, y: 388 },
    ],
    startingGold: 245,
    startingLives: 20,
    unlockWaveTarget: 15,
  },
  {
    id: 'trono-obsidiana',
    index: 4,
    name: 'Trono de Obsidiana',
    subtitle: 'Abismo volcánico bajo el mando de la legión demoníaca',
    difficultyLabel: 'Pesadilla',
    unlocksTower: 'brazier',
    cavernPolygon: [
      { x: 160, y: 0 },
      { x: 1120, y: 0 },
      { x: 1245, y: 125 },
      { x: 1245, y: 635 },
      { x: 1120, y: 760 },
      { x: 160, y: 760 },
      { x: 35, y: 635 },
      { x: 35, y: 125 },
    ],
    obstacles: [
      { x: 250, y: 175, w: 230, h: 145, chamfer: 20 },
      { x: 800, y: 175, w: 230, h: 145, chamfer: 20 },
      { x: 250, y: 455, w: 230, h: 145, chamfer: 20 },
      { x: 800, y: 455, w: 230, h: 145, chamfer: 20 },
    ],
    torches: [
      { x: 45, y: 380, angle: 0, radius: 420, spread: 0.95, intensity: 0.95 },
      { x: 1235, y: 380, angle: Math.PI, radius: 420, spread: 0.95, intensity: 0.95 },
      { x: 640, y: 15, angle: Math.PI / 2, radius: 370, spread: 0.9, intensity: 0.85 },
      { x: 640, y: 745, angle: -Math.PI / 2, radius: 370, spread: 0.9, intensity: 0.9 },
    ],
    spawns: [
      { x: 540, y: 14, w: 200, h: 36, dirX: 0, dirY: 1 },
      { x: 48, y: 295, w: 36, h: 170, dirX: 1, dirY: 0 },
      { x: 1196, y: 295, w: 36, h: 170, dirX: -1, dirY: 0 },
    ],
    goal: { x: 640, y: 716, radius: 56 },
    buildPads: [
      { id: 'e1', x: 315, y: 248, elevated: true },
      { id: 'e2', x: 425, y: 248, elevated: true },
      { id: 'e3', x: 855, y: 248, elevated: true },
      { id: 'e4', x: 965, y: 248, elevated: true },
      { id: 'e5', x: 315, y: 528, elevated: true },
      { id: 'e6', x: 425, y: 528, elevated: true },
      { id: 'e7', x: 855, y: 528, elevated: true },
      { id: 'e8', x: 965, y: 528, elevated: true },
      { id: 'e9', x: 565, y: 385 },
      { id: 'e10', x: 715, y: 385 },
      { id: 'e11', x: 640, y: 295 },
      { id: 'e12', x: 640, y: 485 },
      { id: 'e13', x: 505, y: 660 },
      { id: 'e14', x: 775, y: 660 },
    ],
    startingGold: 265,
    startingLives: 20,
    unlockWaveTarget: 15,
  },
];

export const MAPS: MapDefinition[] = RAW_MAPS.map(expandTemplateToDoubleSize);

export function getMapById(id: string): MapDefinition {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}
