import { soundEngine } from './audio';
import {
  clampCamera,
  computeCameraTransform,
  getInitialPlayCamera,
  panCameraByScreenDelta,
  zoomCameraAtPoint,
  type CameraState,
  type CameraViewport,
} from './camera';
import { MAPS, WORLD_HEIGHT, WORLD_WIDTH, getMapById } from './maps';
import { createRandomMapSeed, generateProceduralMap } from './procedural';
import { LEVEL_THEMES } from './themes';
import {
  ENEMY_SPECS,
  TOWER_SPECS,
  buildFlowField,
  calculateDamageAfterArmor,
  computeTowerStats,
  createDefaultSkillTree,
  generateWavePlan,
  getEffectiveBounty,
  getEffectiveStartingGold,
  getEnemyScaledHp,
  getEnemyScaledSpeed,
  getObstaclePolygon,
  getPendingSpecializationTier,
  getTowerMaxInGameLevel,
  getTowerSellRefund,
  getTowerUpgradeCost,
  isPointWalkable,
  isTowerUnlocked,
  sampleFlowField,
  type FlowField,
} from './rules';
import type {
  BuildPad,
  EndRunSnapshot,
  EnemyArchetype,
  EnemyInstance,
  GameState,
  HudSnapshot,
  MapDefinition,
  Projectile,
  SavedRunState,
  SkillTreeState,
  SpecBranch,
  TarPuddle,
  TargetPriority,
  TowerInstance,
  TowerType,
  WavePlan,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'dot' | 'ring' | 'ember' | 'spark';
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ActiveSpawnTask {
  archetype: EnemyArchetype;
  remaining: number;
  interval: number;
  timer: number;
  spawnIndex?: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onWaveCleared: (
    mapId: string,
    mapIndex: number,
    clearedWave: number,
    runState: SavedRunState
  ) => { newlyUnlockedMapIndex: number | null; masteryReward: number };
  onGameOver: (snapshot: EndRunSnapshot) => void;
  onKillsDelta: (delta: number) => void;
  onMasteryDelta: (delta: number) => void;
}

const PARTICLE_POOL_SIZE = 720;
const FLOATING_TEXT_POOL_SIZE = 54;
const VOLLEY_MAX_COOLDOWN = 24;
const VOLLEY_RADIUS = 150;
const AUTO_WAVE_DELAY = 14;
const HASH_CELL_SIZE = 36;
const KILLS_PER_MASTERY_POINT = 20;

export class TowerDefenseEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private map: MapDefinition = MAPS[0];
  private flowField: FlowField = buildFlowField(MAPS[0]);
  private staticLayer: HTMLCanvasElement | null = null;
  private orcSprites: Map<string, HTMLCanvasElement> = new Map();

  private gameState: GameState = 'title';
  private rafId = 0;
  private lastTimestamp = 0;
  private visualTime = 0;

  // Viewport & interactive camera transform (world 2560x1520 with zoom & pan)
  private camera: CameraState = {
    zoom: 1,
    centerX: WORLD_WIDTH * 0.5,
    centerY: WORLD_HEIGHT * 0.5,
  };
  private pressedPanKeys: Set<string> = new Set();
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;
  private canvasCssWidth = WORLD_WIDTH;
  private canvasCssHeight = WORLD_HEIGHT;

  // Profile progression & skill tree state synced from App
  private unlockedLevelIndex = 0;
  private skillTree: SkillTreeState = createDefaultSkillTree();
  private masteryPoints = 0;
  private runMasteryEarned = 0;
  private killMasteryRemainder = 0;

  // Simulation state
  private wave = 0;
  private currentWavePlan: WavePlan | null = null;
  private spawnTasks: ActiveSpawnTask[] = [];
  private waveActive = false;
  private nextWaveCountdown = 0;
  private gold = 165;
  private lives = 20;
  private maxLives = 20;
  private kills = 0;
  private score = 0;
  private speedMultiplier: 1 | 2 = 1;
  private volleyCooldown = 0;

  private towers: TowerInstance[] = [];
  private enemies: EnemyInstance[] = [];
  private projectiles: Projectile[] = [];
  private tarPuddles: TarPuddle[] = [];
  private nextEntityId = 1;

  // Juice: hitstop & trauma camera shake
  private hitstopTimer = 0;
  private trauma = 0;
  private gateDamageFlash = 0;
  private defeatPendingTimer = 0;
  private unlockedBanner: {
    unlockedMapIndex: number;
    unlockedMapName: string;
    unlockedTowerName: string;
  } | null = null;
  private unlockedBannerTimer = 0;

  // Pointer & selection state
  private pointerWorldX = WORLD_WIDTH / 2;
  private pointerWorldY = WORLD_HEIGHT / 2;
  private hoveredPadId: string | null = null;
  private selectedBuildType: TowerType | null = null;
  private selectedTowerId: string | null = null;
  private volleyAiming = false;

  // Zero-GC pools
  private particles: Particle[] = [];
  private particleCursor = 0;
  private floatingTexts: FloatingText[] = [];
  private textCursor = 0;

  // Reusable spatial hash grid for fast O(N) massive orc crowd separation
  private hashCols = Math.ceil(WORLD_WIDTH / HASH_CELL_SIZE);
  private hashRows = Math.ceil(WORLD_HEIGHT / HASH_CELL_SIZE);
  private hashBuckets: EnemyInstance[][] = [];

  // Attract mode timer for Title Screen live cavern horde
  private attractSpawnTimer = 0;

  // HUD throttle
  private hudDirty = true;
  private hudSyncTimer = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('No se pudo inicializar el contexto Canvas 2D.');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        life: 0,
        maxLife: 1,
        color: '#fff',
        kind: 'dot',
      });
    }
    for (let i = 0; i < FLOATING_TEXT_POOL_SIZE; i++) {
      this.floatingTexts.push({
        active: false,
        x: 0,
        y: 0,
        vy: -28,
        text: '',
        color: '#f5a623',
        life: 0,
        maxLife: 0.9,
      });
    }
    for (let i = 0; i < this.hashCols * this.hashRows; i++) {
      this.hashBuckets.push([]);
    }

    this.bakeOrcSprites();
    this.loadMapGeometry(MAPS[0]);
    this.setupAttractScene();
    this.resize();
  }

  private timeoutId = 0;

  startLoop() {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const frameStart = performance.now();
      const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);
      this.update(dt);
      if (this.gameState !== 'paused') {
        this.render();
      }
      const frameMs = performance.now() - frameStart;
      if (frameMs > 12) {
        this.timeoutId = window.setTimeout(() => {
          this.rafId = requestAnimationFrame(tick);
        }, 16);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.timeoutId);
  }

  private getCameraViewport(): CameraViewport {
    if (this.gameState === 'title') {
      return {
        width: this.canvasCssWidth,
        height: this.canvasCssHeight,
        padTop: 0,
        padBottom: 0,
      };
    }
    const isMobile = this.canvasCssWidth < 640;
    return {
      width: this.canvasCssWidth,
      height: this.canvasCssHeight,
      padTop: isMobile ? 56 : 56,
      padBottom: isMobile ? 124 : 88,
    };
  }

  private applyCameraTransform() {
    const viewport = this.getCameraViewport();
    const world = { width: WORLD_WIDTH, height: WORLD_HEIGHT };

    if (this.gameState === 'title') {
      const titleCam: CameraState = {
        zoom: 1.32,
        centerX: WORLD_WIDTH * 0.52,
        centerY: WORLD_HEIGHT * 0.42,
      };
      const tf = computeCameraTransform(titleCam, viewport, world, true);
      this.viewScale = tf.scale;
      this.viewOffsetX = tf.offsetX;
      this.viewOffsetY = tf.offsetY;
      return;
    }

    this.camera = clampCamera(this.camera, viewport, world, false);
    const tf = computeCameraTransform(this.camera, viewport, world, false);
    this.viewScale = tf.scale;
    this.viewOffsetX = tf.offsetX;
    this.viewOffsetY = tf.offsetY;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(300, rect.width || window.innerWidth);
    const cssH = Math.max(240, rect.height || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    this.canvasCssWidth = cssW;
    this.canvasCssHeight = cssH;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.applyCameraTransform();
    this.hudDirty = true;
  }

  zoomByFactor(factor: number, clientX?: number, clientY?: number) {
    if (this.gameState !== 'playing' && this.gameState !== 'paused') return;
    const rect = this.canvas.getBoundingClientRect();
    const viewport = this.getCameraViewport();
    const screenX =
      clientX !== undefined ? clientX - rect.left : viewport.width * 0.5;
    const screenY =
      clientY !== undefined
        ? clientY - rect.top
        : viewport.padTop + (viewport.height - viewport.padTop - viewport.padBottom) * 0.5;

    this.camera = zoomCameraAtPoint(
      this.camera,
      viewport,
      { width: WORLD_WIDTH, height: WORLD_HEIGHT },
      this.camera.zoom * factor,
      screenX,
      screenY
    );
    this.applyCameraTransform();
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  zoomIn() {
    this.zoomByFactor(1.28);
  }

  zoomOut() {
    this.zoomByFactor(1 / 1.28);
  }

  resetCameraView() {
    if (this.gameState !== 'playing' && this.gameState !== 'paused') return;
    const viewport = this.getCameraViewport();
    this.camera = clampCamera(
      { zoom: 1, centerX: WORLD_WIDTH * 0.5, centerY: WORLD_HEIGHT * 0.5 },
      viewport,
      { width: WORLD_WIDTH, height: WORLD_HEIGHT },
      false
    );
    this.applyCameraTransform();
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  panByScreenDelta(deltaScreenX: number, deltaScreenY: number) {
    if (this.gameState !== 'playing' && this.gameState !== 'paused') return;
    const viewport = this.getCameraViewport();
    this.camera = panCameraByScreenDelta(
      this.camera,
      viewport,
      { width: WORLD_WIDTH, height: WORLD_HEIGHT },
      deltaScreenX,
      deltaScreenY
    );
    this.applyCameraTransform();
    if (this.selectedTowerId) {
      this.hudDirty = true;
      this.emitHudSnapshot();
    }
  }

  setPanKey(key: string, pressed: boolean) {
    const lower = key.toLowerCase();
    if (pressed) {
      this.pressedPanKeys.add(lower);
    } else {
      this.pressedPanKeys.delete(lower);
    }
  }

  clearPanKeys() {
    this.pressedPanKeys.clear();
  }

  screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.viewOffsetX) / this.viewScale,
      y: (sy - this.viewOffsetY) / this.viewScale,
    };
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return {
      x: this.viewOffsetX + wx * this.viewScale,
      y: this.viewOffsetY + wy * this.viewScale,
    };
  }

  setGameState(state: GameState, previewMapId?: string) {
    this.gameState = state;
    this.pressedPanKeys.clear();
    if (state === 'title') {
      this.selectedBuildType = null;
      this.selectedTowerId = null;
      this.volleyAiming = false;
      const targetMap = previewMapId ? getMapById(previewMapId) : MAPS[0];
      this.loadMapGeometry(targetMap);
      this.setupAttractScene();
    }
    this.resize();
    this.hudDirty = true;
  }

  previewThemeMap(mapId: string) {
    if (this.gameState !== 'title') return;
    const nextMap = getMapById(mapId);
    if (this.map.id === nextMap.id && this.enemies.length > 0) return;
    this.loadMapGeometry(nextMap);
    this.setupAttractScene();
    this.resize();
  }

  syncProfileMeta(
    unlockedLevelIndex: number,
    skillTree: SkillTreeState,
    masteryPoints: number
  ) {
    this.unlockedLevelIndex = unlockedLevelIndex;
    this.skillTree = skillTree;
    this.masteryPoints = masteryPoints;
    if (
      this.selectedBuildType &&
      !isTowerUnlocked(this.selectedBuildType, this.unlockedLevelIndex)
    ) {
      this.selectedBuildType = 'ballista';
    }
    this.hudDirty = true;
    if (this.gameState === 'playing' || this.gameState === 'paused') {
      this.emitHudSnapshot();
    }
  }

  startNewGame(mapId: string, customSeed?: number) {
    const seed = customSeed ?? createRandomMapSeed();
    const map = generateProceduralMap(mapId, seed);
    this.loadMapGeometry(map);
    this.clearSimulationEntities();

    this.wave = 0;
    this.currentWavePlan = null;
    this.spawnTasks = [];
    this.waveActive = false;
    this.nextWaveCountdown = 6;
    this.gold = getEffectiveStartingGold(map, this.skillTree);
    this.lives = map.startingLives;
    this.maxLives = map.startingLives;
    this.kills = 0;
    this.score = 0;
    this.runMasteryEarned = 0;
    this.killMasteryRemainder = 0;
    this.speedMultiplier = 1;
    this.volleyCooldown = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.gateDamageFlash = 0;
    this.defeatPendingTimer = 0;
    this.unlockedBanner = null;
    this.unlockedBannerTimer = 0;
    this.selectedBuildType = 'ballista';
    this.selectedTowerId = null;
    this.volleyAiming = false;
    this.gameState = 'playing';
    this.camera = getInitialPlayCamera(
      this.getCameraViewport(),
      { width: WORLD_WIDTH, height: WORLD_HEIGHT },
      this.map.goal.y
    );

    this.resize();
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  restoreSavedRun(saved: SavedRunState) {
    const map =
      typeof saved.mapSeed === 'number' && saved.mapSeed > 0
        ? generateProceduralMap(saved.mapId, saved.mapSeed)
        : getMapById(saved.mapId);
    this.loadMapGeometry(map);
    this.clearSimulationEntities();

    this.wave = Math.max(0, saved.wave);
    this.currentWavePlan = null;
    this.spawnTasks = [];
    this.waveActive = false;
    this.nextWaveCountdown = 8;
    this.gold = Math.max(0, saved.gold);
    this.lives = Math.max(1, saved.lives);
    this.maxLives = Math.max(saved.lives, saved.maxLives || map.startingLives);
    this.kills = Math.max(0, saved.kills);
    this.score = Math.max(0, saved.score);
    this.runMasteryEarned = 0;
    this.killMasteryRemainder = 0;
    this.speedMultiplier = 1;
    this.volleyCooldown = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.gateDamageFlash = 0;
    this.defeatPendingTimer = 0;
    this.unlockedBanner = null;
    this.unlockedBannerTimer = 0;
    this.selectedBuildType = null;
    this.selectedTowerId = null;
    this.volleyAiming = false;

    for (const st of saved.towers) {
      const pad = map.buildPads.find((p) => p.id === st.padId);
      if (!pad) continue;
      this.towers.push({
        id: `t_${this.nextEntityId++}`,
        padId: pad.id,
        type: st.type,
        x: pad.x,
        y: pad.y,
        level: Math.max(1, Math.min(10, Math.floor(st.level))),
        spec5: st.spec5 ?? null,
        spec10: st.spec10 ?? null,
        priority: st.priority,
        angle: -Math.PI / 2,
        cooldown: 0,
        recoil: 0,
        totalInvested: st.totalInvested,
        kills: st.kills,
        pulseTimer: 0,
      });
    }

    this.gameState = 'playing';
    this.camera = getInitialPlayCamera(
      this.getCameraViewport(),
      { width: WORLD_WIDTH, height: WORLD_HEIGHT },
      this.map.goal.y
    );
    this.resize();
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  exportCurrentRunState(): SavedRunState {
    return {
      mapId: this.map.id,
      mapSeed: this.map.seed,
      wave: this.waveActive ? Math.max(0, this.wave - 1) : this.wave,
      gold: Math.round(this.gold),
      lives: Math.max(1, Math.round(this.lives)),
      maxLives: this.maxLives,
      kills: this.kills,
      score: Math.round(this.score),
      towers: this.towers.map((t) => ({
        padId: t.padId,
        type: t.type,
        level: t.level,
        spec5: t.spec5,
        spec10: t.spec10,
        priority: t.priority,
        totalInvested: t.totalInvested,
        kills: t.kills,
      })),
      timestamp: Date.now(),
    };
  }

  private loadMapGeometry(map: MapDefinition) {
    this.map = map;
    this.flowField = buildFlowField(map);
    this.bakeStaticMapLayer();
  }

  private clearSimulationEntities() {
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.tarPuddles = [];
    for (const p of this.particles) p.active = false;
    for (const ft of this.floatingTexts) ft.active = false;
  }

  private setupAttractScene() {
    this.clearSimulationEntities();
    // Pre-populate a dense river of top-down faction enemies flowing around the fortress
    const map = this.map;
    const roster = LEVEL_THEMES[map.themeId].roster;
    const seedPoints: Array<{ x: number; y: number; arch: EnemyArchetype }> = [];

    // Left flank stream
    for (let i = 0; i < 48; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const bx = 490 + col * 34 + (Math.random() * 14 - 7);
      const by = 60 + row * 48 + (Math.random() * 14 - 7);
      if (isPointWalkable(map, bx, by, 16)) {
        seedPoints.push({
          x: bx,
          y: by,
          arch: i % 9 === 0 ? roster.brute : i % 6 === 0 ? roster.runner : roster.grunt,
        });
      }
    }
    // Right/center diagonal sweeping horde stream
    for (let i = 0; i < 96; i++) {
      const t = i / 96;
      const band = (i % 6) - 2.5;
      const baseX = 980 + t * 760 + band * 34;
      const baseY = 55 + t * 680 + Math.abs(band) * 12;
      if (isPointWalkable(map, baseX, baseY, 16)) {
        seedPoints.push({
          x: baseX + (Math.random() * 14 - 7),
          y: baseY + (Math.random() * 14 - 7),
          arch:
            i % 13 === 0
              ? roster.brute
              : i % 8 === 0
              ? roster.shield
              : i % 5 === 0
              ? roster.runner
              : roster.grunt,
        });
      }
    }
    // Fallback scatter near spawns for non-cavern layouts with different obstacle footprints
    if (seedPoints.length < 72) {
      for (let i = 0; i < 84; i++) {
        const sp = map.spawns[i % map.spawns.length];
        const distOut = 20 + (i % 14) * 34;
        const spread = ((i % 7) - 3) * 32;
        const px = sp.x + sp.w * 0.5 + sp.dirX * distOut - sp.dirY * spread;
        const py = sp.y + sp.h * 0.5 + sp.dirY * distOut + sp.dirX * spread;
        if (isPointWalkable(map, px, py, 16)) {
          seedPoints.push({
            x: px,
            y: py,
            arch:
              i % 11 === 0
                ? roster.brute
                : i % 7 === 0
                ? roster.shield
                : i % 4 === 0
                ? roster.runner
                : roster.grunt,
          });
        }
      }
    }
    for (const sp of seedPoints) {
      this.spawnEnemyAt(sp.arch, sp.x, sp.y, 3);
    }
    this.attractSpawnTimer = 0.2;
  }

  private bakeStaticMapLayer() {
    const off = document.createElement('canvas');
    off.width = WORLD_WIDTH;
    off.height = WORLD_HEIGHT;
    const ctx = off.getContext('2d')!;
    const theme = LEVEL_THEMES[this.map.themeId];

    // 1. Solid outer cavern rock background themed per biome
    ctx.fillStyle = theme.outerRockBg;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle stratified rock texture outside the cavern
    ctx.fillStyle = theme.outerRockStrata;
    for (let i = 0; i < 420; i++) {
      const rx = (i * 389) % WORLD_WIDTH;
      const ry = (i * 617) % WORLD_HEIGHT;
      ctx.fillRect(rx, ry, 36 + (i % 56), 4);
    }

    // 2. Cavern playable floor clipped inside cavernPolygon
    ctx.save();
    ctx.beginPath();
    this.map.cavernPolygon.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.clip();

    // Biome-specific stone / ice / ruin / basalt floor gradient across the double-sized hall
    const floorGrad = ctx.createRadialGradient(
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.45,
      120,
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.5,
      1540
    );
    floorGrad.addColorStop(0, theme.floorCenter);
    floorGrad.addColorStop(0.65, theme.floorMid);
    floorGrad.addColorStop(1, theme.floorEdge);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle stone flagstone seams
    ctx.strokeStyle = theme.seamColor;
    ctx.lineWidth = 1.25;
    for (let x = 0; x < WORLD_WIDTH; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y < WORLD_HEIGHT; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }

    // Crisp pebble/gravel flecks scattered on the floor
    let seed = (this.map.seed ?? this.map.index * 9973) + 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 860; i++) {
      const px = rand() * WORLD_WIDTH;
      const py = rand() * WORLD_HEIGHT;
      const sz = rand() < 0.8 ? 2.1 : 3.2;
      ctx.fillStyle = rand() < 0.72 ? theme.fleckDark : theme.fleckLight;
      ctx.beginPath();
      ctx.arc(px, py, sz, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distinct environmental biome floor accents (zero runtime cost!)
    if (theme.id === 'crypt') {
      // Spectral moss patches & scattered ancient bone shards
      for (let i = 0; i < 42; i++) {
        const mx = 160 + rand() * (WORLD_WIDTH - 320);
        const my = 120 + rand() * (WORLD_HEIGHT - 240);
        ctx.fillStyle = 'rgba(54, 138, 108, 0.14)';
        ctx.beginPath();
        ctx.ellipse(mx, my, 24 + rand() * 34, 14 + rand() * 20, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(220, 214, 194, 0.34)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 55; i++) {
        const bx = 180 + rand() * (WORLD_WIDTH - 360);
        const by = 140 + rand() * (WORLD_HEIGHT - 280);
        const ang = rand() * Math.PI * 2;
        const len = 10 + rand() * 12;
        ctx.beginPath();
        ctx.moveTo(bx - Math.cos(ang) * len * 0.5, by - Math.sin(ang) * len * 0.5);
        ctx.lineTo(bx + Math.cos(ang) * len * 0.5, by + Math.sin(ang) * len * 0.5);
        ctx.stroke();
      }
    } else if (theme.id === 'glacier') {
      // Crystalline ice fissures & translucent frost facets
      ctx.strokeStyle = 'rgba(218, 244, 255, 0.32)';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 48; i++) {
        const fx = 160 + rand() * (WORLD_WIDTH - 320);
        const fy = 120 + rand() * (WORLD_HEIGHT - 240);
        const ang = rand() * Math.PI * 2;
        const len = 34 + rand() * 58;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + Math.cos(ang) * len * 0.5, fy + Math.sin(ang) * len * 0.5);
        ctx.lineTo(
          fx + Math.cos(ang + 0.35) * len,
          fy + Math.sin(ang + 0.35) * len
        );
        ctx.stroke();
      }
      for (let i = 0; i < 36; i++) {
        const cx = 180 + rand() * (WORLD_WIDTH - 360);
        const cy = 140 + rand() * (WORLD_HEIGHT - 280);
        const r = 10 + rand() * 14;
        ctx.fillStyle = 'rgba(220, 248, 255, 0.16)';
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r * 0.65, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r * 0.65, cy);
        ctx.closePath();
        ctx.fill();
      }
    } else if (theme.id === 'jungle') {
      // Overgrown mossy patches & creeping ruin vines
      for (let i = 0; i < 56; i++) {
        const vx = 160 + rand() * (WORLD_WIDTH - 320);
        const vy = 120 + rand() * (WORLD_HEIGHT - 240);
        ctx.fillStyle = rand() < 0.5 ? 'rgba(66, 98, 42, 0.22)' : 'rgba(132, 178, 66, 0.14)';
        ctx.beginPath();
        ctx.ellipse(vx, vy, 22 + rand() * 38, 12 + rand() * 20, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(46, 72, 28, 0.36)';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 36; i++) {
        const sx = 180 + rand() * (WORLD_WIDTH - 360);
        const sy = 140 + rand() * (WORLD_HEIGHT - 280);
        const ang = rand() * Math.PI * 2;
        const len = 38 + rand() * 64;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(
          sx + Math.cos(ang + 0.5) * len * 0.55,
          sy + Math.sin(ang + 0.5) * len * 0.55,
          sx + Math.cos(ang) * len,
          sy + Math.sin(ang) * len
        );
        ctx.stroke();
      }
    } else if (theme.id === 'volcano') {
      // Glowing molten lava fissures crisscrossing the scorched basalt floor
      for (let i = 0; i < 34; i++) {
        let lx = 180 + rand() * (WORLD_WIDTH - 360);
        let ly = 140 + rand() * (WORLD_HEIGHT - 280);
        const segs = 3 + Math.floor(rand() * 3);
        let ang = rand() * Math.PI * 2;
        const pts: Array<{ x: number; y: number }> = [{ x: lx, y: ly }];
        for (let s = 0; s < segs; s++) {
          ang += (rand() - 0.5) * 1.1;
          const step = 28 + rand() * 44;
          lx += Math.cos(ang) * step;
          ly += Math.sin(ang) * step;
          pts.push({ x: lx, y: ly });
        }

        // Outer crimson magma glow
        ctx.strokeStyle = 'rgba(224, 58, 24, 0.32)';
        ctx.lineWidth = 7.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        // Bright molten core vein
        ctx.strokeStyle = 'rgba(255, 168, 72, 0.58)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
      }
    }

    // Inner ambient cavern wall shadow along the edge
    ctx.strokeStyle = 'rgba(12, 16, 24, 0.46)';
    ctx.lineWidth = 22;
    ctx.beginPath();
    this.map.cavernPolygon.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.stroke();

    // Subtle directional floor chevron markings near spawn breaches
    ctx.fillStyle = 'rgba(24, 30, 42, 0.24)';
    for (const sp of this.map.spawns) {
      const cx = sp.x + sp.w * 0.5;
      const cy = sp.y + sp.h * 0.5;
      const ang = Math.atan2(sp.dirY, sp.dirX);
      for (let k = 0; k < 2; k++) {
        ctx.save();
        ctx.translate(cx + Math.cos(ang) * (24 + k * 24), cy + Math.sin(ang) * (24 + k * 24));
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-6, -11);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-6, 11);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Soft biome-tinted radial torchlight pools baked onto the floor (zero hard sector cut lines!)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const [ir, ig, ib] = theme.torchPoolInner;
    const [mr, mg, mb] = theme.torchPoolMid;
    const [or, og, ob] = theme.torchPoolOuter;
    for (const t of this.map.torches) {
      const rad = t.radius;
      const intensity = t.intensity ?? 0.9;
      const lx = t.x + Math.cos(t.angle) * 28;
      const ly = t.y + Math.sin(t.angle) * 28;
      const grad = ctx.createRadialGradient(lx, ly, 8, lx, ly, rad);
      grad.addColorStop(0, `rgba(${ir}, ${ig}, ${ib}, ${(0.58 * intensity).toFixed(3)})`);
      grad.addColorStop(0.32, `rgba(${mr}, ${mg}, ${mb}, ${(0.34 * intensity).toFixed(3)})`);
      grad.addColorStop(0.68, `rgba(${or}, ${og}, ${ob}, ${(0.12 * intensity).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${or}, ${og}, ${ob}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, ly, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. Interior chamfered monolith obstacles with biome-specific tones & thick ink border
    for (const obs of this.map.obstacles) {
      const poly = getObstaclePolygon(obs);
      ctx.save();
      ctx.shadowColor = 'rgba(7, 10, 16, 0.62)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 14;
      ctx.beginPath();
      poly.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.closePath();
      ctx.fillStyle = theme.obstacleBottom;
      ctx.fill();
      ctx.restore();

      // Subtle inner parapet bevel & masonry detail
      ctx.save();
      ctx.beginPath();
      poly.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.closePath();
      const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
      grad.addColorStop(0, theme.obstacleTop);
      grad.addColorStop(1, theme.obstacleBottom);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = theme.obstacleHighlight;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.strokeStyle = '#090c10';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'miter';
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // 4. Crisp hand-inked outer cavern wall outline
    ctx.save();
    ctx.beginPath();
    this.map.cavernPolygon.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.strokeStyle = '#07090d';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // 5. Citadel Iron Gate fortification graphic at map.goal
    this.drawCitadelGate(ctx, this.map.goal.x, this.map.goal.y);

    this.staticLayer = off;
  }

  private drawCitadelGate(ctx: CanvasRenderingContext2D, gx: number, gy: number) {
    const theme = LEVEL_THEMES[this.map.themeId];
    ctx.save();
    ctx.translate(gx, gy);

    // Fortified iron & stone threshold pad scaled for the grand 2x cavern
    ctx.fillStyle = theme.obstacleBottom;
    ctx.strokeStyle = '#090c10';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-76, -32, 152, 64, 10);
    ctx.fill();
    ctx.stroke();

    // Iron portcullis bars
    ctx.strokeStyle = '#536075';
    ctx.lineWidth = 3.5;
    for (let x = -56; x <= 56; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, -25);
      ctx.lineTo(x, 25);
      ctx.stroke();
    }
    ctx.strokeStyle = '#8b99b0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-62, -8);
    ctx.lineTo(62, -8);
    ctx.moveTo(-62, 8);
    ctx.lineTo(62, 8);
    ctx.stroke();

    // Flanking stone gate towers with biome-tinted glowing braziers
    for (const sx of [-70, 70]) {
      ctx.fillStyle = theme.obstacleTop;
      ctx.strokeStyle = '#090c10';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(sx, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = theme.torchFlameColor;
      ctx.beginPath();
      ctx.arc(sx, 0, 6.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // --- User Actions & Controls ---

  selectBuildType(type: TowerType | null) {
    if (type !== null && !isTowerUnlocked(type, this.unlockedLevelIndex)) {
      return;
    }
    this.selectedBuildType = this.selectedBuildType === type ? null : type;
    if (this.selectedBuildType) {
      this.selectedTowerId = null;
      this.volleyAiming = false;
    }
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  toggleVolleyAim() {
    if (this.volleyCooldown > 0) return;
    this.volleyAiming = !this.volleyAiming;
    if (this.volleyAiming) {
      this.selectedBuildType = null;
      this.selectedTowerId = null;
    }
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  toggleSpeed() {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  dismissUnlockBanner() {
    this.unlockedBanner = null;
    this.unlockedBannerTimer = 0;
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  callNextWaveEarly() {
    if (this.gameState !== 'playing') return;
    if (this.waveActive) return;

    if (this.wave > 0 && this.nextWaveCountdown > 1) {
      const earlyBonus = Math.round(this.nextWaveCountdown * 1.8);
      if (earlyBonus > 0) {
        this.gold += earlyBonus;
        this.spawnFloatingText(
          this.map.goal.x,
          this.map.goal.y - 44,
          `+${earlyBonus} Oro`,
          '#f5c451'
        );
      }
    }
    this.launchNextWave();
  }

  private launchNextWave() {
    this.wave += 1;
    const plan = generateWavePlan(this.wave, this.map.index);
    this.currentWavePlan = plan;
    this.waveActive = true;
    this.nextWaveCountdown = 0;
    this.spawnTasks = plan.groups.map((g) => ({
      archetype: g.archetype,
      remaining: g.count,
      interval: g.interval,
      timer: g.delayStart,
      spawnIndex: g.spawnIndex,
    }));
    soundEngine.playWarHorn();
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  upgradeSelectedTower(chosenBranch?: SpecBranch) {
    if (!this.selectedTowerId) return;
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
    if (!tower) return;
    const maxLevel = getTowerMaxInGameLevel(tower.type, this.skillTree);
    const cost = getTowerUpgradeCost(tower.type, tower.level, maxLevel);
    if (cost === null || this.gold < cost) return;

    const pendingTier = getPendingSpecializationTier(tower.level, maxLevel);
    if (pendingTier !== null && !chosenBranch) {
      return;
    }

    this.gold -= cost;
    tower.totalInvested += cost;
    tower.level += 1;

    let callout = `Nivel ${tower.level}`;
    if (pendingTier === 5 && chosenBranch) {
      tower.spec5 = chosenBranch;
      const specOpt = TOWER_SPECS[tower.type].tier5Specs[chosenBranch === 'A' ? 0 : 1];
      callout = `${specOpt.name}!`;
    } else if (pendingTier === 10 && chosenBranch) {
      tower.spec10 = chosenBranch;
      const specOpt = TOWER_SPECS[tower.type].tier10Specs[chosenBranch === 'A' ? 0 : 1];
      callout = `${specOpt.name}!`;
    }

    soundEngine.playUpgrade();
    this.spawnBurst(
      tower.x,
      tower.y,
      pendingTier ? 22 : 14,
      pendingTier === 10 ? '#ff6b4a' : '#f5c451',
      'spark',
      pendingTier ? 150 : 120
    );
    if (pendingTier) {
      this.spawnParticleRing(
        tower.x,
        tower.y,
        56,
        pendingTier === 10 ? '#ff7b3b' : '#f5c451',
        0.45
      );
    }
    this.spawnFloatingText(tower.x, tower.y - 24, callout, '#f5c451');
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  sellSelectedTower() {
    if (!this.selectedTowerId) return;
    const idx = this.towers.findIndex((t) => t.id === this.selectedTowerId);
    if (idx === -1) return;
    const tower = this.towers[idx];
    const refund = getTowerSellRefund(tower.totalInvested);
    this.gold += refund;
    this.towers.splice(idx, 1);
    this.selectedTowerId = null;
    soundEngine.playSell();
    this.spawnBurst(tower.x, tower.y, 10, '#cfd8e6', 'dot', 85);
    this.spawnFloatingText(tower.x, tower.y - 18, `+${refund} Oro`, '#f5c451');
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  cycleSelectedTowerPriority() {
    if (!this.selectedTowerId) return;
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
    if (!tower) return;
    const order: TargetPriority[] = ['first', 'strong', 'close'];
    tower.priority = order[(order.indexOf(tower.priority) + 1) % order.length];
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  cancelSelection() {
    this.selectedBuildType = null;
    this.selectedTowerId = null;
    this.volleyAiming = false;
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  private getEffectivePadHitRadius(): number {
    // Generous touch/click target (at least ~28 CSS px radius) without bleeding into neighboring pads
    return Math.min(68, Math.max(40, 28 / Math.max(0.15, this.viewScale)));
  }

  handlePointerMove(clientX: number, clientY: number) {
    const pos = this.screenToWorld(clientX, clientY);
    this.pointerWorldX = pos.x;
    this.pointerWorldY = pos.y;
    const pad = this.findPadNear(pos.x, pos.y, this.getEffectivePadHitRadius());
    this.hoveredPadId = pad ? pad.id : null;
  }

  handleCanvasClick(clientX: number, clientY: number) {
    if (this.gameState !== 'playing') return;
    const pos = this.screenToWorld(clientX, clientY);
    this.pointerWorldX = pos.x;
    this.pointerWorldY = pos.y;

    if (this.volleyAiming) {
      this.castArrowVolley(pos.x, pos.y);
      return;
    }

    const pad = this.findPadNear(pos.x, pos.y, this.getEffectivePadHitRadius());
    if (pad) {
      const existing = this.towers.find((t) => t.padId === pad.id);
      if (existing) {
        this.selectedTowerId = this.selectedTowerId === existing.id ? null : existing.id;
        this.selectedBuildType = null;
        this.hudDirty = true;
        this.emitHudSnapshot();
        return;
      }

      if (this.selectedBuildType) {
        this.tryBuildTowerOnPad(pad, this.selectedBuildType);
        return;
      }
    }

    // Clicked open ground -> clear tower inspector
    if (this.selectedTowerId) {
      this.selectedTowerId = null;
      this.hudDirty = true;
      this.emitHudSnapshot();
    }
  }

  private findPadNear(wx: number, wy: number, radius: number): BuildPad | null {
    let best: BuildPad | null = null;
    let bestD2 = radius * radius;
    for (const pad of this.map.buildPads) {
      const dx = pad.x - wx;
      const dy = pad.y - wy;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = pad;
      }
    }
    return best;
  }

  private tryBuildTowerOnPad(pad: BuildPad, type: TowerType) {
    if (this.towers.some((t) => t.padId === pad.id)) return;
    if (!isTowerUnlocked(type, this.unlockedLevelIndex)) return;
    const spec = TOWER_SPECS[type];
    if (this.gold < spec.cost) {
      this.spawnFloatingText(pad.x, pad.y - 20, 'Oro insuficiente', '#e05a5a');
      return;
    }

    this.gold -= spec.cost;
    const tower: TowerInstance = {
      id: `t_${this.nextEntityId++}`,
      padId: pad.id,
      type,
      x: pad.x,
      y: pad.y,
      level: 1,
      spec5: null,
      spec10: null,
      priority: 'first',
      angle: -Math.PI / 2,
      cooldown: 0.15,
      recoil: 0,
      totalInvested: spec.cost,
      kills: 0,
      pulseTimer: 0,
    };
    this.towers.push(tower);
    soundEngine.playBuild();
    this.spawnBurst(pad.x, pad.y, 12, '#cfd8e6', 'dot', 95);
    this.spawnBurst(pad.x, pad.y, 6, spec.accentColor, 'spark', 110);
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  private castArrowVolley(tx: number, ty: number) {
    if (this.volleyCooldown > 0) return;
    this.volleyCooldown = VOLLEY_MAX_COOLDOWN;
    this.volleyAiming = false;
    soundEngine.playWarHorn();
    this.trauma = Math.min(1, this.trauma + 0.35);

    const arrowCount = 26;
    const waveScaledDmg = Math.round(45 + this.wave * 11);
    for (let i = 0; i < arrowCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * VOLLEY_RADIUS;
      const destX = tx + Math.cos(a) * r;
      const destY = ty + Math.sin(a) * r;
      const startX = destX - 140 + (Math.random() * 40 - 20);
      const startY = destY - 260 - Math.random() * 140;
      const flightTime = 0.28 + Math.random() * 0.24;

      this.projectiles.push({
        id: this.nextEntityId++,
        towerType: 'ballista',
        sourceTowerId: null,
        x: startX,
        y: startY,
        vx: (destX - startX) / flightTime,
        vy: (destY - startY) / flightTime,
        startX,
        startY,
        targetX: destX,
        targetY: destY,
        targetId: null,
        damage: waveScaledDmg,
        bossDamageMultiplier: 1,
        speed: 800,
        progress: 0,
        flightTime,
        elapsed: 0,
        splashRadius: 32,
        slowFactor: 0,
        slowDuration: 0,
        burnDps: 0,
        pierceLeft: 0,
        knockbackForce: 0,
        hitIds: [],
        armorPiercing: true,
        isVolleyArrow: true,
      });
    }

    this.spawnParticleRing(tx, ty, VOLLEY_RADIUS, '#f5a623', 0.42);
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  // --- Simulation Update ---

  private update(dt: number) {
    this.visualTime += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.gateDamageFlash = Math.max(0, this.gateDamageFlash - dt * 2.4);

    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    if (this.gameState === 'title') {
      this.updateAttractMode(dt);
      return;
    }

    if (this.gameState !== 'playing') {
      return;
    }

    // Smooth WASD / Arrow camera panning when zoomed in
    if (this.pressedPanKeys.size > 0) {
      let panX = 0;
      let panY = 0;
      if (this.pressedPanKeys.has('a') || this.pressedPanKeys.has('arrowleft')) panX += 1;
      if (this.pressedPanKeys.has('d') || this.pressedPanKeys.has('arrowright')) panX -= 1;
      if (this.pressedPanKeys.has('w') || this.pressedPanKeys.has('arrowup')) panY += 1;
      if (this.pressedPanKeys.has('s') || this.pressedPanKeys.has('arrowdown')) panY -= 1;
      if (panX !== 0 || panY !== 0) {
        const panSpeed = 620 * dt;
        this.panByScreenDelta(panX * panSpeed, panY * panSpeed);
      }
    }

    if (this.unlockedBannerTimer > 0) {
      this.unlockedBannerTimer -= dt;
      if (this.unlockedBannerTimer <= 0) {
        this.unlockedBanner = null;
        this.hudDirty = true;
      }
    }

    // Brief defeat final beat so players see the final breach before Game Over modal appears
    if (this.defeatPendingTimer > 0) {
      this.defeatPendingTimer -= dt;
      if (this.defeatPendingTimer <= 0) {
        this.finishGameOver();
      }
      return;
    }

    // Sim-level hitstop (renders + shake + flashes continue in real dt while sim freezes briefly)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      for (const e of this.enemies) {
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      }
      return;
    }

    const simDt = dt * this.speedMultiplier;
    if (this.volleyCooldown > 0) {
      this.volleyCooldown = Math.max(0, this.volleyCooldown - simDt);
    }

    // Wave countdown & spawning
    if (!this.waveActive) {
      this.nextWaveCountdown -= simDt;
      if (this.nextWaveCountdown <= 0) {
        this.launchNextWave();
      }
    } else {
      this.updateWaveSpawning(simDt);
    }

    this.updateTarPuddles(simDt);
    this.updateEnemies(simDt);
    this.updateTowers(simDt);
    this.updateProjectiles(simDt);

    // Check wave clear
    if (this.waveActive) {
      const pending = this.getPendingSpawnCount();
      const alive = this.getAliveEnemyCount();
      if (pending === 0 && alive === 0) {
        this.handleWaveCleared();
      }
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.2) {
      this.hudSyncTimer = 0;
      this.hudDirty = false;
      this.emitHudSnapshot();
    }
  }

  private updateAttractMode(dt: number) {
    this.attractSpawnTimer -= dt;
    if (this.attractSpawnTimer <= 0 && this.enemies.length < 155) {
      this.attractSpawnTimer = 0.2;
      const roster = LEVEL_THEMES[this.map.themeId].roster;
      const sp = this.map.spawns[Math.floor(Math.random() * this.map.spawns.length)];
      const sx = sp.x + Math.random() * sp.w;
      const sy = sp.y + Math.random() * sp.h;
      const r = Math.random();
      const arch: EnemyArchetype =
        r < 0.12 ? roster.brute : r < 0.26 ? roster.shield : r < 0.42 ? roster.runner : roster.grunt;
      this.spawnEnemyAt(arch, sx, sy, 3);
    }
    this.updateEnemies(dt * 0.9, true);
  }

  private updateWaveSpawning(dt: number) {
    for (const task of this.spawnTasks) {
      if (task.remaining <= 0) continue;
      task.timer -= dt;
      while (task.timer <= 0 && task.remaining > 0) {
        task.remaining -= 1;
        task.timer += task.interval;
        const spawnZone =
          task.spawnIndex !== undefined
            ? this.map.spawns[task.spawnIndex % this.map.spawns.length]
            : this.map.spawns[Math.floor(Math.random() * this.map.spawns.length)];
        const sx = spawnZone.x + Math.random() * spawnZone.w;
        const sy = spawnZone.y + Math.random() * spawnZone.h;
        this.spawnEnemyAt(task.archetype, sx, sy, this.wave);
      }
    }
  }

  private spawnEnemyAt(archetype: EnemyArchetype, x: number, y: number, waveNumber: number) {
    const spec = ENEMY_SPECS[archetype];
    const hp = getEnemyScaledHp(archetype, waveNumber, this.map.index);
    const speed = getEnemyScaledSpeed(archetype, waveNumber);
    const sample = sampleFlowField(this.flowField, x, y);

    this.enemies.push({
      id: this.nextEntityId++,
      archetype,
      x,
      y,
      vx: sample.vx * speed,
      vy: sample.vy * speed,
      angle: Math.atan2(sample.vy, sample.vx),
      hp,
      maxHp: hp,
      speed,
      radius: spec.radius,
      armor: spec.armor,
      bounty: spec.bounty,
      gateDamage: spec.gateDamage,
      gaitPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      slowTimer: 0,
      slowAmount: 0,
      burnTimer: 0,
      burnDps: 0,
      hasteTimer: 0,
      abilityCooldown: spec.role === 'caster' ? 3.5 : spec.role === 'boss' ? 5.0 : 999,
      telegraphTimer: 0,
      dying: false,
      deathTimer: 0,
      deathAngle: 0,
      flowDist: sample.dist,
      isBoss: spec.isBoss,
    });
  }

  private updateTarPuddles(dt: number) {
    for (let i = this.tarPuddles.length - 1; i >= 0; i--) {
      const puddle = this.tarPuddles[i];
      puddle.life -= dt;
      if (puddle.life <= 0) {
        this.tarPuddles.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number, attractLoop = false) {
    // Clear spatial hash buckets
    for (let i = 0; i < this.hashBuckets.length; i++) {
      this.hashBuckets[i].length = 0;
    }

    for (const e of this.enemies) {
      if (e.dying) continue;
      const hc = Math.max(0, Math.min(this.hashCols - 1, Math.floor(e.x / HASH_CELL_SIZE)));
      const hr = Math.max(0, Math.min(this.hashRows - 1, Math.floor(e.y / HASH_CELL_SIZE)));
      this.hashBuckets[hr * this.hashCols + hc].push(e);
    }

    let killDeltaThisFrame = 0;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (e.dying) {
        e.deathTimer -= dt;
        e.x += e.vx * dt * 0.25;
        e.y += e.vy * dt * 0.25;
        if (e.deathTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Apply tar puddle slowing & burning
      for (const puddle of this.tarPuddles) {
        const dx = e.x - puddle.x;
        const dy = e.y - puddle.y;
        if (dx * dx + dy * dy <= (puddle.radius + e.radius) * (puddle.radius + e.radius)) {
          e.slowTimer = Math.max(e.slowTimer, 0.45);
          e.slowAmount = Math.max(e.slowAmount, puddle.slowFactor);
          if (puddle.burnDps > 0) {
            const effBurn = puddle.armorPiercingBurn
              ? puddle.burnDps
              : puddle.burnDps * (1 - Math.min(0.6, e.armor * 0.65));
            e.burnTimer = Math.max(e.burnTimer, 0.55);
            e.burnDps = Math.max(e.burnDps, effBurn);
          }
        }
      }

      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowAmount = 0;
      }
      if (e.hasteTimer > 0) {
        e.hasteTimer -= dt;
      }
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= e.burnDps * dt;
        if (Math.random() < dt * 5) {
          this.spawnParticle(e.x, e.y, (Math.random() - 0.5) * 20, -24, 2.5, 0.35, '#ff8e3c', 'ember');
        }
        if (e.hp <= 0) {
          this.killEnemy(e, null);
          killDeltaThisFrame += 1;
          continue;
        }
      }

      // Faction Caster & Boss telegraphed haste aura policy
      const enemySpec = ENEMY_SPECS[e.archetype];
      if (!attractLoop && (enemySpec.role === 'caster' || enemySpec.role === 'boss')) {
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            const auraRadius = enemySpec.role === 'boss' ? 140 : 105;
            this.spawnParticleRing(
              e.x,
              e.y,
              auraRadius,
              LEVEL_THEMES[this.map.themeId].auraColor,
              0.45
            );
            for (const ally of this.enemies) {
              if (ally.dying) continue;
              const dx = ally.x - e.x;
              const dy = ally.y - e.y;
              if (dx * dx + dy * dy <= auraRadius * auraRadius) {
                ally.hasteTimer = Math.max(ally.hasteTimer, 2.4);
              }
            }
          }
        } else {
          e.abilityCooldown -= dt;
          if (e.abilityCooldown <= 0) {
            e.abilityCooldown = enemySpec.role === 'boss' ? 6.5 : 5.2;
            e.telegraphTimer = 0.55; // Visible 0.55s windup ring before haste pulse triggers
          }
        }
      }

      // Flow field guidance
      const flow = sampleFlowField(this.flowField, e.x, e.y);
      e.flowDist = flow.dist;
      let steerX = flow.vx;
      let steerY = flow.vy;

      // Runner flanks slightly wider along edges
      if (enemySpec.role === 'runner') {
        const flank = Math.sin(e.id * 1.7 + this.visualTime * 1.8) * 0.22;
        steerX += -flow.vy * flank;
        steerY += flow.vx * flank;
      }

      // Crowd separation via spatial hash (gives the iconic packed-shoulder horde look!)
      const hc = Math.max(0, Math.min(this.hashCols - 1, Math.floor(e.x / HASH_CELL_SIZE)));
      const hr = Math.max(0, Math.min(this.hashRows - 1, Math.floor(e.y / HASH_CELL_SIZE)));
      let sepX = 0;
      let sepY = 0;

      for (let nr = Math.max(0, hr - 1); nr <= Math.min(this.hashRows - 1, hr + 1); nr++) {
        for (let nc = Math.max(0, hc - 1); nc <= Math.min(this.hashCols - 1, hc + 1); nc++) {
          const bucket = this.hashBuckets[nr * this.hashCols + nc];
          for (let b = 0; b < bucket.length; b++) {
            const other = bucket[b];
            if (other.id === e.id) continue;
            const dx = e.x - other.x;
            const dy = e.y - other.y;
            const minDist = e.radius + other.radius + 1.5;
            const d2 = dx * dx + dy * dy;
            if (d2 > 0.001 && d2 < minDist * minDist) {
              const dist = Math.sqrt(d2);
              const overlap = (minDist - dist) / minDist;
              const weight = other.radius > e.radius ? 1.35 : 0.85;
              sepX += (dx / dist) * overlap * weight;
              sepY += (dy / dist) * overlap * weight;
            }
          }
        }
      }

      const slowMul = 1 - Math.min(0.68, e.slowAmount);
      const hasteMul = e.hasteTimer > 0 ? 1.28 : 1.0;
      const moveSpeed = e.speed * slowMul * hasteMul;

      let dirX = steerX + sepX * 1.45;
      let dirY = steerY + sepY * 1.45;
      const mag = Math.hypot(dirX, dirY) || 1;
      dirX /= mag;
      dirY /= mag;

      // Smooth velocity blend
      const blend = Math.min(1, dt * 8.5);
      e.vx += (dirX * moveSpeed - e.vx) * blend;
      e.vy += (dirY * moveSpeed - e.vy) * blend;

      const nx = e.x + e.vx * dt;
      const ny = e.y + e.vy * dt;

      // Keep inside walkable cavern & outside monoliths using fast O(1) flow-field grid lookup
      if (this.isFastWalkable(nx, ny)) {
        e.x = nx;
        e.y = ny;
      } else if (this.isFastWalkable(nx, e.y)) {
        e.x = nx;
      } else if (this.isFastWalkable(e.x, ny)) {
        e.y = ny;
      } else {
        // Gentle nudge along flow field if pushed into a chamfer corner
        e.x += flow.vx * moveSpeed * dt * 0.8;
        e.y += flow.vy * moveSpeed * dt * 0.8;
      }

      const movedDist = Math.hypot(e.vx * dt, e.vy * dt);
      e.gaitPhase += movedDist * 0.24;

      if (Math.hypot(e.vx, e.vy) > 4) {
        const targetAngle = Math.atan2(e.vy, e.vx);
        let diff = targetAngle - e.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        e.angle += diff * Math.min(1, dt * 10);
      }

      // Check goal breach
      const gx = e.x - this.map.goal.x;
      const gy = e.y - this.map.goal.y;
      if (gx * gx + gy * gy <= this.map.goal.radius * this.map.goal.radius) {
        this.enemies.splice(i, 1);
        if (attractLoop) {
          continue;
        }
        this.handleEnemyBreach(e);
      }
    }

    if (killDeltaThisFrame > 0 && !attractLoop) {
      this.callbacks.onKillsDelta(killDeltaThisFrame);
    }
  }

  private handleEnemyBreach(enemy: EnemyInstance) {
    this.lives = Math.max(0, this.lives - enemy.gateDamage);
    this.gateDamageFlash = 1;
    this.trauma = Math.min(1, this.trauma + (enemy.isBoss ? 0.65 : 0.34));
    soundEngine.playGateHit();
    this.spawnBurst(this.map.goal.x, this.map.goal.y, 16, '#e04f4f', 'spark', 150);
    this.spawnFloatingText(
      this.map.goal.x,
      this.map.goal.y - 34,
      `-${enemy.gateDamage} Puerta`,
      '#f06565'
    );
    this.hudDirty = true;

    if (this.lives <= 0 && this.defeatPendingTimer <= 0) {
      this.defeatPendingTimer = 0.55;
      soundEngine.playDefeatSting();
    }
  }

  private updateTowers(dt: number) {
    for (const tower of this.towers) {
      if (tower.recoil > 0) tower.recoil = Math.max(0, tower.recoil - dt * 5);
      if (tower.pulseTimer > 0) tower.pulseTimer = Math.max(0, tower.pulseTimer - dt * 2.5);
      if (tower.cooldown > 0) {
        tower.cooldown -= dt;
      }

      const stats = computeTowerStats(
        tower.type,
        tower.level,
        tower.spec5,
        tower.spec10,
        this.skillTree
      );
      const target = this.selectTowerTarget(tower, stats.range);

      if (!target) continue;

      // Rotate turret smoothly toward target
      const desiredAngle = Math.atan2(target.y - tower.y, target.x - tower.x);
      let diff = desiredAngle - tower.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      tower.angle += diff * Math.min(1, dt * 14);

      if (tower.cooldown <= 0) {
        tower.cooldown = 1 / stats.fireRate;
        tower.recoil = 1;
        this.fireTower(tower, target);
      }
    }
  }

  private selectTowerTarget(tower: TowerInstance, range: number): EnemyInstance | null {
    const r2 = range * range;
    let best: EnemyInstance | null = null;
    let bestMetric = Infinity;

    for (const e of this.enemies) {
      if (e.dying) continue;
      const dx = e.x - tower.x;
      const dy = e.y - tower.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;

      let metric: number;
      if (tower.priority === 'first') {
        metric = e.flowDist;
      } else if (tower.priority === 'strong') {
        metric = -e.hp;
      } else {
        metric = d2;
      }

      if (metric < bestMetric) {
        bestMetric = metric;
        best = e;
      }
    }
    return best;
  }

  private fireTower(tower: TowerInstance, target: EnemyInstance) {
    const stats = computeTowerStats(
      tower.type,
      tower.level,
      tower.spec5,
      tower.spec10,
      this.skillTree
    );

    if (tower.type === 'brazier') {
      tower.pulseTimer = 1;
      soundEngine.playFirePulse();
      this.spawnParticleRing(tower.x, tower.y, stats.range, '#f5a623', 0.34);
      this.spawnBurst(tower.x, tower.y, 14, '#ffae42', 'ember', 135);

      const burnDuration = tower.level >= 5 && tower.spec5 === 'B' ? 3.4 : 2.3;
      let killsHere = 0;
      for (const e of this.enemies) {
        if (e.dying) continue;
        const dx = e.x - tower.x;
        const dy = e.y - tower.y;
        if (dx * dx + dy * dy <= (stats.range + e.radius) * (stats.range + e.radius)) {
          const dealt = calculateDamageAfterArmor(stats.damage, e.armor, stats.armorPiercing);
          e.burnTimer = Math.max(e.burnTimer, burnDuration);
          e.burnDps = Math.max(e.burnDps, stats.burnDps);
          if (stats.impactSlowFactor > 0) {
            e.slowTimer = Math.max(e.slowTimer, 1.8);
            e.slowAmount = Math.max(e.slowAmount, stats.impactSlowFactor);
          }
          if (this.damageEnemy(e, dealt, tower)) {
            killsHere += 1;
          }
        }
      }
      if (killsHere > 0) this.callbacks.onKillsDelta(killsHere);
      return;
    }

    // Lead target slightly for projectiles
    const leadT = tower.type === 'catapult' ? 0.32 : tower.type === 'tar' ? 0.24 : 0.1;
    const tx = target.x + target.vx * leadT;
    const ty = target.y + target.vy * leadT;
    const dx = tx - tower.x;
    const dy = ty - tower.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    if (tower.type === 'ballista') {
      soundEngine.playBowShot();
      const bolts =
        stats.multiShot >= 3
          ? [-0.11, 0, 0.11]
          : stats.multiShot === 2
          ? [-0.065, 0.065]
          : [0];
      for (const offset of bolts) {
        const ang = Math.atan2(ny, nx) + offset;
        this.projectiles.push({
          id: this.nextEntityId++,
          towerType: 'ballista',
          sourceTowerId: tower.id,
          x: tower.x + Math.cos(ang) * 18,
          y: tower.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * 630,
          vy: Math.sin(ang) * 630,
          startX: tower.x,
          startY: tower.y,
          targetX: tx,
          targetY: ty,
          targetId: target.id,
          damage: stats.damage,
          bossDamageMultiplier: stats.bossDamageMultiplier,
          speed: 630,
          progress: 0,
          flightTime: dist / 630,
          elapsed: 0,
          splashRadius: 0,
          slowFactor: 0,
          slowDuration: 0,
          burnDps: 0,
          pierceLeft: 0,
          knockbackForce: 0,
          hitIds: [],
          armorPiercing: stats.armorPiercing,
        });
      }
    } else if (tower.type === 'catapult') {
      soundEngine.playHeavyBlast();
      const flightTime = Math.max(0.38, Math.min(0.68, dist / 390));
      this.projectiles.push({
        id: this.nextEntityId++,
        towerType: 'catapult',
        sourceTowerId: tower.id,
        x: tower.x,
        y: tower.y,
        vx: (tx - tower.x) / flightTime,
        vy: (ty - tower.y) / flightTime,
        startX: tower.x,
        startY: tower.y,
        targetX: tx,
        targetY: ty,
        targetId: null,
        damage: stats.damage,
        bossDamageMultiplier: 1,
        speed: 390,
        progress: 0,
        flightTime,
        elapsed: 0,
        splashRadius: stats.splashRadius,
        slowFactor: stats.impactSlowFactor,
        slowDuration: stats.impactSlowFactor > 0 ? 2.1 : 0,
        burnDps: stats.burnDps,
        pierceLeft: 0,
        knockbackForce: 0,
        hitIds: [],
        armorPiercing: false,
        shrapnel: tower.level >= 10 && tower.spec10 === 'A',
      });
    } else if (tower.type === 'tar') {
      soundEngine.playBowShot();
      const flightTime = Math.max(0.32, Math.min(0.55, dist / 430));
      this.projectiles.push({
        id: this.nextEntityId++,
        towerType: 'tar',
        sourceTowerId: tower.id,
        x: tower.x,
        y: tower.y,
        vx: (tx - tower.x) / flightTime,
        vy: (ty - tower.y) / flightTime,
        startX: tower.x,
        startY: tower.y,
        targetX: tx,
        targetY: ty,
        targetId: null,
        damage: stats.damage,
        bossDamageMultiplier: 1,
        speed: 430,
        progress: 0,
        flightTime,
        elapsed: 0,
        splashRadius: stats.splashRadius,
        slowFactor: stats.slowFactor,
        slowDuration: stats.slowDuration,
        burnDps: stats.burnDps,
        pierceLeft: 0,
        knockbackForce: 0,
        hitIds: [],
        armorPiercing: stats.armorPiercing,
      });
    } else if (tower.type === 'cannon') {
      soundEngine.playHeavyBlast();
      this.spawnBurst(tower.x + nx * 20, tower.y + ny * 20, 8, '#ffbe6b', 'ember', 130);
      this.projectiles.push({
        id: this.nextEntityId++,
        towerType: 'cannon',
        sourceTowerId: tower.id,
        x: tower.x + nx * 18,
        y: tower.y + ny * 18,
        vx: nx * 560,
        vy: ny * 560,
        startX: tower.x,
        startY: tower.y,
        targetX: tx,
        targetY: ty,
        targetId: null,
        damage: stats.damage,
        bossDamageMultiplier: 1,
        speed: 560,
        progress: 0,
        flightTime: 0.72,
        elapsed: 0,
        splashRadius: stats.splashRadius,
        slowFactor: 0,
        slowDuration: 0,
        burnDps: 0,
        pierceLeft: stats.pierceCount,
        knockbackForce: stats.knockbackForce,
        hitIds: [],
        armorPiercing: stats.armorPiercing,
      });
    }
  }

  private getTowerById(id: string | null): TowerInstance | null {
    if (!id) return null;
    for (const t of this.towers) {
      if (t.id === id) return t;
    }
    return null;
  }

  private updateProjectiles(dt: number) {
    let killDelta = 0;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.elapsed += dt;

      if (p.towerType === 'catapult' || p.towerType === 'tar' || p.isVolleyArrow) {
        p.progress = Math.min(1, p.elapsed / p.flightTime);
        p.x = p.startX + (p.targetX - p.startX) * p.progress;
        p.y = p.startY + (p.targetY - p.startY) * p.progress;

        if (p.progress >= 1) {
          killDelta += this.resolveAreaImpact(p);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      // Linear bolts & piercing cannon slugs
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (
        p.elapsed > 1.2 ||
        p.x < -30 ||
        p.x > WORLD_WIDTH + 30 ||
        p.y < -30 ||
        p.y > WORLD_HEIGHT + 30
      ) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const sourceTower = this.getTowerById(p.sourceTowerId);
      let consumed = false;
      for (const e of this.enemies) {
        if (e.dying || p.hitIds.includes(e.id)) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const hitR = e.radius + (p.towerType === 'cannon' ? 9 : 6);
        if (dx * dx + dy * dy <= hitR * hitR) {
          p.hitIds.push(e.id);
          const targetRole = ENEMY_SPECS[e.archetype].role;
          const isHeavyTarget =
            Boolean(e.isBoss) || targetRole === 'brute' || targetRole === 'shield';
          const rawDmg = isHeavyTarget ? p.damage * p.bossDamageMultiplier : p.damage;
          const dealt = calculateDamageAfterArmor(rawDmg, e.armor, p.armorPiercing);
          const killed = this.damageEnemy(e, dealt, sourceTower);
          if (killed) killDelta += 1;

          // Knockback impulse for heavy cannon
          if (p.towerType === 'cannon' && !e.isBoss && p.knockbackForce > 0) {
            const len = Math.hypot(p.vx, p.vy) || 1;
            e.vx += (p.vx / len) * p.knockbackForce;
            e.vy += (p.vy / len) * p.knockbackForce;
          }

          // Cannon Tier 10 Branch B: Demolition Explosion splash on impact
          if (p.towerType === 'cannon' && p.splashRadius > 0) {
            this.spawnParticleRing(p.x, p.y, p.splashRadius, '#e8483c', 0.28);
            this.spawnBurst(p.x, p.y, 12, '#ff8e3c', 'ember', 135);
            for (const other of this.enemies) {
              if (other.dying || other.id === e.id) continue;
              const sdx = other.x - p.x;
              const sdy = other.y - p.y;
              if (sdx * sdx + sdy * sdy <= (p.splashRadius + other.radius) ** 2) {
                const splashDmg = calculateDamageAfterArmor(
                  p.damage * 0.55,
                  other.armor,
                  p.armorPiercing
                );
                if (this.damageEnemy(other, splashDmg, sourceTower)) {
                  killDelta += 1;
                }
              }
            }
          }

          this.spawnBurst(p.x, p.y, p.towerType === 'cannon' ? 8 : 4, '#ffd285', 'spark', 90);

          if (p.pierceLeft > 0) {
            p.pierceLeft -= 1;
            p.damage = Math.round(p.damage * 0.86);
          } else {
            consumed = true;
            break;
          }
        }
      }

      if (consumed) {
        this.projectiles.splice(i, 1);
      }
    }

    if (killDelta > 0) {
      this.callbacks.onKillsDelta(killDelta);
    }
  }

  private resolveAreaImpact(p: Projectile): number {
    let killsHere = 0;
    const sourceTower = this.getTowerById(p.sourceTowerId);

    if (p.towerType === 'tar') {
      this.tarPuddles.push({
        x: p.targetX,
        y: p.targetY,
        radius: p.splashRadius,
        life: p.slowDuration,
        maxLife: p.slowDuration,
        slowFactor: p.slowFactor,
        burnDps: p.burnDps,
        armorPiercingBurn: p.armorPiercing,
      });
      this.spawnBurst(p.targetX, p.targetY, 10, '#202630', 'dot', 70);
    } else if (p.towerType === 'catapult') {
      this.trauma = Math.min(1, this.trauma + 0.14);
      this.spawnParticleRing(p.targetX, p.targetY, p.splashRadius, '#f59e3d', 0.34);
      this.spawnBurst(p.targetX, p.targetY, 16, '#ffae42', 'ember', 145);
      this.spawnBurst(p.targetX, p.targetY, 10, '#4a5364', 'dot', 110);
    } else if (p.isVolleyArrow) {
      this.spawnBurst(p.targetX, p.targetY, 4, '#f5a623', 'spark', 75);
    }

    const r = p.splashRadius;
    for (const e of this.enemies) {
      if (e.dying) continue;
      const dx = e.x - p.targetX;
      const dy = e.y - p.targetY;
      const dist = Math.hypot(dx, dy);
      if (dist <= r + e.radius) {
        const falloff = p.towerType === 'catapult' ? 1 - (dist / (r + e.radius)) * 0.38 : 1;
        const dealt = calculateDamageAfterArmor(p.damage * falloff, e.armor, p.armorPiercing);
        if (p.burnDps > 0 && p.towerType === 'catapult') {
          e.burnTimer = Math.max(e.burnTimer, 3.0);
          e.burnDps = Math.max(e.burnDps, p.burnDps);
        }
        if (p.slowFactor > 0 && p.towerType === 'catapult') {
          e.slowTimer = Math.max(e.slowTimer, p.slowDuration || 2.0);
          e.slowAmount = Math.max(e.slowAmount, p.slowFactor);
        }
        if (this.damageEnemy(e, dealt, sourceTower)) {
          killsHere += 1;
        }
      }
    }

    // Catapult Tier 10 Branch A: secondary shrapnel mini-blasts
    if (p.shrapnel) {
      for (let s = 0; s < 3; s++) {
        const ang = (s / 3) * Math.PI * 2 + Math.random() * 0.6;
        const sx = p.targetX + Math.cos(ang) * (r * 0.65);
        const sy = p.targetY + Math.sin(ang) * (r * 0.65);
        this.spawnParticleRing(sx, sy, 34, '#ffae42', 0.25);
        for (const e of this.enemies) {
          if (e.dying) continue;
          const dx = e.x - sx;
          const dy = e.y - sy;
          if (dx * dx + dy * dy <= (34 + e.radius) ** 2) {
            const subDmg = calculateDamageAfterArmor(p.damage * 0.42, e.armor, false);
            if (this.damageEnemy(e, subDmg, sourceTower)) {
              killsHere += 1;
            }
          }
        }
      }
    }

    return killsHere;
  }

  private damageEnemy(enemy: EnemyInstance, amount: number, sourceTower: TowerInstance | null): boolean {
    enemy.hp -= amount;
    enemy.hitFlash = 0.065;
    if (enemy.hp <= 0 && !enemy.dying) {
      this.killEnemy(enemy, sourceTower);
      return true;
    }
    return false;
  }

  private killEnemy(enemy: EnemyInstance, sourceTower: TowerInstance | null) {
    enemy.dying = true;
    enemy.deathTimer = 0.34;
    enemy.deathAngle = enemy.angle + (Math.random() - 0.5) * 1.4;

    const effectiveBounty = getEffectiveBounty(enemy.bounty, this.skillTree);
    this.gold += effectiveBounty;
    this.kills += 1;
    this.score += effectiveBounty * 12;
    if (sourceTower) sourceTower.kills += 1;

    this.killMasteryRemainder += 1;
    if (this.killMasteryRemainder >= KILLS_PER_MASTERY_POINT) {
      const gained = Math.floor(this.killMasteryRemainder / KILLS_PER_MASTERY_POINT);
      this.killMasteryRemainder %= KILLS_PER_MASTERY_POINT;
      this.masteryPoints += gained;
      this.runMasteryEarned += gained;
      this.callbacks.onMasteryDelta(gained);
      this.spawnFloatingText(enemy.x, enemy.y - 32, `+${gained} PM`, '#a78bfa');
    }

    const enemySpec = ENEMY_SPECS[enemy.archetype];
    const isHeavy = enemySpec.role === 'brute' || Boolean(enemy.isBoss);
    soundEngine.playEnemyKill(isHeavy);

    this.spawnBurst(
      enemy.x,
      enemy.y,
      enemy.isBoss ? 28 : isHeavy ? 14 : 6,
      enemy.isBoss ? LEVEL_THEMES[this.map.themeId].auraColor : enemySpec.deathParticleColor,
      'dot',
      isHeavy ? 140 : 85
    );

    if (enemy.isBoss) {
      this.hitstopTimer = 0.06;
      this.trauma = Math.min(1, this.trauma + 0.55);
      this.spawnParticleRing(
        enemy.x,
        enemy.y,
        92,
        LEVEL_THEMES[this.map.themeId].auraColor,
        0.52
      );
      this.spawnFloatingText(enemy.x, enemy.y - 26, `+${effectiveBounty} Oro`, '#f5c451');
    } else if (isHeavy) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.028);
      this.trauma = Math.min(1, this.trauma + 0.14);
      this.spawnFloatingText(enemy.x, enemy.y - 18, `+${effectiveBounty}`, '#e8c468');
    }

    this.hudDirty = true;
  }

  private handleWaveCleared() {
    this.waveActive = false;
    const bonus = this.currentWavePlan?.clearBonus ?? 30;
    this.gold += bonus;
    this.score += bonus * 10;
    this.nextWaveCountdown = AUTO_WAVE_DELAY;

    const saved = this.exportCurrentRunState();
    saved.wave = this.wave;
    const res = this.callbacks.onWaveCleared(this.map.id, this.map.index, this.wave, saved);

    this.runMasteryEarned += res.masteryReward;
    this.masteryPoints += res.masteryReward;

    this.spawnFloatingText(
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.42,
      `Oleada ${this.wave} Superada · +${bonus} Oro · +${res.masteryReward} PM`,
      '#f5c451'
    );

    if (res.newlyUnlockedMapIndex !== null) {
      this.unlockedLevelIndex = Math.max(this.unlockedLevelIndex, res.newlyUnlockedMapIndex);
      const unlockedMap = MAPS[res.newlyUnlockedMapIndex];
      if (unlockedMap) {
        this.unlockedBanner = {
          unlockedMapIndex: unlockedMap.index,
          unlockedMapName: unlockedMap.name,
          unlockedTowerName: TOWER_SPECS[unlockedMap.unlocksTower].name,
        };
        this.unlockedBannerTimer = 10;
        soundEngine.playUnlockFanfare();
      }
    }

    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  private finishGameOver() {
    this.gameState = 'gameover';
    const reachedWave = Math.max(1, this.wave);
    this.callbacks.onGameOver({
      mapId: this.map.id,
      mapName: this.map.name,
      factionPlural: LEVEL_THEMES[this.map.themeId].factionPlural,
      waveReached: reachedWave,
      bestWave: reachedWave,
      kills: this.kills,
      score: Math.round(this.score),
      masteryEarned: this.runMasteryEarned,
      unlockedNextLevel: reachedWave >= this.map.unlockWaveTarget,
    });
  }

  // --- Particle & Floating Text Pools ---

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    kind: Particle['kind']
  ) {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.kind = kind;
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    kind: Particle['kind'],
    speedMax: number
  ) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speedMax;
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        2.2 + Math.random() * 3.4,
        0.24 + Math.random() * 0.3,
        color,
        kind
      );
    }
  }

  private spawnParticleRing(x: number, y: number, radius: number, color: string, maxLife: number) {
    this.spawnParticle(x, y, 0, 0, radius, maxLife, color, 'ring');
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    const ft = this.floatingTexts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % FLOATING_TEXT_POOL_SIZE;
    ft.active = true;
    ft.x = x;
    ft.y = y;
    ft.vy = -34;
    ft.text = text;
    ft.color = color;
    ft.life = 1.05;
    ft.maxLife = 1.05;
  }

  private updateParticles(dt: number) {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (p.kind !== 'ring') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.93;
        p.vy *= 0.93;
      }
    }
  }

  private updateFloatingTexts(dt: number) {
    for (let i = 0; i < FLOATING_TEXT_POOL_SIZE; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
    }
  }

  // --- Rendering ---

  private render() {
    const ctx = this.ctx;
    ctx.fillStyle = '#141820';
    ctx.fillRect(0, 0, this.canvasCssWidth, this.canvasCssHeight);

    const shakeMag = this.trauma * this.trauma * 11;
    const shakeX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;

    ctx.save();
    ctx.translate(this.viewOffsetX + shakeX, this.viewOffsetY + shakeY);
    ctx.scale(this.viewScale, this.viewScale);

    // 1. Baked cavern rock, slate stone floor & chamfered monoliths
    if (this.staticLayer) {
      ctx.drawImage(this.staticLayer, 0, 0);
    }

    // 2. Tar slowing puddles on floor
    this.renderTarPuddles(ctx);

    // 3. Build pads (only in active play)
    if (this.gameState !== 'title') {
      this.renderBuildPads(ctx);
    }

    // 4. Massive top-down inked orc horde
    this.renderEnemies(ctx);

    // 5. Medieval towers & selected range ring
    this.renderTowers(ctx);

    // 6. Projectiles (bolts, boulders, tar globs, cannon slugs, volley arrows)
    this.renderProjectiles(ctx);

    // 7. Pooled particles & shockwave rings
    this.renderParticles(ctx);

    // 8. Dramatic warm amber wall torch cones & brazier sconces (matches reference chiaroscuro!)
    this.renderWallTorches(ctx);

    // 9. Volley aiming reticle & floating callouts
    if (this.gameState === 'playing' && this.volleyAiming) {
      this.renderVolleyReticle(ctx);
    }
    this.renderFloatingTexts(ctx);

    ctx.restore();

    // Critical low-HP or gate-hit peripheral crimson vignette
    if (this.gameState === 'playing' && (this.gateDamageFlash > 0.02 || this.lives <= 5)) {
      const baseAlpha = this.lives <= 5 ? 0.14 + Math.sin(this.visualTime * 4) * 0.05 : 0;
      const alpha = Math.min(0.42, baseAlpha + this.gateDamageFlash * 0.32);
      const grad = ctx.createRadialGradient(
        this.canvasCssWidth * 0.5,
        this.canvasCssHeight * 0.5,
        Math.min(this.canvasCssWidth, this.canvasCssHeight) * 0.32,
        this.canvasCssWidth * 0.5,
        this.canvasCssHeight * 0.5,
        Math.max(this.canvasCssWidth, this.canvasCssHeight) * 0.68
      );
      grad.addColorStop(0, 'rgba(190, 35, 35, 0)');
      grad.addColorStop(1, `rgba(190, 35, 35, ${alpha.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.canvasCssWidth, this.canvasCssHeight);
    }
  }

  private renderTarPuddles(ctx: CanvasRenderingContext2D) {
    for (const p of this.tarPuddles) {
      const alpha = Math.min(1, p.life / 0.6) * 0.72;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#181c23';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.radius, p.radius * 0.86, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 166, 35, 0.42)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderBuildPads(ctx: CanvasRenderingContext2D) {
    const occupiedIds = new Set(this.towers.map((t) => t.padId));
    const buildActive = this.selectedBuildType !== null;
    const canAfford =
      this.selectedBuildType !== null && this.gold >= TOWER_SPECS[this.selectedBuildType].cost;

    for (const pad of this.map.buildPads) {
      if (occupiedIds.has(pad.id)) continue;
      const isHovered = this.hoveredPadId === pad.id;

      ctx.save();
      ctx.translate(pad.x, pad.y);

      // Carved stone socket pad
      ctx.fillStyle = isHovered && buildActive
        ? canAfford
          ? 'rgba(245, 166, 35, 0.32)'
          : 'rgba(217, 72, 72, 0.3)'
        : pad.elevated
        ? 'rgba(20, 24, 32, 0.55)'
        : 'rgba(34, 41, 54, 0.48)';
      ctx.strokeStyle = isHovered && buildActive
        ? canAfford
          ? '#f5a623'
          : '#d94848'
        : buildActive
        ? 'rgba(245, 166, 35, 0.62)'
        : 'rgba(18, 22, 30, 0.68)';
      ctx.lineWidth = isHovered && buildActive ? 3.2 : 2.4;

      ctx.beginPath();
      ctx.roundRect(-23, -23, 46, 46, 8);
      ctx.fill();
      ctx.stroke();

      // Inner cross masonry mark
      ctx.strokeStyle = buildActive ? 'rgba(245, 196, 98, 0.62)' : 'rgba(165, 178, 198, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 8);
      ctx.stroke();

      ctx.restore();

      // Show exact preview range circle when hovering a pad with a build tool selected
      if (isHovered && this.selectedBuildType) {
        const range = computeTowerStats(
          this.selectedBuildType,
          1,
          null,
          null,
          this.skillTree
        ).range;
        ctx.save();
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, range, 0, Math.PI * 2);
        ctx.fillStyle = canAfford ? 'rgba(245, 166, 35, 0.09)' : 'rgba(217, 72, 72, 0.08)';
        ctx.fill();
        ctx.strokeStyle = canAfford ? 'rgba(245, 166, 35, 0.62)' : 'rgba(217, 72, 72, 0.6)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 6]);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private bakeOrcSprites() {
    this.orcSprites.clear();
    const archetypes = Object.keys(ENEMY_SPECS) as EnemyArchetype[];
    const variants: Array<'normal' | 'hit' | 'slow'> = ['normal', 'hit', 'slow'];

    for (const arch of archetypes) {
      const spec = ENEMY_SPECS[arch];
      const r = spec.radius;
      const size = Math.ceil(r * 4.4);
      const half = size * 0.5;

      for (const variant of variants) {
        const off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        const ctx = off.getContext('2d')!;
        ctx.translate(half, half);

        const fillBody =
          variant === 'hit' ? '#f4f7fc' : variant === 'slow' ? '#4d5d6b' : spec.bodyColor;
        const fillShoulder =
          variant === 'hit' ? '#ffffff' : variant === 'slow' ? '#3a4854' : spec.shoulderColor;
        const fillHelm =
          variant === 'hit' ? '#ffffff' : variant === 'slow' ? '#56697a' : spec.helmColor;
        const fillAccent = variant === 'hit' ? '#ffffff' : spec.accentColor;

        // Ground contact shadow
        ctx.fillStyle = 'rgba(8, 11, 16, 0.36)';
        ctx.beginPath();
        ctx.ellipse(-1.5, 2.5, r * 1.0, r * 1.12, 0, 0, Math.PI * 2);
        ctx.fill();

        if (spec.visualKind === 'spider') {
          // 8 articulated top-down inked arachnid legs
          ctx.strokeStyle = '#0c1014';
          ctx.lineWidth = spec.isBoss ? 3.2 : 2.1;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const legAngles = [-0.95, -0.42, 0.22, 0.78];
          for (const side of [-1, 1]) {
            for (const ang of legAngles) {
              const kx = Math.cos(ang) * r * 1.05;
              const ky = side * (r * 0.78 + Math.sin(Math.abs(ang)) * r * 0.45);
              const fx = Math.cos(ang) * r * 1.55;
              const fy = side * (r * 1.38 + (ang > 0 ? r * 0.15 : -r * 0.1));
              ctx.beginPath();
              ctx.moveTo(0, side * r * 0.3);
              ctx.lineTo(kx, ky);
              ctx.lineTo(fx, fy);
              ctx.stroke();
            }
          }

          // Rear venom abdomen
          ctx.fillStyle = fillShoulder;
          ctx.strokeStyle = '#0b0e12';
          ctx.lineWidth = spec.isBoss ? 2.6 : 1.9;
          ctx.beginPath();
          ctx.ellipse(-r * 0.45, 0, r * 0.76, r * 0.66, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Glowing venom hourglass / chevron marking
          ctx.fillStyle = fillAccent;
          ctx.beginPath();
          ctx.moveTo(-r * 0.15, 0);
          ctx.lineTo(-r * 0.55, -r * 0.28);
          ctx.lineTo(-r * 0.78, 0);
          ctx.lineTo(-r * 0.55, r * 0.28);
          ctx.closePath();
          ctx.fill();

          // Cephalothorax head
          ctx.fillStyle = fillBody;
          ctx.beginPath();
          ctx.arc(r * 0.35, 0, r * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Mandibles + glowing eye cluster
          ctx.strokeStyle = fillAccent;
          ctx.lineWidth = spec.isBoss ? 2.4 : 1.6;
          ctx.beginPath();
          ctx.moveTo(r * 0.7, -r * 0.22);
          ctx.lineTo(r * 1.05, -r * 0.12);
          ctx.moveTo(r * 0.7, r * 0.22);
          ctx.lineTo(r * 1.05, r * 0.12);
          ctx.stroke();

          ctx.fillStyle = fillAccent;
          for (const ey of [-r * 0.18, 0, r * 0.18]) {
            ctx.beginPath();
            ctx.arc(r * 0.62, ey, spec.isBoss ? 2.4 : 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (spec.visualKind === 'quadruped') {
          // Elongated top-down beast silhouette (Ice Wolf / Hellhound)
          ctx.strokeStyle = '#0c1014';
          ctx.lineWidth = 2.0;

          // Swept tail
          ctx.fillStyle = fillShoulder;
          ctx.beginPath();
          ctx.moveTo(-r * 0.75, 0);
          ctx.lineTo(-r * 1.55, -r * 0.24);
          ctx.lineTo(-r * 1.45, r * 0.22);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Paws tucked under stride
          ctx.fillStyle = fillHelm;
          for (const py of [-r * 0.56, r * 0.56]) {
            ctx.beginPath();
            ctx.ellipse(r * 0.35, py, r * 0.32, r * 0.18, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Sleek muscular torso
          ctx.fillStyle = fillShoulder;
          ctx.beginPath();
          ctx.ellipse(-r * 0.08, 0, r * 1.05, r * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Spine fur / fiery volcanic crest
          ctx.fillStyle = fillAccent;
          ctx.beginPath();
          ctx.ellipse(-r * 0.15, 0, r * 0.64, r * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Pointed head & ears
          ctx.fillStyle = fillBody;
          ctx.beginPath();
          ctx.moveTo(r * 1.32, 0);
          ctx.lineTo(r * 0.45, -r * 0.48);
          ctx.lineTo(r * 0.28, 0);
          ctx.lineTo(r * 0.45, r * 0.48);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Glowing eyes
          ctx.fillStyle = fillAccent;
          ctx.beginPath();
          ctx.arc(r * 0.78, -r * 0.16, 1.5, 0, Math.PI * 2);
          ctx.arc(r * 0.78, r * 0.16, 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (spec.visualKind === 'skeleton') {
          // Undead skeleton / lich top-down silhouette with crisp bone skull & cloak/shield
          ctx.strokeStyle = '#0c1014';
          ctx.lineWidth = spec.isBoss ? 2.6 : 1.9;

          if (spec.role === 'shield') {
            ctx.fillStyle = '#cfc7af';
            ctx.beginPath();
            ctx.ellipse(r * 0.85, 0, r * 0.34, r * 0.94, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (spec.role === 'caster' || spec.role === 'boss') {
            ctx.strokeStyle = '#2d3538';
            ctx.lineWidth = spec.isBoss ? 3.2 : 2.4;
            ctx.beginPath();
            ctx.moveTo(-r * 0.1, r * 0.62);
            ctx.lineTo(r * 1.42, r * 0.66);
            ctx.stroke();
            ctx.fillStyle = fillAccent;
            ctx.beginPath();
            ctx.arc(r * 1.45, r * 0.66, spec.isBoss ? 5.2 : 3.6, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#8b989c';
            ctx.beginPath();
            ctx.roundRect(r * 0.38, r * 0.42, r * 0.82, r * 0.22, 2);
            ctx.fill();
            ctx.stroke();
          }

          // Tattered dark cloak / bony shoulders
          ctx.fillStyle = fillShoulder;
          ctx.beginPath();
          ctx.ellipse(-r * 0.14, 0, r * 0.74, r * 1.0, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Exposed rib / bone pauldrons
          ctx.fillStyle = fillBody;
          ctx.beginPath();
          ctx.ellipse(-r * 0.04, -r * 0.56, r * 0.34, r * 0.28, 0, 0, Math.PI * 2);
          ctx.ellipse(-r * 0.04, r * 0.56, r * 0.34, r * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Stark pale skull on top
          ctx.fillStyle = fillHelm;
          ctx.beginPath();
          ctx.arc(r * 0.22, 0, r * 0.46, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Dark eye sockets with spectral emerald glint
          ctx.fillStyle = '#0a0e10';
          ctx.beginPath();
          ctx.arc(r * 0.36, -r * 0.16, r * 0.13, 0, Math.PI * 2);
          ctx.arc(r * 0.36, r * 0.16, r * 0.13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = fillAccent;
          ctx.beginPath();
          ctx.arc(r * 0.38, -r * 0.16, r * 0.06, 0, Math.PI * 2);
          ctx.arc(r * 0.38, r * 0.16, r * 0.06, 0, Math.PI * 2);
          ctx.fill();

          // Lich King crown spikes
          if (spec.isBoss) {
            ctx.strokeStyle = fillAccent;
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.moveTo(0, -r * 0.45);
            ctx.lineTo(-r * 0.45, -r * 0.85);
            ctx.moveTo(0, r * 0.45);
            ctx.lineTo(-r * 0.45, r * 0.85);
            ctx.moveTo(-r * 0.18, 0);
            ctx.lineTo(-r * 0.72, 0);
            ctx.stroke();
          }
        } else if (spec.visualKind === 'golem') {
          // Massive angular hulk (Magma Golem, Frost Yeti, Frost Titan, Bark Guardian, Abomination)
          ctx.strokeStyle = '#0c1014';
          ctx.lineWidth = spec.isBoss ? 2.8 : 2.2;

          // Heavy forward fists / claws
          ctx.fillStyle = fillShoulder;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.roundRect(r * 0.22, side * r * 0.62 - r * 0.24, r * 0.72, r * 0.48, 4);
            ctx.fill();
            ctx.stroke();
          }

          // Broad angular rocky/shaggy slab shoulders
          ctx.fillStyle = fillShoulder;
          ctx.beginPath();
          ctx.moveTo(-r * 0.76, -r * 0.65);
          ctx.lineTo(r * 0.32, -r * 1.06);
          ctx.lineTo(r * 0.74, -r * 0.45);
          ctx.lineTo(r * 0.74, r * 0.45);
          ctx.lineTo(r * 0.32, r * 1.06);
          ctx.lineTo(-r * 0.76, r * 0.65);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Inner torso plate
          ctx.fillStyle = fillBody;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.62, r * 0.74, 0, 0, Math.PI * 2);
          ctx.fill();

          // Glowing magma fissures / ice shards / emerald stitches across back
          ctx.strokeStyle = fillAccent;
          ctx.lineWidth = spec.isBoss ? 2.8 : 2.0;
          ctx.beginPath();
          ctx.moveTo(-r * 0.42, -r * 0.42);
          ctx.lineTo(0, 0);
          ctx.lineTo(-r * 0.42, r * 0.42);
          ctx.moveTo(0, 0);
          ctx.lineTo(r * 0.34, 0);
          ctx.stroke();

          // Compact armored crest / head
          ctx.fillStyle = fillHelm;
          ctx.strokeStyle = '#0c1014';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(r * 0.28, 0, r * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (spec.visualKind === 'demon') {
          // Demonic legion silhouette with swept obsidian horns & bat wings on Archdemon Lord
          ctx.strokeStyle = '#0c1014';
          ctx.lineWidth = spec.isBoss ? 2.8 : 2.1;

          // Dramatic spread bat wings for Archdemon Boss
          if (spec.isBoss) {
            ctx.fillStyle = '#290d14';
            for (const side of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(-r * 0.1, side * r * 0.45);
              ctx.lineTo(-r * 0.68, side * r * 1.85);
              ctx.lineTo(-r * 1.38, side * r * 1.32);
              ctx.lineTo(-r * 0.95, side * r * 0.52);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
          }

          // Role weapon
          if (spec.role === 'shield') {
            ctx.fillStyle = '#221821';
            ctx.beginPath();
            ctx.ellipse(r * 0.84, 0, r * 0.36, r * 0.94, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.strokeStyle = fillAccent;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(r * 0.84, -r * 0.65);
            ctx.lineTo(r * 0.84, r * 0.65);
            ctx.stroke();
          } else if (spec.role === 'caster') {
            ctx.strokeStyle = '#2b131c';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(0, r * 0.6);
            ctx.lineTo(r * 1.38, r * 0.64);
            ctx.stroke();
            ctx.fillStyle = fillAccent;
            ctx.beginPath();
            ctx.arc(r * 1.42, r * 0.64, 4.0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#2e1b22';
            ctx.beginPath();
            ctx.roundRect(r * 0.3, r * 0.48, r * 0.88, r * 0.28, 2);
            ctx.fill();
            ctx.stroke();
          }

          // Broad demonic shoulders
          ctx.fillStyle = fillShoulder;
          ctx.strokeStyle = '#0c1014';
          ctx.lineWidth = spec.isBoss ? 2.6 : 2.0;
          ctx.beginPath();
          ctx.ellipse(-r * 0.08, 0, r * 0.76, r * 1.04, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = fillBody;
          ctx.beginPath();
          ctx.ellipse(r * 0.05, 0, r * 0.6, r * 0.74, 0, 0, Math.PI * 2);
          ctx.fill();

          // Horned head
          ctx.fillStyle = fillHelm;
          ctx.beginPath();
          ctx.arc(r * 0.22, 0, r * 0.46, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Curved demonic horns (swept forward-outward)
          ctx.strokeStyle = spec.isBoss ? fillAccent : '#d8c5a8';
          ctx.lineWidth = spec.isBoss ? 3.2 : 2.1;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(r * 0.14, -r * 0.36);
          ctx.quadraticCurveTo(r * 0.45, -r * 0.85, r * 0.82, -r * 0.72);
          ctx.moveTo(r * 0.14, r * 0.36);
          ctx.quadraticCurveTo(r * 0.45, r * 0.85, r * 0.82, r * 0.72);
          ctx.stroke();

          // Ember eyes
          ctx.fillStyle = fillAccent;
          ctx.beginPath();
          ctx.arc(r * 0.46, -r * 0.14, spec.isBoss ? 2.4 : 1.5, 0, Math.PI * 2);
          ctx.arc(r * 0.46, r * 0.14, spec.isBoss ? 2.4 : 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Classic top-down inked humanoid warrior (Orcs, Frost Raiders/Guards, Goblins, Trolls, Druids, Ghouls)
          ctx.strokeStyle = '#0e1316';
          ctx.lineWidth = 2;

          if (spec.role === 'shield') {
            ctx.fillStyle = spec.themeId === 'glacier' ? '#79a8c9' : '#3d4754';
            ctx.beginPath();
            ctx.ellipse(r * 0.82, 0, r * 0.36, r * 0.92, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (spec.role === 'brute' || spec.role === 'boss') {
            ctx.fillStyle = '#3a3430';
            ctx.beginPath();
            ctx.roundRect(r * 0.25, r * 0.55, r * 1.05, r * 0.34, 3);
            ctx.fill();
            ctx.stroke();
            if (spec.role === 'boss') {
              ctx.beginPath();
              ctx.roundRect(r * 0.25, -r * 0.89, r * 1.05, r * 0.34, 3);
              ctx.fill();
              ctx.stroke();
            }
          } else if (spec.role === 'caster') {
            ctx.strokeStyle = '#3d2c22';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(0, r * 0.6);
            ctx.lineTo(r * 1.35, r * 0.65);
            ctx.stroke();
            ctx.fillStyle = fillAccent;
            ctx.beginPath();
            ctx.arc(r * 1.4, r * 0.65, 3.6, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#3b434b';
            ctx.beginPath();
            ctx.roundRect(r * 0.35, r * 0.45, r * 0.72, r * 0.28, 2);
            ctx.fill();
            ctx.stroke();
          }

          // Broad top-down shoulders & hunched back
          ctx.fillStyle = fillShoulder;
          ctx.strokeStyle = '#0c1014';
          ctx.lineWidth = spec.isBoss ? 2.8 : 2.1;
          ctx.beginPath();
          ctx.ellipse(-r * 0.08, 0, r * 0.78, r * 1.06, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Inner torso highlight
          ctx.fillStyle = fillBody;
          ctx.beginPath();
          ctx.ellipse(r * 0.05, 0, r * 0.62, r * 0.76, 0, 0, Math.PI * 2);
          ctx.fill();

          // Head / Iron helm circle on top
          ctx.fillStyle = fillHelm;
          ctx.strokeStyle = '#0c1014';
          ctx.lineWidth = spec.isBoss ? 2.4 : 1.9;
          ctx.beginPath();
          ctx.arc(r * 0.22, 0, r * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Boss horned helmet crest
          if (spec.isBoss) {
            ctx.strokeStyle = '#d4c9b0';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(r * 0.1, -r * 0.44);
            ctx.lineTo(r * 0.55, -r * 0.82);
            ctx.moveTo(r * 0.1, r * 0.44);
            ctx.lineTo(r * 0.55, r * 0.82);
            ctx.stroke();
          }
        }

        this.orcSprites.set(`${arch}_${variant}`, off);
      }
    }
  }

  private renderEnemies(ctx: CanvasRenderingContext2D) {
    const auraColor = LEVEL_THEMES[this.map.themeId].auraColor;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const r = e.radius;
      const variant = e.hitFlash > 0 ? 'hit' : e.slowTimer > 0 ? 'slow' : 'normal';
      const sprite = this.orcSprites.get(`${e.archetype}_${variant}`);
      if (!sprite) continue;

      const half = sprite.width * 0.5;
      const swayAngle = e.dying ? e.deathAngle : e.angle + Math.sin(e.gaitPhase) * 0.12;

      ctx.save();
      ctx.translate(e.x, e.y);

      if (e.dying) {
        const alpha = Math.max(0, e.deathTimer / 0.34);
        ctx.globalAlpha = alpha;
        ctx.rotate(swayAngle);
        ctx.scale(1 + (1 - alpha) * 0.14, 1 - (1 - alpha) * 0.18);
      } else {
        ctx.rotate(swayAngle);
      }

      ctx.drawImage(sprite, -half, -half);

      // Telegraph aura windup ring for Faction Caster / Boss
      if (!e.dying && e.telegraphTimer > 0) {
        const progress = 1 - e.telegraphTimer / 0.55;
        ctx.save();
        ctx.globalAlpha = Math.max(0.2, 0.85 - progress * 0.4);
        ctx.strokeStyle = auraColor;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, r + 6 + progress * 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (e.hasteTimer > 0 && !e.dying) {
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.strokeStyle = auraColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r + 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();

      // Crisp HP bar only when damaged or for Warlord boss
      if (!e.dying && (e.hp < e.maxHp || e.isBoss)) {
        const bw = e.isBoss ? 48 : Math.max(18, r * 2.0);
        const bh = e.isBoss ? 5.5 : 3.5;
        const bx = e.x - bw * 0.5;
        const by = e.y - r - (e.isBoss ? 12 : 8);
        const pct = Math.max(0, e.hp / e.maxHp);

        ctx.fillStyle = 'rgba(9, 12, 16, 0.82)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = e.isBoss ? '#f5a623' : pct > 0.45 ? '#7fb069' : '#d94848';
        ctx.fillRect(bx, by, bw * pct, bh);
      }
    }
  }

  private renderTowers(ctx: CanvasRenderingContext2D) {
    for (const tower of this.towers) {
      const isSelected = tower.id === this.selectedTowerId;
      const stats = computeTowerStats(
        tower.type,
        tower.level,
        tower.spec5,
        tower.spec10,
        this.skillTree
      );

      if (isSelected) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(tower.x, tower.y, stats.range, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(245, 166, 35, 0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 166, 35, 0.65)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(tower.x, tower.y);

      // Ground shadow
      ctx.fillStyle = 'rgba(7, 10, 16, 0.5)';
      ctx.beginPath();
      ctx.roundRect(-21, -18, 42, 42, 8);
      ctx.fill();

      // Octagonal medieval stone plinth (gilded border at Lv 5+, crimson-gold at Lv 10)
      ctx.fillStyle = isSelected ? '#454f61' : '#333b4a';
      ctx.strokeStyle = isSelected
        ? '#f5a623'
        : tower.level >= 10
        ? '#ff6b4a'
        : tower.level >= 5
        ? '#e5b24c'
        : '#0a0d12';
      ctx.lineWidth = isSelected || tower.level >= 5 ? 3 : 2.8;
      ctx.beginPath();
      ctx.roundRect(-20, -20, 40, 40, 8);
      ctx.fill();
      ctx.stroke();

      // Rotating turret assembly
      const recoilShift = -tower.recoil * 4.5;
      ctx.save();
      if (tower.type !== 'brazier') {
        ctx.rotate(tower.angle);
        ctx.translate(recoilShift, 0);
      }

      if (tower.type === 'ballista') {
        // Crossbow bow arms & iron rail
        ctx.strokeStyle = '#0c0f14';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(4, -15);
        ctx.quadraticCurveTo(13, 0, 4, 15);
        ctx.stroke();
        ctx.strokeStyle = '#a37b4b';
        ctx.lineWidth = 2.8;
        ctx.stroke();

        // String
        ctx.strokeStyle = '#dce3ee';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(4, -14);
        ctx.lineTo(-9, 0);
        ctx.lineTo(4, 14);
        ctx.stroke();

        // Bolt stock
        ctx.fillStyle = '#6d5034';
        ctx.strokeStyle = '#0a0d12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-11, -3.5, 25, 7, 2);
        ctx.fill();
        ctx.stroke();

        // Bolt tip
        ctx.fillStyle = '#f5c451';
        ctx.beginPath();
        ctx.moveTo(19, 0);
        ctx.lineTo(12, -4);
        ctx.lineTo(12, 4);
        ctx.closePath();
        ctx.fill();
      } else if (tower.type === 'catapult') {
        // Heavy timber frame
        ctx.fillStyle = '#5e432c';
        ctx.strokeStyle = '#0a0d12';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-14, -12, 26, 24, 3);
        ctx.fill();
        ctx.stroke();

        // Throwing arm & boulder cup
        ctx.fillStyle = '#8b623f';
        ctx.fillRect(-13, -3.5, 26, 7);
        ctx.strokeRect(-13, -3.5, 26, 7);

        ctx.fillStyle = '#252b36';
        ctx.beginPath();
        ctx.arc(10, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Loaded ember stone
        if (tower.cooldown < 0.7) {
          ctx.fillStyle = '#e07a3d';
          ctx.beginPath();
          ctx.arc(10, 0, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (tower.type === 'tar') {
        // Iron cauldron of bubbling black tar
        ctx.fillStyle = '#262d38';
        ctx.strokeStyle = '#0a0d12';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#12151b';
        ctx.beginPath();
        ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
        ctx.fill();

        // Brass pouring spout
        ctx.fillStyle = '#9aa7bc';
        ctx.beginPath();
        ctx.roundRect(4, -4, 13, 8, 2);
        ctx.fill();
        ctx.stroke();

        // Simmering bubble
        ctx.fillStyle = '#f5a623';
        ctx.beginPath();
        ctx.arc(-2, Math.sin(this.visualTime * 5 + tower.x) * 3, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (tower.type === 'cannon') {
        // Iron carriage & heavy forged siege barrel
        ctx.fillStyle = '#4e3c2d';
        ctx.strokeStyle = '#0a0d12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-12, -11, 20, 22, 3);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#232933';
        ctx.beginPath();
        ctx.roundRect(-9, -6.5, 28, 13, 3);
        ctx.fill();
        ctx.stroke();

        // Crimson-iron barrel band
        ctx.fillStyle = '#c95d4c';
        ctx.fillRect(6, -6, 4.5, 12);
      } else if (tower.type === 'brazier') {
        // Ornate octagonal iron fire-altar
        const pulse = 1 + Math.sin(this.visualTime * 7 + tower.x) * 0.08 + tower.pulseTimer * 0.25;
        ctx.fillStyle = '#262d38';
        ctx.strokeStyle = '#0a0d12';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const fg = ctx.createRadialGradient(0, 0, 2, 0, 0, 13 * pulse);
        fg.addColorStop(0, '#fff4cf');
        fg.addColorStop(0.55, '#f5a623');
        fg.addColorStop(1, '#c84b20');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(0, 0, 10.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Crisp numeric level badge on bottom-right corner of the plinth (supports 1..10)
      ctx.fillStyle = tower.level >= 10 ? '#5c1f1a' : tower.level >= 5 ? '#473314' : '#11161f';
      ctx.strokeStyle =
        tower.level >= 10 ? '#ff7b3b' : tower.level >= 5 ? '#f5c451' : '#586780';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(7, 7, 16, 14, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = tower.level >= 5 ? '#ffe194' : '#eef1f6';
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(tower.level), 15, 14.5);

      ctx.restore();
    }
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D) {
    for (const p of this.projectiles) {
      if (p.towerType === 'catapult' || p.towerType === 'tar') {
        const arcHeight = Math.sin(p.progress * Math.PI) * 34;
        const scale = 1 + Math.sin(p.progress * Math.PI) * 0.45;

        // Ground shadow beneath arcing stone/tar keg
        ctx.fillStyle = 'rgba(8, 11, 16, 0.35)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 6, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Target telegraph ring for boulder impact
        if (p.towerType === 'catapult' && p.progress > 0.45) {
          ctx.strokeStyle = `rgba(245, 166, 35, ${((p.progress - 0.45) * 0.65).toFixed(2)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.targetX, p.targetY, p.splashRadius * 0.45, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.save();
        ctx.translate(p.x, p.y - arcHeight);
        ctx.scale(scale, scale);
        ctx.fillStyle = p.towerType === 'tar' ? '#171b22' : '#d96b2b';
        ctx.strokeStyle = '#090c10';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.towerType === 'tar' ? 6.5 : 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (p.towerType === 'catapult') {
          ctx.fillStyle = '#ffdf8e';
          ctx.beginPath();
          ctx.arc(-1.8, -1.8, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (p.towerType === 'cannon') {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.strokeStyle = 'rgba(255, 180, 95, 0.65)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();

        ctx.fillStyle = '#ffcf7d';
        ctx.strokeStyle = '#0a0d12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        // Crisp inked ballista bolt / volley arrow
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.strokeStyle = p.isVolleyArrow ? '#ffbe55' : '#eef1f6';
        ctx.lineWidth = p.isVolleyArrow ? 2.4 : 2.2;
        ctx.beginPath();
        ctx.moveTo(-11, 0);
        ctx.lineTo(7, 0);
        ctx.stroke();
        ctx.fillStyle = '#f5a623';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(4, -3);
        ctx.lineTo(4, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D) {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const ratio = Math.max(0, p.life / p.maxLife);

      ctx.save();
      ctx.globalAlpha = ratio;
      if (p.kind === 'ring') {
        const r = p.size * (1 - ratio * 0.72);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * ratio + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + ratio * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderWallTorches(ctx: CanvasRenderingContext2D) {
    // Physical wall brazier sconce fixtures with biome-colored animated flame flicker
    const theme = LEVEL_THEMES[this.map.themeId];
    for (let i = 0; i < this.map.torches.length; i++) {
      const t = this.map.torches[i];
      const pulse = 1 + Math.sin(this.visualTime * 8 + i * 2.7) * 0.09;
      ctx.save();
      ctx.translate(t.x, t.y);

      // Subtle animated inner torch halo
      ctx.fillStyle = theme.torchHaloRgba;
      ctx.beginPath();
      ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Iron wall bracket
      ctx.fillStyle = '#333b48';
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 2.2;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeRect(-7, -7, 14, 14);

      // Glowing themed brazier gem
      ctx.fillStyle = theme.torchFlameColor;
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = theme.torchCoreColor;
      ctx.beginPath();
      ctx.arc(-1, -1, 3.4 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderVolleyReticle(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.pointerWorldX, this.pointerWorldY);
    ctx.beginPath();
    ctx.arc(0, 0, VOLLEY_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245, 166, 35, 0.14)';
    ctx.fill();
    ctx.strokeStyle = '#f5a623';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 6]);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(16, 0);
    ctx.moveTo(0, -16);
    ctx.lineTo(0, 16);
    ctx.stroke();
    ctx.restore();
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.font = '700 19px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < FLOATING_TEXT_POOL_SIZE; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      const alpha = Math.min(1, ft.life / 0.4);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(8, 11, 16, 0.92)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  private isFastWalkable(x: number, y: number): boolean {
    if (x < 6 || y < 6 || x > WORLD_WIDTH - 6 || y > WORLD_HEIGHT - 6) return false;
    const c = Math.floor(x / this.flowField.cellW);
    const r = Math.floor(y / this.flowField.cellH);
    if (c < 0 || c >= this.flowField.cols || r < 0 || r >= this.flowField.rows) return false;
    return this.flowField.walkable[r * this.flowField.cols + c] === 1;
  }

  private getPendingSpawnCount(): number {
    let total = 0;
    for (const t of this.spawnTasks) total += t.remaining;
    return total;
  }

  private getAliveEnemyCount(): number {
    let total = 0;
    for (const e of this.enemies) {
      if (!e.dying) total += 1;
    }
    return total;
  }

  private emitHudSnapshot() {
    let selectedTowerInfo: HudSnapshot['selectedTower'] = null;
    if (this.selectedTowerId) {
      const t = this.towers.find((item) => item.id === this.selectedTowerId);
      if (t) {
        const maxLevel = getTowerMaxInGameLevel(t.type, this.skillTree);
        const stats = computeTowerStats(t.type, t.level, t.spec5, t.spec10, this.skillTree);
        const screenPos = this.worldToScreen(t.x, t.y);
        selectedTowerInfo = {
          id: t.id,
          padId: t.padId,
          type: t.type,
          level: t.level,
          maxLevel,
          spec5: t.spec5,
          spec10: t.spec10,
          pendingSpecTier: getPendingSpecializationTier(t.level, maxLevel),
          priority: t.priority,
          kills: t.kills,
          upgradeCost: getTowerUpgradeCost(t.type, t.level, maxLevel),
          sellRefund: getTowerSellRefund(t.totalInvested),
          damage: stats.damage,
          range: stats.range,
          fireRate: stats.fireRate,
          screenX: screenPos.x,
          screenY: screenPos.y,
        };
      }
    }

    const theme = LEVEL_THEMES[this.map.themeId];
    this.callbacks.onHudUpdate({
      mapId: this.map.id,
      mapIndex: this.map.index,
      mapName: this.map.name,
      themeId: this.map.themeId,
      themeName: theme.themeName,
      factionPlural: theme.factionPlural,
      mapSeed: this.map.seed ?? 0,
      wave: this.wave,
      waveTitle: this.currentWavePlan?.title ?? 'Preparación de Defensa',
      unlockWaveTarget: this.map.unlockWaveTarget,
      waveActive: this.waveActive,
      nextWaveCountdown: Math.max(0, Math.ceil(this.nextWaveCountdown)),
      enemiesAlive: this.getAliveEnemyCount(),
      enemiesPending: this.getPendingSpawnCount(),
      gold: Math.round(this.gold),
      masteryPoints: this.masteryPoints,
      lives: Math.round(this.lives),
      maxLives: this.maxLives,
      kills: this.kills,
      score: Math.round(this.score),
      speedMultiplier: this.speedMultiplier,
      volleyCooldown: this.volleyCooldown,
      volleyMaxCooldown: VOLLEY_MAX_COOLDOWN,
      selectedBuildType: this.selectedBuildType,
      volleyAiming: this.volleyAiming,
      cameraZoom: Number(this.camera.zoom.toFixed(2)),
      unlockedLevelIndex: this.unlockedLevelIndex,
      selectedTower: selectedTowerInfo,
      nextLevelUnlockedJustNow: this.unlockedBanner,
    });
  }
}
