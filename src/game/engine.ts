import {
  CORNER_PRESETS,
  GLOBAL_RULE_ROTATION,
  GLOBAL_RULES,
  getCornersForPlayerCount,
  TRACK_LENGTH,
  TRACK_TILES,
  TWIST_CARDS,
} from './board';
import type {
  ActiveMiniGame,
  DiceComboInfo,
  DieValue,
  GameConfig,
  GameState,
  GlobalRuleId,
  Horse,
  LegalHorseMove,
  Player,
  TaiXiuChoice,
  TwistCard,
} from './types';

export function wrapTrack(idx: number): number {
  return ((idx % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
}

export function getGlobalTrackIndex(player: Player, horse: Horse): number | null {
  if (horse.status !== 'track') return null;
  return wrapTrack(player.startTile + horse.progress);
}

export function getNextGlobalRule(current: GlobalRuleId): GlobalRuleId {
  const idx = GLOBAL_RULE_ROTATION.indexOf(current);
  return GLOBAL_RULE_ROTATION[(idx + 1) % GLOBAL_RULE_ROTATION.length];
}

function addLog(
  state: GameState,
  text: string,
  tone: 'neutral' | 'good' | 'bad' | 'twist' = 'neutral'
): GameState {
  const id = state.nextEventId;
  return {
    ...state,
    nextEventId: id + 1,
    logs: [{ id, text, tone }, ...state.logs].slice(0, 28),
  };
}

function setBanner(
  state: GameState,
  title: string,
  detail: string,
  tone: 'neutral' | 'good' | 'bad' | 'twist' = 'neutral'
): GameState {
  const id = state.nextEventId;
  return {
    ...state,
    nextEventId: id + 1,
    lastBanner: { id, title, detail, tone },
  };
}

function getHighestFreeHomeSlot(player: Player): number {
  const used = new Set(player.horses.filter((h) => h.status === 'home').map((h) => h.progress));
  for (let slot = 4; slot >= 1; slot--) {
    if (!used.has(slot)) return slot;
  }
  return 1;
}

function isTileSafe(trackIndex: number, globalRule: GlobalRuleId): boolean {
  if (globalRule === 'no_safe_zones') return false;
  const tile = TRACK_TILES[trackIndex];
  return tile.type === 'safe_star' || tile.type === 'start_gate';
}

export function createInitialGame(config: GameConfig, startImmediately = false): GameState {
  const count = Math.min(4, Math.max(2, config.playerNames.length));
  const corners = getCornersForPlayerCount(count);
  const horsesPerPlayer = config.horsesPerPlayer || 3;

  const players: Player[] = corners.map((cornerIdx, idx) => {
    const preset = CORNER_PRESETS[cornerIdx];
    const trimmed = (config.playerNames[idx] || '').trim();
    // Start with Horse #1 already at the Start Gate (progress 0) so Turn 1 has immediate racing action!
    const horses: Horse[] = Array.from({ length: horsesPerPlayer }, (_, hIdx) => ({
      id: hIdx,
      playerId: idx,
      status: hIdx === 0 ? 'track' : 'yard',
      progress: hIdx === 0 ? 0 : -1,
      shield: false,
    }));

    return {
      id: idx,
      corner: preset.corner,
      startTile: preset.startTile,
      name: trimmed || preset.defaultName,
      color: preset.color,
      lightBg: preset.lightBg,
      borderColor: preset.borderColor,
      emblem: preset.emblem,
      horses,
      nudgeTokens: 1,
      stats: {
        turns: 0,
        doubles: 0,
        kicks: 0,
        twists: 0,
        miniGamesWon: 0,
      },
    };
  });

  return {
    screen: startImmediately ? 'playing' : 'title',
    horsesPerPlayer,
    players,
    currentPlayerIndex: 0,
    turnDirection: 1,
    turnNumber: 1,
    phase: 'input_dice',
    globalRule: 'normal',
    mines: [],
    selectedDie1: null,
    selectedDie2: null,
    remainingDice: [],
    diceLockedForTurn: false,
    nudgeUsedThisTurn: false,
    consecutiveDoubles: 0,
    pendingExtraTurn: false,
    activeMiniGame: null,
    selectedHorseId: 0,
    lastBanner: {
      id: 1,
      title: 'Khai cuộc Cờ Cá Ngựa!',
      detail: `${players[0].name} đi trước — mỗi đội có 1 ngựa sẵn ở cổng, hãy tung 2 xúc xắc thật!`,
      tone: 'neutral',
    },
    logs: [
      {
        id: 1,
        text: `Ván mới (${count} đội · ${horsesPerPlayer} ngựa/đội). Xuất chuồng bằng 1, 6 hoặc Đôi!`,
        tone: 'neutral',
      },
    ],
    winnerId: null,
    nextEventId: 2,
    twistDeckIndex: 0,
  };
}

export function analyzeDiceRoll(
  d1: DieValue,
  d2: DieValue,
  consecutiveDoubles: number,
  globalRule: GlobalRuleId
): DiceComboInfo {
  const sum = d1 + d2;
  const isDouble = d1 === d2;
  const isTripleDoubleBust = isDouble && consecutiveDoubles >= 2;
  const isSumSeven = sum === 7;
  const canSpawn =
    globalRule === 'open_gates' || isDouble || d1 === 1 || d1 === 6 || d2 === 1 || d2 === 6;

  let headline: string | null = null;
  if (isTripleDoubleBust) {
    headline = 'CHÁY MÁY! 3 Đôi liên tiếp — Ngựa chạy xa nhất bị đuổi về chuồng!';
  } else if (isDouble) {
    headline = `SONG TỬ ${d1}-${d2}! Xuất chuồng tự do & THÊM 1 LƯỢT tung nữa!`;
  } else if (isSumSeven) {
    headline = 'TỔNG 7 PHÁ LUẬT! Đường đua lập tức đổi Luật Toàn Bàn!';
  } else if (canSpawn) {
    headline = 'Có mặt 1 hoặc 6 — Bạn có thể Xuất Chuồng thêm ngựa mới!';
  }

  return {
    d1,
    d2,
    sum,
    isDouble,
    isTripleDoubleBust,
    isSumSeven,
    canSpawn,
    headline,
  };
}

export function canDieSpawnHorse(
  dieVal: DieValue,
  wasDoubleRoll: boolean,
  globalRule: GlobalRuleId
): boolean {
  if (globalRule === 'open_gates') return true;
  if (wasDoubleRoll) return true;
  return dieVal === 1 || dieVal === 6;
}

export function getLegalHorseMoves(state: GameState): LegalHorseMove[] {
  if (state.phase !== 'choose_action' || state.remainingDice.length === 0) return [];
  const actor = state.players[state.currentPlayerIndex];
  const wasDoubleRoll =
    state.selectedDie1 !== null &&
    state.selectedDie2 !== null &&
    state.selectedDie1 === state.selectedDie2;
  const stepBonus = state.globalRule === 'turbo_plus1' ? 1 : 0;

  const moves: LegalHorseMove[] = [];

  const buildTrackMove = (
    horse: Horse,
    diceUse: 'merge' | 'die0' | 'die1',
    diceConsumedIndices: number[],
    rawSteps: number,
    diceLabel: string
  ): LegalHorseMove => {
    const effectiveSteps = rawSteps + stepBonus;
    const nextProgress = horse.progress + effectiveSteps;
    const fromTrack = wrapTrack(actor.startTile + horse.progress);

    if (nextProgress >= TRACK_LENGTH) {
      const slot = getHighestFreeHomeSlot(actor);
      return {
        id: `${diceUse}-h${horse.id}-home`,
        horseId: horse.id,
        diceUse,
        diceConsumedIndices,
        action: 'move',
        steps: effectiveSteps,
        fromTrackIndex: fromTrack,
        toStatus: 'home',
        toTrackIndex: null,
        toHomeSlot: slot,
        willKick: [],
        willHitEnemyMine: false,
        landingTileType: 'home',
        label: `Ngựa #${horse.id + 1} (${diceLabel}) → Về Chuồng Đích!`,
        badge: 'VỀ ĐÍCH!',
      };
    }

    const toTrack = wrapTrack(actor.startTile + nextProgress);
    const tile = TRACK_TILES[toTrack];
    const safe = isTileSafe(toTrack, state.globalRule);
    const willKick: { playerId: number; horseId: number; playerName: string }[] = [];

    if (!safe) {
      for (const other of state.players) {
        if (other.id === actor.id) continue;
        for (const oh of other.horses) {
          if (oh.status === 'track' && wrapTrack(other.startTile + oh.progress) === toTrack) {
            willKick.push({ playerId: other.id, horseId: oh.id, playerName: other.name });
          }
        }
      }
    }

    const willHitEnemyMine = state.mines.some(
      (m) => m.trackIndex === toTrack && m.ownerId !== actor.id
    );

    let badge: string | undefined;
    if (willKick.length > 0) badge = `ĐÁ ${willKick[0].playerName}!`;
    else if (willHitEnemyMine) badge = 'CÓ MÌN!';
    else if (tile.type === 'turbo') badge = 'Vọt +4';
    else if (tile.type === 'twist') badge = 'Lật Kèo!';
    else if (tile.type === 'duel') badge = 'Đấu Đôi';
    else if (tile.type === 'taixiu') badge = 'Tài Xỉu';
    else if (tile.type === 'mine_pad') badge = 'Gài Mìn';
    else if (tile.type === 'safe_star') badge = 'An Toàn';

    return {
      id: `${diceUse}-h${horse.id}-t${toTrack}`,
      horseId: horse.id,
      diceUse,
      diceConsumedIndices,
      action: 'move',
      steps: effectiveSteps,
      fromTrackIndex: fromTrack,
      toStatus: 'track',
      toTrackIndex: toTrack,
      toHomeSlot: null,
      willKick,
      willHitEnemyMine,
      landingTileType: tile.type,
      label: `Ngựa #${horse.id + 1} đi ${effectiveSteps} bước (${diceLabel})`,
      badge,
    };
  };

  // 1. Spawn moves (using a single die from remainingDice)
  const yardHorse = actor.horses.find((h) => h.status === 'yard');
  if (yardHorse) {
    const seenDieVals = new Set<number>();
    state.remainingDice.forEach((dieVal, idx) => {
      if (seenDieVals.has(dieVal)) return;
      if (canDieSpawnHorse(dieVal, wasDoubleRoll, state.globalRule)) {
        seenDieVals.add(dieVal);
        const startIdx = actor.startTile;
        const safe = isTileSafe(startIdx, state.globalRule);
        const willKick: { playerId: number; horseId: number; playerName: string }[] = [];
        if (!safe) {
          for (const other of state.players) {
            if (other.id === actor.id) continue;
            for (const oh of other.horses) {
              if (oh.status === 'track' && wrapTrack(other.startTile + oh.progress) === startIdx) {
                willKick.push({ playerId: other.id, horseId: oh.id, playerName: other.name });
              }
            }
          }
        }
        moves.push({
          id: `spawn-d${idx}-h${yardHorse.id}`,
          horseId: yardHorse.id,
          diceUse: idx === 0 ? 'die0' : 'die1',
          diceConsumedIndices: [idx],
          action: 'spawn',
          steps: 0,
          fromTrackIndex: null,
          toStatus: 'track',
          toTrackIndex: startIdx,
          toHomeSlot: null,
          willKick,
          willHitEnemyMine: state.mines.some((m) => m.trackIndex === startIdx && m.ownerId !== actor.id),
          landingTileType: 'start_gate',
          label: `Xuất chuồng Ngựa #${yardHorse.id + 1}`,
          badge: willKick.length > 0 ? `ĐÁ ${willKick[0].playerName}!` : `Viên ${dieVal}`,
        });
      }
    });
  }

  // 2. Track moves for every horse currently on track
  const trackHorses = actor.horses.filter((h) => h.status === 'track');
  for (const horse of trackHorses) {
    // Merge option if 2 dice remain!
    if (state.remainingDice.length === 2) {
      const sum = state.remainingDice[0] + state.remainingDice[1];
      moves.push(
        buildTrackMove(
          horse,
          'merge',
          [0, 1],
          sum,
          `Gộp ${state.remainingDice[0]}+${state.remainingDice[1]}`
        )
      );
    }

    // Individual die options
    const seenVals = new Set<number>();
    state.remainingDice.forEach((dieVal, idx) => {
      if (seenVals.has(dieVal)) return;
      seenVals.add(dieVal);
      moves.push(
        buildTrackMove(
          horse,
          idx === 0 ? 'die0' : 'die1',
          [idx],
          dieVal,
          `Viên ${dieVal}`
        )
      );
    });
  }

  return moves;
}

export function checkForWinner(state: GameState): GameState {
  const winner = state.players.find((p) => p.horses.every((h) => h.status === 'home'));
  if (!winner) return state;

  let next: GameState = {
    ...state,
    screen: 'gameover',
    winnerId: winner.id,
    activeMiniGame: null,
  };
  next = setBanner(
    next,
    `${winner.name} VÔ ĐỊCH CỜ CÁ NGỰA!`,
    `Đưa trọn ${state.horsesPerPlayer}/${state.horsesPerPlayer} chiến mã về chuồng vinh quang!`,
    'good'
  );
  next = addLog(next, `🏆 ${winner.name} đưa đủ ${state.horsesPerPlayer} ngựa về chuồng và vô địch!`, 'good');
  return next;
}

export function selectPhysicalDie(
  state: GameState,
  slot: 1 | 2,
  value: DieValue
): GameState {
  if (state.screen !== 'playing') return state;
  if (state.diceLockedForTurn) return state;
  if (state.phase !== 'input_dice' && state.phase !== 'choose_action') return state;

  const selectedDie1 = slot === 1 ? value : state.selectedDie1;
  const selectedDie2 = slot === 2 ? value : state.selectedDie2;

  if (selectedDie1 !== null && selectedDie2 !== null) {
    return {
      ...state,
      selectedDie1,
      selectedDie2,
      remainingDice: [selectedDie1, selectedDie2],
      phase: 'choose_action',
    };
  }

  return {
    ...state,
    selectedDie1,
    selectedDie2,
    remainingDice: [],
    phase: 'input_dice',
  };
}

export function applyNudgeToken(
  state: GameState,
  slot: 1 | 2,
  delta: 1 | -1
): GameState {
  const actor = state.players[state.currentPlayerIndex];
  if (
    state.screen !== 'playing' ||
    state.phase !== 'choose_action' ||
    state.diceLockedForTurn ||
    state.nudgeUsedThisTurn ||
    actor.nudgeTokens <= 0
  ) {
    return state;
  }

  const currentVal = slot === 1 ? state.selectedDie1 : state.selectedDie2;
  if (currentVal === null) return state;
  const nextVal = Math.min(6, Math.max(1, currentVal + delta)) as DieValue;
  if (nextVal === currentVal) return state;

  const d1 = slot === 1 ? nextVal : state.selectedDie1!;
  const d2 = slot === 2 ? nextVal : state.selectedDie2!;

  const players = state.players.map((p) =>
    p.id === actor.id ? { ...p, nudgeTokens: p.nudgeTokens - 1 } : p
  );

  let next: GameState = {
    ...state,
    players,
    selectedDie1: d1,
    selectedDie2: d2,
    remainingDice: [d1, d2],
    nudgeUsedThisTurn: true,
  };
  next = setBanner(
    next,
    `${actor.name} dùng Thẻ Bẻ Xúc Xắc ±1!`,
    `Đổi Viên ${slot} từ ${currentVal} thành ${nextVal} — chọn ngựa đi ngay!`,
    'twist'
  );
  next = addLog(next, `✨ ${actor.name} bẻ Viên ${slot}: ${currentVal} → ${nextVal}.`, 'twist');
  return next;
}

export function selectHorseFocus(state: GameState, horseId: number | null): GameState {
  return { ...state, selectedHorseId: horseId };
}

export function finishTurnOrContinue(state: GameState): GameState {
  const winChecked = checkForWinner(state);
  if (winChecked.screen === 'gameover') return winChecked;

  // Still have a second die left to spend this turn?
  if (winChecked.remainingDice.length > 0) {
    const nextMoves = getLegalHorseMoves({
      ...winChecked,
      phase: 'choose_action',
      activeMiniGame: null,
    });
    if (nextMoves.length > 0) {
      return {
        ...winChecked,
        phase: 'choose_action',
        activeMiniGame: null,
      };
    }
    // No legal moves left for the remaining die -> pass turn gracefully
    const actor = winChecked.players[winChecked.currentPlayerIndex];
    const logged = addLog(
      winChecked,
      `${actor.name} không còn nước đi hợp lệ cho viên ${winChecked.remainingDice[0]}.`,
      'neutral'
    );
    return advanceToNextTurn({ ...logged, remainingDice: [] });
  }

  return advanceToNextTurn(winChecked);
}

export function passTurnWhenNoMoves(state: GameState): GameState {
  if (state.screen !== 'playing' || state.phase !== 'choose_action') return state;
  const actor = state.players[state.currentPlayerIndex];

  let next = lockDiceAndApplyTurnStartCombos(state);
  if (next.screen === 'gameover') return next;
  // If triple double bust already ended turn:
  if (next.phase === 'input_dice') return next;

  next = setBanner(
    next,
    `${actor.name} chưa xuất được chuồng`,
    'Chuyển lượt sang đội tiếp theo — lần sau nhớ tung 1, 6 hoặc Đôi nhé!',
    'neutral'
  );
  next = addLog(next, `${actor.name} không có nước đi hợp lệ, chuyển lượt.`, 'neutral');
  return advanceToNextTurn({ ...next, remainingDice: [] });
}

function advanceToNextTurn(state: GameState): GameState {
  if (state.pendingExtraTurn) {
    const cur = state.players[state.currentPlayerIndex];
    let next: GameState = {
      ...state,
      phase: 'input_dice',
      selectedDie1: null,
      selectedDie2: null,
      remainingDice: [],
      diceLockedForTurn: false,
      nudgeUsedThisTurn: false,
      pendingExtraTurn: false,
      activeMiniGame: null,
    };
    next = setBanner(
      next,
      `${cur.name} ĐƯỢC ĐI THÊM LƯỢT!`,
      'Tung 2 viên xúc xắc thật thêm một lần nữa ngay nào!',
      'good'
    );
    return next;
  }

  const count = state.players.length;
  const nextIndex = (state.currentPlayerIndex + state.turnDirection + count) % count;

  return {
    ...state,
    currentPlayerIndex: nextIndex,
    turnNumber: state.turnNumber + 1,
    phase: 'input_dice',
    selectedDie1: null,
    selectedDie2: null,
    remainingDice: [],
    diceLockedForTurn: false,
    nudgeUsedThisTurn: false,
    consecutiveDoubles: 0,
    pendingExtraTurn: false,
    activeMiniGame: null,
    selectedHorseId: null,
  };
}

function lockDiceAndApplyTurnStartCombos(state: GameState): GameState {
  if (state.diceLockedForTurn || state.selectedDie1 === null || state.selectedDie2 === null) {
    return state;
  }

  const actor = state.players[state.currentPlayerIndex];
  const d1 = state.selectedDie1;
  const d2 = state.selectedDie2;
  const combo = analyzeDiceRoll(d1, d2, state.consecutiveDoubles, state.globalRule);

  let next: GameState = {
    ...state,
    diceLockedForTurn: true,
    players: state.players.map((p) =>
      p.id === actor.id
        ? {
            ...p,
            stats: {
              ...p.stats,
              turns: p.stats.turns + 1,
              doubles: p.stats.doubles + (combo.isDouble ? 1 : 0),
            },
          }
        : p
    ),
  };

  // Triple double bust! Send farthest horse on track back to yard!
  if (combo.isTripleDoubleBust) {
    const actorNow = next.players[next.currentPlayerIndex];
    const trackHorses = actorNow.horses
      .filter((h) => h.status === 'track')
      .sort((a, b) => b.progress - a.progress);
    const victim = trackHorses[0];

    if (victim) {
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === actor.id
            ? {
                ...p,
                horses: p.horses.map((h) =>
                  h.id === victim.id ? { ...h, status: 'yard', progress: -1, shield: false } : h
                ),
              }
            : p
        ),
      };
    }

    next = setBanner(
      next,
      `${actor.name} CHÁY MÁY! (3 Đôi liên tiếp)`,
      victim
        ? `Ngựa #${victim.id + 1} đang chạy dẫn đầu bị đuổi thẳng về chuồng và mất lượt!`
        : 'Tung Đôi 3 lần liên tiếp — mất lượt ngay lập tức!',
      'bad'
    );
    next = addLog(next, `🔥 ${actor.name} tung 3 Đôi liên tiếp! Ngựa dẫn đầu bị đuổi về chuồng.`, 'bad');
    return advanceToNextTurn({
      ...next,
      remainingDice: [],
      consecutiveDoubles: 0,
      pendingExtraTurn: false,
    });
  }

  if (combo.isDouble) {
    next = {
      ...next,
      pendingExtraTurn: true,
      consecutiveDoubles: next.consecutiveDoubles + 1,
    };
    next = addLog(next, `🎲 ${actor.name} tung ĐÔI ${d1}-${d2} — được đi thêm lượt!`, 'good');
  }

  if (combo.isSumSeven) {
    const newRule = getNextGlobalRule(next.globalRule);
    next = { ...next, globalRule: newRule };
    next = addLog(
      next,
      `⚡ Tổng 7 phá luật! Đường đua chuyển sang: ${GLOBAL_RULES[newRule].title}.`,
      'twist'
    );
  }

  return next;
}

// Helper: Resolve kicks & mines at a horse's current track position
function resolveTrackCollisions(
  state: GameState,
  actorId: number,
  horseId: number,
  notes: string[]
): GameState {
  let next = state;
  const actor = next.players.find((p) => p.id === actorId)!;
  const horse = actor.horses.find((h) => h.id === horseId)!;
  if (horse.status !== 'track') return next;

  const trackIdx = wrapTrack(actor.startTile + horse.progress);

  // 1. Check enemy mine on trackIdx
  const enemyMine = next.mines.find((m) => m.trackIndex === trackIdx && m.ownerId !== actorId);
  if (enemyMine) {
    const owner = next.players.find((p) => p.id === enemyMine.ownerId);
    next = {
      ...next,
      mines: next.mines.filter((m) => !(m.trackIndex === trackIdx && m.ownerId === enemyMine.ownerId)),
    };
    if (horse.shield) {
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === actorId
            ? {
                ...p,
                horses: p.horses.map((h) => (h.id === horseId ? { ...h, shield: false } : h)),
              }
            : p
        ),
      };
      notes.push(`Khiên Giáp đỡ gọn quả mìn của ${owner?.name ?? 'đối thủ'}!`);
    } else {
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === actorId
            ? {
                ...p,
                horses: p.horses.map((h) =>
                  h.id === horseId ? { ...h, status: 'yard', progress: -1, shield: false } : h
                ),
              }
            : p
        ),
      };
      notes.push(`💥 Ngựa #${horseId + 1} dẫm mìn của ${owner?.name ?? 'đối thủ'} — NỔ BAY VỀ CHUỒNG!`);
      return next; // Horse is back in yard, stop further collisions/tile triggers
    }
  }

  // 2. Check kicking enemy horses (if tile isn't safe!)
  if (!isTileSafe(trackIdx, next.globalRule)) {
    let kickedSomeone = false;
    const updatedPlayers = next.players.map((p) => {
      if (p.id === actorId) return p;
      const newHorses = p.horses.map((h) => {
        if (h.status !== 'track') return h;
        if (wrapTrack(p.startTile + h.progress) !== trackIdx) return h;

        if (h.shield) {
          notes.push(`Đá trúng ${p.name} #${h.id + 1} nhưng Khiên Giáp đã chặn!`);
          return { ...h, shield: false };
        }
        kickedSomeone = true;
        notes.push(`⚡ ĐÁ VĂNG Ngựa #${h.id + 1} của ${p.name} về chuồng!`);
        return { ...h, status: 'yard' as const, progress: -1, shield: false };
      });
      return { ...p, horses: newHorses };
    });

    if (kickedSomeone) {
      next = {
        ...next,
        players: updatedPlayers.map((p) =>
          p.id === actorId
            ? {
                ...p,
                nudgeTokens: Math.min(2, p.nudgeTokens + 1),
                stats: { ...p.stats, kicks: p.stats.kicks + 1 },
              }
            : p
        ),
        pendingExtraTurn: next.pendingExtraTurn || next.globalRule === 'kick_extra_turn',
      };
      if (next.globalRule === 'kick_extra_turn') {
        notes.push('Luật Đá Thưởng Lượt: được thêm 1 lượt!');
      } else {
        notes.push('Thưởng đá ngựa: +1 Thẻ Bẻ Xúc Xắc ±1!');
      }
    } else {
      next = { ...next, players: updatedPlayers };
    }
  }

  return next;
}

// Helper: Move a horse forward/backward by delta steps cleanly (used by Turbo, Twist Cards, Tài Xỉu, Duel)
function shiftHorseProgress(
  state: GameState,
  playerId: number,
  horseId: number,
  deltaSteps: number,
  notes: string[]
): GameState {
  const player = state.players.find((p) => p.id === playerId)!;
  const horse = player.horses.find((h) => h.id === horseId);
  if (!horse || horse.status !== 'track') return state;

  const targetProgress = horse.progress + deltaSteps;
  if (targetProgress >= TRACK_LENGTH) {
    const slot = getHighestFreeHomeSlot(player);
    notes.push(`🏁 Ngựa #${horseId + 1} lao thẳng vào Chuồng Đích (Bậc ${slot})!`);
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === playerId
          ? {
              ...p,
              horses: p.horses.map((h) =>
                h.id === horseId ? { ...h, status: 'home', progress: slot, shield: false } : h
              ),
            }
          : p
      ),
    };
  }

  const clamped = Math.max(0, targetProgress);
  let next: GameState = {
    ...state,
    players: state.players.map((p) =>
      p.id === playerId
        ? {
            ...p,
            horses: p.horses.map((h) => (h.id === horseId ? { ...h, progress: clamped } : h)),
          }
        : p
    ),
  };
  next = resolveTrackCollisions(next, playerId, horseId, notes);
  return next;
}

export function executeHorseMove(state: GameState, moveId: string): GameState {
  if (state.screen !== 'playing' || state.phase !== 'choose_action') return state;

  const legal = getLegalHorseMoves(state);
  const chosen = legal.find((m) => m.id === moveId);
  if (!chosen) return state;

  // Lock dice and apply turn-start combos (Doubles / Sum 7 / Triple-double bust)
  let next = lockDiceAndApplyTurnStartCombos(state);
  if (next.screen === 'gameover' || next.phase === 'input_dice') return next;

  const actor = next.players[next.currentPlayerIndex];

  // Consume used dice from remainingDice
  const consumedSet = new Set(chosen.diceConsumedIndices);
  const remainingDice = next.remainingDice.filter((_, idx) => !consumedSet.has(idx));
  next = { ...next, remainingDice };

  const notes: string[] = [];

  if (chosen.action === 'spawn') {
    next = {
      ...next,
      players: next.players.map((p) =>
        p.id === actor.id
          ? {
              ...p,
              horses: p.horses.map((h) =>
                h.id === chosen.horseId ? { ...h, status: 'track', progress: 0 } : h
              ),
            }
          : p
      ),
      selectedHorseId: chosen.horseId,
    };
    notes.push(`Xuất chuồng Ngựa #${chosen.horseId + 1} ra cổng!`);
    next = resolveTrackCollisions(next, actor.id, chosen.horseId, notes);
    const detail = notes.join(' · ');
    next = setBanner(next, `${actor.name} Xuất Chuồng!`, detail, 'good');
    next = addLog(next, `🐴 ${actor.name}: ${detail}`, 'good');
    return finishTurnOrContinue(next);
  }

  // Standard track move (or entering Home!)
  if (chosen.toStatus === 'home' && chosen.toHomeSlot !== null) {
    next = {
      ...next,
      players: next.players.map((p) =>
        p.id === actor.id
          ? {
              ...p,
              horses: p.horses.map((h) =>
                h.id === chosen.horseId
                  ? { ...h, status: 'home', progress: chosen.toHomeSlot!, shield: false }
                  : h
              ),
            }
          : p
      ),
      selectedHorseId: null,
    };
    const msg = `Ngựa #${chosen.horseId + 1} phi thẳng vào Chuồng Đích (Bậc ${chosen.toHomeSlot})!`;
    next = setBanner(next, `${actor.name} VỀ CHUỒNG!`, msg, 'good');
    next = addLog(next, `🏁 ${actor.name}: ${msg}`, 'good');
    return finishTurnOrContinue(next);
  }

  // Advance progress on track
  const curHorse = actor.horses.find((h) => h.id === chosen.horseId)!;
  const newProgress = curHorse.progress + chosen.steps;
  next = {
    ...next,
    players: next.players.map((p) =>
      p.id === actor.id
        ? {
            ...p,
            horses: p.horses.map((h) =>
              h.id === chosen.horseId ? { ...h, progress: newProgress } : h
            ),
          }
        : p
    ),
    selectedHorseId: chosen.horseId,
  };

  notes.push(`Ngựa #${chosen.horseId + 1} chạy +${chosen.steps} ô`);
  next = resolveTrackCollisions(next, actor.id, chosen.horseId, notes);

  // Check if horse got blown up by a mine back to yard
  const postHorse = next.players[next.currentPlayerIndex].horses.find((h) => h.id === chosen.horseId)!;
  if (postHorse.status !== 'track') {
    const detail = notes.join(' · ');
    next = setBanner(next, `${actor.name} Dẫm Mìn!`, detail, 'bad');
    next = addLog(next, `${actor.name}: ${detail}`, 'bad');
    return finishTurnOrContinue(next);
  }

  // Resolve special tile effect on landing!
  const landedTrack = wrapTrack(actor.startTile + postHorse.progress);
  const tile = TRACK_TILES[landedTrack];

  if (tile.type === 'turbo') {
    notes.push('🚀 Bàn Đạp Lò Xo: phóng vọt thêm +4 bước!');
    next = shiftHorseProgress(next, actor.id, chosen.horseId, 4, notes);
    const detail = notes.join(' · ');
    next = setBanner(next, `${actor.name} Vọt Lò Xo +4!`, detail, 'good');
    next = addLog(next, `🚀 ${actor.name}: ${detail}`, 'good');
    return finishTurnOrContinue(next);
  }

  if (tile.type === 'mine_pad') {
    if (notes.length > 0) next = addLog(next, `${actor.name}: ${notes.join(' · ')}`, 'neutral');
    next = setBanner(
      next,
      `${actor.name} vào ô Gài Mìn!`,
      'Chạm vào bất kỳ ô nào trên đường đua để đặt 1 quả mìn bẫy đối thủ!',
      'twist'
    );
    return {
      ...next,
      phase: 'minigame',
      activeMiniGame: {
        kind: 'place_mine',
        placedTrackIndex: null,
        done: false,
      },
    };
  }

  if (tile.type === 'taixiu') {
    if (notes.length > 0) next = addLog(next, `${actor.name}: ${notes.join(' · ')}`, 'neutral');
    next = setBanner(
      next,
      `${actor.name} vào ô Tài Xỉu Bứt Tốc!`,
      'Đoán Tài / Xỉu / Số 7 bằng 2 xúc xắc thật để phóng vọt!',
      'twist'
    );
    return {
      ...next,
      phase: 'minigame',
      activeMiniGame: {
        kind: 'taixiu',
        horseId: chosen.horseId,
        choice: null,
        rolled: null,
        resultText: null,
        done: false,
      },
    };
  }

  if (tile.type === 'duel') {
    // Only launch duel if at least 1 opponent has a horse on track; otherwise grant +3 boost!
    const opponentsWithTrackHorses = next.players.filter(
      (p) => p.id !== actor.id && p.horses.some((h) => h.status === 'track')
    );
    if (opponentsWithTrackHorses.length === 0) {
      notes.push('Không có đối thủ trên đường đua → thưởng vọt +3 bước!');
      next = shiftHorseProgress(next, actor.id, chosen.horseId, 3, notes);
      const detail = notes.join(' · ');
      next = setBanner(next, `${actor.name} Độc Cô Cầu Bại!`, detail, 'good');
      next = addLog(next, `${actor.name}: ${detail}`, 'good');
      return finishTurnOrContinue(next);
    }

    const autoOpp = opponentsWithTrackHorses.length === 1 ? opponentsWithTrackHorses[0] : null;
    const autoOppHorse = autoOpp
      ? [...autoOpp.horses].filter((h) => h.status === 'track').sort((a, b) => b.progress - a.progress)[0]
      : null;

    if (notes.length > 0) next = addLog(next, `${actor.name}: ${notes.join(' · ')}`, 'neutral');
    next = setBanner(
      next,
      `${actor.name} mở Đấu Tay Đôi!`,
      'Thách đấu bằng 2 xúc xắc thật — thắng vọt +4, thua lùi -5!',
      'twist'
    );
    return {
      ...next,
      phase: 'minigame',
      activeMiniGame: {
        kind: 'duel',
        challengerHorseId: chosen.horseId,
        targetPlayerId: autoOpp ? autoOpp.id : null,
        targetHorseId: autoOppHorse ? autoOppHorse.id : null,
        round: 1,
        challengerRoll: null,
        opponentRoll: null,
        resultText: null,
        done: false,
      },
    };
  }

  if (tile.type === 'twist') {
    const card: TwistCard = TWIST_CARDS[next.twistDeckIndex % TWIST_CARDS.length];
    next = {
      ...next,
      twistDeckIndex: next.twistDeckIndex + 1,
      players: next.players.map((p) =>
        p.id === actor.id ? { ...p, stats: { ...p.stats, twists: p.stats.twists + 1 } } : p
      ),
    };
    if (notes.length > 0) next = addLog(next, `${actor.name}: ${notes.join(' · ')}`, 'neutral');
    next = setBanner(next, `${actor.name} rút Lá Bài Lật Kèo!`, card.title, 'twist');
    return {
      ...next,
      phase: 'minigame',
      activeMiniGame: {
        kind: 'twist_card',
        horseId: chosen.horseId,
        card,
        rolled: null,
        resultText: null,
        done: false,
      },
    };
  }

  // Normal or Safe Star tile
  const detail = notes.join(' · ');
  const tone = notes.some((n) => n.includes('ĐÁ VĂNG')) ? 'twist' : 'good';
  next = setBanner(next, `${actor.name} di chuyển`, detail, tone);
  next = addLog(next, `${actor.name}: ${detail}`, tone);
  return finishTurnOrContinue(next);
}

// --- MINI-GAME REDUCERS FOR CỜ CÁ NGỰA ---

export function placeMineOnTrack(state: GameState, trackIndex: number): GameState {
  if (state.activeMiniGame?.kind !== 'place_mine' || state.activeMiniGame.done) return state;
  if (trackIndex < 0 || trackIndex >= TRACK_LENGTH) return state;
  // Don't place directly on start gates
  if (TRACK_TILES[trackIndex].type === 'start_gate') return state;

  const actor = state.players[state.currentPlayerIndex];
  const filtered = state.mines.filter((m) => m.trackIndex !== trackIndex);
  const mines = [...filtered, { trackIndex, ownerId: actor.id }];

  let next: GameState = {
    ...state,
    mines,
    activeMiniGame: {
      kind: 'place_mine',
      placedTrackIndex: trackIndex,
      done: true,
    },
  };
  next = setBanner(
    next,
    `${actor.name} đã gài mìn tại ô #${trackIndex}!`,
    'Ngựa đối thủ đáp trúng sẽ nổ bay về chuồng!',
    'twist'
  );
  next = addLog(next, `💣 ${actor.name} gài mìn trên đường đua tại ô #${trackIndex}.`, 'twist');
  return finishTurnOrContinue(next);
}

export function pickTaiXiuChoice(state: GameState, choice: TaiXiuChoice): GameState {
  if (state.activeMiniGame?.kind !== 'taixiu' || state.activeMiniGame.done) return state;
  return {
    ...state,
    activeMiniGame: { ...state.activeMiniGame, choice },
  };
}

export function resolveTaiXiuHorseRoll(state: GameState, d1: DieValue, d2: DieValue): GameState {
  if (state.activeMiniGame?.kind !== 'taixiu' || state.activeMiniGame.done) return state;
  const mg = state.activeMiniGame;
  if (!mg.choice) return state;

  const actor = state.players[state.currentPlayerIndex];
  const sum = d1 + d2;
  let deltaSteps = -3;
  let won = false;

  if (mg.choice === 'xiu' && sum <= 6) {
    deltaSteps = 5;
    won = true;
  } else if (mg.choice === 'tai' && sum >= 8) {
    deltaSteps = 5;
    won = true;
  } else if (mg.choice === 'seven' && sum === 7) {
    deltaSteps = 10;
    won = true;
  }

  const notes: string[] = [];
  let next = shiftHorseProgress(state, actor.id, mg.horseId, deltaSteps, notes);
  if (won) {
    next = {
      ...next,
      players: next.players.map((p) =>
        p.id === actor.id
          ? { ...p, stats: { ...p.stats, miniGamesWon: p.stats.miniGamesWon + 1 } }
          : p
      ),
    };
  }

  const baseText = won
    ? `Tổng ${sum} (${d1}+${d2})! Trúng cửa — Ngựa #${mg.horseId + 1} phóng vọt +${deltaSteps} bước!`
    : `Tổng ${sum} (${d1}+${d2})! Trật cửa — Ngựa #${mg.horseId + 1} trượt chân lùi 3 bước!`;
  const resultText = notes.length > 0 ? `${baseText} (${notes.join(' · ')})` : baseText;

  next = addLog(next, `🎲 Tài Xỉu (${actor.name}): ${resultText}`, won ? 'good' : 'bad');
  return {
    ...next,
    activeMiniGame: {
      ...mg,
      rolled: [d1, d2],
      resultText,
      done: true,
    },
  };
}

export function selectDuelTarget(state: GameState, targetPlayerId: number): GameState {
  if (state.activeMiniGame?.kind !== 'duel' || state.activeMiniGame.done) return state;
  const opp = state.players.find((p) => p.id === targetPlayerId);
  if (!opp) return state;
  const leadingHorse = [...opp.horses]
    .filter((h) => h.status === 'track')
    .sort((a, b) => b.progress - a.progress)[0];
  if (!leadingHorse) return state;

  return {
    ...state,
    activeMiniGame: {
      ...state.activeMiniGame,
      targetPlayerId,
      targetHorseId: leadingHorse.id,
    },
  };
}

export function submitDuelHorseRoll(
  state: GameState,
  who: 'challenger' | 'opponent',
  d1: DieValue,
  d2: DieValue
): GameState {
  if (state.activeMiniGame?.kind !== 'duel' || state.activeMiniGame.done) return state;
  const mg = state.activeMiniGame;
  if (mg.targetPlayerId === null || mg.targetHorseId === null) return state;

  const challengerRoll = who === 'challenger' ? ([d1, d2] as [DieValue, DieValue]) : mg.challengerRoll;
  const opponentRoll = who === 'opponent' ? ([d1, d2] as [DieValue, DieValue]) : mg.opponentRoll;

  if (!challengerRoll || !opponentRoll) {
    return {
      ...state,
      activeMiniGame: { ...mg, challengerRoll, opponentRoll },
    };
  }

  const cSum = challengerRoll[0] + challengerRoll[1];
  const oSum = opponentRoll[0] + opponentRoll[1];

  if (cSum === oSum) {
    return {
      ...state,
      activeMiniGame: {
        ...mg,
        round: mg.round + 1,
        challengerRoll: null,
        opponentRoll: null,
        resultText: `HÒA ${cSum}–${oSum}! Cả hai tung lại phân thắng bại!`,
        done: false,
      },
    };
  }

  const challenger = state.players[state.currentPlayerIndex];
  const opponent = state.players.find((p) => p.id === mg.targetPlayerId)!;
  const challengerWon = cSum > oSum;
  const diff = Math.abs(cSum - oSum);

  const winner = challengerWon ? challenger : opponent;
  const winnerHorseId = challengerWon ? mg.challengerHorseId : mg.targetHorseId;
  const loser = challengerWon ? opponent : challenger;
  const loserHorseId = challengerWon ? mg.targetHorseId : mg.challengerHorseId;

  const notes: string[] = [];
  let next = shiftHorseProgress(state, winner.id, winnerHorseId, 4, notes);

  if (diff >= 5) {
    // Knockout! Kick loser's horse straight back to yard unless shielded!
    const loserHorse = next.players.find((p) => p.id === loser.id)!.horses.find((h) => h.id === loserHorseId)!;
    if (loserHorse.shield) {
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === loser.id
            ? { ...p, horses: p.horses.map((h) => (h.id === loserHorseId ? { ...h, shield: false } : h)) }
            : p
        ),
      };
      notes.push(`Khiên Giáp cứu ${loser.name} khỏi cú K.O.!`);
    } else {
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === loser.id
            ? {
                ...p,
                horses: p.horses.map((h) =>
                  h.id === loserHorseId ? { ...h, status: 'yard', progress: -1, shield: false } : h
                ),
              }
            : p
        ),
      };
      notes.push(`💥 Cách biệt ${diff} nút — ĐÁ K.O. Ngựa ${loser.name} về chuồng!`);
    }
  } else {
    next = shiftHorseProgress(next, loser.id, loserHorseId, -5, notes);
  }

  next = {
    ...next,
    players: next.players.map((p) =>
      p.id === winner.id
        ? { ...p, stats: { ...p.stats, miniGamesWon: p.stats.miniGamesWon + 1 } }
        : p
    ),
  };

  const resultText = `${winner.name} thắng Đấu Tay Đôi (${cSum} vs ${oSum})! Vọt +4 bước, ${loser.name} bị đẩy lùi! ${
    notes.length > 0 ? notes.join(' · ') : ''
  }`;
  next = addLog(next, `⚔️ ${resultText}`, 'twist');

  return {
    ...next,
    activeMiniGame: {
      ...mg,
      challengerRoll,
      opponentRoll,
      resultText,
      done: true,
    },
  };
}

export function resolveTwistHorseCard(
  state: GameState,
  diceRoll?: [DieValue, DieValue]
): GameState {
  if (state.activeMiniGame?.kind !== 'twist_card' || state.activeMiniGame.done) return state;
  const mg = state.activeMiniGame;
  const actor = state.players[state.currentPlayerIndex];
  const notes: string[] = [];
  let next = state;
  let resultText = '';

  switch (mg.card.id) {
    case 'double_sprint': {
      if (!diceRoll) return state;
      const [d1, d2] = diceRoll;
      const sum = d1 + d2;
      const boost = d1 === d2 ? 10 : sum >= 8 ? 5 : 3;
      next = shiftHorseProgress(next, actor.id, mg.horseId, boost, notes);
      resultText =
        d1 === d2
          ? `RA ĐÔI ${d1}-${d2}! Ngựa #${mg.horseId + 1} bay thẳng +10 bước!`
          : `Ra ${d1}+${d2} (${sum}) — Ngựa #${mg.horseId + 1} vọt tiến +${boost} bước!`;
      break;
    }

    case 'swap_frontrunner': {
      // Find enemy horse on track with highest progress
      let best: { player: Player; horse: Horse } | null = null;
      for (const p of next.players) {
        if (p.id === actor.id) continue;
        for (const h of p.horses) {
          if (h.status === 'track' && (!best || h.progress > best.horse.progress)) {
            best = { player: p, horse: h };
          }
        }
      }

      const actorHorse = actor.horses.find((h) => h.id === mg.horseId)!;
      if (best && actorHorse.status === 'track') {
        const actorGlobal = wrapTrack(actor.startTile + actorHorse.progress);
        const enemyGlobal = wrapTrack(best.player.startTile + best.horse.progress);
        const newActorProgress = wrapTrack(enemyGlobal - actor.startTile);
        const newEnemyProgress = wrapTrack(actorGlobal - best.player.startTile);

        next = {
          ...next,
          players: next.players.map((p) => {
            if (p.id === actor.id) {
              return {
                ...p,
                horses: p.horses.map((h) =>
                  h.id === mg.horseId ? { ...h, progress: newActorProgress } : h
                ),
              };
            }
            if (p.id === best!.player.id) {
              return {
                ...p,
                horses: p.horses.map((h) =>
                  h.id === best!.horse.id ? { ...h, progress: newEnemyProgress } : h
                ),
              };
            }
            return p;
          }),
        };
        resultText = `Hoán đổi ngoạn mục Ngựa #${mg.horseId + 1} với Ngựa #${best.horse.id + 1} của ${best.player.name}!`;
      } else {
        next = shiftHorseProgress(next, actor.id, mg.horseId, 5, notes);
        resultText = `Không có đối thủ để đổi — Ngựa #${mg.horseId + 1} vọt tiến +5 bước!`;
      }
      break;
    }

    case 'free_spawn': {
      const yardH = actor.horses.find((h) => h.status === 'yard');
      if (yardH) {
        next = {
          ...next,
          players: next.players.map((p) =>
            p.id === actor.id
              ? {
                  ...p,
                  horses: p.horses.map((h) =>
                    h.id === yardH.id ? { ...h, status: 'track', progress: 0 } : h
                  ),
                }
              : p
          ),
        };
        next = resolveTrackCollisions(next, actor.id, yardH.id, notes);
        resultText = `Viện binh xuất kích! Ngựa #${yardH.id + 1} ra thẳng Cổng Xuất Phát!`;
      } else {
        next = shiftHorseProgress(next, actor.id, mg.horseId, 6, notes);
        resultText = `Đội đã ra hết quân — Ngựa #${mg.horseId + 1} vọt tiến +6 bước!`;
      }
      break;
    }

    case 'rocket_boost': {
      next = shiftHorseProgress(next, actor.id, mg.horseId, 6, notes);
      resultText = `Tên lửa khai hỏa! Ngựa #${mg.horseId + 1} phóng thẳng +6 bước!`;
      break;
    }

    case 'black_hole': {
      let affected = 0;
      next = {
        ...next,
        players: next.players.map((p) => {
          if (p.id === actor.id) return p;
          return {
            ...p,
            horses: p.horses.map((h) => {
              if (h.status !== 'track') return h;
              affected++;
              return { ...h, progress: Math.max(0, h.progress - 3) };
            }),
          };
        }),
      };
      resultText =
        affected > 0
          ? `Hố đen hút lùi 3 bước của ${affected} ngựa đối thủ trên đường đua!`
          : 'Chưa có ngựa đối thủ trên đường đua — nhưng bạn giữ trọn lợi thế!';
      break;
    }

    case 'shield_armor': {
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === actor.id
            ? {
                ...p,
                horses: p.horses.map((h) =>
                  h.id === mg.horseId ? { ...h, shield: true } : h
                ),
              }
            : p
        ),
      };
      next = shiftHorseProgress(next, actor.id, mg.horseId, 2, notes);
      resultText = `Ngựa #${mg.horseId + 1} khoác Khiên Giáp miễn nhiễm 1 cú đá & tiến +2 bước!`;
      break;
    }

    case 'reverse_turn': {
      const newDir: 1 | -1 = next.turnDirection === 1 ? -1 : 1;
      next = { ...next, turnDirection: newDir };
      next = shiftHorseProgress(next, actor.id, mg.horseId, 3, notes);
      resultText = `Đảo ngược chiều lượt chơi cả bàn & Ngựa #${mg.horseId + 1} tiến +3 bước!`;
      break;
    }

    case 'extra_roll': {
      next = { ...next, pendingExtraTurn: true };
      resultText = `${actor.name} hồi thể lực tức thì — được THÊM 1 LƯỢT tung xúc xắc nữa!`;
      break;
    }

    case 'drop_mine_behind': {
      const actorHorse = actor.horses.find((h) => h.id === mg.horseId)!;
      if (actorHorse.status === 'track') {
        const behindTrack = wrapTrack(actor.startTile + actorHorse.progress - 2);
        if (TRACK_TILES[behindTrack].type !== 'start_gate') {
          next = {
            ...next,
            mines: [
              ...next.mines.filter((m) => m.trackIndex !== behindTrack),
              { trackIndex: behindTrack, ownerId: actor.id },
            ],
          };
        }
      }
      next = shiftHorseProgress(next, actor.id, mg.horseId, 2, notes);
      resultText = `Đã rải mìn sau lưng & Ngựa #${mg.horseId + 1} tiến thêm +2 bước!`;
      break;
    }

    case 'nudge_reload': {
      next = {
        ...next,
        players: next.players.map((p) =>
          p.id === actor.id ? { ...p, nudgeTokens: Math.min(3, p.nudgeTokens + 1) } : p
        ),
      };
      next = shiftHorseProgress(next, actor.id, mg.horseId, 3, notes);
      resultText = `Nhận +1 Thẻ Bẻ Xúc Xắc ±1 & Ngựa #${mg.horseId + 1} tiến thêm +3 bước!`;
      break;
    }
  }

  const fullText = notes.length > 0 ? `${resultText} (${notes.join(' · ')})` : resultText;
  next = addLog(next, `⚡ Lật Kèo (${mg.card.title}): ${fullText}`, 'twist');

  return {
    ...next,
    activeMiniGame: {
      ...mg,
      rolled: diceRoll ?? null,
      resultText: fullText,
      done: true,
    },
  };
}

export function closeCompletedMiniGame(state: GameState): GameState {
  if (!state.activeMiniGame || !state.activeMiniGame.done) return state;
  return finishTurnOrContinue(state);
}
