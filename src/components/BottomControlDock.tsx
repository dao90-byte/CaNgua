import React, { useMemo } from 'react';
import {
  ArrowLeftRight,
  Bomb,
  ChevronDown,
  ChevronUp,
  Dices,
  Hand,
  Minus,
  Plus,
  SkipForward,
  Sparkles,
  Zap,
} from 'lucide-react';
import { GLOBAL_RULES } from '../game/board';
import { analyzeDiceRoll, getLegalHorseMoves } from '../game/engine';
import type { DieValue, GameState } from '../game/types';
import { DieFaceSvg, HorsePawnSvg } from './TabletopIcons';

const FACES: DieValue[] = [1, 2, 3, 4, 5, 6];

interface BottomControlDockProps {
  state: GameState;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectDie: (slot: 1 | 2, value: DieValue) => void;
  onQuickRandomDice: () => void;
  onNudgeDie: (slot: 1 | 2, delta: 1 | -1) => void;
  onSelectHorse: (horseId: number) => void;
  onExecuteMove: (moveId: string) => void;
  onPassNoMoves: () => void;
}

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  state,
  collapsed,
  onToggleCollapse,
  onSelectDie,
  onQuickRandomDice,
  onNudgeDie,
  onSelectHorse,
  onExecuteMove,
  onPassNoMoves,
}) => {
  const activePlayer = state.players[state.currentPlayerIndex];
  const globalRuleInfo = GLOBAL_RULES[state.globalRule];

  const isPlacingMine =
    state.phase === 'minigame' &&
    state.activeMiniGame?.kind === 'place_mine' &&
    !state.activeMiniGame.done;

  const comboInfo = useMemo(() => {
    if (state.selectedDie1 === null || state.selectedDie2 === null) return null;
    return analyzeDiceRoll(
      state.selectedDie1,
      state.selectedDie2,
      state.consecutiveDoubles,
      state.globalRule
    );
  }, [state.selectedDie1, state.selectedDie2, state.consecutiveDoubles, state.globalRule]);

  const legalMoves = useMemo(() => getLegalHorseMoves(state), [state]);

  return (
    <div className="fixed bottom-2.5 sm:bottom-3.5 left-1/2 -translate-x-1/2 z-20 w-[min(780px,95vw)] flex flex-col items-center pointer-events-none">
      {/* Ultra-Minimal Collapse Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Mở thanh điều khiển' : 'Thu gọn thanh điều khiển'}
        className="pointer-events-auto mb-1 px-3 py-0.5 rounded-full cosmos-chip hover:border-[#7dd3fc]/50 text-[11px] font-semibold text-[#c5d4f5] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5 text-[#7dd3fc]" />
            <span>Mở xúc xắc · {activePlayer.name}</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5 text-[#7dd3fc]" />
            <span>Ẩn thanh (H)</span>
          </>
        )}
      </button>

      {/* Ultra-Minimalist Cosmic Floating Spatial Dock (Zero backdrop-filter) */}
      <section
        aria-label="Bảng điều khiển lượt chơi"
        className={`pointer-events-auto w-full rounded-2xl cosmos-panel transition-all duration-200 overflow-hidden ${
          collapsed
            ? 'max-h-0 opacity-0 border-0 pointer-events-none translate-y-4'
            : 'max-h-[340px] opacity-100 translate-y-0'
        }`}
      >
        <div className="px-3 py-2 sm:px-4 sm:py-2.5 space-y-2">
          {/* Row 1: Razor-Clean Turn & Rule Header */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <HorsePawnSvg color={activePlayer.color} size={24} active />
              <span className="font-display text-sm font-extrabold text-[#f1f5ff] truncate">
                {activePlayer.name}
              </span>
              <span className="text-[11px] font-mono-num text-[#8fa2cb] shrink-0">
                #{state.turnNumber}
              </span>
              {state.lastBanner && (
                <span className="hidden sm:inline text-[11px] text-[#a7b9df] truncate">
                  · {state.lastBanner.title}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] shrink-0">
              <span className="inline-flex items-center gap-1 font-semibold text-[#7dd3fc]">
                <Zap className="w-3 h-3" />
                {globalRuleInfo.title}
              </span>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span className="inline-flex items-center gap-1 font-mono-num text-[#9ab0db]">
                <ArrowLeftRight className="w-3 h-3" />
                {state.turnDirection === 1 ? 'Thuận' : 'Ngược'}
              </span>
            </div>
          </div>

          {/* Row 2: Mine Placement OR Sleek Horizontal 2-Dice Selector */}
          {isPlacingMine ? (
            <div className="rounded-xl bg-[#270d18] border border-rose-400/50 px-3.5 py-2.5 flex items-center justify-center gap-2 text-center">
              <Bomb className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold text-rose-100">
                Chạm trực tiếp ô phát sáng đỏ trên bàn 3D để gài mìn
              </span>
            </div>
          ) : (
            <div className="space-y-1.5">
              {!state.diceLockedForTurn ? (
                <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-1.5 items-center">
                  {/* Die 1 */}
                  <div className="rounded-xl bg-[#0b1128] border border-white/10 px-2 py-1">
                    <div className="flex items-center justify-between text-[10px] font-semibold mb-1 px-0.5">
                      <span className="text-[#9cb1de]">Viên 1</span>
                      <span className="font-mono-num text-[#f5d07a]">
                        {state.selectedDie1 ? `Mặt ${state.selectedDie1}` : '—'}
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {FACES.map((face) => (
                        <button
                          key={`d1-${face}`}
                          type="button"
                          onClick={() => onSelectDie(1, face)}
                          aria-label={`Viên xúc xắc 1 mặt ${face}`}
                          aria-pressed={state.selectedDie1 === face}
                          className={`die-face-btn min-h-[32px] sm:min-h-[34px] rounded-lg flex items-center justify-center cursor-pointer transition-all ${
                            state.selectedDie1 === face
                              ? 'bg-[#e8f4ff] ring-2 ring-[#38bdf8]'
                              : 'bg-[#e8edf7] hover:bg-white'
                          }`}
                        >
                          <DieFaceSvg value={face} size={24} selected={state.selectedDie1 === face} />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Die 2 */}
                  <div className="rounded-xl bg-[#0b1128] border border-white/10 px-2 py-1">
                    <div className="flex items-center justify-between text-[10px] font-semibold mb-1 px-0.5">
                      <span className="text-[#9cb1de]">Viên 2</span>
                      <span className="font-mono-num text-[#f5d07a]">
                        {state.selectedDie2 ? `Mặt ${state.selectedDie2}` : '—'}
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1">
                      {FACES.map((face) => (
                        <button
                          key={`d2-${face}`}
                          type="button"
                          onClick={() => onSelectDie(2, face)}
                          aria-label={`Viên xúc xắc 2 mặt ${face}`}
                          aria-pressed={state.selectedDie2 === face}
                          className={`die-face-btn min-h-[32px] sm:min-h-[34px] rounded-lg flex items-center justify-center cursor-pointer transition-all ${
                            state.selectedDie2 === face
                              ? 'bg-[#e8f4ff] ring-2 ring-[#38bdf8]'
                              : 'bg-[#e8edf7] hover:bg-white'
                          }`}
                        >
                          <DieFaceSvg value={face} size={24} selected={state.selectedDie2 === face} />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick Random */}
                  <button
                    type="button"
                    onClick={onQuickRandomDice}
                    className="min-h-[34px] md:h-full px-3 rounded-xl bg-[#131d3f] hover:bg-[#1b2956] border border-[#7dd3fc]/30 text-xs font-bold text-[#e2ecff] inline-flex md:flex-col items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Dices className="w-4 h-4 text-[#7dd3fc]" />
                    <span>Tung thử</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-xl bg-[#0d1633] border border-[#7dd3fc]/40 px-3 py-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#d4e4ff]">
                    Đã tách viên đầu — chạm ngựa 3D hoặc đích sáng cho viên còn lại
                  </span>
                  <div className="flex items-center gap-1.5">
                    {state.remainingDice.map((val, i) => (
                      <DieFaceSvg key={i} value={val} size={26} selected />
                    ))}
                  </div>
                </div>
              )}

              {/* Combo + Secret Nudge ±1 Slim Strip */}
              {comboInfo && !state.diceLockedForTurn && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0c132c] border border-white/10 px-2.5 py-1 text-[11px]">
                  <div className="flex items-center gap-1.5 font-semibold min-w-0">
                    <Sparkles className="w-3.5 h-3.5 text-[#f5d07a] shrink-0" />
                    <span
                      className={
                        comboInfo.isTripleDoubleBust
                          ? 'text-rose-300 truncate'
                          : comboInfo.headline
                            ? 'text-[#f5d07a] truncate'
                            : 'text-[#c9d7f5] truncate'
                      }
                    >
                      {comboInfo.headline ?? `Tổng ${comboInfo.sum} nút (${comboInfo.d1} + ${comboInfo.d2})`}
                    </span>
                  </div>

                  {activePlayer.nudgeTokens > 0 && !state.nudgeUsedThisTurn && (
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[#7dd3fc] font-semibold mr-0.5">
                        Bẻ ±1 ({activePlayer.nudgeTokens}):
                      </span>
                      <button
                        type="button"
                        disabled={state.selectedDie1 === 1}
                        onClick={() => onNudgeDie(1, -1)}
                        aria-label="Giảm viên 1 đi 1 nút"
                        className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#16224a] hover:bg-[#203066] disabled:opacity-35 text-[#eef4ff] font-bold cursor-pointer"
                      >
                        V1<Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={state.selectedDie1 === 6}
                        onClick={() => onNudgeDie(1, 1)}
                        aria-label="Tăng viên 1 lên 1 nút"
                        className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#16224a] hover:bg-[#203066] disabled:opacity-35 text-[#eef4ff] font-bold cursor-pointer"
                      >
                        V1<Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={state.selectedDie2 === 1}
                        onClick={() => onNudgeDie(2, -1)}
                        aria-label="Giảm viên 2 đi 1 nút"
                        className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#16224a] hover:bg-[#203066] disabled:opacity-35 text-[#eef4ff] font-bold cursor-pointer"
                      >
                        V2<Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={state.selectedDie2 === 6}
                        onClick={() => onNudgeDie(2, 1)}
                        aria-label="Tăng viên 2 lên 1 nút"
                        className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#16224a] hover:bg-[#203066] disabled:opacity-35 text-[#eef4ff] font-bold cursor-pointer"
                      >
                        V2<Plus className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Direct-Interaction Prompt + Ultra-Slim Single-Row Quick Moves */}
              {state.phase === 'choose_action' && (
                <div>
                  {legalMoves.length === 0 ? (
                    <button
                      type="button"
                      onClick={onPassNoMoves}
                      className="w-full min-h-[38px] rounded-xl bg-[#e9d29c] hover:bg-[#f4e0b2] text-[#080c1c] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <SkipForward className="w-4 h-4" />
                      Chưa có 1, 6 hoặc Đôi — Chuyển lượt
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                      <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#8fa4d1] shrink-0">
                        <Hand className="w-3.5 h-3.5 text-[#7dd3fc]" />
                        Chạm ngựa 3D hoặc chọn nhanh:
                      </span>
                      <div className="flex items-center gap-1.5 flex-nowrap">
                        {legalMoves.map((move) => {
                          const isKick = move.willKick.length > 0;
                          const isHome = move.toStatus === 'home';
                          return (
                            <button
                              key={move.id}
                              type="button"
                              onMouseEnter={() => onSelectHorse(move.horseId)}
                              onClick={() => onExecuteMove(move.id)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-full border text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                                isHome
                                  ? 'bg-[#2a200b] border-[#f5c96b] text-[#fef3c7] hover:bg-[#3a2d10]'
                                  : isKick
                                    ? 'bg-[#2d0c18] border-[#fb7185] text-[#ffe4e6] hover:bg-[#411223]'
                                    : 'bg-[#101a3a] border-[#7dd3fc]/35 text-[#e4eeff] hover:bg-[#192856]'
                              }`}
                            >
                              <span>{move.label}</span>
                              {move.badge && (
                                <span className="text-[10px] opacity-85">· {move.badge}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
