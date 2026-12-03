import { Lock, Play, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { MAPS } from '../game/maps';
import { TOWER_SPECS } from '../game/rules';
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
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-7">
      {/* Subtle asymmetric scrim over left panel region only so right side shows the live cavern horde clearly */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(11,14,20,0.94) 0%, rgba(11,14,20,0.78) 44%, rgba(11,14,20,0.18) 74%, rgba(11,14,20,0.38) 100%)',
        }}
      />

      {/* Top row: subtle utility controls */}
      <div className="relative z-10 flex items-center justify-between gap-2">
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
          {(profile.unlockedLevelIndex > 0 ||
            profile.totalKills > 0 ||
            profile.masteryPoints > 0 ||
            profile.activeRun) && (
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

      {/* Main left-side composition over calm negative space */}
      <main className="relative z-10 my-auto max-w-[590px] w-full pointer-events-auto">
        <div className="mb-3">
          <TitleCrestSvg />
        </div>

        <p className="text-sm text-[#c7d1e2] leading-relaxed max-w-[510px] mb-4 hud-text-stroke">
          Empiezas solo con la Ballesta. Alcanza la oleada 15 en cada fortaleza interminable para
          desbloquear el siguiente nivel y su torreta, y mejóralas en el Árbol de Habilidades.
        </p>

        {/* 5-Level Campaign Selector */}
        <section aria-label="Selector de fortalezas" className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold tracking-wider text-[#9ba8bd] uppercase">
              Fortalezas ({profile.unlockedLevelIndex + 1}/{MAPS.length} desbloqueadas)
            </h2>
            <span className="text-xs font-mono-num text-[#b9c5d8]">
              {profile.masteryPoints} PM · {profile.totalKills} bajas
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {MAPS.map((map) => {
              const unlocked = map.index <= profile.unlockedLevelIndex;
              const isSelected = map.id === selectedMap.id;
              const bestWave = profile.bestWaveByMap[map.id] ?? 0;
              const towerName = TOWER_SPECS[map.unlocksTower].name;

              return (
                <button
                  key={map.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectMap(map.id)}
                  className={`text-left px-3 py-2.5 rounded-lg border transition-colors ${
                    !unlocked
                      ? 'bg-[#151a22]/85 border-[#293140] text-[#6d788b] cursor-not-allowed'
                      : isSelected
                      ? 'bg-[#242c3b]/95 border-[#f5a623] text-[#f3f6fb] cursor-pointer shadow-[0_0_0_1px_rgba(245,166,35,0.35)]'
                      : 'bg-[#1a202b]/92 border-[#343f52] text-[#dce3ee] hover:border-[#70809b] cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-0.5">
                    <span className="font-display text-[13px] font-bold leading-snug">
                      {map.index + 1}. {map.name}
                    </span>
                    {!unlocked && <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#768296]" />}
                  </div>
                  <div className="text-[11px] text-[#95a3b8] leading-snug mb-1">
                    {unlocked
                      ? `Torreta: ${towerName}`
                      : `Supera Ol. 15 del Nivel ${map.index} · Desbloquea ${towerName}`}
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

        {/* Primary Action CTAs */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartNew(selectedMap.id);
            }}
            className="flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#e6981c] hover:bg-[#f5ad34] active:translate-y-[1px] text-[#11151d] font-bold text-sm tracking-wide border-2 border-[#0b0e14] shadow-[0_6px_20px_rgba(0,0,0,0.45)] transition-colors cursor-pointer whitespace-nowrap"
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
            className="flex items-center gap-2 px-4 py-3 rounded-lg bg-[#211d32]/95 hover:bg-[#2d2746] text-[#e5d8ff] border border-[#62508f] hover:border-[#b794f4] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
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
              className="flex items-center gap-2 px-4 py-3 rounded-lg bg-[#1d2431]/95 hover:bg-[#273142] text-[#eef1f6] border border-[#4a576e] hover:border-[#f5a623] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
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
