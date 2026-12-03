import {
  FastForward,
  Lock,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { TOWER_ORDER, TOWER_SPECS, isTowerUnlocked } from '../game/rules';
import { LEVEL_THEMES } from '../game/themes';
import type { HudSnapshot, SpecBranch, TargetPriority, TowerType } from '../game/types';
import { GateShieldIcon, GoldCoinIcon, OrcSkullIcon, TowerIconSvg, VolleyIcon } from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onSelectBuild: (type: TowerType) => void;
  onToggleVolley: () => void;
  onCallWave: () => void;
  onToggleSpeed: () => void;
  onToggleMute: () => void;
  onOpenSkillTree: () => void;
  onPause: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onUpgradeTower: (branch?: SpecBranch) => void;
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
  onOpenSkillTree,
  onPause,
  onZoomIn,
  onZoomOut,
  onZoomReset,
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
  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 640;

  const selectedTower = hud.selectedTower;
  const selectedSpec = selectedTower ? TOWER_SPECS[selectedTower.type] : null;
  const specOptions =
    selectedTower && selectedSpec && selectedTower.pendingSpecTier
      ? selectedTower.pendingSpecTier === 5
        ? selectedSpec.tier5Specs
        : selectedSpec.tier10Specs
      : null;

  const chosenSpec5 =
    selectedTower && selectedSpec && selectedTower.spec5
      ? selectedSpec.tier5Specs[selectedTower.spec5 === 'A' ? 0 : 1]
      : null;
  const chosenSpec10 =
    selectedTower && selectedSpec && selectedTower.spec10
      ? selectedSpec.tier10Specs[selectedTower.spec10 === 'A' ? 0 : 1]
      : null;

  const inspectorWidth = specOptions ? 286 : 254;
  const inspectorHeight = specOptions ? 360 : 275;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
      {/* Top Perimeter Status Strip (compact single-row on mobile phones!) */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-3 px-2 sm:px-4 pt-2 sm:pt-2.5">
        {/* Left & Center Resource Cluster */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3.5 px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-[#161b24]/95 border border-[#343f52] shadow-[0_6px_18px_rgba(0,0,0,0.45)] min-w-0">
          {/* Citadel Gate HP */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0" aria-label="Integridad de la puerta">
            <GateShieldIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <div className="leading-none">
              <div className="hidden sm:block text-[10px] font-semibold uppercase tracking-wider text-[#9aa7bd]">
                Puerta
              </div>
              <div
                data-testid="hud-lives"
                className={`font-mono-num text-xs sm:text-base font-bold ${
                  hud.lives <= 5 ? 'text-[#f06565]' : 'text-[#eef1f6]'
                }`}
              >
                <span className="sm:hidden">{hud.lives}</span>
                <span className="hidden sm:inline">
                  {hud.lives}/{hud.maxLives}
                </span>
              </div>
            </div>
          </div>

          <div className="h-4 sm:h-6 w-px bg-[#2e3849] shrink-0" aria-hidden="true" />

          {/* Gold */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0" aria-label="Oro disponible">
            <GoldCoinIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <div className="leading-none">
              <div className="hidden sm:block text-[10px] font-semibold uppercase tracking-wider text-[#9aa7bd]">
                Oro
              </div>
              <div
                data-testid="hud-gold"
                className="font-mono-num text-xs sm:text-base font-bold text-[#f5c451]"
              >
                {hud.gold}
              </div>
            </div>
          </div>

          <div className="h-4 sm:h-6 w-px bg-[#2e3849] shrink-0" aria-hidden="true" />

          {/* Mastery Points */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0" aria-label="Puntos de maestría">
            <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#c4a7ff] shrink-0" />
            <div className="leading-none">
              <div className="hidden sm:block text-[10px] font-semibold uppercase tracking-wider text-[#a99bc9]">
                PM
              </div>
              <div
                data-testid="hud-pm"
                className="font-mono-num text-xs sm:text-base font-bold text-[#e5d8ff]"
              >
                {hud.masteryPoints}
              </div>
            </div>
          </div>

          <div className="h-4 sm:h-6 w-px bg-[#2e3849] shrink-0" aria-hidden="true" />

          {/* Wave Progress toward Wave 15 / Endless */}
          <div className="leading-none min-w-0">
            <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#9aa7bd] truncate">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: LEVEL_THEMES[hud.themeId].badgeColor }}
              />
              <span className="truncate">
                {hud.mapName} · {hud.themeName} ·{' '}
                {endlessReached ? 'Modo Infinito' : `Meta Ol. ${hud.unlockWaveTarget}`}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 sm:gap-2 sm:mt-0.5">
              <span
                data-testid="hud-wave"
                className="font-mono-num text-xs sm:text-base font-bold text-[#eef1f6] whitespace-nowrap"
              >
                <span className="sm:hidden">Ol.{hud.wave}</span>
                <span className="hidden sm:inline">Oleada {hud.wave}</span>
              </span>
              <span className="text-xs text-[#b5c0d2] hidden lg:inline truncate">
                {hud.waveTitle}
              </span>
            </div>
          </div>

          <div className="h-6 w-px bg-[#2e3849] hidden md:block shrink-0" aria-hidden="true" />

          {/* Active Faction Enemy Count */}
          <div
            className="hidden md:flex items-center gap-2 shrink-0"
            aria-label={`${hud.factionPlural} restantes`}
          >
            <OrcSkullIcon className="w-5 h-5 shrink-0" />
            <div className="leading-none">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9aa7bd]">
                {hud.factionPlural}
              </div>
              <div
                data-testid="hud-enemies"
                className="font-mono-num text-base font-bold text-[#c9d4c9]"
              >
                {totalEnemies}
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right Compact Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSkillTree();
            }}
            aria-label="Abrir árbol de habilidades"
            className="w-9 h-9 sm:w-auto sm:h-10 sm:px-3 rounded-lg bg-[#211d32]/95 border border-[#5f4d8a] hover:border-[#c4a7ff] text-[#e5d8ff] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#c4a7ff]" />
            <span className="hidden sm:inline">Habilidades</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSpeed();
            }}
            aria-label={`Cambiar velocidad a ${hud.speedMultiplier === 1 ? '2x' : '1x'}`}
            className={`h-9 px-2 sm:h-10 sm:px-3 rounded-lg border font-mono-num text-xs font-bold flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer ${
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
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#161b24]/95 border border-[#343f52] text-[#dce3ee] hover:border-[#f5a623] flex items-center justify-center transition-colors cursor-pointer"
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
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#161b24]/95 border border-[#343f52] text-[#dce3ee] hover:border-[#f5a623] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Wave 15 Level & Tower Unlocked Celebratory Non-Blocking Banner */}
      {hud.nextLevelUnlockedJustNow && (
        <div className="pointer-events-auto mx-2 sm:mx-auto mt-2 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-lg bg-[#1b212d]/95 border-2 border-[#f5a623] shadow-[0_10px_30px_rgba(0,0,0,0.6)] flex flex-wrap items-center gap-3 max-w-2xl">
          <div>
            <div className="font-display text-xs sm:text-sm font-bold text-[#f5c451]">
              ¡Fortaleza y Torreta Desbloqueadas! (Oleada 15)
            </div>
            <div className="text-[11px] sm:text-xs text-[#d6dfee]">
              Desbloqueaste{' '}
              <strong className="text-white">{hud.nextLevelUnlockedJustNow.unlockedMapName}</strong> y
              la torreta{' '}
              <strong className="text-[#f5c451]">
                {hud.nextLevelUnlockedJustNow.unlockedTowerName}
              </strong>
              .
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

      {/* Right-Edge Tactile Camera Zoom Widget (works seamlessly on Mobile & Desktop) */}
      <div
        className="pointer-events-auto fixed right-2 sm:right-3.5 bottom-[134px] sm:bottom-[98px] z-10 flex flex-col items-center gap-1 p-1 rounded-xl bg-[#161b24]/95 border border-[#343f52] shadow-[0_8px_22px_rgba(0,0,0,0.52)]"
        role="group"
        aria-label="Controles de zoom de cámara"
      >
        <button
          type="button"
          tabIndex={-1}
          data-testid="zoom-in"
          onClick={(e) => {
            e.currentTarget.blur();
            onZoomIn();
          }}
          aria-label="Acercar cámara"
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#1e2533] hover:bg-[#2a3447] active:bg-[#344158] border border-[#39465e] text-[#eef1f6] flex items-center justify-center transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="zoom-reset"
          onClick={(e) => {
            e.currentTarget.blur();
            onZoomReset();
          }}
          aria-label="Ver mapa completo"
          title="Ver mapa completo (tecla 0)"
          className="w-9 sm:w-10 py-1 rounded-md bg-[#12161f] hover:bg-[#232b3b] border border-[#2d3749] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3 h-3 text-[#f5c451]" />
          <span
            data-testid="hud-zoom"
            className="font-mono-num text-[10px] font-bold text-[#dce3ee] leading-none"
          >
            {hud.cameraZoom.toFixed(1)}x
          </span>
        </button>

        <button
          type="button"
          tabIndex={-1}
          data-testid="zoom-out"
          onClick={(e) => {
            e.currentTarget.blur();
            onZoomOut();
          }}
          aria-label="Alejar cámara"
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#1e2533] hover:bg-[#2a3447] active:bg-[#344158] border border-[#39465e] text-[#eef1f6] flex items-center justify-center transition-colors cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>

      {/* Contextual Tower Inspector: Floating on Desktop, Ergonomic Bottom Sheet on Mobile */}
      {selectedTower && selectedSpec && (
        <div
          data-testid="tower-inspector"
          className={
            isMobileViewport
              ? 'pointer-events-auto fixed z-20 left-2 right-2 bottom-[134px] max-h-[54dvh] overflow-y-auto rounded-xl bg-[#171c26]/98 border-2 border-[#4a576e] shadow-[0_14px_34px_rgba(0,0,0,0.78)] p-3'
              : 'pointer-events-auto fixed z-20 rounded-lg bg-[#171c26]/98 border border-[#4a576e] shadow-[0_12px_28px_rgba(0,0,0,0.68)] p-3'
          }
          style={
            isMobileViewport
              ? undefined
              : {
                  width: `${inspectorWidth}px`,
                  left: `${Math.max(12, Math.min(window.innerWidth - inspectorWidth - 62, selectedTower.screenX + 26))}px`,
                  top: `${Math.max(66, Math.min(window.innerHeight - inspectorHeight, selectedTower.screenY - 96))}px`,
                }
          }
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <div className="font-display text-sm font-bold text-[#eef1f6]">
                {selectedSpec.name}
              </div>
              <div
                data-testid="inspector-level"
                className="text-[11px] font-mono-num text-[#f5c451]"
              >
                Nivel {selectedTower.level}/{selectedTower.maxLevel} · {selectedTower.kills} bajas
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseTowerInspector}
              aria-label="Cerrar inspector de torre"
              className="p-1.5 text-[#9aa7bd] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Active Specialization Badges */}
          {(chosenSpec5 || chosenSpec10) && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {chosenSpec5 && (
                <span
                  data-testid="active-spec-5"
                  className="px-2 py-0.5 rounded bg-[#2a2315] border border-[#b6862e] text-[10px] font-semibold text-[#ffe094]"
                >
                  Nv.5: {chosenSpec5.name}
                </span>
              )}
              {chosenSpec10 && (
                <span
                  data-testid="active-spec-10"
                  className="px-2 py-0.5 rounded bg-[#361b17] border border-[#c9523b] text-[10px] font-semibold text-[#ffb59e]"
                >
                  Nv.10: {chosenSpec10.name}
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-1.5 mb-2.5 text-center bg-[#12161e] rounded p-1.5 border border-[#283141]">
            <div>
              <div className="text-[10px] text-[#8d9ab0]">Daño</div>
              <div className="font-mono-num text-xs font-bold text-[#eef1f6]">
                {selectedTower.damage}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#8d9ab0]">Alcance</div>
              <div className="font-mono-num text-xs font-bold text-[#eef1f6]">
                {selectedTower.range}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#8d9ab0]">Cadencia</div>
              <div className="font-mono-num text-xs font-bold text-[#eef1f6]">
                {selectedTower.fireRate.toFixed(2)}/s
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCyclePriority}
            className="w-full mb-2.5 px-2.5 py-2 sm:py-1.5 rounded bg-[#222a38] hover:bg-[#2c3648] border border-[#384459] text-xs text-[#dce3ee] flex items-center justify-between cursor-pointer"
          >
            <span className="text-[#9aa7bd]">Objetivo:</span>
            <span className="font-semibold">{PRIORITY_LABELS[selectedTower.priority]}</span>
          </button>

          {/* Tier 5 / Tier 10 Two-Branch Specialization Chooser */}
          {specOptions && selectedTower.upgradeCost !== null ? (
            <div className="mb-2.5 space-y-1.5" data-testid="spec-chooser">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#f5c451]">
                  Especialización Nivel {selectedTower.pendingSpecTier}
                </span>
                <span
                  className={`font-mono-num font-bold ${
                    hud.gold >= selectedTower.upgradeCost ? 'text-[#f5c451]' : 'text-[#e06d6d]'
                  }`}
                >
                  {selectedTower.upgradeCost} Oro
                </span>
              </div>

              {specOptions.map((opt) => {
                const canAfford = hud.gold >= selectedTower.upgradeCost!;
                return (
                  <button
                    key={opt.branch}
                    type="button"
                    disabled={!canAfford}
                    data-testid={`spec-option-${opt.branch}`}
                    onClick={() => onUpgradeTower(opt.branch)}
                    className={`w-full text-left p-2.5 sm:p-2 rounded-md border transition-colors ${
                      canAfford
                        ? 'bg-[#222938] hover:bg-[#2d364a] border-[#f5a623] cursor-pointer'
                        : 'bg-[#1a1f29] border-[#2e3748] opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#eef1f6]">
                        Rama {opt.branch}: {opt.name}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: opt.accentColor }}
                      />
                    </div>
                    <div className="text-[11px] text-[#aebad0] leading-snug mt-0.5">
                      {opt.summary}
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={onSellTower}
                className="w-full py-2 sm:py-1.5 px-2.5 rounded bg-[#2b2024] hover:bg-[#41282e] border border-[#61343b] text-[#f08b8b] text-xs font-semibold cursor-pointer"
              >
                Vender (+{selectedTower.sellRefund})
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {selectedTower.upgradeCost === null && selectedTower.maxLevel < 10 && (
                <div className="text-[11px] text-[#c4a7ff] bg-[#1f1b30] border border-[#4c3e73] rounded px-2 py-1.5 leading-snug">
                  Tope alcanzado (Nv. {selectedTower.maxLevel}). Sube el límite en el Árbol de
                  Habilidades hasta Nv. 10.
                </div>
              )}

              <div className="flex items-center gap-2">
                {selectedTower.upgradeCost !== null ? (
                  <button
                    type="button"
                    disabled={hud.gold < selectedTower.upgradeCost}
                    onClick={() => onUpgradeTower()}
                    className={`flex-1 py-2.5 sm:py-2 px-2.5 rounded text-xs font-bold transition-colors ${
                      hud.gold >= selectedTower.upgradeCost
                        ? 'bg-[#e6981c] hover:bg-[#f5ad34] text-[#11151d] cursor-pointer'
                        : 'bg-[#252c38] text-[#6d788b] cursor-not-allowed'
                    }`}
                  >
                    Subir Nv. {selectedTower.level + 1} ({selectedTower.upgradeCost})
                  </button>
                ) : (
                  <div className="flex-1 py-2.5 sm:py-2 px-2.5 rounded bg-[#232b38] text-center text-xs font-semibold text-[#f5c451]">
                    Nv. Máx. ({selectedTower.level})
                  </div>
                )}

                <button
                  type="button"
                  onClick={onSellTower}
                  className="py-2.5 sm:py-2 px-3 sm:px-2.5 rounded bg-[#2b2024] hover:bg-[#41282e] border border-[#61343b] text-[#f08b8b] text-xs font-semibold cursor-pointer"
                >
                  Vender (+{selectedTower.sellRefund})
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Unified Bottom Perimeter Build & Wave Dock (2 ergonomic rows on mobile so Wave & Volley never hide off-screen!) */}
      <div className="px-2 sm:px-3 pb-2 sm:pb-2.5 flex justify-center">
        <div className="pointer-events-auto flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 p-1.5 rounded-xl bg-[#161b24]/96 border border-[#343f52] shadow-[0_8px_24px_rgba(0,0,0,0.55)] w-full sm:w-auto max-w-full">
          {/* Mobile Row 1 / Desktop Right-Side Actions: Volley & Launch Wave */}
          <div className="flex items-center gap-1.5 sm:order-2 shrink-0">
            <div className="hidden sm:block h-9 w-px bg-[#2e3849] shrink-0" aria-hidden="true" />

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
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border text-left transition-colors shrink-0 min-h-[38px] ${
                hud.volleyAiming
                  ? 'bg-[#3b2d18] border-[#f5a623] text-[#ffdf94] cursor-pointer'
                  : volleyReady
                  ? 'bg-[#212836] border-[#4b5972] hover:border-[#f5a623] text-[#eef1f6] cursor-pointer'
                  : 'bg-[#171c24] border-[#293140] text-[#7c879a] cursor-not-allowed'
              }`}
            >
              <VolleyIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
              <div className="leading-tight">
                <div className="text-[11px] sm:text-xs font-bold whitespace-nowrap">
                  Lluvia <span className="hidden sm:inline">[Q]</span>
                </div>
                <div className="font-mono-num text-[10px] text-[#f5c451] whitespace-nowrap">
                  {hud.volleyAiming
                    ? 'Toca mapa'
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
              data-testid="call-wave-btn"
              disabled={hud.waveActive}
              onClick={(e) => {
                e.currentTarget.blur();
                onCallWave();
              }}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg border font-bold text-xs transition-colors shrink-0 whitespace-nowrap min-h-[38px] ${
                hud.waveActive
                  ? 'bg-[#212733] border-[#313b4d] text-[#95a2b8] cursor-default'
                  : 'bg-[#e6981c] hover:bg-[#f5ad34] border-[#0a0d12] text-[#11151d] cursor-pointer'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>
                {hud.waveActive
                  ? `En combate (${totalEnemies})`
                  : hud.wave === 0
                  ? `Lanzar Oleada 1 (${hud.nextWaveCountdown}s)`
                  : `Oleada ${hud.wave + 1} (${hud.nextWaveCountdown}s)`}
              </span>
            </button>
          </div>

          {/* 5 Medieval Tower Build Slots (horizontally scrollable on narrow phones) */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 sm:order-1"
            role="group"
            aria-label="Construir torres"
          >
            {TOWER_ORDER.map((type) => {
              const spec = TOWER_SPECS[type];
              const unlocked = isTowerUnlocked(type, hud.unlockedLevelIndex);
              const affordable = unlocked && hud.gold >= spec.cost;
              const selected = unlocked && hud.selectedBuildType === type;

              return (
                <button
                  key={type}
                  type="button"
                  tabIndex={-1}
                  disabled={!unlocked}
                  data-testid={`build-slot-${type}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (unlocked) onSelectBuild(type);
                  }}
                  aria-pressed={selected}
                  aria-label={
                    unlocked
                      ? `Construir ${spec.name}, coste ${spec.cost} oro, tecla ${spec.hotkey}`
                      : `${spec.name} bloqueada hasta el Nivel ${spec.requiredLevelIndex + 1}`
                  }
                  className={`flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1.5 rounded-lg border text-left transition-colors shrink-0 min-h-[44px] ${
                    !unlocked
                      ? 'bg-[#131720] border-[#232b38] text-[#5e6a7e] opacity-70 cursor-not-allowed'
                      : selected
                      ? 'bg-[#283142] border-[#f5a623] text-white cursor-pointer'
                      : affordable
                      ? 'bg-[#1d2330] border-[#313b4d] text-[#dce3ee] hover:border-[#6a7a96] cursor-pointer'
                      : 'bg-[#181c24] border-[#262e3c] text-[#7a8599] opacity-80 cursor-pointer'
                  }`}
                >
                  <div className={`relative shrink-0 ${!unlocked ? 'grayscale opacity-50' : ''}`}>
                    <TowerIconSvg type={type} className="w-7 h-7 sm:w-8 sm:h-8" />
                    <span className="absolute -top-1 -left-1 w-4 h-4 rounded bg-[#0d1117] border border-[#465369] text-[10px] font-mono-num font-bold text-[#dce3ee] flex items-center justify-center">
                      {unlocked ? spec.hotkey : <Lock className="w-2.5 h-2.5 text-[#8a97ad]" />}
                    </span>
                  </div>
                  <div className="leading-tight pr-0.5 sm:pr-1">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap">
                        {spec.name}
                      </span>
                      {unlocked ? (
                        <span
                          className={`font-mono-num text-[11px] sm:text-xs font-bold ${
                            affordable ? 'text-[#f5c451]' : 'text-[#d96c6c]'
                          }`}
                        >
                          {spec.cost}
                        </span>
                      ) : (
                        <span className="font-mono-num text-[10px] font-semibold text-[#7a879c]">
                          Nv.{spec.requiredLevelIndex + 1}
                        </span>
                      )}
                    </div>
                    <div className="hidden sm:block text-[10px] text-[#9aa7bd] whitespace-nowrap">
                      {unlocked
                        ? spec.shortRole
                        : `Desbloquea en Nivel ${spec.requiredLevelIndex + 1}`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
