import React, { useMemo } from 'react';
import {
  ArrowLeftRight,
  Bomb,
  Minus,
  Plus,
  SkipForward,
  Sparkles,
  Zap,
} from 'lucide-react';
import { GLOBAL_RULES } from '../game/board';
import { analyzeDiceRoll, getLegalHorseMoves } from '../game/engine';
import type { DieValue, GameState } from '../game/types';
import { DicePad } from './DicePad';
import { DieFaceSvg, HorsePawnSvg } from './TabletopIcons';

interface ControlDockProps {
  state: GameState;
  onSelectDie: (slot: 1 | 2, value: DieValue) => void;
  onQuickRandomDice: () => void;
  onNudgeDie: (slot: 1 | 2, delta: 1 | -1) => void;
  onSelectHorse: (horseId: number) => void;
  onExecuteMove: (moveId: string) => void;
  onPassNoMoves: () => void;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  state,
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
    <aside className="walnut-panel rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 h-full overflow-y-auto">
      {/* 1. Active Global Track Rule Strip */}
      <div className="rounded-xl bg-[#0e2d22] border border-[#c8a055]/35 px-3 py-2 flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <Zap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-snug">
            <div className="font-bold text-amber-300">{globalRuleInfo.title}</div>
            <div className="text-[#c5d7ce]">{globalRuleInfo.description}</div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[#c5d7ce] shrink-0">
          <ArrowLeftRight className="w-3 h-3" />
          {state.turnDirection === 1 ? 'Thuận' : 'Ngược'}
        </span>
      </div>

      {/* 2. Active Player Turn Banner */}
      <div className="flex items-center justify-between gap-2.5 border-b border-[#c8a055]/20 pb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <HorsePawnSvg color={activePlayer.color} size={36} active />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-extrabold text-[#f8f4ec] truncate">
                Lượt của {activePlayer.name}
              </h2>
              <span className="text-xs font-mono-num text-[#b5cfc2] shrink-0">
                #{state.turnNumber}
              </span>
            </div>
            <p className="text-xs text-[#c7d7ce]">
              {isPlacingMine
                ? 'Chạm vào 1 ô trên đường đua để gài mìn!'
                : state.phase === 'input_dice'
                  ? 'Tung 2 xúc xắc thật ngoài đời rồi chạm kết quả.'
                  : state.diceLockedForTurn
                    ? 'Dùng nốt viên xúc xắc còn lại cho ngựa!'
                    : 'Chọn đi Gộp 2 viên hoặc Tách từng viên cho ngựa.'}
            </p>
          </div>
        </div>
      </div>

      {/* 3. Mine Placement Prompt OR Real Dice Input & Move List */}
      {isPlacingMine ? (
        <div className="rounded-xl bg-rose-950/60 border-2 border-rose-500/60 p-4 text-center space-y-2">
          <Bomb className="w-8 h-8 text-rose-400 mx-auto" />
          <div className="font-display font-extrabold text-base text-[#f8f4ec]">
            Đang chọn ô Gài Mìn
          </div>
          <p className="text-xs text-rose-100/90 leading-relaxed">
            Chạm trực tiếp vào bất kỳ ô phát sáng nào trên bàn Cờ Cá Ngựa bên cạnh (trừ 4 ô Cổng Xuất Phát) để đặt bẫy!
          </p>
        </div>
      ) : (
        <>
          {/* Real 2-Die Tap Pad */}
          {!state.diceLockedForTurn ? (
            <DicePad
              die1={state.selectedDie1}
              die2={state.selectedDie2}
              onSelect={onSelectDie}
              onQuickRandom={onQuickRandomDice}
              compact
              stacked
            />
          ) : (
            <div className="rounded-xl bg-[#132f24] border border-amber-400/45 p-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#e6d7b9]">
                Viên xúc xắc còn lại trong lượt:
              </span>
              <div className="flex items-center gap-2">
                {state.remainingDice.map((val, i) => (
                  <DieFaceSvg key={i} value={val} size={34} selected />
                ))}
              </div>
            </div>
          )}

          {/* Combo alert + Secret Nudge ±1 Token */}
          {comboInfo && !state.diceLockedForTurn && (
            <div className="rounded-xl bg-[#122a21] border border-[#c8a055]/40 p-2.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                <span
                  className={
                    comboInfo.isTripleDoubleBust
                      ? 'text-rose-300'
                      : comboInfo.headline
                        ? 'text-amber-300'
                        : 'text-[#e6d7b9]'
                  }
                >
                  {comboInfo.headline ?? `Tổng 2 viên: ${comboInfo.sum} nút (${comboInfo.d1} + ${comboInfo.d2})`}
                </span>
              </div>

              {activePlayer.nudgeTokens > 0 && !state.nudgeUsedThisTurn && (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-xs">
                  <span className="text-amber-300 font-semibold">
                    Thẻ Bẻ ±1 ({activePlayer.nudgeTokens}):
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={state.selectedDie1 === 1}
                      onClick={() => onNudgeDie(1, -1)}
                      aria-label="Giảm viên 1 đi 1 nút"
                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-[#214b3c] hover:bg-[#2c624e] disabled:opacity-35 text-[#f8f4ec] font-bold cursor-pointer"
                    >
                      V1<Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={state.selectedDie1 === 6}
                      onClick={() => onNudgeDie(1, 1)}
                      aria-label="Tăng viên 1 lên 1 nút"
                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-[#214b3c] hover:bg-[#2c624e] disabled:opacity-35 text-[#f8f4ec] font-bold cursor-pointer"
                    >
                      V1<Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={state.selectedDie2 === 1}
                      onClick={() => onNudgeDie(2, -1)}
                      aria-label="Giảm viên 2 đi 1 nút"
                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-[#214b3c] hover:bg-[#2c624e] disabled:opacity-35 text-[#f8f4ec] font-bold cursor-pointer"
                    >
                      V2<Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={state.selectedDie2 === 6}
                      onClick={() => onNudgeDie(2, 1)}
                      aria-label="Tăng viên 2 lên 1 nút"
                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-[#214b3c] hover:bg-[#2c624e] disabled:opacity-35 text-[#f8f4ec] font-bold cursor-pointer"
                    >
                      V2<Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Compact Track Special Legend when waiting for dice */}
          {state.phase === 'input_dice' && !state.diceLockedForTurn && (
            <div className="rounded-xl bg-[#0e2a20]/85 border border-[#c8a055]/25 p-2.5 space-y-2">
              <div className="text-[11px] font-bold text-[#e5be73] uppercase tracking-wide">
                Các ô đặc biệt trên đường đua
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[#d5e3dc]">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded bg-[#dff5e9] border border-[#15803d] text-[#166534] inline-flex items-center justify-center shrink-0 font-extrabold text-[10px]">
                    +4
                  </span>
                  <span>Lò xo vọt +4 ô</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded bg-[#f1e6fb] border border-[#8b5cf6] text-[#6d28d9] inline-flex items-center justify-center shrink-0">
                    <Zap className="w-3 h-3" />
                  </span>
                  <span>Rút bài Lật Kèo</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded bg-[#eae6df] border border-[#6b6258] text-[#374151] inline-flex items-center justify-center shrink-0">
                    <Bomb className="w-3 h-3" />
                  </span>
                  <span>Đặt bẫy Mìn</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded bg-[#feecd9] border border-[#ea580c] text-[#c2410c] inline-flex items-center justify-center shrink-0 text-[10px] font-bold">
                    TX
                  </span>
                  <span>Tài Xỉu Bứt Tốc</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded bg-[#fce5e8] border border-[#e11d48] text-[#be123c] inline-flex items-center justify-center shrink-0 text-[10px] font-bold">
                    ⚔
                  </span>
                  <span>Đấu Đôi K.O.</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded bg-[#fcf4d9] border border-[#d4a024] text-[#a16207] inline-flex items-center justify-center shrink-0 text-[11px]">
                    ★
                  </span>
                  <span>An Toàn miễn đá</span>
                </div>
              </div>
              <div className="text-[11px] text-[#a9c5b8] pt-1 border-t border-white/10 leading-snug">
                Mẹo: <strong className="text-amber-300">Đôi</strong> = thêm lượt ·{' '}
                <strong className="text-amber-300">Tổng 7</strong> = đổi luật ·{' '}
                <strong className="text-amber-300">Đá địch</strong> = tặng Thẻ Bẻ ±1.
              </div>
            </div>
          )}

          {/* Legal Horse Move Buttons */}
          {state.phase === 'choose_action' && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#e5be73]">
                Chọn nước đi cho ngựa ({legalMoves.length} lựa chọn):
              </div>

              {legalMoves.length === 0 ? (
                <button
                  type="button"
                  onClick={onPassNoMoves}
                  className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1a110b] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                  Chưa có 1, 6 hoặc Đôi — Chuyển lượt
                </button>
              ) : (
                <div className="space-y-1.5 max-h-[205px] overflow-y-auto pr-0.5">
                  {legalMoves.map((move) => {
                    const isKick = move.willKick.length > 0;
                    const isMine = move.willHitEnemyMine;
                    const isHome = move.toStatus === 'home';

                    return (
                      <button
                        key={move.id}
                        type="button"
                        onMouseEnter={() => onSelectHorse(move.horseId)}
                        onClick={() => onExecuteMove(move.id)}
                        className={`w-full min-h-[44px] rounded-xl px-3 py-1.5 text-left border-2 transition-transform active:scale-[0.98] flex items-center justify-between gap-2 cursor-pointer ${
                          isHome
                            ? 'bg-[#fef6dc] border-amber-500 text-[#1a110b]'
                            : isKick
                              ? 'bg-[#feecee] border-rose-500 text-[#1a110b]'
                              : 'bg-[#f6f1e5] hover:bg-[#fffbf0] border-[#c8a055] text-[#1a110b]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <HorsePawnSvg
                            color={activePlayer.color}
                            horseNumber={move.horseId + 1}
                            size={24}
                          />
                          <span className="text-xs sm:text-sm font-extrabold truncate">
                            {move.label}
                          </span>
                        </div>
                        {move.badge && (
                          <span
                            className={`text-[11px] font-extrabold whitespace-nowrap shrink-0 ${
                              isKick || isMine
                                ? 'text-rose-700'
                                : isHome
                                  ? 'text-amber-700'
                                  : 'text-emerald-800'
                            }`}
                          >
                            {move.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* 4. Compact Event Banner + Recent Tabletop Feed */}
      <div className="mt-auto space-y-2 pt-2 border-t border-[#c8a055]/20">
        {state.lastBanner && (
          <div
            className={`rounded-xl px-3 py-2 text-xs border leading-snug ${
              state.lastBanner.tone === 'good'
                ? 'bg-emerald-950/85 border-emerald-500/40 text-emerald-100'
                : state.lastBanner.tone === 'bad'
                  ? 'bg-rose-950/85 border-rose-500/40 text-rose-100'
                  : state.lastBanner.tone === 'twist'
                    ? 'bg-amber-950/85 border-amber-500/50 text-amber-100'
                    : 'bg-[#0e2d22] border-[#c8a055]/30 text-[#d7e5de]'
            }`}
          >
            <div className="font-bold">{state.lastBanner.title}</div>
            <div className="opacity-90 mt-0.5">{state.lastBanner.detail}</div>
          </div>
        )}

        {state.logs.length > 0 && (
          <div className="space-y-1 text-[11px] text-[#9cb9ab]">
            {state.logs.slice(0, 3).map((entry) => (
              <div key={entry.id} className="truncate">
                · {entry.text}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
