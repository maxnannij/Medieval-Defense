import { Lock, Play, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { MAPS } from '../game/maps';
import { TOWER_SPECS } from '../game/rules';
import { LEVEL_THEMES } from '../game/themes';
import type { ProfileSaveData } from '../game/types';
import { TitleCrestSvg } from './Icons';

interface TitleScreenProps {
  profile: ProfileSaveData;
  selectedMapId: string;
  onSelectMap: (mapId: string) => void;
  onStartNew: (mapId: string) => void;
  onContinueRun: () => void;
  onOpenSkillTree: () => void;
  onToggleMute: () => void;
  onResetProgress: () => void;
}

export function TitleScreen({
  profile,
  selectedMapId,
  onSelectMap,
  onStartNew,
  onContinueRun,
  onOpenSkillTree,
  onToggleMute,
  onResetProgress,
}: TitleScreenProps) {
  const selectedMap = MAPS.find((m) => m.id === selectedMapId) ?? MAPS[0];
  const savedRunMap = profile.activeRun
    ? MAPS.find((m) => m.id === profile.activeRun?.mapId) ?? MAPS[0]
    : null;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3.5 sm:p-5 overflow-y-auto">
      {/* Subtle asymmetric scrim over left panel region only so right side shows the live cavern horde clearly */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(11,14,20,0.94) 0%, rgba(11,14,20,0.82) 52%, rgba(11,14,20,0.22) 78%, rgba(11,14,20,0.38) 100%)',
        }}
      />

      {/* Top row: subtle utility controls */}
      <div className="relative z-10 flex items-center justify-between gap-2 shrink-0">
        <div className="text-[11px] sm:text-xs font-medium tracking-wide text-[#b5c0d2] hud-text-stroke">
          Mapas procedurales · Guardado local · Desbloqueo en oleada 15
        </div>
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={profile.muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#1a202b]/95 border border-[#3a4558] text-[#dce3ee] hover:border-[#f5a623] transition-colors text-xs font-semibold cursor-pointer"
          >
            {profile.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{profile.muted ? 'Silenciado' : 'Sonido'}</span>
          </button>
          {(profile.unlockedLevelIndex > 0 ||
            profile.totalKills > 0 ||
            profile.masteryPoints > 0 ||
            profile.activeRun) && (
            <button
              type="button"
              onClick={onResetProgress}
              aria-label="Reiniciar progreso local"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#1a202b]/95 border border-[#3a4558] text-[#b4becd] hover:text-[#f07171] hover:border-[#d94848] transition-colors text-xs font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar datos</span>
            </button>
          )}
        </div>
      </div>

      {/* Main left-side composition sized cleanly for 100% zoom on laptop/desktop viewports */}
      <main className="relative z-10 my-auto py-2 max-w-[740px] w-full pointer-events-auto">
        <div className="mb-2">
          <TitleCrestSvg />
        </div>

        <p className="text-xs sm:text-[13px] text-[#c7d1e2] leading-snug max-w-[560px] mb-3 hud-text-stroke">
          Cada fortaleza cambia de bioma y horda enemiga en mapas procedurales gigantes. Alcanza la
          oleada 15 para desbloquear nuevos mundos y torretas.
        </p>

        {/* 5-Level Campaign Selector (2 compact rows on sm+) */}
        <section aria-label="Selector de fortalezas" className="mb-3.5">
          <div className="flex items-center justify-between mb-1.5">
            <h2 className="text-[11px] font-semibold tracking-wider text-[#9ba8bd] uppercase">
              Fortalezas ({profile.unlockedLevelIndex + 1}/{MAPS.length} desbloqueadas)
            </h2>
            <span className="text-[11px] font-mono-num text-[#b9c5d8]">
              {profile.masteryPoints} PM · {profile.totalKills} bajas
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {MAPS.map((map) => {
              const unlocked = map.index <= profile.unlockedLevelIndex;
              const isSelected = map.id === selectedMap.id;
              const bestWave = profile.bestWaveByMap[map.id] ?? 0;
              const towerName = TOWER_SPECS[map.unlocksTower].name;
              const theme = LEVEL_THEMES[map.themeId];

              return (
                <button
                  key={map.id}
                  type="button"
                  disabled={!unlocked}
                  data-testid={`map-card-${map.id}`}
                  onClick={() => onSelectMap(map.id)}
                  className={`text-left px-2.5 py-2 rounded-lg border transition-colors ${
                    !unlocked
                      ? 'bg-[#151a22]/85 border-[#293140] text-[#6d788b] cursor-not-allowed'
                      : isSelected
                      ? 'bg-[#242c3b]/95 border-[#f5a623] text-[#f3f6fb] cursor-pointer shadow-[0_0_0_1px_rgba(245,166,35,0.35)]'
                      : 'bg-[#1a202b]/92 border-[#343f52] text-[#dce3ee] hover:border-[#70809b] cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5 mb-0.5">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{
                          backgroundColor: unlocked ? theme.badgeColor : '#4b5568',
                        }}
                      />
                      <span className="font-display text-xs font-bold leading-tight truncate">
                        {map.index + 1}. {map.name}
                      </span>
                    </span>
                    {!unlocked && <Lock className="w-3 h-3 shrink-0 mt-0.5 text-[#768296]" />}
                  </div>
                  <div className="text-[10.5px] text-[#b4c1d6] leading-tight mb-0.5 truncate">
                    {theme.themeName} · {theme.factionPlural}
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono-num">
                    <span className={unlocked ? 'text-[#f5c451]' : 'text-[#677285]'}>
                      {unlocked ? towerName : `Ol.15 Nv.${map.index}`}
                    </span>
                    <span className="text-[#aeb9cb]">
                      {bestWave > 0 ? `Réc. Ol.${bestWave}` : unlocked ? map.difficultyLabel : 'Bloqueado'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Primary Action CTAs */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartNew(selectedMap.id);
            }}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-[44px] rounded-lg bg-[#e6981c] hover:bg-[#f5ad34] active:translate-y-[1px] text-[#11151d] font-bold text-sm tracking-wide border-2 border-[#0b0e14] shadow-[0_6px_20px_rgba(0,0,0,0.45)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Iniciar Defensa · Nivel {selectedMap.index + 1}</span>
          </button>

          <button
            type="button"
            data-testid="open-skill-tree"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSkillTree();
            }}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[44px] rounded-lg bg-[#211d32]/95 hover:bg-[#2d2746] text-[#e5d8ff] border border-[#62508f] hover:border-[#b794f4] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-[#c4a7ff]" />
            <span>Árbol de Habilidades</span>
            <span className="font-mono-num text-xs px-1.5 py-0.5 rounded bg-[#141121] text-[#f5c451]">
              {profile.masteryPoints} PM
            </span>
          </button>

          {profile.activeRun && savedRunMap && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onContinueRun();
              }}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#1d2431]/95 hover:bg-[#273142] text-[#eef1f6] border border-[#4a576e] hover:border-[#f5a623] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>
                Continuar · {savedRunMap.name.split(' ')[0]} (Ol. {profile.activeRun.wave})
              </span>
            </button>
          )}
        </div>
      </main>

      {/* Bottom single-line flat control hint */}
      <footer className="relative z-10 flex items-center justify-between text-[11px] text-[#b7c2d4] hud-text-stroke shrink-0 pt-2">
        <span className="hidden sm:inline">
          Clic Construir · Arrastrar Mover Mapa · Rueda/+/- Zoom · 1–5 Torre · Q Lluvia · Espacio Oleada · Esc Pausa
        </span>
        <span className="sm:hidden">
          Toca Construir · Arrastra Mover · Pellizca o +/- para Zoom
        </span>
      </footer>
    </div>
  );
}
