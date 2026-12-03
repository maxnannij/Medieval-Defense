import { Home, Play, RotateCcw, Save } from 'lucide-react';
import type { EndRunSnapshot } from '../game/types';

interface PauseModalProps {
  mapName: string;
  wave: number;
  onResume: () => void;
  onRestart: () => void;
  onSaveAndQuit: () => void;
}

export function PauseModal({
  mapName,
  wave,
  onResume,
  onRestart,
  onSaveAndQuit,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(9, 12, 18, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-sm rounded-xl bg-[#181e28] border-2 border-[#3c485e] shadow-[0_20px_48px_rgba(0,0,0,0.72)] p-6">
        <div className="text-center mb-5">
          <h2 id="pause-title" className="font-display text-2xl font-bold text-[#eef1f6] mb-1">
            Partida en Pausa
          </h2>
          <p className="text-xs text-[#9ba8bd]">
            {mapName} · Oleada {wave}
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#e6981c] hover:bg-[#f5ad34] text-[#11151d] font-bold text-sm border border-[#0a0d12] transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Reanudar Defensa</span>
          </button>

          <button
            type="button"
            onClick={onSaveAndQuit}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#232b3a] hover:bg-[#2d374a] text-[#eef1f6] font-semibold text-sm border border-[#3e4b63] transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Guardar Localmente y Salir</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#1d232f] hover:bg-[#293141] text-[#b4becd] hover:text-white font-medium text-sm border border-[#303a4c] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reiniciar Fortaleza</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  summary: EndRunSnapshot;
  onRetry: () => void;
  onOpenSkillTree: () => void;
  onReturnTitle: () => void;
}

export function GameOverModal({
  summary,
  onRetry,
  onOpenSkillTree,
  onReturnTitle,
}: GameOverModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 12, 18, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="w-full max-w-md rounded-xl bg-[#181e28] border-2 border-[#5c3138] shadow-[0_22px_54px_rgba(0,0,0,0.75)] p-6">
        <div className="text-center mb-5">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#e67373] mb-1">
            La puerta ha caído
          </div>
          <h2 id="gameover-title" className="font-display text-2xl font-bold text-[#eef1f6]">
            Fin del Asedio
          </h2>
          <p className="text-xs text-[#9ba8bd] mt-1">{summary.mapName}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
          <div className="rounded-lg bg-[#12161e] border border-[#2a3344] p-2.5 text-center">
            <div className="text-[11px] text-[#95a3b8] mb-0.5">Oleada</div>
            <div className="font-mono-num text-lg font-bold text-[#f5c451]">
              {summary.waveReached}
            </div>
          </div>
          <div className="rounded-lg bg-[#12161e] border border-[#2a3344] p-2.5 text-center">
            <div className="text-[11px] text-[#95a3b8] mb-0.5">Mejor</div>
            <div className="font-mono-num text-lg font-bold text-[#eef1f6]">
              {summary.bestWave}
            </div>
          </div>
          <div className="rounded-lg bg-[#12161e] border border-[#2a3344] p-2.5 text-center">
            <div className="text-[11px] text-[#95a3b8] mb-0.5">{summary.factionPlural}</div>
            <div className="font-mono-num text-lg font-bold text-[#8fb38b]">
              {summary.kills}
            </div>
          </div>
          <div className="rounded-lg bg-[#12161e] border border-[#433763] p-2.5 text-center">
            <div className="text-[11px] text-[#b4a4d6] mb-0.5">Maestría</div>
            <div className="font-mono-num text-lg font-bold text-[#d4c0ff]">
              +{summary.masteryEarned} PM
            </div>
          </div>
        </div>

        {summary.unlockedNextLevel && (
          <div className="mb-4 p-3 rounded-lg bg-[#242a1f] border border-[#5f7d47] text-center text-xs text-[#d7ebb9]">
            Alcanzaste la oleada 15: el siguiente nivel y su torreta permanecen desbloqueados.
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#e6981c] hover:bg-[#f5ad34] text-[#11151d] font-bold text-sm border border-[#0a0d12] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Intentar de Nuevo</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenSkillTree}
              className="flex-1 py-2.5 px-3 rounded-lg bg-[#211d32] hover:bg-[#2d2746] text-[#e5d8ff] font-semibold text-xs border border-[#5d4b8a] transition-colors cursor-pointer"
            >
              Árbol de Habilidades
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#232b3a] hover:bg-[#2d374a] text-[#dce3ee] font-semibold text-xs border border-[#3e4b63] transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Menú</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
