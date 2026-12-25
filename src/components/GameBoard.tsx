import React, { useMemo, useState } from 'react';
import { Bomb, Crown, Sparkles } from 'lucide-react';
import {
  CORNER_PRESETS,
  HOME_STAIR_COORDS,
  TRACK_TILES,
} from '../game/board';
import { getGlobalTrackIndex, getLegalHorseMoves } from '../game/engine';
import type {
  GameState,
  LegalHorseMove,
  Player,
  TrackTileType,
} from '../game/types';
import { HorsePawnSvg, TrackTileIcon } from './TabletopIcons';

const FELT_BG_SRC = '/src/assets/images/felt_table_texture_1797662669543.jpg';

const ROW_11 = [
  'row-start-1',
  'row-start-2',
  'row-start-3',
  'row-start-4',
  'row-start-5',
  'row-start-6',
  'row-start-7',
  'row-start-8',
  'row-start-9',
  'row-start-10',
  'row-start-11',
];

const COL_11 = [
  'col-start-1',
  'col-start-2',
  'col-start-3',
  'col-start-4',
  'col-start-5',
  'col-start-6',
  'col-start-7',
  'col-start-8',
  'col-start-9',
  'col-start-10',
  'col-start-11',
];

const CORNER_GRID_POS: Record<number, string> = {
  0: 'row-start-1 row-span-4 col-start-1 col-span-4',
  1: 'row-start-1 row-span-4 col-start-8 col-span-4',
  2: 'row-start-8 row-span-4 col-start-8 col-span-4',
  3: 'row-start-8 row-span-4 col-start-1 col-span-4',
};

const CORNER_STAIR_BG: Record<number, string> = {
  0: 'bg-[#f6c8c3] border-[#d93829]/60 text-[#7f1d1d]',
  1: 'bg-[#fde4a8] border-[#d97706]/60 text-[#78350f]',
  2: 'bg-[#c7defd] border-[#2563eb]/60 text-[#1e3a8a]',
  3: 'bg-[#e6cffd] border-[#9333ea]/60 text-[#581c87]',
};

const CORNER_GATE_BG: Record<number, string> = {
  0: 'bg-[#f8d5d0] border-[#d93829] text-[#991b1b]',
  1: 'bg-[#fef0c7] border-[#d97706] text-[#92400e]',
  2: 'bg-[#dbeafe] border-[#2563eb] text-[#1e40af]',
  3: 'bg-[#f3e8ff] border-[#9333ea] text-[#6b21a8]',
};

const TRACK_STYLE: Record<TrackTileType, string> = {
  normal: 'bg-[#f6f1e5] border-[#cbbda2] text-[#4e4337]',
  start_gate: 'bg-[#f6f1e5] border-[#c8a055] text-[#1f1916]',
  safe_star: 'bg-[#fcf4d9] border-[#d4a024] text-[#a16207]',
  turbo: 'bg-[#dff5e9] border-[#15803d] text-[#166534]',
  twist: 'bg-[#f1e6fb] border-[#8b5cf6] text-[#6d28d9]',
  mine_pad: 'bg-[#eae6df] border-[#6b6258] text-[#374151]',
  duel: 'bg-[#fce5e8] border-[#e11d48] text-[#be123c]',
  taixiu: 'bg-[#feecd9] border-[#ea580c] text-[#c2410c]',
};

interface GameBoardProps {
  state: GameState;
  shakeBoard: boolean;
  onSelectHorse: (horseId: number) => void;
  onExecuteMove: (moveId: string) => void;
  onPlaceMine: (trackIndex: number) => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  state,
  shakeBoard,
  onSelectHorse,
  onExecuteMove,
  onPlaceMine,
}) => {
  const [feltFailed, setFeltFailed] = useState(false);

  const activePlayer = state.players[state.currentPlayerIndex];
  const isPlacingMine =
    state.phase === 'minigame' &&
    state.activeMiniGame?.kind === 'place_mine' &&
    !state.activeMiniGame.done;

  const legalMoves = useMemo(() => getLegalHorseMoves(state), [state]);

  // Which horse is focused for previewing destination tiles on the board?
  const effectiveHorseId = useMemo(() => {
    if (legalMoves.length === 0) return null;
    if (
      state.selectedHorseId !== null &&
      legalMoves.some((m) => m.horseId === state.selectedHorseId)
    ) {
      return state.selectedHorseId;
    }
    return legalMoves[0].horseId;
  }, [legalMoves, state.selectedHorseId]);

  const focusedMoves = useMemo(
    () => legalMoves.filter((m) => m.horseId === effectiveHorseId),
    [legalMoves, effectiveHorseId]
  );

  // Map trackIndex -> best move for focused horse (so tapping destination tile executes it!)
  const targetTrackMoveMap = useMemo(() => {
    const map = new Map<number, LegalHorseMove>();
    for (const m of focusedMoves) {
      if (m.toStatus === 'track' && m.toTrackIndex !== null && !map.has(m.toTrackIndex)) {
        map.set(m.toTrackIndex, m);
      }
    }
    return map;
  }, [focusedMoves]);

  // Map homeSlot -> move for focused horse entering home
  const targetHomeMove = useMemo(
    () => focusedMoves.find((m) => m.toStatus === 'home') ?? null,
    [focusedMoves]
  );

  // Spawn move available right now?
  const spawnMove = useMemo(
    () => legalMoves.find((m) => m.action === 'spawn') ?? null,
    [legalMoves]
  );

  // Group all horses on the 40-tile track by trackIndex
  const horsesByTrack = useMemo(() => {
    const map = new Map<number, { player: Player; horseId: number; shield: boolean }[]>();
    for (const p of state.players) {
      for (const h of p.horses) {
        const gIdx = getGlobalTrackIndex(p, h);
        if (gIdx !== null) {
          const list = map.get(gIdx) ?? [];
          list.push({ player: p, horseId: h.id, shield: h.shield });
          map.set(gIdx, list);
        }
      }
    }
    return map;
  }, [state.players]);

  const playerByCorner = useMemo(() => {
    const map = new Map<number, Player>();
    for (const p of state.players) map.set(p.corner, p);
    return map;
  }, [state.players]);

  const renderCornerStable = (cornerIdx: number) => {
    const player = playerByCorner.get(cornerIdx);
    const preset = CORNER_PRESETS[cornerIdx];
    const gridPos = CORNER_GRID_POS[cornerIdx];

    if (!player) {
      return (
        <div
          key={`corner-${cornerIdx}`}
          className={`${gridPos} rounded-2xl bg-[#0b2b20]/70 border border-[#c8a055]/25 flex flex-col items-center justify-center p-2 text-center select-none`}
        >
          <Sparkles className="w-5 h-5 text-[#c8a055]/35" />
          <span className="mt-1 text-[10px] font-semibold text-[#8ba99c]/60">
            Chuồng trống
          </span>
        </div>
      );
    }

    const isTurn = player.id === activePlayer.id;
    const yardHorses = player.horses.filter((h) => h.status === 'yard');
    const homeCount = player.horses.filter((h) => h.status === 'home').length;
    const canClickSpawn = isTurn && Boolean(spawnMove);

    return (
      <div
        key={`corner-${cornerIdx}`}
        className={`${gridPos} rounded-xl sm:rounded-2xl p-1 sm:p-2.5 overflow-hidden flex flex-col justify-between border-2 transition-colors ${
          isTurn
            ? 'bg-[#1a130f]/95 border-amber-400 shadow-lg'
            : 'bg-[#0e2d22]/90 border-[#c8a055]/30'
        }`}
      >
        {/* Top stable header */}
        <div className="flex items-center justify-between gap-1 shrink-0">
          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            <span
              className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full shrink-0 border border-white/60"
              style={{ backgroundColor: preset.color }}
            />
            <span className="font-display font-extrabold text-[10px] sm:text-sm text-[#f8f4ec] truncate leading-tight">
              {player.name}
            </span>
          </div>
          <span className="font-mono-num text-[10px] sm:text-[11px] font-bold text-amber-300 shrink-0">
            {homeCount}/{state.horsesPerPlayer}
          </span>
        </div>

        {/* Stable Yard Grid showing resting horses */}
        <div className="flex-1 min-h-0 my-0.5 sm:my-1.5 rounded-lg sm:rounded-xl bg-black/25 border border-white/10 p-0.5 sm:p-2 grid grid-cols-2 gap-0.5 sm:gap-2 place-items-center">
          {player.horses.map((h) => {
            if (h.status === 'yard') {
              const isSpawnTarget = canClickSpawn && spawnMove?.horseId === h.id;
              if (isSpawnTarget) {
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onExecuteMove(spawnMove!.id)}
                    aria-label={`Xuất chuồng Ngựa ${h.id + 1} của ${player.name}`}
                    className="tile-target-glow rounded-full p-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                    title="Chạm để Xuất Chuồng!"
                  >
                    <HorsePawnSvg
                      color={player.color}
                      horseNumber={h.id + 1}
                      size={40}
                      active
                      className="w-6 h-6 sm:w-10 sm:h-10"
                    />
                  </button>
                );
              }
              return (
                <div key={h.id} className="p-0.5 opacity-95" title={`Ngựa #${h.id + 1} đang trong chuồng`}>
                  <HorsePawnSvg
                    color={player.color}
                    horseNumber={h.id + 1}
                    size={38}
                    className="w-6 h-6 sm:w-9 sm:h-9"
                  />
                </div>
              );
            }

            // Empty slot marker when horse is racing or home
            return (
              <div
                key={h.id}
                className="w-5 h-5 sm:w-9 sm:h-9 rounded-full border border-dashed border-white/25 flex items-center justify-center text-[9px] sm:text-[11px] font-mono-num text-white/50"
                title={h.status === 'home' ? `Ngựa #${h.id + 1} đã về đích!` : `Ngựa #${h.id + 1} đang chạy`}
              >
                {h.status === 'home' ? '★' : `#${h.id + 1}`}
              </div>
            );
          })}
        </div>

        {/* Bottom micro status (shown on tablet/desktop where stable has room) */}
        <div className="hidden sm:flex items-center justify-between text-[10px] text-[#b5cfc2] font-mono-num shrink-0">
          <span>{yardHorses.length > 0 ? `Chuồng: ${yardHorses.length}` : 'Đang đua hết'}</span>
          <span className="text-amber-300/90">±1: {player.nudgeTokens}</span>
        </div>
      </div>
    );
  };

  return (
    <div className={`w-full h-full flex items-center justify-center ${shakeBoard ? 'animate-table-shake' : ''}`}>
      <div className="wood-frame relative aspect-square w-full max-w-[min(86dvh,760px)] max-h-full rounded-2xl p-2 sm:p-2.5 overflow-hidden">
        <div className="felt-surface relative w-full h-full rounded-xl overflow-hidden border border-[#c8a055]/40 p-1.5 sm:p-2">
          {!feltFailed && (
            <img
              src={FELT_BG_SRC}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setFeltFailed(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none select-none"
            />
          )}

          {/* Classic 11x11 Cross Board Grid */}
          <div className="relative z-10 grid grid-cols-11 grid-rows-11 gap-0.5 sm:gap-1 w-full h-full">
            {/* 4 Corner Stables */}
            {[0, 1, 2, 3].map((c) => renderCornerStable(c))}

            {/* 40 Outer Track Tiles */}
            {TRACK_TILES.map((tile) => {
              const gridPos = `${ROW_11[tile.row]} ${COL_11[tile.col]}`;
              const horsesHere = horsesByTrack.get(tile.index) ?? [];
              const mineHere = state.mines.find((m) => m.trackIndex === tile.index);
              const targetMove = targetTrackMoveMap.get(tile.index);
              const canPlantMine = isPlacingMine && tile.type !== 'start_gate';

              // Check if an active player's selectable horse sits here
              const activeHorseHere = horsesHere.find(
                (h) =>
                  h.player.id === activePlayer.id &&
                  legalMoves.some((m) => m.horseId === h.horseId && m.action === 'move')
              );

              const baseColor =
                tile.type === 'start_gate' && tile.ownerCorner !== undefined
                  ? CORNER_GATE_BG[tile.ownerCorner]
                  : TRACK_STYLE[tile.type];

              const handleTileClick = () => {
                if (canPlantMine) {
                  onPlaceMine(tile.index);
                } else if (targetMove) {
                  onExecuteMove(targetMove.id);
                } else if (activeHorseHere) {
                  onSelectHorse(activeHorseHere.horseId);
                }
              };

              const isClickable = Boolean(canPlantMine || targetMove || activeHorseHere);

              const tileInner = (
                <>
                  {/* Background icon when no horses cover it */}
                  {horsesHere.length === 0 && !mineHere && (
                    <div className="flex flex-col items-center justify-center leading-none">
                      <TrackTileIcon
                        type={tile.type}
                        disabledSafe={state.globalRule === 'no_safe_zones'}
                        className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                      />
                      {tile.type === 'turbo' && (
                        <span className="text-[8px] sm:text-[9px] font-extrabold">+4</span>
                      )}
                    </div>
                  )}

                  {/* Armed Mine */}
                  {mineHere && horsesHere.length === 0 && (
                    <span
                      title="Mìn đang gài!"
                      className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#1a110b] text-amber-400 border border-amber-400"
                    >
                      <Bomb className="w-3 h-3" />
                    </span>
                  )}

                  {/* Horses on this track tile */}
                  {horsesHere.length > 0 && (
                    <div className="flex items-center justify-center -space-x-2">
                      {horsesHere.map((entry) => {
                        const isFocused =
                          entry.player.id === activePlayer.id &&
                          entry.horseId === effectiveHorseId &&
                          state.phase === 'choose_action';
                        return (
                          <HorsePawnSvg
                            key={`${entry.player.id}-${entry.horseId}`}
                            color={entry.player.color}
                            horseNumber={entry.horseId + 1}
                            size={horsesHere.length > 1 ? 24 : 30}
                            shielded={entry.shield}
                            active={isFocused}
                            className={isFocused ? 'animate-pawn-hop' : ''}
                          />
                        );
                      })}
                    </div>
                  )}

                  {/* Floating target hint pill */}
                  {targetMove && (
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 px-1 py-0.5 rounded bg-amber-500 text-[#1a110b] text-[8px] sm:text-[9px] font-extrabold whitespace-nowrap shadow">
                      {targetMove.willKick.length > 0
                        ? 'ĐÁ!'
                        : targetMove.willHitEnemyMine
                          ? 'MÌN!'
                          : targetMove.diceUse === 'merge'
                            ? `Gộp ${targetMove.steps}`
                            : `+${targetMove.steps}`}
                    </span>
                  )}
                </>
              );

              const classes = `relative rounded-md sm:rounded-lg border flex items-center justify-center select-none transition-transform ${baseColor} ${gridPos}`;

              if (isClickable) {
                return (
                  <button
                    key={`t-${tile.index}`}
                    type="button"
                    onClick={handleTileClick}
                    aria-label={
                      canPlantMine
                        ? `Gài mìn tại ô đường đua ${tile.index}`
                        : targetMove
                          ? targetMove.label
                          : `Chọn Ngựa ${activeHorseHere!.horseId + 1}`
                    }
                    className={`${classes} ${
                      targetMove || canPlantMine
                        ? 'tile-target-glow z-10'
                        : 'ring-2 ring-amber-300/80 z-10'
                    } cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300`}
                  >
                    {tileInner}
                  </button>
                );
              }

              return (
                <div
                  key={`t-${tile.index}`}
                  data-track-index={tile.index}
                  className={classes}
                >
                  {tileInner}
                </div>
              );
            })}

            {/* 4 Colored Home Victory Stairways */}
            {[0, 1, 2, 3].map((cornerIdx) => {
              const owner = playerByCorner.get(cornerIdx);
              const stairs = HOME_STAIR_COORDS[cornerIdx];
              const stairTheme = CORNER_STAIR_BG[cornerIdx];

              return stairs.map(({ slot, row, col }) => {
                const gridPos = `${ROW_11[row]} ${COL_11[col]}`;
                const horseInSlot = owner?.horses.find(
                  (h) => h.status === 'home' && h.progress === slot
                );
                const isHomeTarget =
                  owner?.id === activePlayer.id &&
                  targetHomeMove?.toHomeSlot === slot;

                const inner = horseInSlot && owner ? (
                  <HorsePawnSvg
                    color={owner.color}
                    horseNumber={horseInSlot.id + 1}
                    size={28}
                  />
                ) : (
                  <span className="font-mono-num text-[11px] sm:text-xs font-extrabold opacity-80">
                    {slot}
                  </span>
                );

                if (isHomeTarget && targetHomeMove) {
                  return (
                    <button
                      key={`home-${cornerIdx}-${slot}`}
                      type="button"
                      onClick={() => onExecuteMove(targetHomeMove.id)}
                      aria-label={targetHomeMove.label}
                      className={`${gridPos} ${stairTheme} tile-target-glow relative rounded-md sm:rounded-lg border-2 flex items-center justify-center cursor-pointer z-10`}
                    >
                      {inner}
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 px-1 py-0.5 rounded bg-amber-500 text-[#1a110b] text-[8px] font-extrabold whitespace-nowrap shadow">
                        ĐÍCH!
                      </span>
                    </button>
                  );
                }

                return (
                  <div
                    key={`home-${cornerIdx}-${slot}`}
                    className={`${gridPos} ${stairTheme} rounded-md sm:rounded-lg border flex items-center justify-center select-none ${
                      !owner ? 'opacity-40' : ''
                    }`}
                  >
                    {inner}
                  </div>
                );
              });
            })}

            {/* Center (5,5) Golden Victory Crown */}
            <div className="row-start-6 col-start-6 rounded-lg bg-gradient-to-br from-[#f3cf7a] via-[#d49a33] to-[#9a6714] border-2 border-[#fff3cc] shadow-inner flex items-center justify-center text-[#1a110b]">
              <Crown className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
