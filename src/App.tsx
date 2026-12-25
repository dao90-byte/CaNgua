import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Camera,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Board3DCanvas } from './components/Board3DCanvas';
import { BottomControlDock } from './components/BottomControlDock';
import { MiniGameModal } from './components/MiniGameModal';
import { PauseModal, RulesModal, VictoryModal } from './components/Overlays';
import { HorsePawnSvg } from './components/TabletopIcons';
import { TitleScreen } from './components/TitleScreen';
import {
  applyNudgeToken,
  closeCompletedMiniGame,
  createInitialGame,
  executeHorseMove,
  passTurnWhenNoMoves,
  pickTaiXiuChoice,
  placeMineOnTrack,
  resolveTaiXiuHorseRoll,
  resolveTwistHorseCard,
  selectDuelTarget,
  selectHorseFocus,
  selectPhysicalDie,
  submitDuelHorseRoll,
} from './game/engine';
import { sound } from './game/sound';
import type { DieValue, GameConfig, GameState, TaiXiuChoice } from './game/types';
import { CAMERA_PRESETS, type CameraPresetId } from './game3d/coords';

const STORAGE_KEY = 'co_ca_ngua_lat_keo_v1';

const DEFAULT_CONFIG: GameConfig = {
  playerNames: ['Ngựa Đỏ', 'Ngựa Xanh'],
  horsesPerPlayer: 3,
};

function loadSavedConfig(): GameConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<GameConfig>;
    if (Array.isArray(parsed.playerNames) && parsed.playerNames.length >= 2) {
      const h = parsed.horsesPerPlayer;
      return {
        playerNames: parsed.playerNames.slice(0, 4).map((n) => String(n)),
        horsesPerPlayer: h === 2 || h === 3 || h === 4 ? h : 3,
      };
    }
  } catch {
    // ignore storage failures
  }
  return DEFAULT_CONFIG;
}

const CAMERA_ORDER: CameraPresetId[] = ['hero', 'top', 'cinema'];

export default function App() {
  const [lastConfig, setLastConfig] = useState<GameConfig>(() => loadSavedConfig());
  const [state, setState] = useState<GameState>(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const cfg = loadSavedConfig();
    if (autostart) {
      return createInitialGame(cfg, true);
    }
    return createInitialGame(
      { playerNames: ['Ngựa Đỏ', 'Ngựa Vàng', 'Ngựa Xanh', 'Ngựa Tím'], horsesPerPlayer: 3 },
      false
    );
  });

  const [showRules, setShowRules] = useState(false);
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [shakeNonce, setShakeNonce] = useState(0);

  useEffect(() => {
    document.body.dataset.state = state.screen;
  }, [state.screen]);

  const triggerShake = useCallback(() => {
    setShakeNonce((n) => n + 1);
  }, []);

  const handleStartGame = useCallback((config: GameConfig) => {
    setLastConfig(config);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    sound.playTwistFanfare();
    setState(createInitialGame(config, true));
    setCameraPreset('hero');
    setDockCollapsed(false);
    setShowRules(false);
  }, []);

  const handleRestartSameMatch = useCallback(() => {
    sound.playTwistFanfare();
    setState(createInitialGame(lastConfig, true));
    setDockCollapsed(false);
    setShowRules(false);
  }, [lastConfig]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sound.muted = next;
      return next;
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    setState((prev) => {
      if (prev.screen === 'playing') return { ...prev, screen: 'paused' };
      if (prev.screen === 'paused') return { ...prev, screen: 'playing' };
      return prev;
    });
  }, []);

  const handleCycleCamera = useCallback(() => {
    setCameraPreset((prev) => {
      const idx = CAMERA_ORDER.indexOf(prev);
      return CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (showRules) {
          setShowRules(false);
          return;
        }
        if (state.screen === 'playing' || state.screen === 'paused') {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }

      if (isInput) return;

      if (state.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        const startBtn = document.querySelector<HTMLButtonElement>('[data-start="true"]');
        startBtn?.click();
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        if (state.screen === 'playing') {
          e.preventDefault();
          setDockCollapsed((c) => !c);
        }
      } else if (e.key === 'c' || e.key === 'C') {
        if (state.screen === 'playing') {
          e.preventDefault();
          handleCycleCamera();
        }
      } else if (e.key === 'p' || e.key === 'P') {
        if (state.screen === 'playing' || state.screen === 'paused') {
          e.preventDefault();
          handleTogglePause();
        }
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleMute();
      } else if ((e.key === 'r' || e.key === 'R') && state.screen === 'playing') {
        e.preventDefault();
        handleRestartSameMatch();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    state.screen,
    showRules,
    handleTogglePause,
    handleToggleMute,
    handleRestartSameMatch,
    handleCycleCamera,
  ]);

  // --- Gameplay Handlers ---
  const handleSelectDie = (slot: 1 | 2, val: DieValue) => {
    sound.playDiceTap(val);
    setState((prev) => {
      const next = selectPhysicalDie(prev, slot, val);
      if (next.lastBanner?.tone === 'bad') {
        sound.playPenalty();
        triggerShake();
      } else if (next.lastBanner?.tone === 'twist') {
        sound.playTwistFanfare();
      }
      return next;
    });
  };

  const handleQuickRandomDice = () => {
    const d1 = (Math.floor(Math.random() * 6) + 1) as DieValue;
    const d2 = (Math.floor(Math.random() * 6) + 1) as DieValue;
    sound.playDiceTap(d1);
    setState((prev) => {
      const s1 = selectPhysicalDie(prev, 1, d1);
      const s2 = selectPhysicalDie(s1, 2, d2);
      if (s2.lastBanner?.tone === 'bad') {
        sound.playPenalty();
        triggerShake();
      } else if (s2.lastBanner?.tone === 'twist') {
        sound.playTwistFanfare();
      }
      return s2;
    });
  };

  const handleNudgeDie = (slot: 1 | 2, delta: 1 | -1) => {
    sound.playCoinGain();
    setState((prev) => applyNudgeToken(prev, slot, delta));
  };

  const handleSelectHorse = (horseId: number) => {
    setState((prev) => selectHorseFocus(prev, horseId));
  };

  const handleExecuteMove = (moveId: string) => {
    sound.playPawnMove();
    setState((prev) => {
      const next = executeHorseMove(prev, moveId);
      if (next.screen === 'gameover') {
        sound.playVictory();
        triggerShake();
      } else if (next.lastBanner?.tone === 'bad') {
        sound.playBoom();
        triggerShake();
      } else if (next.lastBanner?.tone === 'twist') {
        sound.playTwistFanfare();
        triggerShake();
      } else if (next.lastBanner?.tone === 'good') {
        sound.playCoinGain();
      }
      return next;
    });
  };

  const handlePassNoMoves = () => {
    sound.playDiceTap(2);
    setState((prev) => passTurnWhenNoMoves(prev));
  };

  const handlePlaceMine = (trackIndex: number) => {
    sound.playBoom();
    triggerShake();
    setState((prev) => placeMineOnTrack(prev, trackIndex));
  };

  const handleTaiXiuChoice = (choice: TaiXiuChoice) => {
    sound.playDiceTap(3);
    setState((prev) => pickTaiXiuChoice(prev, choice));
  };

  const handleTaiXiuRoll = (d1: DieValue, d2: DieValue) => {
    setState((prev) => {
      const next = resolveTaiXiuHorseRoll(prev, d1, d2);
      if (next.lastBanner?.tone === 'good') sound.playCoinGain();
      else {
        sound.playPenalty();
        triggerShake();
      }
      return next;
    });
  };

  const handleDuelSelectTarget = (targetPlayerId: number) => {
    sound.playDiceTap(4);
    setState((prev) => selectDuelTarget(prev, targetPlayerId));
  };

  const handleDuelRoll = (
    who: 'challenger' | 'opponent',
    d1: DieValue,
    d2: DieValue
  ) => {
    setState((prev) => {
      const next = submitDuelHorseRoll(prev, who, d1, d2);
      if (next.activeMiniGame?.done) {
        sound.playTwistFanfare();
        triggerShake();
      }
      return next;
    });
  };

  const handleTwistResolve = (diceRoll?: [DieValue, DieValue]) => {
    sound.playTwistFanfare();
    triggerShake();
    setState((prev) => {
      const next = resolveTwistHorseCard(prev, diceRoll);
      if (next.screen === 'gameover') sound.playVictory();
      return next;
    });
  };

  const handleCloseMiniGame = () => {
    sound.playDiceTap(2);
    setState((prev) => {
      const next = closeCompletedMiniGame(prev);
      if (next.screen === 'gameover') sound.playVictory();
      return next;
    });
  };

  const activePlayer = state.players[state.currentPlayerIndex];

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#040712] text-[#f1f5ff]">
      {/* Persistent Full-Viewport Cosmic 3D WebGL Arena + 3D-Projected Spatial Action Pills */}
      <Board3DCanvas
        state={state}
        cameraPreset={cameraPreset}
        shakeNonce={shakeNonce}
        onSelectHorse={handleSelectHorse}
        onExecuteMove={handleExecuteMove}
        onPlaceMine={handlePlaceMine}
      />

      {/* Minimalist Cosmic Title Screen Layered Over Live Orbiting 3D Board */}
      {state.screen === 'title' && (
        <TitleScreen
          onStart={handleStartGame}
          onOpenRules={() => setShowRules(true)}
        />
      )}

      {/* Ultra-Minimalist Floating Spatial HUD */}
      {state.screen !== 'title' && (
        <>
          <header className="fixed top-2.5 sm:top-3 left-1/2 -translate-x-1/2 z-20 w-[min(1180px,96vw)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pointer-events-none">
            {/* Feather-Light Cosmic Team Pills */}
            <div className="pointer-events-auto flex-1 grid grid-cols-2 sm:flex sm:items-center gap-1.5 min-w-0">
              {state.players.map((p) => {
                const isTurn = p.id === activePlayer.id;
                const homeCnt = p.horses.filter((h) => h.status === 'home').length;

                return (
                  <div
                    key={p.id}
                    className={`flex-1 min-w-0 rounded-full px-3 py-1.5 border transition-colors flex items-center justify-between gap-2 ${
                      isTurn
                        ? 'bg-[#0e1736]/95 border-[#7dd3fc]/80 shadow-lg'
                        : 'cosmos-chip opacity-85'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <HorsePawnSvg color={p.color} size={22} active={isTurn} />
                      <span className="font-bold text-xs sm:text-sm text-[#f1f5ff] truncate">
                        {p.name}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs sm:text-sm font-extrabold text-[#f5d07a] shrink-0">
                      {homeCnt}/{state.horsesPerPlayer}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Minimal Camera Preset Switcher + Utility Icons */}
            <div className="pointer-events-auto flex items-center justify-end gap-1.5 shrink-0">
              <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded-full cosmos-chip">
                {CAMERA_ORDER.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCameraPreset(id)}
                    aria-pressed={cameraPreset === id}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      cameraPreset === id
                        ? 'bg-[#e9d29c] text-[#080c1c]'
                        : 'text-[#b7c7eb] hover:bg-[#162248]'
                    }`}
                  >
                    {CAMERA_PRESETS[id].label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCycleCamera}
                aria-label="Đổi góc camera 3D"
                title="Đổi góc camera (C)"
                className="md:hidden w-8 h-8 rounded-full cosmos-chip hover:border-[#7dd3fc]/60 flex items-center justify-center text-[#d6e3ff] cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setShowRules(true);
                }}
                aria-label="Luật chơi nhanh"
                title="Luật chơi 15 giây"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full cosmos-chip hover:border-[#7dd3fc]/60 flex items-center justify-center text-[#d6e3ff] cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleToggleMute();
                }}
                aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                title="Âm thanh (M)"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full cosmos-chip hover:border-[#7dd3fc]/60 flex items-center justify-center text-[#d6e3ff] cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleTogglePause();
                }}
                aria-label="Tạm dừng"
                title="Tạm dừng (P)"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full cosmos-chip hover:border-[#7dd3fc]/60 flex items-center justify-center text-[#d6e3ff] cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleRestartSameMatch();
                }}
                aria-label="Chơi lại ván mới"
                title="Chơi lại (R)"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full cosmos-chip hover:border-[#7dd3fc]/60 flex items-center justify-center text-[#d6e3ff] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </header>

          {state.screen === 'playing' && (
            <BottomControlDock
              state={state}
              collapsed={dockCollapsed}
              onToggleCollapse={() => setDockCollapsed((c) => !c)}
              onSelectDie={handleSelectDie}
              onQuickRandomDice={handleQuickRandomDice}
              onNudgeDie={handleNudgeDie}
              onSelectHorse={handleSelectHorse}
              onExecuteMove={handleExecuteMove}
              onPassNoMoves={handlePassNoMoves}
            />
          )}
        </>
      )}

      {/* Active Mini-Game Modal */}
      {state.screen === 'playing' &&
        state.phase === 'minigame' &&
        state.activeMiniGame &&
        state.activeMiniGame.kind !== 'place_mine' && (
          <MiniGameModal
            miniGame={state.activeMiniGame}
            currentPlayer={activePlayer}
            players={state.players}
            onTaiXiuChoice={handleTaiXiuChoice}
            onTaiXiuRoll={handleTaiXiuRoll}
            onDuelSelectTarget={handleDuelSelectTarget}
            onDuelRoll={handleDuelRoll}
            onTwistResolve={handleTwistResolve}
            onClose={handleCloseMiniGame}
            onDiceTapSound={(v) => sound.playDiceTap(v)}
          />
        )}

      {state.screen === 'paused' && (
        <PauseModal
          state={state}
          onResume={handleTogglePause}
          onOpenRules={() => setShowRules(true)}
          onRestart={handleRestartSameMatch}
          onBackToTitle={() => {
            setState(
              createInitialGame(
                { playerNames: ['Ngựa Đỏ', 'Ngựa Vàng', 'Ngựa Xanh', 'Ngựa Tím'], horsesPerPlayer: 3 },
                false
              )
            );
          }}
        />
      )}

      {state.screen === 'gameover' && (
        <VictoryModal
          state={state}
          onPlayAgain={handleRestartSameMatch}
          onBackToTitle={() => {
            setState(
              createInitialGame(
                { playerNames: ['Ngựa Đỏ', 'Ngựa Vàng', 'Ngựa Xanh', 'Ngựa Tím'], horsesPerPlayer: 3 },
                false
              )
            );
          }}
        />
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}
