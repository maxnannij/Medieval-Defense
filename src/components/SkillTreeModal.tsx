import { Coins, Flame, Lock, Sparkles, TrendingUp, X, Zap } from 'lucide-react';
import { MAPS } from '../game/maps';
import {
  SKILL_COSTS,
  TOWER_ORDER,
  TOWER_SPECS,
  getSkillNodeCost,
  getTowerMaxInGameLevel,
  isTowerUnlocked,
} from '../game/rules';
import type { ProfileSaveData, TowerSkillRanks, TowerType } from '../game/types';
import { TowerIconSvg } from './Icons';

interface SkillTreeModalProps {
  profile: ProfileSaveData;
  onBuyGlobal: (skill: 'startingGoldRank' | 'bountyRank') => void;
  onBuyTowerSkill: (towerType: TowerType, skill: keyof TowerSkillRanks) => void;
  onClose: () => void;
}

function RankPips({ current, max, accent }: { current: number; max: number; accent: string }) {
  return (
    <div className="flex items-center gap-1" aria-hidden="true">
      {Array.from({ length: max }).map((_, idx) => (
        <span
          key={idx}
          className="h-1.5 flex-1 rounded-xs transition-colors"
          style={{
            backgroundColor: idx < current ? accent : '#273041',
          }}
        />
      ))}
    </div>
  );
}

export function SkillTreeModal({
  profile,
  onBuyGlobal,
  onBuyTowerSkill,
  onClose,
}: SkillTreeModalProps) {
  const pm = profile.masteryPoints;

  const globalNodes: Array<{
    key: 'startingGoldRank' | 'bountyRank';
    title: string;
    detail: string;
    current: number;
    max: number;
    accent: string;
    icon: typeof Coins;
  }> = [
    {
      key: 'startingGoldRank',
      title: 'Tesoro Inicial',
      detail: `+${profile.skillTree.startingGoldRank * 15} oro al empezar (+15/rango)`,
      current: profile.skillTree.startingGoldRank,
      max: SKILL_COSTS.startingGoldRank.length,
      accent: '#f5c451',
      icon: Coins,
    },
    {
      key: 'bountyRank',
      title: 'Botín de Guerra',
      detail: `+${profile.skillTree.bountyRank * 8}% oro por orco derrotado (+8%/rango)`,
      current: profile.skillTree.bountyRank,
      max: SKILL_COSTS.bountyRank.length,
      accent: '#e6981c',
      icon: TrendingUp,
    },
  ];

  const towerSkillMeta: Array<{
    key: keyof TowerSkillRanks;
    label: string;
    benefit: (rank: number) => string;
    accent: string;
    highlight?: boolean;
  }> = [
    {
      key: 'levelCap',
      label: 'Niveles Máx.',
      benefit: (r) => `Tope Nv. ${5 + r} → ${Math.min(10, 6 + r)}`,
      accent: '#f5a623',
      highlight: true,
    },
    {
      key: 'damage',
      label: 'Daño',
      benefit: (r) => `+${r * 6}% daño base`,
      accent: '#e06352',
    },
    {
      key: 'fireRate',
      label: 'Cadencia',
      benefit: (r) => `+${r * 5}% vel. disparo`,
      accent: '#78b7e6',
    },
    {
      key: 'mastery',
      label: 'Maestría',
      benefit: (r) => `+${r * 4}% alcance y efecto`,
      accent: '#b794f4',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(8, 11, 17, 0.86)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="skill-tree-title"
    >
      <div className="w-full max-w-5xl max-h-[90dvh] flex flex-col rounded-xl bg-[#151a24] border-2 border-[#3c485e] shadow-[0_24px_60px_rgba(0,0,0,0.82)] overflow-hidden">
        {/* Header */}
        <header className="flex items-center justify-between gap-4 px-5 py-3.5 bg-[#1a212e] border-b border-[#2e384b]">
          <div className="min-w-0">
            <h2
              id="skill-tree-title"
              className="font-display text-lg sm:text-xl font-bold text-[#eef1f6] flex items-center gap-2"
            >
              <Sparkles className="w-5 h-5 text-[#f5a623] shrink-0" />
              <span>Árbol de Habilidades</span>
            </h2>
            <p className="text-xs text-[#9ba8bd] mt-0.5 truncate">
              Compra niveles máximos (5 → 10) y mejoras para torretas desbloqueadas. Ganas PM por oleada y cada 20 bajas.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              data-testid="skill-tree-pm"
              className="px-3.5 py-2 rounded-lg bg-[#12161f] border border-[#5a4a7a] flex items-center gap-2"
            >
              <Zap className="w-4 h-4 text-[#c4a7ff]" />
              <div className="leading-none">
                <div className="text-[10px] uppercase tracking-wider text-[#a99bc9]">Maestría</div>
                <div className="font-mono-num text-base font-bold text-[#e5d8ff]">{pm} PM</div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar árbol de habilidades"
              className="w-9 h-9 rounded-lg bg-[#222a38] hover:bg-[#2e384b] border border-[#3d4a61] text-[#dce3ee] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Tree Canvas */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Root Fortress Doctrine Tier */}
          <section aria-label="Doctrina de la fortaleza">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9ba8bd] mb-2">
              Raíz · Doctrina de la Fortaleza
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
              {globalNodes.map((node) => {
                const cost = getSkillNodeCost(node.key, node.current);
                const maxed = cost === null;
                const canBuy = !maxed && pm >= cost;
                const Icon = node.icon;

                return (
                  <button
                    key={node.key}
                    type="button"
                    disabled={!canBuy}
                    onClick={() => onBuyGlobal(node.key)}
                    data-testid={`skill-global-${node.key}`}
                    className={`text-left p-3 rounded-lg border transition-colors ${
                      maxed
                        ? 'bg-[#1b222e] border-[#4b5a73] opacity-90 cursor-default'
                        : canBuy
                        ? 'bg-[#1d2433] border-[#f5a623] hover:bg-[#263042] cursor-pointer'
                        : 'bg-[#171c26] border-[#2c3547] opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="flex items-center gap-2 text-sm font-bold text-[#eef1f6]">
                        <Icon className="w-4 h-4 text-[#f5c451]" />
                        {node.title}
                      </span>
                      <span
                        className={`font-mono-num text-xs font-bold px-2 py-0.5 rounded ${
                          maxed
                            ? 'bg-[#2a3345] text-[#f5c451]'
                            : canBuy
                            ? 'bg-[#e6981c] text-[#11151d]'
                            : 'bg-[#232b39] text-[#8491a6]'
                        }`}
                      >
                        {maxed ? 'MÁX' : `${cost} PM`}
                      </span>
                    </div>
                    <div className="text-xs text-[#9aa7bd] mb-2">{node.detail}</div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <RankPips current={node.current} max={node.max} accent={node.accent} />
                      </div>
                      <span className="font-mono-num text-[11px] text-[#b4c0d4]">
                        {node.current}/{node.max}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Visual Tree Connector SVG */}
            <div className="hidden sm:flex justify-center py-1" aria-hidden="true">
              <svg width="680" height="32" viewBox="0 0 680 32" className="w-full max-w-3xl">
                <path
                  d="M 220 0 L 220 14 L 460 14 L 460 0 M 340 14 L 340 24 M 60 24 L 620 24 M 60 24 L 60 32 M 200 24 L 200 32 M 340 24 L 340 32 M 480 24 L 480 32 M 620 24 L 620 32"
                  fill="none"
                  stroke="#3b4860"
                  strokeWidth="2"
                />
              </svg>
            </div>
          </section>

          {/* 5 Tower Branches */}
          <section aria-label="Ramas de torretas">
            <div className="flex items-center justify-between mb-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9ba8bd]">
                Ramas de Torretas (se desbloquean con cada fortaleza)
              </div>
              <div className="text-[11px] text-[#9ba8bd]">
                Nivel 5 y Nivel 10 activan especializaciones en partida
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {TOWER_ORDER.map((type) => {
                const spec = TOWER_SPECS[type];
                const unlocked = isTowerUnlocked(type, profile.unlockedLevelIndex);
                const ranks = profile.skillTree.towers[type];
                const maxInGame = getTowerMaxInGameLevel(type, profile.skillTree);
                const unlockMap = MAPS[spec.requiredLevelIndex];

                if (!unlocked) {
                  return (
                    <div
                      key={type}
                      data-testid={`skill-branch-locked-${type}`}
                      className="rounded-lg bg-[#131720] border border-[#252d3c] p-3.5 flex flex-col justify-start gap-3 opacity-80"
                    >
                      <div className="flex items-center gap-3">
                        <div className="grayscale opacity-60 shrink-0">
                          <TowerIconSvg type={type} className="w-10 h-10" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#8a96aa]">
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                            <span>{spec.name}</span>
                          </div>
                          <div className="text-[11px] text-[#6d798d]">{spec.shortRole}</div>
                        </div>
                      </div>

                      <div className="rounded bg-[#181d28] border border-[#2a3345] p-2.5 text-xs text-[#97a4ba] leading-relaxed">
                        Bloqueada. Supera la <strong className="text-[#d6dfee]">Oleada 15</strong> en{' '}
                        <strong className="text-[#f5c451]">
                          Nivel {spec.requiredLevelIndex} ({MAPS[spec.requiredLevelIndex - 1]?.name})
                        </strong>{' '}
                        para desbloquear {unlockMap?.name} y esta torreta.
                      </div>

                      <div className="pt-2 border-t border-[#1f2634] text-[10px] text-[#727e93] space-y-1">
                        <div>
                          <span className="font-semibold text-[#8e9bb0]">Nv. 5:</span>{' '}
                          {spec.tier5Specs[0].name} o {spec.tier5Specs[1].name}
                        </div>
                        <div>
                          <span className="font-semibold text-[#8e9bb0]">Nv. 10:</span>{' '}
                          {spec.tier10Specs[0].name} o {spec.tier10Specs[1].name}
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={type}
                    data-testid={`skill-branch-unlocked-${type}`}
                    className="rounded-lg bg-[#1a202c] border border-[#384459] p-3.5 flex flex-col gap-2.5"
                  >
                    {/* Tower Branch Header */}
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#2b3446]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <TowerIconSvg type={type} className="w-9 h-9 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold text-[#eef1f6] truncate">
                            {spec.name}
                          </div>
                          <div className="text-[11px] text-[#9aa7bd] truncate">
                            {spec.shortRole}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] uppercase tracking-wider text-[#95a3b8]">
                          Tope partida
                        </div>
                        <div className="font-mono-num text-xs font-bold text-[#f5c451]">
                          Nv. {maxInGame}/10
                        </div>
                      </div>
                    </div>

                    {/* 4 Skill Upgrade Nodes */}
                    <div className="space-y-2">
                      {towerSkillMeta.map((node) => {
                        const rank = ranks[node.key];
                        const cost = getSkillNodeCost(node.key, rank);
                        const maxed = cost === null;
                        const canBuy = !maxed && pm >= cost;

                        return (
                          <button
                            key={node.key}
                            type="button"
                            disabled={!canBuy}
                            onClick={() => onBuyTowerSkill(type, node.key)}
                            data-testid={`skill-node-${type}-${node.key}`}
                            className={`w-full text-left px-2.5 py-2 rounded-md border transition-colors ${
                              maxed
                                ? 'bg-[#171d28] border-[#364257] cursor-default'
                                : canBuy
                                ? node.highlight
                                  ? 'bg-[#26231c] border-[#f5a623] hover:bg-[#332c1f] cursor-pointer'
                                  : 'bg-[#202736] border-[#4b5973] hover:border-[#f5a623] cursor-pointer'
                                : 'bg-[#151a23] border-[#262f3f] opacity-75 cursor-not-allowed'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-xs font-bold text-[#eef1f6] flex items-center gap-1.5">
                                {node.highlight && <Flame className="w-3.5 h-3.5 text-[#f5a623]" />}
                                {node.label}
                              </span>
                              <span
                                className={`font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded ${
                                  maxed
                                    ? 'bg-[#2a3345] text-[#f5c451]'
                                    : canBuy
                                    ? 'bg-[#e6981c] text-[#11151d]'
                                    : 'bg-[#222937] text-[#808ea3]'
                                }`}
                              >
                                {maxed ? 'MÁX' : `${cost} PM`}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[11px] text-[#9aa7bd] mb-1.5">
                              <span>{maxed && node.key === 'levelCap' ? 'Nivel 10 desbloqueado' : node.benefit(rank)}</span>
                              <span className="font-mono-num">{rank}/5</span>
                            </div>
                            <RankPips current={rank} max={5} accent={node.accent} />
                          </button>
                        );
                      })}
                    </div>

                    {/* Preview of Tier 5 & Tier 10 Specializations */}
                    <div className="mt-auto pt-2 border-t border-[#283142] text-[10px] text-[#97a5bc] space-y-1">
                      <div>
                        <span className="font-bold text-[#f5c451]">Nv. 5:</span>{' '}
                        {spec.tier5Specs[0].name} <span className="text-[#6d7a90]">o</span>{' '}
                        {spec.tier5Specs[1].name}
                      </div>
                      <div>
                        <span className="font-bold text-[#ff8b5c]">Nv. 10:</span>{' '}
                        {spec.tier10Specs[0].name} <span className="text-[#6d7a90]">o</span>{' '}
                        {spec.tier10Specs[1].name}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
