/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/Modals';
import { SkillTreeModal } from './components/SkillTreeModal';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import { TowerDefenseEngine } from './game/engine';
import { MAPS } from './game/maps';
import {
  TOWER_ORDER,
  computeProgressionAfterWaveClear,
  createDefaultProfile,
  isTowerUnlocked,
  loadProfileFromStorage,
  purchaseGlobalSkill,
  purchaseTowerSkill,
  saveProfileToStorage,
} from './game/rules';
import type {
  EndRunSnapshot,
  GameState,
  HudSnapshot,
  ProfileSaveData,
  SpecBranch,
  TowerSkillRanks,
  TowerType,
} from './game/types';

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

  const [skillTreeOpen, setSkillTreeOpen] = useState(false);
  const skillTreeOpenRef = useRef(false);
  skillTreeOpenRef.current = skillTreeOpen;
  const pausedBySkillTreeRef = useRef(false);

  const [selectedMapId, setSelectedMapId] = useState<string>(MAPS[0].id);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const hudRef = useRef<HudSnapshot | null>(null);
  hudRef.current = hud;
  const [endSummary, setEndSummary] = useState<EndRunSnapshot | null>(null);

  const persistProfile = useCallback((next: ProfileSaveData) => {
    profileRef.current = next;
    setProfile(next);
    saveProfileToStorage(next);
    engineRef.current?.syncProfileMeta(
      next.unlockedLevelIndex,
      next.skillTree,
      next.masteryPoints
    );
  }, []);

  const transitionGameState = useCallback((next: GameState) => {
    gameStateRef.current = next;
    document.body.dataset.state = next;
    setGameState(next);
  }, []);

  const handleOpenSkillTree = useCallback(() => {
    if (gameStateRef.current === 'playing') {
      pausedBySkillTreeRef.current = true;
      engineRef.current?.setGameState('paused');
    } else {
      pausedBySkillTreeRef.current = false;
    }
    setSkillTreeOpen(true);
  }, []);

  const handleCloseSkillTree = useCallback(() => {
    setSkillTreeOpen(false);
    if (pausedBySkillTreeRef.current && gameStateRef.current === 'playing') {
      pausedBySkillTreeRef.current = false;
      engineRef.current?.setGameState('playing');
    }
  }, []);

  const handleBuyGlobalSkill = useCallback(
    (skill: 'startingGoldRank' | 'bountyRank') => {
      const next = purchaseGlobalSkill(profileRef.current, skill);
      if (!next) return;
      soundEngine.playUpgrade();
      persistProfile(next);
    },
    [persistProfile]
  );

  const handleBuyTowerSkill = useCallback(
    (towerType: TowerType, skill: keyof TowerSkillRanks) => {
      const next = purchaseTowerSkill(profileRef.current, towerType, skill);
      if (!next) return;
      soundEngine.playUpgrade();
      persistProfile(next);
    },
    [persistProfile]
  );

  const handleStartNew = useCallback(
    (mapId: string) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setSkillTreeOpen(false);
      pausedBySkillTreeRef.current = false;
      setSelectedMapId(mapId);
      setEndSummary(null);
      engine.syncProfileMeta(
        profileRef.current.unlockedLevelIndex,
        profileRef.current.skillTree,
        profileRef.current.masteryPoints
      );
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
    setSkillTreeOpen(false);
    pausedBySkillTreeRef.current = false;
    setSelectedMapId(saved.mapId);
    setEndSummary(null);
    engine.syncProfileMeta(
      profileRef.current.unlockedLevelIndex,
      profileRef.current.skillTree,
      profileRef.current.masteryPoints
    );
    transitionGameState('playing');
    engine.restoreSavedRun(saved);
  }, [transitionGameState]);

  const handlePauseToggle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (gameStateRef.current === 'playing') {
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
      engine.setGameState('title', selectedMapId);
    }
    setSkillTreeOpen(false);
    setEndSummary(null);
    transitionGameState('title');
  }, [persistProfile, selectedMapId, transitionGameState]);

  const handleReturnTitleAfterGameOver = useCallback(() => {
    const engine = engineRef.current;
    if (engine) {
      engine.setGameState('title', selectedMapId);
    }
    setSkillTreeOpen(false);
    setEndSummary(null);
    transitionGameState('title');
  }, [selectedMapId, transitionGameState]);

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
        const { updatedProfile, newlyUnlockedMapIndex, masteryReward } =
          computeProgressionAfterWaveClear(profileRef.current, mapId, mapIndex, clearedWave);
        const withRun: ProfileSaveData = {
          ...updatedProfile,
          activeRun: runState,
        };
        persistProfile(withRun);
        return { newlyUnlockedMapIndex, masteryReward };
      },
      onKillsDelta: (delta) => {
        profileRef.current = {
          ...profileRef.current,
          totalKills: profileRef.current.totalKills + delta,
        };
      },
      onMasteryDelta: (delta) => {
        const next: ProfileSaveData = {
          ...profileRef.current,
          masteryPoints: profileRef.current.masteryPoints + delta,
        };
        profileRef.current = next;
        setProfile(next);
        saveProfileToStorage(next);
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
    engine.syncProfileMeta(
      profileRef.current.unlockedLevelIndex,
      profileRef.current.skillTree,
      profileRef.current.masteryPoints
    );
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

  // Live-preview the selected fortress biome & faction horde in the title screen background
  useEffect(() => {
    if (gameState === 'title') {
      engineRef.current?.previewThemeMap(selectedMapId);
    }
  }, [gameState, selectedMapId]);

  // Unified keyboard listener (Title Enter/Space, Playing 1-5/Q/Space/Esc/P/M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();

      if (skillTreeOpenRef.current) {
        if (e.key === 'Escape') {
          e.preventDefault();
          handleCloseSkillTree();
        }
        return;
      }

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
        if (isTowerUnlocked(type, profileRef.current.unlockedLevelIndex)) {
          engineRef.current?.selectBuildType(type);
        }
        return;
      }

      if (key === 'q') {
        engineRef.current?.toggleVolleyAim();
        return;
      }

      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') {
        e.preventDefault();
        engineRef.current?.zoomIn();
        return;
      }

      if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        engineRef.current?.zoomOut();
        return;
      }

      if (e.key === '0' || e.key === 'Home') {
        e.preventDefault();
        engineRef.current?.resetCameraView();
        return;
      }

      if (
        key === 'w' ||
        key === 'a' ||
        key === 's' ||
        key === 'd' ||
        key === 'arrowup' ||
        key === 'arrowdown' ||
        key === 'arrowleft' ||
        key === 'arrowright'
      ) {
        engineRef.current?.setPanKey(key, true);
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        engineRef.current?.callNextWaveEarly();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.setPanKey(e.key, false);
    };

    const onWindowBlur = () => {
      engineRef.current?.clearPanKeys();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [handleCloseSkillTree, handlePauseToggle, handleStartNew, handleToggleMute, selectedMapId]);

  // Unified desktop & mobile canvas camera gestures (mouse wheel zoom, 1-finger drag pan, 2-finger pinch zoom)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    interface TrackedPointer {
      x: number;
      y: number;
      startX: number;
      startY: number;
      button: number;
    }

    const activePointers = new Map<number, TrackedPointer>();
    let gestureMode: 'idle' | 'tap' | 'pan' | 'pinch' | 'pinch_cooldown' = 'idle';
    let lastPinchDist = 0;
    let lastPinchMidX = 0;
    let lastPinchMidY = 0;

    const getPinchMetrics = () => {
      const pts = Array.from(activePointers.values());
      const a = pts[0];
      const b = pts[1];
      return {
        dist: Math.hypot(b.x - a.x, b.y - a.y),
        midX: (a.x + b.x) * 0.5,
        midY: (a.y + b.y) * 0.5,
      };
    };

    const onWheel = (e: WheelEvent) => {
      if (gameStateRef.current !== 'playing' && gameStateRef.current !== 'paused') return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      engineRef.current?.zoomByFactor(factor, e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (gameStateRef.current !== 'playing') return;
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;

      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures on synthetic events
      }

      activePointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        button: e.button,
      });

      if (activePointers.size === 1) {
        gestureMode = e.button === 1 ? 'pan' : 'tap';
      } else if (activePointers.size === 2) {
        gestureMode = 'pinch';
        const metrics = getPinchMetrics();
        lastPinchDist = Math.max(12, metrics.dist);
        lastPinchMidX = metrics.midX;
        lastPinchMidY = metrics.midY;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const tracked = activePointers.get(e.pointerId);
      if (!tracked) {
        if (e.pointerType === 'mouse') {
          engineRef.current?.handlePointerMove(e.clientX, e.clientY);
        }
        return;
      }

      const prevX = tracked.x;
      const prevY = tracked.y;
      tracked.x = e.clientX;
      tracked.y = e.clientY;

      if (activePointers.size === 2 && gestureMode === 'pinch') {
        const metrics = getPinchMetrics();
        const midDx = metrics.midX - lastPinchMidX;
        const midDy = metrics.midY - lastPinchMidY;
        if (Math.abs(midDx) > 0.2 || Math.abs(midDy) > 0.2) {
          engineRef.current?.panByScreenDelta(midDx, midDy);
        }
        if (metrics.dist > 12 && lastPinchDist > 12) {
          const ratio = metrics.dist / lastPinchDist;
          if (Math.abs(ratio - 1) > 0.005) {
            engineRef.current?.zoomByFactor(ratio, metrics.midX, metrics.midY);
          }
        }
        lastPinchDist = Math.max(12, metrics.dist);
        lastPinchMidX = metrics.midX;
        lastPinchMidY = metrics.midY;
        return;
      }

      if (activePointers.size === 1) {
        const totalMove = Math.hypot(tracked.x - tracked.startX, tracked.y - tracked.startY);
        const dragThreshold = e.pointerType === 'touch' ? 12 : 8;
        if (gestureMode === 'tap' && totalMove >= dragThreshold) {
          gestureMode = 'pan';
        }
        if (gestureMode === 'pan') {
          engineRef.current?.panByScreenDelta(tracked.x - prevX, tracked.y - prevY);
        } else if (e.pointerType === 'mouse') {
          engineRef.current?.handlePointerMove(e.clientX, e.clientY);
        }
      }
    };

    const onPointerUpOrCancel = (e: PointerEvent) => {
      const tracked = activePointers.get(e.pointerId);
      if (!tracked) return;
      activePointers.delete(e.pointerId);

      if (e.type === 'pointerup' && gestureMode === 'tap' && activePointers.size === 0) {
        engineRef.current?.handleCanvasClick(e.clientX, e.clientY);
      }

      if (activePointers.size === 0) {
        gestureMode = 'idle';
      } else if (activePointers.size === 1 && gestureMode === 'pinch') {
        gestureMode = 'pinch_cooldown';
      }
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUpOrCancel);
    canvas.addEventListener('pointercancel', onPointerUpOrCancel);
    return () => {
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUpOrCancel);
      canvas.removeEventListener('pointercancel', onPointerUpOrCancel);
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#12161d]">
      {/* Isolated Canvas Container */}
      <div className="fixed inset-0">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="block w-full h-full cursor-crosshair touch-none"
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
          onOpenSkillTree={handleOpenSkillTree}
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
          onOpenSkillTree={handleOpenSkillTree}
          onPause={handlePauseToggle}
          onZoomIn={() => engineRef.current?.zoomIn()}
          onZoomOut={() => engineRef.current?.zoomOut()}
          onZoomReset={() => engineRef.current?.resetCameraView()}
          onUpgradeTower={(branch?: SpecBranch) => engineRef.current?.upgradeSelectedTower(branch)}
          onSellTower={() => engineRef.current?.sellSelectedTower()}
          onCyclePriority={() => engineRef.current?.cycleSelectedTowerPriority()}
          onCloseTowerInspector={() => engineRef.current?.cancelSelection()}
          onJumpToUnlockedLevel={handleJumpToUnlockedLevel}
          onDismissUnlockBanner={() => engineRef.current?.dismissUnlockBanner()}
        />
      )}

      {gameState === 'paused' && hud && !skillTreeOpen && (
        <PauseModal
          mapName={hud.mapName}
          wave={hud.wave}
          onResume={handlePauseToggle}
          onRestart={() => handleStartNew(hud.mapId)}
          onSaveAndQuit={handleSaveAndQuit}
        />
      )}

      {gameState === 'gameover' && endSummary && !skillTreeOpen && (
        <GameOverModal
          summary={endSummary}
          onRetry={() => handleStartNew(endSummary.mapId)}
          onOpenSkillTree={handleOpenSkillTree}
          onReturnTitle={handleReturnTitleAfterGameOver}
        />
      )}

      {skillTreeOpen && (
        <SkillTreeModal
          profile={profile}
          onBuyGlobal={handleBuyGlobalSkill}
          onBuyTowerSkill={handleBuyTowerSkill}
          onClose={handleCloseSkillTree}
        />
      )}
    </div>
  );
}
