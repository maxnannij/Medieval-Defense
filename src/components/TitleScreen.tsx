import { Lock, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { MAPS } from '../game/maps';
import type { ProfileSaveData } from '../game/types';
import { TitleCrestSvg } from './Icons';

interface TitleScreenProps {
  profile: ProfileSaveData;
  selectedMapId: string;
  onSelectMap: (mapId: string) => void;
  onStartNew: (mapId: string) => void;
  onContinueRun: () => void;
  onToggleMute: () => void;
  onResetProgress: () => void;
}

export function TitleScreen({
  profile,
  selectedMapId,
  onSelectMap,
  onStartNew,
  onContinueRun,
  onToggleMute,
  onResetProgress,
}: TitleScreenProps) {
  const selectedMap = MAPS.find((m) => m.id === selectedMapId) ?? MAPS[0];
  const savedRunMap = profile.activeRun
    ? MAPS.find((m) => m.id === profile.activeRun?.mapId) ?? MAPS[0]
    : null;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-8">
      {/* Subtle asymmetric scrim over left panel region only so right side shows the live cavern horde clearly */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(11,14,20,0.92) 0%, rgba(11,14,20,0.74) 40%, rgba(11,14,20,0.18) 72%, rgba(11,14,20,0.38) 100%)',
        }}
      />

      {/* Top row: subtle utility controls */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="text-xs font-medium tracking-wide text-[#b5c0d2] hud-text-stroke">
          Guardado local activo · Progreso por oleada 15
        </div>
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={profile.muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="flex items-center gap-2 px-3 py-2 rounded-md bg-[#1a202b]/95 border border-[#3a4558] text-[#dce3ee] hover:border-[#f5a623] transition-colors text-xs font-semibold cursor-pointer"
          >
            {profile.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{profile.muted ? 'Silenciado' : 'Sonido'}</span>
          </button>
          {(profile.unlockedLevelIndex > 0 || profile.totalKills > 0 || profile.activeRun) && (
            <button
              type="button"
              onClick={onResetProgress}
              aria-label="Reiniciar progreso local"
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#1a202b]/95 border border-[#3a4558] text-[#b4becd] hover:text-[#f07171] hover:border-[#d94848] transition-colors text-xs font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar datos</span>
            </button>
          )}
        </div>
      </div>

      {/* Main left-third composition over calm negative space */}
      <main className="relative z-10 my-auto max-w-[540px] w-full pointer-events-auto">
        <div className="mb-4">
          <TitleCrestSvg />
        </div>

        <p className="text-sm sm:text-[15px] text-[#c7d1e2] leading-relaxed max-w-[470px] mb-5 hud-text-stroke">
          Defiende los pasillos de piedra contra oleadas masivas de orcos. Cada nivel es
          interminable: alcanza la oleada 15 para desbloquear la siguiente fortaleza.
        </p>

        {/* 4-Level Campaign Selector */}
        <section aria-label="Selector de fortalezas" className="mb-5">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold tracking-wider text-[#9ba8bd] uppercase">
              Fortalezas ({profile.unlockedLevelIndex + 1}/{MAPS.length} desbloqueadas)
            </h2>
            <span className="text-xs font-mono-num text-[#9ba8bd]">
              Bajas totales: {profile.totalKills}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {MAPS.map((map) => {
              const unlocked = map.index <= profile.unlockedLevelIndex;
              const isSelected = map.id === selectedMap.id;
              const bestWave = profile.bestWaveByMap[map.id] ?? 0;

              return (
                <button
                  key={map.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectMap(map.id)}
                  className={`text-left p-3 rounded-lg border transition-colors ${
                    !unlocked
                      ? 'bg-[#151a22]/85 border-[#293140] text-[#6d788b] cursor-not-allowed'
                      : isSelected
                      ? 'bg-[#242c3b]/95 border-[#f5a623] text-[#f3f6fb] cursor-pointer shadow-[0_0_0_1px_rgba(245,166,35,0.35)]'
                      : 'bg-[#1a202b]/92 border-[#343f52] text-[#dce3ee] hover:border-[#70809b] cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className="font-display text-[13px] font-bold leading-snug">
                      {map.index + 1}. {map.name}
                    </span>
                    {!unlocked && <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#768296]" />}
                  </div>
                  <div className="text-[11px] text-[#95a3b8] leading-snug mb-1.5">
                    {unlocked
                      ? map.subtitle
                      : `Supera la oleada 15 en el Nivel ${map.index}`}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num">
                    <span className={unlocked ? 'text-[#f5c451]' : 'text-[#677285]'}>
                      {map.difficultyLabel}
                    </span>
                    <span className="text-[#aeb9cb]">
                      {bestWave > 0 ? `Récord: Ol. ${bestWave}` : unlocked ? 'Sin récord' : 'Bloqueado'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Primary Action CTAs (<= 2 actions) */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartNew(selectedMap.id);
            }}
            className="flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#e6981c] hover:bg-[#f5ad34] active:translate-y-[1px] text-[#11151d] font-bold text-sm tracking-wide border-2 border-[#0b0e14] shadow-[0_6px_20px_rgba(0,0,0,0.45)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Iniciar Defensa · Nivel {selectedMap.index + 1}</span>
          </button>

          {profile.activeRun && savedRunMap && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onContinueRun();
              }}
              className="flex items-center gap-2 px-4 py-3.5 rounded-lg bg-[#1d2431]/95 hover:bg-[#273142] text-[#eef1f6] border border-[#4a576e] hover:border-[#f5a623] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>
                Continuar · {savedRunMap.name.split(' ')[0]} (Ol. {profile.activeRun.wave})
              </span>
            </button>
          )}
        </div>
      </main>

      {/* Bottom single-line flat control hint */}
      <footer className="relative z-10 flex items-center justify-between text-xs text-[#b7c2d4] hud-text-stroke">
        <span>
          Clic Construir · 1–5 Seleccionar Torre · Q Lluvia de Flechas · Espacio Lanzar Oleada · Esc Pausa
        </span>
      </footer>
    </div>
  );
}
