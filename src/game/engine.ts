import { soundEngine } from './audio';
import { MAPS, WORLD_HEIGHT, WORLD_WIDTH, getMapById } from './maps';
import {
  ENEMY_SPECS,
  TOWER_SPECS,
  buildFlowField,
  calculateDamageAfterArmor,
  generateWavePlan,
  getEnemyScaledHp,
  getEnemyScaledSpeed,
  getObstaclePolygon,
  getTowerSellRefund,
  getTowerUpgradeCost,
  isPointWalkable,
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
  ) => { newlyUnlockedMapIndex: number | null };
  onGameOver: (snapshot: EndRunSnapshot) => void;
  onKillsDelta: (delta: number) => void;
}

const PARTICLE_POOL_SIZE = 600;
const FLOATING_TEXT_POOL_SIZE = 48;
const VOLLEY_MAX_COOLDOWN = 24;
const VOLLEY_RADIUS = 115;
const AUTO_WAVE_DELAY = 14;
const HASH_CELL_SIZE = 36;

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

  // Viewport transform (world 1280x760 fitted cleanly into canvas with DPR)
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;
  private canvasCssWidth = WORLD_WIDTH;
  private canvasCssHeight = WORLD_HEIGHT;

  // Simulation state
  private wave = 0;
  private currentWavePlan: WavePlan | null = null;
  private spawnTasks: ActiveSpawnTask[] = [];
  private waveActive = false;
  private nextWaveCountdown = 0;
  private gold = 185;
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
  private unlockedBanner: { unlockedMapIndex: number; unlockedMapName: string } | null = null;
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

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(320, rect.width || window.innerWidth);
    const cssH = Math.max(240, rect.height || window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    this.canvasCssWidth = cssW;
    this.canvasCssHeight = cssH;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Reserve subtle vertical headroom on playing mode so top HUD & bottom dock don't obscure build pads
    const padTop = this.gameState === 'title' ? 0 : 54;
    const padBottom = this.gameState === 'title' ? 0 : 88;
    const availW = cssW;
    const availH = Math.max(200, cssH - padTop - padBottom);

    const scale =
      this.gameState === 'title'
        ? Math.max(cssW / WORLD_WIDTH, cssH / WORLD_HEIGHT)
        : Math.min(availW / WORLD_WIDTH, availH / WORLD_HEIGHT);

    this.viewScale = scale;
    this.viewOffsetX = (cssW - WORLD_WIDTH * scale) * 0.5;
    this.viewOffsetY = padTop + (availH - WORLD_HEIGHT * scale) * 0.5;
    this.hudDirty = true;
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

  setGameState(state: GameState) {
    this.gameState = state;
    if (state === 'title') {
      this.selectedBuildType = null;
      this.selectedTowerId = null;
      this.volleyAiming = false;
      this.loadMapGeometry(MAPS[0]);
      this.setupAttractScene();
    }
    this.resize();
    this.hudDirty = true;
  }

  startNewGame(mapId: string) {
    const map = getMapById(mapId);
    this.loadMapGeometry(map);
    this.clearSimulationEntities();

    this.wave = 0;
    this.currentWavePlan = null;
    this.spawnTasks = [];
    this.waveActive = false;
    this.nextWaveCountdown = 6; // Gives player immediate calm window to build before Wave 1, or click Start Wave right away
    this.gold = map.startingGold;
    this.lives = map.startingLives;
    this.maxLives = map.startingLives;
    this.kills = 0;
    this.score = 0;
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

    this.resize();
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  restoreSavedRun(saved: SavedRunState) {
    const map = getMapById(saved.mapId);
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
        level: st.level,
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
    this.resize();
    this.hudDirty = true;
    this.emitHudSnapshot();
  }

  exportCurrentRunState(): SavedRunState {
    return {
      mapId: this.map.id,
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
    // Pre-populate a dense river of top-down orcs flowing around the central bastion (mirrors reference!)
    const map = this.map;
    const seedPoints: Array<{ x: number; y: number; arch: EnemyArchetype }> = [];
    // Left flank stream
    for (let i = 0; i < 36; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      seedPoints.push({
        x: 258 + col * 24 + (Math.random() * 10 - 5),
        y: 35 + row * 28 + (Math.random() * 10 - 5),
        arch: i % 9 === 0 ? 'orc_brute' : 'orc_grunt',
      });
    }
    // Right/center diagonal sweeping horde stream
    for (let i = 0; i < 72; i++) {
      const t = i / 72;
      const band = (i % 5) - 2;
      const baseX = 500 + t * 380 + band * 21;
      const baseY = 26 + t * 340 + Math.abs(band) * 7;
      if (isPointWalkable(map, baseX, baseY, 14)) {
        seedPoints.push({
          x: baseX + (Math.random() * 10 - 5),
          y: baseY + (Math.random() * 10 - 5),
          arch: i % 11 === 0 ? 'orc_brute' : i % 7 === 0 ? 'orc_shield' : 'orc_grunt',
        });
      }
    }
    for (const sp of seedPoints) {
      this.spawnEnemyAt(sp.arch, sp.x, sp.y, 3);
    }
    this.attractSpawnTimer = 0.25;
  }

  private bakeStaticMapLayer() {
    const off = document.createElement('canvas');
    off.width = WORLD_WIDTH;
    off.height = WORLD_HEIGHT;
    const ctx = off.getContext('2d')!;

    // 1. Solid outer cavern rock dark slate background
    ctx.fillStyle = '#242a35';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle stratified rock texture outside the cavern
    ctx.fillStyle = 'rgba(10, 13, 19, 0.28)';
    for (let i = 0; i < 240; i++) {
      const rx = (i * 197) % WORLD_WIDTH;
      const ry = (i * 313) % WORLD_HEIGHT;
      ctx.fillRect(rx, ry, 28 + (i % 40), 3);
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

    // Cool desaturated slate-blue cavern stone gradient (exact match to reference!)
    const floorGrad = ctx.createRadialGradient(
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.45,
      60,
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.5,
      780
    );
    floorGrad.addColorStop(0, '#78849a');
    floorGrad.addColorStop(0.65, '#687489');
    floorGrad.addColorStop(1, '#586377');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle stone flagstone seams
    ctx.strokeStyle = 'rgba(20, 26, 36, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < WORLD_WIDTH; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y < WORLD_HEIGHT; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_WIDTH, y);
      ctx.stroke();
    }

    // Crisp pebble/gravel flecks scattered on the stone floor (like reference!)
    let seed = this.map.index * 9973 + 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 420; i++) {
      const px = rand() * WORLD_WIDTH;
      const py = rand() * WORLD_HEIGHT;
      const sz = rand() < 0.8 ? 1.6 : 2.6;
      ctx.fillStyle = rand() < 0.72 ? 'rgba(18, 22, 30, 0.42)' : 'rgba(205, 215, 232, 0.22)';
      ctx.beginPath();
      ctx.arc(px, py, sz, 0, Math.PI * 2);
      ctx.fill();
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

    // Soft warm peach-amber radial torchlight pools baked onto the cool slate floor (zero hard sector cut lines!)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const t of this.map.torches) {
      const rad = t.radius;
      const intensity = t.intensity ?? 0.9;
      const lx = t.x + Math.cos(t.angle) * 28;
      const ly = t.y + Math.sin(t.angle) * 28;
      const grad = ctx.createRadialGradient(lx, ly, 8, lx, ly, rad);
      grad.addColorStop(0, `rgba(255, 208, 148, ${(0.58 * intensity).toFixed(3)})`);
      grad.addColorStop(0.32, `rgba(255, 182, 120, ${(0.34 * intensity).toFixed(3)})`);
      grad.addColorStop(0.68, `rgba(242, 152, 98, ${(0.12 * intensity).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(242, 152, 98, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, ly, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. Interior chamfered stone monolith obstacles with grounded drop shadows & thick ink border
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
      ctx.fillStyle = '#303744';
      ctx.fill();
      ctx.restore();

      // Subtle inner parapet bevel & masonry detail
      ctx.save();
      ctx.beginPath();
      poly.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.closePath();
      const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x, obs.y + obs.h);
      grad.addColorStop(0, '#374050');
      grad.addColorStop(1, '#282e3a');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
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
    ctx.save();
    ctx.translate(gx, gy);

    // Fortified iron & stone threshold pad
    ctx.fillStyle = '#252b36';
    ctx.strokeStyle = '#090c10';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-58, -26, 116, 52, 8);
    ctx.fill();
    ctx.stroke();

    // Iron portcullis bars
    ctx.strokeStyle = '#536075';
    ctx.lineWidth = 3;
    for (let x = -42; x <= 42; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, -20);
      ctx.lineTo(x, 20);
      ctx.stroke();
    }
    ctx.strokeStyle = '#8b99b0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-48, -6);
    ctx.lineTo(48, -6);
    ctx.moveTo(-48, 6);
    ctx.lineTo(48, 6);
    ctx.stroke();

    // Flanking stone gate towers with warm glowing ember slits
    for (const sx of [-54, 54]) {
      ctx.fillStyle = '#384152';
      ctx.strokeStyle = '#090c10';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f5a623';
      ctx.beginPath();
      ctx.arc(sx, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // --- User Actions & Controls ---

  selectBuildType(type: TowerType | null) {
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

  upgradeSelectedTower() {
    if (!this.selectedTowerId) return;
    const tower = this.towers.find((t) => t.id === this.selectedTowerId);
    if (!tower) return;
    const cost = getTowerUpgradeCost(tower.type, tower.level);
    if (cost === null || this.gold < cost) return;

    this.gold -= cost;
    tower.totalInvested += cost;
    tower.level = (tower.level + 1) as 1 | 2 | 3;
    soundEngine.playUpgrade();
    this.spawnBurst(tower.x, tower.y, 14, '#f5c451', 'spark', 120);
    this.spawnFloatingText(tower.x, tower.y - 24, `Nivel ${tower.level}`, '#f5c451');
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

  handlePointerMove(clientX: number, clientY: number) {
    const pos = this.screenToWorld(clientX, clientY);
    this.pointerWorldX = pos.x;
    this.pointerWorldY = pos.y;
    const pad = this.findPadNear(pos.x, pos.y, 34);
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

    const pad = this.findPadNear(pos.x, pos.y, 36);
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
        speed: 800,
        progress: 0,
        flightTime,
        elapsed: 0,
        splashRadius: 34,
        slowFactor: 0,
        slowDuration: 0,
        pierceLeft: 0,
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
    if (this.attractSpawnTimer <= 0 && this.enemies.length < 115) {
      this.attractSpawnTimer = 0.22;
      const sp = this.map.spawns[Math.floor(Math.random() * this.map.spawns.length)];
      const sx = sp.x + Math.random() * sp.w;
      const sy = sp.y + Math.random() * sp.h;
      const r = Math.random();
      const arch: EnemyArchetype =
        r < 0.12 ? 'orc_brute' : r < 0.26 ? 'orc_shield' : r < 0.42 ? 'orc_runner' : 'orc_grunt';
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
      abilityCooldown: archetype === 'orc_shaman' ? 3.5 : archetype === 'orc_warlord' ? 5.0 : 999,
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
            e.burnTimer = Math.max(e.burnTimer, 0.5);
            e.burnDps = Math.max(e.burnDps, puddle.burnDps);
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

      // Shaman & Warlord telegraphed war-drum aura policy
      if (!attractLoop && (e.archetype === 'orc_shaman' || e.archetype === 'orc_warlord')) {
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            const auraRadius = e.archetype === 'orc_warlord' ? 140 : 105;
            this.spawnParticleRing(e.x, e.y, auraRadius, '#f5a623', 0.45);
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
            e.abilityCooldown = e.archetype === 'orc_warlord' ? 6.5 : 5.2;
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
      if (e.archetype === 'orc_runner') {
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

      const spec = TOWER_SPECS[tower.type];
      const lvlIdx = tower.level - 1;
      const range = spec.range[lvlIdx];
      const target = this.selectTowerTarget(tower, range);

      if (!target) continue;

      // Rotate turret smoothly toward target
      const desiredAngle = Math.atan2(target.y - tower.y, target.x - tower.x);
      let diff = desiredAngle - tower.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      tower.angle += diff * Math.min(1, dt * 14);

      if (tower.cooldown <= 0) {
        tower.cooldown = 1 / spec.fireRate[lvlIdx];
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
    const spec = TOWER_SPECS[tower.type];
    const lvlIdx = tower.level - 1;
    const damage = spec.damage[lvlIdx];

    if (tower.type === 'brazier') {
      // Radial flame ring damages and ignites all nearby packed orcs!
      const range = spec.range[lvlIdx];
      tower.pulseTimer = 1;
      soundEngine.playFirePulse();
      this.spawnParticleRing(tower.x, tower.y, range, '#f5a623', 0.34);
      this.spawnBurst(tower.x, tower.y, 14, '#ffae42', 'ember', 135);

      let killsHere = 0;
      for (const e of this.enemies) {
        if (e.dying) continue;
        const dx = e.x - tower.x;
        const dy = e.y - tower.y;
        if (dx * dx + dy * dy <= (range + e.radius) * (range + e.radius)) {
          const dealt = calculateDamageAfterArmor(damage, e.armor, true);
          e.burnTimer = Math.max(e.burnTimer, 2.2);
          e.burnDps = Math.max(e.burnDps, 8 + tower.level * 5);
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
      const bolts = tower.level === 3 ? [-0.07, 0.07] : [0];
      for (const offset of bolts) {
        const ang = Math.atan2(ny, nx) + offset;
        this.projectiles.push({
          id: this.nextEntityId++,
          towerType: 'ballista',
          x: tower.x + Math.cos(ang) * 18,
          y: tower.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * 620,
          vy: Math.sin(ang) * 620,
          startX: tower.x,
          startY: tower.y,
          targetX: tx,
          targetY: ty,
          targetId: target.id,
          damage: tower.level === 3 ? Math.round(damage * 0.65) : damage,
          speed: 620,
          progress: 0,
          flightTime: dist / 620,
          elapsed: 0,
          splashRadius: 0,
          slowFactor: 0,
          slowDuration: 0,
          pierceLeft: 0,
          hitIds: [],
          armorPiercing: false,
        });
      }
    } else if (tower.type === 'catapult') {
      soundEngine.playHeavyBlast();
      const flightTime = Math.max(0.38, Math.min(0.68, dist / 390));
      this.projectiles.push({
        id: this.nextEntityId++,
        towerType: 'catapult',
        x: tower.x,
        y: tower.y,
        vx: (tx - tower.x) / flightTime,
        vy: (ty - tower.y) / flightTime,
        startX: tower.x,
        startY: tower.y,
        targetX: tx,
        targetY: ty,
        targetId: null,
        damage,
        speed: 390,
        progress: 0,
        flightTime,
        elapsed: 0,
        splashRadius: spec.splashRadius![lvlIdx],
        slowFactor: 0,
        slowDuration: 0,
        pierceLeft: 0,
        hitIds: [],
        armorPiercing: false,
      });
    } else if (tower.type === 'tar') {
      soundEngine.playBowShot();
      const flightTime = Math.max(0.32, Math.min(0.55, dist / 430));
      this.projectiles.push({
        id: this.nextEntityId++,
        towerType: 'tar',
        x: tower.x,
        y: tower.y,
        vx: (tx - tower.x) / flightTime,
        vy: (ty - tower.y) / flightTime,
        startX: tower.x,
        startY: tower.y,
        targetX: tx,
        targetY: ty,
        targetId: null,
        damage,
        speed: 430,
        progress: 0,
        flightTime,
        elapsed: 0,
        splashRadius: spec.splashRadius![lvlIdx],
        slowFactor: spec.slowFactor![lvlIdx],
        slowDuration: spec.slowDuration ?? 3.4,
        pierceLeft: 0,
        hitIds: [],
        armorPiercing: true,
      });
    } else if (tower.type === 'cannon') {
      soundEngine.playHeavyBlast();
      this.spawnBurst(tower.x + nx * 20, tower.y + ny * 20, 8, '#ffbe6b', 'ember', 130);
      this.projectiles.push({
        id: this.nextEntityId++,
        towerType: 'cannon',
        x: tower.x + nx * 18,
        y: tower.y + ny * 18,
        vx: nx * 560,
        vy: ny * 560,
        startX: tower.x,
        startY: tower.y,
        targetX: tx,
        targetY: ty,
        targetId: null,
        damage,
        speed: 560,
        progress: 0,
        flightTime: 0.72,
        elapsed: 0,
        splashRadius: 24,
        slowFactor: 0,
        slowDuration: 0,
        pierceLeft: spec.pierceCount![lvlIdx],
        hitIds: [],
        armorPiercing: true,
      });
    }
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

      let consumed = false;
      for (const e of this.enemies) {
        if (e.dying || p.hitIds.includes(e.id)) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const hitR = e.radius + (p.towerType === 'cannon' ? 9 : 6);
        if (dx * dx + dy * dy <= hitR * hitR) {
          p.hitIds.push(e.id);
          const dealt = calculateDamageAfterArmor(p.damage, e.armor, p.armorPiercing);
          const killed = this.damageEnemy(e, dealt, null);
          if (killed) killDelta += 1;

          // Knockback impulse for heavy cannon
          if (p.towerType === 'cannon' && !e.isBoss) {
            const len = Math.hypot(p.vx, p.vy) || 1;
            e.vx += (p.vx / len) * 90;
            e.vy += (p.vy / len) * 90;
          }

          this.spawnBurst(p.x, p.y, p.towerType === 'cannon' ? 8 : 4, '#ffd285', 'spark', 90);

          if (p.pierceLeft > 0) {
            p.pierceLeft -= 1;
            p.damage = Math.round(p.damage * 0.88);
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

    if (p.towerType === 'tar') {
      this.tarPuddles.push({
        x: p.targetX,
        y: p.targetY,
        radius: p.splashRadius,
        life: p.slowDuration,
        maxLife: p.slowDuration,
        slowFactor: p.slowFactor,
        burnDps: Math.round(p.damage * 0.45),
      });
      this.spawnBurst(p.targetX, p.targetY, 10, '#202630', 'dot', 70);
    } else if (p.towerType === 'catapult') {
      this.trauma = Math.min(1, this.trauma + 0.16);
      this.spawnParticleRing(p.targetX, p.targetY, p.splashRadius, '#f59e3d', 0.34);
      this.spawnBurst(p.targetX, p.targetY, 18, '#ffae42', 'ember', 155);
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
        const falloff = p.towerType === 'catapult' ? 1 - (dist / (r + e.radius)) * 0.35 : 1;
        const dealt = calculateDamageAfterArmor(p.damage * falloff, e.armor, p.armorPiercing);
        if (this.damageEnemy(e, dealt, null)) {
          killsHere += 1;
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

    this.gold += enemy.bounty;
    this.kills += 1;
    this.score += enemy.bounty * 12;
    if (sourceTower) sourceTower.kills += 1;

    const isHeavy = enemy.archetype === 'orc_brute' || Boolean(enemy.isBoss);
    soundEngine.playEnemyKill(isHeavy);

    this.spawnBurst(
      enemy.x,
      enemy.y,
      enemy.isBoss ? 28 : isHeavy ? 14 : 6,
      enemy.isBoss ? '#f5a623' : '#566d56',
      'dot',
      isHeavy ? 140 : 85
    );

    if (enemy.isBoss) {
      this.hitstopTimer = 0.06;
      this.trauma = Math.min(1, this.trauma + 0.55);
      this.spawnParticleRing(enemy.x, enemy.y, 92, '#f5c451', 0.52);
      this.spawnFloatingText(enemy.x, enemy.y - 26, `+${enemy.bounty} Oro`, '#f5c451');
    } else if (isHeavy) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.028);
      this.trauma = Math.min(1, this.trauma + 0.14);
      this.spawnFloatingText(enemy.x, enemy.y - 18, `+${enemy.bounty}`, '#e8c468');
    }

    this.hudDirty = true;
  }

  private handleWaveCleared() {
    this.waveActive = false;
    const bonus = this.currentWavePlan?.clearBonus ?? 35;
    this.gold += bonus;
    this.score += bonus * 10;
    this.nextWaveCountdown = AUTO_WAVE_DELAY;

    this.spawnFloatingText(
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.42,
      `Oleada ${this.wave} Superada · +${bonus} Oro`,
      '#f5c451'
    );

    const saved = this.exportCurrentRunState();
    saved.wave = this.wave;
    const res = this.callbacks.onWaveCleared(this.map.id, this.map.index, this.wave, saved);

    if (res.newlyUnlockedMapIndex !== null) {
      const unlockedMap = MAPS[res.newlyUnlockedMapIndex];
      if (unlockedMap) {
        this.unlockedBanner = {
          unlockedMapIndex: unlockedMap.index,
          unlockedMapName: unlockedMap.name,
        };
        this.unlockedBannerTimer = 9;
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
      waveReached: reachedWave,
      bestWave: reachedWave,
      kills: this.kills,
      score: Math.round(this.score),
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
      ctx.lineWidth = isHovered && buildActive ? 2.8 : 2;

      ctx.beginPath();
      ctx.roundRect(-20, -20, 40, 40, 7);
      ctx.fill();
      ctx.stroke();

      // Inner cross masonry mark
      ctx.strokeStyle = buildActive ? 'rgba(245, 196, 98, 0.55)' : 'rgba(165, 178, 198, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(7, 0);
      ctx.moveTo(0, -7);
      ctx.lineTo(0, 7);
      ctx.stroke();

      ctx.restore();

      // Show exact preview range circle when hovering a pad with a build tool selected
      if (isHovered && this.selectedBuildType) {
        const range = TOWER_SPECS[this.selectedBuildType].range[0];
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
      const size = Math.ceil(r * 3.8);
      const half = size * 0.5;

      for (const variant of variants) {
        const off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        const ctx = off.getContext('2d')!;
        ctx.translate(half, half);

        // Ground contact shadow
        ctx.fillStyle = 'rgba(8, 11, 16, 0.36)';
        ctx.beginPath();
        ctx.ellipse(-1.5, 2.5, r * 0.98, r * 1.12, 0, 0, Math.PI * 2);
        ctx.fill();

        const fillBody =
          variant === 'hit' ? '#f4f7fc' : variant === 'slow' ? '#4e5964' : spec.bodyColor;
        const fillShoulder = variant === 'hit' ? '#ffffff' : spec.shoulderColor;
        const fillHelm = variant === 'hit' ? '#ffffff' : spec.helmColor;

        // Weapon / Shield silhouette protruding forward (top-down inked look matching reference!)
        ctx.strokeStyle = '#0e1316';
        ctx.lineWidth = 2;

        if (arch === 'orc_shield') {
          ctx.fillStyle = '#3d4754';
          ctx.beginPath();
          ctx.ellipse(r * 0.82, 0, r * 0.36, r * 0.92, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (arch === 'orc_brute' || arch === 'orc_warlord') {
          ctx.fillStyle = '#3a3430';
          ctx.beginPath();
          ctx.roundRect(r * 0.25, r * 0.55, r * 1.05, r * 0.34, 3);
          ctx.fill();
          ctx.stroke();
          if (arch === 'orc_warlord') {
            ctx.beginPath();
            ctx.roundRect(r * 0.25, -r * 0.89, r * 1.05, r * 0.34, 3);
            ctx.fill();
            ctx.stroke();
          }
        } else if (arch === 'orc_shaman') {
          ctx.strokeStyle = '#3d2c22';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(0, r * 0.6);
          ctx.lineTo(r * 1.35, r * 0.65);
          ctx.stroke();
          ctx.fillStyle = '#f5a623';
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

        this.orcSprites.set(`${arch}_${variant}`, off);
      }
    }
  }

  private renderEnemies(ctx: CanvasRenderingContext2D) {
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

      // Telegraph aura windup ring for Shaman / Warlord
      if (!e.dying && e.telegraphTimer > 0) {
        const progress = 1 - e.telegraphTimer / 0.55;
        ctx.strokeStyle = `rgba(245, 166, 35, ${(0.85 - progress * 0.4).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, r + 6 + progress * 34, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (e.hasteTimer > 0 && !e.dying) {
        ctx.strokeStyle = 'rgba(245, 166, 35, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r + 2.5, 0, Math.PI * 2);
        ctx.stroke();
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
      const spec = TOWER_SPECS[tower.type];
      const isSelected = tower.id === this.selectedTowerId;

      if (isSelected) {
        const range = spec.range[tower.level - 1];
        ctx.save();
        ctx.beginPath();
        ctx.arc(tower.x, tower.y, range, 0, Math.PI * 2);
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

      // Octagonal medieval stone plinth
      ctx.fillStyle = isSelected ? '#454f61' : '#333b4a';
      ctx.strokeStyle = isSelected ? '#f5a623' : '#0a0d12';
      ctx.lineWidth = isSelected ? 3 : 2.8;
      ctx.beginPath();
      ctx.roundRect(-20, -20, 40, 40, 8);
      ctx.fill();
      ctx.stroke();

      // Tier chevrons/studs along plinth edge
      ctx.fillStyle = '#f5c451';
      for (let s = 0; s < tower.level; s++) {
        const sx = -8 + s * 8 - (tower.level - 1) * 4 + 8;
        ctx.beginPath();
        ctx.arc(sx - 4, 14, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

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
    // Physical wall brazier sconce fixtures with lightweight animated ember flicker
    for (let i = 0; i < this.map.torches.length; i++) {
      const t = this.map.torches[i];
      const pulse = 1 + Math.sin(this.visualTime * 8 + i * 2.7) * 0.09;
      ctx.save();
      ctx.translate(t.x, t.y);

      // Subtle animated inner torch halo
      ctx.fillStyle = 'rgba(255, 198, 118, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Iron wall bracket
      ctx.fillStyle = '#333b48';
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 2.2;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeRect(-7, -7, 14, 14);

      // Glowing amber brazier gem
      ctx.fillStyle = '#f5a623';
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff0be';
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
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < FLOATING_TEXT_POOL_SIZE; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      const alpha = Math.min(1, ft.life / 0.4);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 4;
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
        const spec = TOWER_SPECS[t.type];
        const lvlIdx = t.level - 1;
        const screenPos = this.worldToScreen(t.x, t.y);
        selectedTowerInfo = {
          id: t.id,
          padId: t.padId,
          type: t.type,
          level: t.level,
          priority: t.priority,
          kills: t.kills,
          upgradeCost: getTowerUpgradeCost(t.type, t.level),
          sellRefund: getTowerSellRefund(t.totalInvested),
          damage: spec.damage[lvlIdx],
          range: spec.range[lvlIdx],
          fireRate: spec.fireRate[lvlIdx],
          screenX: screenPos.x,
          screenY: screenPos.y,
        };
      }
    }

    this.callbacks.onHudUpdate({
      mapId: this.map.id,
      mapIndex: this.map.index,
      mapName: this.map.name,
      wave: this.wave,
      waveTitle: this.currentWavePlan?.title ?? 'Preparación de Defensa',
      unlockWaveTarget: this.map.unlockWaveTarget,
      waveActive: this.waveActive,
      nextWaveCountdown: Math.max(0, Math.ceil(this.nextWaveCountdown)),
      enemiesAlive: this.getAliveEnemyCount(),
      enemiesPending: this.getPendingSpawnCount(),
      gold: Math.round(this.gold),
      lives: Math.round(this.lives),
      maxLives: this.maxLives,
      kills: this.kills,
      score: Math.round(this.score),
      speedMultiplier: this.speedMultiplier,
      volleyCooldown: this.volleyCooldown,
      volleyMaxCooldown: VOLLEY_MAX_COOLDOWN,
      selectedBuildType: this.selectedBuildType,
      volleyAiming: this.volleyAiming,
      selectedTower: selectedTowerInfo,
      nextLevelUnlockedJustNow: this.unlockedBanner,
    });
  }
}
