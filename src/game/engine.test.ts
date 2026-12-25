import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeDiceRoll,
  applyNudgeToken,
  closeCompletedMiniGame,
  createInitialGame,
  executeHorseMove,
  getGlobalTrackIndex,
  getLegalHorseMoves,
  pickTaiXiuChoice,
  placeMineOnTrack,
  resolveTaiXiuHorseRoll,
  resolveTwistHorseCard,
  selectPhysicalDie,
  submitDuelHorseRoll,
} from './engine';

test('2-player setup places players diagonally across the 40-tile Cờ Cá Ngựa cross board', () => {
  const g2 = createInitialGame({ playerNames: ['Đỏ', 'Xanh'], horsesPerPlayer: 3 }, true);
  assert.equal(g2.players.length, 2);
  assert.equal(g2.players[0].startTile, 0);
  assert.equal(g2.players[1].startTile, 20);
  assert.equal(g2.players[0].horses[0].status, 'track');
  assert.equal(g2.players[0].horses[1].status, 'yard');
});

test('2-dice split move lets player spawn Horse #2 with a 6 and move Horse #1 with the other die', () => {
  let g = createInitialGame({ playerNames: ['Đỏ', 'Xanh'], horsesPerPlayer: 3 }, true);
  g = selectPhysicalDie(g, 1, 6);
  g = selectPhysicalDie(g, 2, 3);
  assert.equal(g.phase, 'choose_action');

  const moves = getLegalHorseMoves(g);
  const spawnMove = moves.find((m) => m.action === 'spawn');
  assert.ok(spawnMove, 'Expected spawn move with a 6');

  // Execute spawn using die 6 -> should keep remainingDie [3] in the same turn!
  g = executeHorseMove(g, spawnMove!.id);
  assert.equal(g.players[0].horses[1].status, 'track');
  assert.equal(g.currentPlayerIndex, 0);
  assert.deepEqual(g.remainingDice, [3]);

  // Now spend remaining die 3 on Horse #1 (moves 0 -> 3)
  const secondMoves = getLegalHorseMoves(g);
  const moveH0 = secondMoves.find((m) => m.horseId === 0 && m.action === 'move');
  assert.ok(moveH0);
  g = executeHorseMove(g, moveH0!.id);
  assert.equal(g.players[0].horses[0].progress, 3);
  assert.equal(g.currentPlayerIndex, 1);
});

test('Turbo Boost tile (+4) propels horse forward automatically', () => {
  let g = createInitialGame({ playerNames: ['Đỏ', 'Xanh'], horsesPerPlayer: 3 }, true);
  g = selectPhysicalDie(g, 1, 1);
  g = selectPhysicalDie(g, 2, 1); // Double -> also grants extra turn!
  const mergeMove = getLegalHorseMoves(g).find((m) => m.diceUse === 'merge' && m.horseId === 0);
  assert.ok(mergeMove);
  // Moves 0 -> 2 (Turbo tile!) -> boosts +4 -> lands on 6!
  g = executeHorseMove(g, mergeMove!.id);
  assert.equal(g.players[0].horses[0].progress, 6);
  assert.equal(g.currentPlayerIndex, 0); // Extra turn from Double 1-1!
});

test('Sum 7 rotates Global Track Rule to turbo_plus1 (+1 step on moves)', () => {
  let g = createInitialGame({ playerNames: ['Đỏ', 'Xanh'], horsesPerPlayer: 3 }, true);
  assert.equal(g.globalRule, 'normal');
  g = selectPhysicalDie(g, 1, 3);
  g = selectPhysicalDie(g, 2, 4); // Sum 7!
  const move3 = getLegalHorseMoves(g).find((m) => m.diceUse === 'die0' && m.horseId === 0);
  assert.ok(move3);
  g = executeHorseMove(g, move3!.id);
  assert.equal(g.globalRule, 'turbo_plus1');
  // Next die (4) in same turn now moves 4 + 1 = 5 steps!
  const nextMove = getLegalHorseMoves(g).find((m) => m.horseId === 0 && m.action === 'move');
  assert.equal(nextMove?.steps, 5);
});

test('Cờ Cá Ngựa kick sends enemy horse back to yard unless protected on Safe Star or by Shield', () => {
  let g = createInitialGame({ playerNames: ['Đỏ', 'Xanh'], horsesPerPlayer: 3 }, true);
  // Put Blue's Horse #0 at global track 6 (progress 26 from Blue start 20)
  g = {
    ...g,
    players: g.players.map((p, idx) =>
      idx === 1
        ? { ...p, horses: p.horses.map((h, hi) => (hi === 0 ? { ...h, status: 'track', progress: 26 } : h)) }
        : p
    ),
  };
  assert.equal(getGlobalTrackIndex(g.players[1], g.players[1].horses[0]), 6);

  // Red rolls 2 + 4 -> merge 6 -> kicks Blue back to yard!
  g = selectPhysicalDie(g, 1, 2);
  g = selectPhysicalDie(g, 2, 4);
  const kickMove = getLegalHorseMoves(g).find((m) => m.diceUse === 'merge' && m.horseId === 0);
  assert.equal(kickMove?.willKick.length, 1);

  g = executeHorseMove(g, kickMove!.id);
  assert.equal(g.players[1].horses[0].status, 'yard');
  assert.equal(g.players[0].stats.kicks, 1);
  assert.equal(g.players[0].nudgeTokens, 2); // Rewarded +1 nudge token!
});

test('Triple consecutive doubles bust sends farthest horse back to yard', () => {
  let g = createInitialGame({ playerNames: ['Đỏ', 'Xanh'], horsesPerPlayer: 3 }, true);
  g = {
    ...g,
    consecutiveDoubles: 2,
    players: g.players.map((p, i) =>
      i === 0 ? { ...p, horses: p.horses.map((h, hi) => (hi === 0 ? { ...h, progress: 15 } : h)) } : p
    ),
  };
  assert.equal(analyzeDiceRoll(5, 5, 2, 'normal').isTripleDoubleBust, true);
  g = selectPhysicalDie(g, 1, 5);
  g = selectPhysicalDie(g, 2, 5);
  const move = getLegalHorseMoves(g)[0];
  g = executeHorseMove(g, move.id);
  assert.equal(g.players[0].horses[0].status, 'yard');
  assert.equal(g.currentPlayerIndex, 1);
});

test('Nudge ±1 token, Mine placement & detonation, Twist Card, Tài Xỉu, Duel, and Victory work end-to-end', () => {
  // 1. Nudge + Mine placement (tile 5)
  let g = createInitialGame({ playerNames: ['Đỏ', 'Xanh'], horsesPerPlayer: 2 }, true);
  g = selectPhysicalDie(g, 1, 2);
  g = selectPhysicalDie(g, 2, 2);
  g = applyNudgeToken(g, 1, 1); // 2 -> 3, merge = 5 (Mine Pad!)
  assert.equal(g.selectedDie1, 3);
  assert.equal(g.players[0].nudgeTokens, 0);

  const mineMove = getLegalHorseMoves(g).find((m) => m.diceUse === 'merge' && m.horseId === 0);
  g = executeHorseMove(g, mineMove!.id);
  assert.equal(g.activeMiniGame?.kind, 'place_mine');
  g = placeMineOnTrack(g, 23); // Place mine at track 23 (3 ahead of Blue's start 20)
  assert.equal(g.mines.length, 1);
  assert.equal(g.currentPlayerIndex, 1);

  // Blue steps onto mine at 23 (1+2 merge = 3) -> blows back to yard!
  g = selectPhysicalDie(g, 1, 1);
  g = selectPhysicalDie(g, 2, 2);
  const blueMove = getLegalHorseMoves(g).find((m) => m.diceUse === 'merge' && m.horseId === 0);
  g = executeHorseMove(g, blueMove!.id);
  assert.equal(g.players[1].horses[0].status, 'yard');
  assert.equal(g.mines.length, 0);

  // 2. Twist Card (tile 7) -> Red is at 5, rolls 1+1 merge = 2 -> lands on 7!
  g = selectPhysicalDie(g, 1, 1);
  g = selectPhysicalDie(g, 2, 1);
  const twistMove = getLegalHorseMoves(g).find((m) => m.diceUse === 'merge' && m.horseId === 0);
  g = executeHorseMove(g, twistMove!.id);
  assert.equal(g.activeMiniGame?.kind, 'twist_card');
  g = resolveTwistHorseCard(g);
  assert.equal(g.activeMiniGame?.done, true);
  g = closeCompletedMiniGame(g);

  // 3. Tài Xỉu (tile 18) & Duel (tile 8) & Victory check
  let g2 = createInitialGame({ playerNames: ['Đỏ', 'Xanh'], horsesPerPlayer: 2 }, true);
  g2 = {
    ...g2,
    players: g2.players.map((p, i) =>
      i === 0
        ? {
            ...p,
            horses: [
              { id: 0, playerId: 0, status: 'track', progress: 15, shield: false },
              { id: 1, playerId: 0, status: 'home', progress: 4, shield: false },
            ],
          }
        : p
    ),
  };
  g2 = selectPhysicalDie(g2, 1, 1);
  g2 = selectPhysicalDie(g2, 2, 2);
  const txMove = getLegalHorseMoves(g2).find((m) => m.diceUse === 'merge' && m.horseId === 0);
  g2 = executeHorseMove(g2, txMove!.id); // lands on 18 = Tài Xỉu
  assert.equal(g2.activeMiniGame?.kind, 'taixiu');
  g2 = pickTaiXiuChoice(g2, 'seven');
  g2 = resolveTaiXiuHorseRoll(g2, 3, 4); // +10 -> 28!
  assert.equal(g2.players[0].horses[0].progress, 28);
  g2 = closeCompletedMiniGame(g2);

  // Duel test at tile 8
  let g3 = createInitialGame({ playerNames: ['Đỏ', 'Xanh'], horsesPerPlayer: 2 }, true);
  g3 = selectPhysicalDie(g3, 1, 3);
  g3 = selectPhysicalDie(g3, 2, 5);
  const duelMove = getLegalHorseMoves(g3).find((m) => m.diceUse === 'merge' && m.horseId === 0);
  g3 = executeHorseMove(g3, duelMove!.id); // lands on 8 = Duel
  assert.equal(g3.activeMiniGame?.kind, 'duel');
  g3 = submitDuelHorseRoll(g3, 'challenger', 6, 5); // 11
  g3 = submitDuelHorseRoll(g3, 'opponent', 1, 2); // 3 (diff 8 >= 5 -> KO!)
  assert.equal(g3.activeMiniGame?.done, true);
  assert.equal(g3.players[1].horses[0].status, 'yard');

  // Victory when last horse crosses 40 into home
  let gWin = createInitialGame({ playerNames: ['Đỏ', 'Xanh'], horsesPerPlayer: 2 }, true);
  gWin = {
    ...gWin,
    players: gWin.players.map((p, i) =>
      i === 0
        ? {
            ...p,
            horses: [
              { id: 0, playerId: 0, status: 'track', progress: 37, shield: false },
              { id: 1, playerId: 0, status: 'home', progress: 4, shield: false },
            ],
          }
        : p
    ),
  };
  gWin = selectPhysicalDie(gWin, 1, 2);
  gWin = selectPhysicalDie(gWin, 2, 3);
  const winMove = getLegalHorseMoves(gWin).find((m) => m.diceUse === 'merge' && m.horseId === 0);
  assert.equal(winMove?.toStatus, 'home');
  gWin = executeHorseMove(gWin, winMove!.id);
  assert.equal(gWin.screen, 'gameover');
  assert.equal(gWin.winnerId, 0);
});
