/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import { TowerDefenseEngine } from './game/engine';
import { MAPS } from './game/maps';
import {
  TOWER_ORDER,
  computeProgressionAfterWaveClear,
  createDefaultProfile,
  loadProfileFromStorage,
  saveProfileToStorage,
} from './game/rules';
import type { EndRunSnapshot, GameState, HudSnapshot, ProfileSaveData, TowerType } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<TowerDefenseEngine | null>(null);

  const [profile, setProfile] = useState<ProfileSaveData>(() => {
    const loaded = loadProfileFromStorage();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });
  const profileRef = useRef<ProfileSaveData>(profile);
  profileRef.current = profile;

  const [gameState, setGameState] = useState<GameState>('title');
  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;

  const [selectedMapId, setSelectedMapId] = useState<string>(MAPS[0].id);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const hudRef = useRef<HudSnapshot | null>(null);
  hudRef.current = hud;
  const [endSummary, setEndSummary] = useState<EndRunSnapshot | null>(null);

  const persistProfile = useCallback((next: ProfileSaveData) => {
    profileRef.current = next;
    setProfile(next);
    saveProfileToStorage(next);
  }, []);

  const transitionGameState = useCallback((next: GameState) => {
    gameStateRef.current = next;
    document.body.dataset.state = next;
    setGameState(next);
  }, []);

  const handleStartNew = useCallback(
    (mapId: string) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setSelectedMapId(mapId);
      setEndSummary(null);
      transitionGameState('playing');
      engine.startNewGame(mapId);
    },
    [transitionGameState]
  );

  const handleContinueRun = useCallback(() => {
    const engine = engineRef.current;
    const saved = profileRef.current.activeRun;
    if (!engine || !saved) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setSelectedMapId(saved.mapId);
    setEndSummary(null);
    transitionGameState('playing');
    engine.restoreSavedRun(saved);
  }, [transitionGameState]);

  const handlePauseToggle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (gameStateRef.current === 'playing') {
      // Auto-save snapshot locally on pause
      const runState = engine.exportCurrentRunState();
      persistProfile({ ...profileRef.current, activeRun: runState });
      engine.setGameState('paused');
      transitionGameState('paused');
    } else if (gameStateRef.current === 'paused') {
      engine.setGameState('playing');
      transitionGameState('playing');
    }
  }, [persistProfile, transitionGameState]);

  const handleSaveAndQuit = useCallback(() => {
    const engine = engineRef.current;
    if (engine) {
      const runState = engine.exportCurrentRunState();
      persistProfile({ ...profileRef.current, activeRun: runState });
      engine.setGameState('title');
    }
    setEndSummary(null);
    transitionGameState('title');
  }, [persistProfile, transitionGameState]);

  const handleReturnTitleAfterGameOver = useCallback(() => {
    const engine = engineRef.current;
    if (engine) {
      engine.setGameState('title');
    }
    setEndSummary(null);
    transitionGameState('title');
  }, [transitionGameState]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !profileRef.current.muted;
    soundEngine.setMuted(nextMuted);
    persistProfile({ ...profileRef.current, muted: nextMuted });
  }, [persistProfile]);

  const handleResetProgress = useCallback(() => {
    const fresh = createDefaultProfile();
    soundEngine.setMuted(false);
    persistProfile(fresh);
    setSelectedMapId(MAPS[0].id);
  }, [persistProfile]);

  const handleJumpToUnlockedLevel = useCallback(
    (mapIndex: number) => {
      const targetMap = MAPS[mapIndex];
      if (!targetMap) return;
      handleStartNew(targetMap.id);
    },
    [handleStartNew]
  );

  // Mount isolated Canvas2D engine once so HUD state updates never recreate the loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new TowerDefenseEngine(canvas, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onWaveCleared: (mapId, mapIndex, clearedWave, runState) => {
        const { updatedProfile, newlyUnlockedMapIndex } = computeProgressionAfterWaveClear(
          profileRef.current,
          mapId,
          mapIndex,
          clearedWave
        );
        const withRun: ProfileSaveData = {
          ...updatedProfile,
          activeRun: runState,
        };
        persistProfile(withRun);
        return { newlyUnlockedMapIndex };
      },
      onKillsDelta: (delta) => {
        profileRef.current = {
          ...profileRef.current,
          totalKills: profileRef.current.totalKills + delta,
        };
      },
      onGameOver: (snapshot) => {
        const prevBest = profileRef.current.bestWaveByMap[snapshot.mapId] ?? 0;
        const bestWave = Math.max(prevBest, snapshot.waveReached);
        const nextProfile: ProfileSaveData = {
          ...profileRef.current,
          bestWaveByMap: {
            ...profileRef.current.bestWaveByMap,
            [snapshot.mapId]: bestWave,
          },
          activeRun: null,
        };
        persistProfile(nextProfile);
        setEndSummary({ ...snapshot, bestWave });
        transitionGameState('gameover');
      },
    });

    engineRef.current = engine;
    engine.startLoop();

    const resizeObserver = new ResizeObserver(() => {
      engine.resize();
    });
    resizeObserver.observe(canvas);

    // Support ?autostart=1 to jump directly into active gameplay
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      document.body.dataset.state = 'playing';
      gameStateRef.current = 'playing';
      setGameState('playing');
      engine.startNewGame(MAPS[0].id);
    } else {
      document.body.dataset.state = 'title';
    }

    return () => {
      resizeObserver.disconnect();
      engine.destroy();
      engineRef.current = null;
    };
  }, [persistProfile, transitionGameState]);

  // Unified keyboard listener (Title Enter/Space, Playing 1-5/Q/Space/Esc/P/M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();

      if (key === 'm') {
        handleToggleMute();
        return;
      }

      if (gameStateRef.current === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartNew(selectedMapId);
        }
        return;
      }

      if (gameStateRef.current === 'gameover') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartNew(selectedMapId);
        }
        return;
      }

      if (e.key === 'Escape' || key === 'p') {
        e.preventDefault();
        const curHud = hudRef.current;
        if (
          gameStateRef.current === 'playing' &&
          (curHud?.selectedBuildType || curHud?.volleyAiming || curHud?.selectedTower)
        ) {
          engineRef.current?.cancelSelection();
          return;
        }
        handlePauseToggle();
        return;
      }

      if (gameStateRef.current !== 'playing') return;

      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= TOWER_ORDER.length) {
        const type: TowerType = TOWER_ORDER[num - 1];
        engineRef.current?.selectBuildType(type);
        return;
      }

      if (key === 'q') {
        engineRef.current?.toggleVolleyAim();
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        engineRef.current?.callNextWaveEarly();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePauseToggle, handleStartNew, handleToggleMute, selectedMapId]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#12161d]">
      {/* Isolated Canvas Container */}
      <div className="fixed inset-0">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="block w-full h-full cursor-crosshair"
          onPointerMove={(e) => engineRef.current?.handlePointerMove(e.clientX, e.clientY)}
          onClick={(e) => engineRef.current?.handleCanvasClick(e.clientX, e.clientY)}
          onContextMenu={(e) => {
            e.preventDefault();
            engineRef.current?.cancelSelection();
          }}
        />
      </div>

      {gameState === 'title' && (
        <TitleScreen
          profile={profile}
          selectedMapId={selectedMapId}
          onSelectMap={setSelectedMapId}
          onStartNew={handleStartNew}
          onContinueRun={handleContinueRun}
          onToggleMute={handleToggleMute}
          onResetProgress={handleResetProgress}
        />
      )}

      {(gameState === 'playing' || gameState === 'paused') && hud && (
        <GameHud
          hud={hud}
          muted={profile.muted}
          onSelectBuild={(t) => engineRef.current?.selectBuildType(t)}
          onToggleVolley={() => engineRef.current?.toggleVolleyAim()}
          onCallWave={() => engineRef.current?.callNextWaveEarly()}
          onToggleSpeed={() => engineRef.current?.toggleSpeed()}
          onToggleMute={handleToggleMute}
          onPause={handlePauseToggle}
          onUpgradeTower={() => engineRef.current?.upgradeSelectedTower()}
          onSellTower={() => engineRef.current?.sellSelectedTower()}
          onCyclePriority={() => engineRef.current?.cycleSelectedTowerPriority()}
          onCloseTowerInspector={() => engineRef.current?.cancelSelection()}
          onJumpToUnlockedLevel={handleJumpToUnlockedLevel}
          onDismissUnlockBanner={() => engineRef.current?.dismissUnlockBanner()}
        />
      )}

      {gameState === 'paused' && hud && (
        <PauseModal
          mapName={hud.mapName}
          wave={hud.wave}
          onResume={handlePauseToggle}
          onRestart={() => handleStartNew(hud.mapId)}
          onSaveAndQuit={handleSaveAndQuit}
        />
      )}

      {gameState === 'gameover' && endSummary && (
        <GameOverModal
          summary={endSummary}
          onRetry={() => handleStartNew(endSummary.mapId)}
          onReturnTitle={handleReturnTitleAfterGameOver}
        />
      )}
    </div>
  );
}
