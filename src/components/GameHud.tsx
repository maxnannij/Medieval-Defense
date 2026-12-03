import { FastForward, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { TOWER_ORDER, TOWER_SPECS } from '../game/rules';
import type { HudSnapshot, TargetPriority, TowerType } from '../game/types';
import { GateShieldIcon, GoldCoinIcon, OrcSkullIcon, TowerIconSvg, VolleyIcon } from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onSelectBuild: (type: TowerType) => void;
  onToggleVolley: () => void;
  onCallWave: () => void;
  onToggleSpeed: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onUpgradeTower: () => void;
  onSellTower: () => void;
  onCyclePriority: () => void;
  onCloseTowerInspector: () => void;
  onJumpToUnlockedLevel: (mapIndex: number) => void;
  onDismissUnlockBanner: () => void;
}

const PRIORITY_LABELS: Record<TargetPriority, string> = {
  first: 'Primero',
  strong: 'Más fuerte',
  close: 'Más cercano',
};

export function GameHud({
  hud,
  muted,
  onSelectBuild,
  onToggleVolley,
  onCallWave,
  onToggleSpeed,
  onToggleMute,
  onPause,
  onUpgradeTower,
  onSellTower,
  onCyclePriority,
  onCloseTowerInspector,
  onJumpToUnlockedLevel,
  onDismissUnlockBanner,
}: GameHudProps) {
  const totalEnemies = hud.enemiesAlive + hud.enemiesPending;
  const volleyReady = hud.volleyCooldown <= 0.05;
  const endlessReached = hud.wave >= hud.unlockWaveTarget;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Top Perimeter Status Strip */}
      <div className="flex items-start justify-between gap-3 px-3 sm:px-4 pt-2.5">
        {/* Left & Center Resource Cluster */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 sm:gap-5 px-3.5 py-2 rounded-lg bg-[#161b24]/95 border border-[#343f52] shadow-[0_6px_18px_rgba(0,0,0,0.45)]">
          {/* Citadel Gate HP */}
          <div className="flex items-center gap-2" aria-label="Integridad de la puerta">
            <GateShieldIcon className="w-5 h-5 shrink-0" />
            <div className="leading-none">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9aa7bd]">
                Puerta
              </div>
              <div
                data-testid="hud-lives"
                className={`font-mono-num text-base font-bold ${
                  hud.lives <= 5 ? 'text-[#f06565]' : 'text-[#eef1f6]'
                }`}
              >
                {hud.lives}/{hud.maxLives}
              </div>
            </div>
          </div>

          <div className="h-6 w-px bg-[#2e3849]" aria-hidden="true" />

          {/* Gold */}
          <div className="flex items-center gap-2" aria-label="Oro disponible">
            <GoldCoinIcon className="w-5 h-5 shrink-0" />
            <div className="leading-none">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9aa7bd]">
                Oro
              </div>
              <div
                data-testid="hud-gold"
                className="font-mono-num text-base font-bold text-[#f5c451]"
              >
                {hud.gold}
              </div>
            </div>
          </div>

          <div className="h-6 w-px bg-[#2e3849]" aria-hidden="true" />

          {/* Wave Progress toward Wave 15 / Endless */}
          <div className="leading-none">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9aa7bd]">
              {hud.mapName} · {endlessReached ? 'Modo Infinito' : `Meta Ol. ${hud.unlockWaveTarget}`}
            </div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span
                data-testid="hud-wave"
                className="font-mono-num text-base font-bold text-[#eef1f6]"
              >
                Oleada {hud.wave}
              </span>
              <span className="text-xs text-[#b5c0d2] hidden md:inline">{hud.waveTitle}</span>
            </div>
          </div>

          <div className="h-6 w-px bg-[#2e3849] hidden sm:block" aria-hidden="true" />

          {/* Active Orc Count */}
          <div className="hidden sm:flex items-center gap-2" aria-label="Orcos restantes">
            <OrcSkullIcon className="w-5 h-5 shrink-0" />
            <div className="leading-none">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9aa7bd]">
                Horda
              </div>
              <div data-testid="hud-enemies" className="font-mono-num text-base font-bold text-[#c9d4c9]">
                {totalEnemies}
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSpeed();
            }}
            aria-label={`Cambiar velocidad a ${hud.speedMultiplier === 1 ? '2x' : '1x'}`}
            className={`h-10 px-3 rounded-lg border font-mono-num text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              hud.speedMultiplier === 2
                ? 'bg-[#e6981c] border-[#0a0d12] text-[#11151d]'
                : 'bg-[#161b24]/95 border-[#343f52] text-[#dce3ee] hover:border-[#f5a623]'
            }`}
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>{hud.speedMultiplier}x</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="w-10 h-10 rounded-lg bg-[#161b24]/95 border border-[#343f52] text-[#dce3ee] hover:border-[#f5a623] flex items-center justify-center transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pausar partida"
            className="w-10 h-10 rounded-lg bg-[#161b24]/95 border border-[#343f52] text-[#dce3ee] hover:border-[#f5a623] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Wave 15 Level Unlocked Celebratory Non-Blocking Banner */}
      {hud.nextLevelUnlockedJustNow && (
        <div className="pointer-events-auto mx-auto mt-2 px-4 py-3 rounded-lg bg-[#1b212d]/95 border-2 border-[#f5a623] shadow-[0_10px_30px_rgba(0,0,0,0.6)] flex flex-wrap items-center gap-4 max-w-xl">
          <div>
            <div className="font-display text-sm font-bold text-[#f5c451]">
              ¡Fortaleza Desbloqueada! (Oleada 15)
            </div>
            <div className="text-xs text-[#d6dfee]">
              Has desbloqueado <strong className="text-white">{hud.nextLevelUnlockedJustNow.unlockedMapName}</strong>.
              Puedes seguir aquí en modo infinito o avanzar ahora.
            </div>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onDismissUnlockBanner}
              className="px-3 py-1.5 rounded bg-[#273041] hover:bg-[#333f54] text-xs font-semibold text-[#dce3ee] cursor-pointer"
            >
              Seguir Infinito
            </button>
            <button
              type="button"
              onClick={() => onJumpToUnlockedLevel(hud.nextLevelUnlockedJustNow!.unlockedMapIndex)}
              className="px-3 py-1.5 rounded bg-[#e6981c] hover:bg-[#f5ad34] text-xs font-bold text-[#11151d] cursor-pointer"
            >
              Ir al Nivel {hud.nextLevelUnlockedJustNow.unlockedMapIndex + 1}
            </button>
          </div>
        </div>
      )}

      {/* Contextual Floating Tower Inspector */}
      {hud.selectedTower && (
        <div
          className="pointer-events-auto fixed z-20 w-[248px] rounded-lg bg-[#171c26]/98 border border-[#4a576e] shadow-[0_12px_28px_rgba(0,0,0,0.65)] p-3"
          style={{
            left: `${Math.max(12, Math.min(window.innerWidth - 264, hud.selectedTower.screenX + 26))}px`,
            top: `${Math.max(66, Math.min(window.innerHeight - 255, hud.selectedTower.screenY - 90))}px`,
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <div className="font-display text-sm font-bold text-[#eef1f6]">
                {TOWER_SPECS[hud.selectedTower.type].name}
              </div>
              <div className="text-[11px] font-mono-num text-[#f5c451]">
                Nivel {hud.selectedTower.level}/3 · {hud.selectedTower.kills} bajas
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseTowerInspector}
              aria-label="Cerrar inspector de torre"
              className="p-1 text-[#9aa7bd] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 mb-2.5 text-center bg-[#12161e] rounded p-1.5 border border-[#283141]">
            <div>
              <div className="text-[10px] text-[#8d9ab0]">Daño</div>
              <div className="font-mono-num text-xs font-bold text-[#eef1f6]">
                {hud.selectedTower.damage}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#8d9ab0]">Alcance</div>
              <div className="font-mono-num text-xs font-bold text-[#eef1f6]">
                {hud.selectedTower.range}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#8d9ab0]">Cadencia</div>
              <div className="font-mono-num text-xs font-bold text-[#eef1f6]">
                {hud.selectedTower.fireRate.toFixed(1)}/s
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCyclePriority}
            className="w-full mb-2 px-2.5 py-1.5 rounded bg-[#222a38] hover:bg-[#2c3648] border border-[#384459] text-xs text-[#dce3ee] flex items-center justify-between cursor-pointer"
          >
            <span className="text-[#9aa7bd]">Objetivo:</span>
            <span className="font-semibold">{PRIORITY_LABELS[hud.selectedTower.priority]}</span>
          </button>

          <div className="flex items-center gap-2">
            {hud.selectedTower.upgradeCost !== null ? (
              <button
                type="button"
                disabled={hud.gold < hud.selectedTower.upgradeCost}
                onClick={onUpgradeTower}
                className={`flex-1 py-2 px-2.5 rounded text-xs font-bold transition-colors ${
                  hud.gold >= hud.selectedTower.upgradeCost
                    ? 'bg-[#e6981c] hover:bg-[#f5ad34] text-[#11151d] cursor-pointer'
                    : 'bg-[#252c38] text-[#6d788b] cursor-not-allowed'
                }`}
              >
                Mejorar ({hud.selectedTower.upgradeCost})
              </button>
            ) : (
              <div className="flex-1 py-2 px-2.5 rounded bg-[#232b38] text-center text-xs font-semibold text-[#f5c451]">
                Nivel Máx.
              </div>
            )}

            <button
              type="button"
              onClick={onSellTower}
              className="py-2 px-2.5 rounded bg-[#2b2024] hover:bg-[#41282e] border border-[#61343b] text-[#f08b8b] text-xs font-semibold cursor-pointer"
            >
              Vender (+{hud.selectedTower.sellRefund})
            </button>
          </div>
        </div>
      )}

      {/* Unified Bottom Perimeter Build & Wave Dock */}
      <div className="px-3 pb-2.5 flex justify-center">
        <div className="pointer-events-auto flex items-center gap-2 p-1.5 rounded-xl bg-[#161b24]/96 border border-[#343f52] shadow-[0_8px_24px_rgba(0,0,0,0.55)] max-w-full overflow-x-auto">
          {/* 5 Medieval Tower Build Slots */}
          <div className="flex items-center gap-1.5" role="group" aria-label="Construir torres">
            {TOWER_ORDER.map((type) => {
              const spec = TOWER_SPECS[type];
              const affordable = hud.gold >= spec.cost;
              const selected = hud.selectedBuildType === type;

              return (
                <button
                  key={type}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectBuild(type);
                  }}
                  aria-pressed={selected}
                  aria-label={`Construir ${spec.name}, coste ${spec.cost} oro, tecla ${spec.hotkey}`}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-colors shrink-0 cursor-pointer ${
                    selected
                      ? 'bg-[#283142] border-[#f5a623] text-white'
                      : affordable
                      ? 'bg-[#1d2330] border-[#313b4d] text-[#dce3ee] hover:border-[#6a7a96]'
                      : 'bg-[#181c24] border-[#262e3c] text-[#7a8599] opacity-75'
                  }`}
                >
                  <div className="relative shrink-0">
                    <TowerIconSvg type={type} className="w-8 h-8" />
                    <span className="absolute -top-1 -left-1 w-4 h-4 rounded bg-[#0d1117] border border-[#465369] text-[10px] font-mono-num font-bold text-[#dce3ee] flex items-center justify-center">
                      {spec.hotkey}
                    </span>
                  </div>
                  <div className="leading-tight pr-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold whitespace-nowrap">{spec.name}</span>
                      <span
                        className={`font-mono-num text-xs font-bold ${
                          affordable ? 'text-[#f5c451]' : 'text-[#d96c6c]'
                        }`}
                      >
                        {spec.cost}
                      </span>
                    </div>
                    <div className="text-[10px] text-[#9aa7bd] whitespace-nowrap">
                      {spec.shortRole}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="h-9 w-px bg-[#2e3849] shrink-0" aria-hidden="true" />

          {/* [Q] Arrow Volley Tactical Ability */}
          <button
            type="button"
            tabIndex={-1}
            disabled={!volleyReady}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleVolley();
            }}
            aria-label="Lluvia de flechas, tecla Q"
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-left transition-colors shrink-0 ${
              hud.volleyAiming
                ? 'bg-[#3b2d18] border-[#f5a623] text-[#ffdf94] cursor-pointer'
                : volleyReady
                ? 'bg-[#212836] border-[#4b5972] hover:border-[#f5a623] text-[#eef1f6] cursor-pointer'
                : 'bg-[#171c24] border-[#293140] text-[#7c879a] cursor-not-allowed'
            }`}
          >
            <VolleyIcon className="w-6 h-6 shrink-0" />
            <div className="leading-tight">
              <div className="text-xs font-bold whitespace-nowrap">Lluvia [Q]</div>
              <div className="font-mono-num text-[10px] text-[#f5c451] whitespace-nowrap">
                {hud.volleyAiming
                  ? 'Elige zona'
                  : volleyReady
                  ? 'Lista'
                  : `${Math.ceil(hud.volleyCooldown)}s`}
              </div>
            </div>
          </button>

          {/* [Space] Start / Call Next Wave Button */}
          <button
            type="button"
            tabIndex={-1}
            disabled={hud.waveActive}
            onClick={(e) => {
              e.currentTarget.blur();
              onCallWave();
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border font-bold text-xs transition-colors shrink-0 whitespace-nowrap ${
              hud.waveActive
                ? 'bg-[#212733] border-[#313b4d] text-[#95a2b8] cursor-default'
                : 'bg-[#e6981c] hover:bg-[#f5ad34] border-[#0a0d12] text-[#11151d] cursor-pointer'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>
              {hud.waveActive
                ? `En combate (${totalEnemies})`
                : hud.wave === 0
                ? `Lanzar Oleada 1 (${hud.nextWaveCountdown}s)`
                : `Oleada ${hud.wave + 1} (${hud.nextWaveCountdown}s)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
