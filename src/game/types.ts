export type DieValue = 1 | 2 | 3 | 4 | 5 | 6;

export type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type TrackTileType =
  | 'normal'
  | 'start_gate'
  | 'safe_star'
  | 'turbo'
  | 'twist'
  | 'mine_pad'
  | 'duel'
  | 'taixiu';

export interface TrackCoord {
  index: number; // 0..39
  row: number; // 0..10
  col: number; // 0..10
  type: TrackTileType;
  ownerCorner?: number; // 0..3 for start_gate
  label?: string;
}

export type GlobalRuleId =
  | 'normal'
  | 'turbo_plus1'
  | 'kick_extra_turn'
  | 'open_gates'
  | 'no_safe_zones';

export interface GlobalRuleInfo {
  id: GlobalRuleId;
  title: string;
  description: string;
}

export type PlayerEmblem = 'crown' | 'sun' | 'wave' | 'clover';

export type HorseStatus = 'yard' | 'track' | 'home';

export interface Horse {
  id: number; // 0..3 within player
  playerId: number;
  status: HorseStatus;
  /**
   * yard: -1
   * track: 0..39 (relative steps from player's startTile)
   * home: 1..4 (occupied victory stair slot, 4 is closest to center crown)
   */
  progress: number;
  shield: boolean;
}

export interface PlayerStats {
  turns: number;
  doubles: number;
  kicks: number;
  twists: number;
  miniGamesWon: number;
}

export interface Player {
  id: number;
  corner: number; // 0 (TL Red), 1 (TR Amber), 2 (BR Blue), 3 (BL Purple)
  startTile: number; // 0, 10, 20, 30
  name: string;
  color: string;
  lightBg: string;
  borderColor: string;
  emblem: PlayerEmblem;
  horses: Horse[];
  nudgeTokens: number; // Secret Tweak: adjust 1 die by ±1!
  stats: PlayerStats;
}

export interface PlacedMine {
  trackIndex: number; // 0..39
  ownerId: number;
}

export interface DiceComboInfo {
  d1: DieValue;
  d2: DieValue;
  sum: number;
  isDouble: boolean;
  isTripleDoubleBust: boolean;
  isSumSeven: boolean;
  canSpawn: boolean;
  headline: string | null;
}

export type DiceUseKind = 'merge' | 'die0' | 'die1';

export interface LegalHorseMove {
  id: string;
  horseId: number;
  diceUse: DiceUseKind;
  diceConsumedIndices: number[]; // indices into remainingDice
  action: 'spawn' | 'move';
  steps: number; // effective steps (including +1 under turbo_plus1)
  fromTrackIndex: number | null;
  toStatus: 'track' | 'home';
  toTrackIndex: number | null; // 0..39 if toStatus === 'track'
  toHomeSlot: number | null; // 1..4 if toStatus === 'home'
  willKick: { playerId: number; horseId: number; playerName: string }[];
  willHitEnemyMine: boolean;
  landingTileType: TrackTileType | 'home';
  label: string;
  badge?: string;
}

export type TaiXiuChoice = 'xiu' | 'tai' | 'seven';

export interface TaiXiuHorseMiniGame {
  kind: 'taixiu';
  horseId: number;
  choice: TaiXiuChoice | null;
  rolled: [DieValue, DieValue] | null;
  resultText: string | null;
  done: boolean;
}

export interface DuelHorseMiniGame {
  kind: 'duel';
  challengerHorseId: number;
  targetPlayerId: number | null;
  targetHorseId: number | null;
  round: number;
  challengerRoll: [DieValue, DieValue] | null;
  opponentRoll: [DieValue, DieValue] | null;
  resultText: string | null;
  done: boolean;
}

export interface PlaceMineMiniGame {
  kind: 'place_mine';
  placedTrackIndex: number | null;
  done: boolean;
}

export type TwistCardId =
  | 'swap_frontrunner'
  | 'free_spawn'
  | 'rocket_boost'
  | 'black_hole'
  | 'shield_armor'
  | 'reverse_turn'
  | 'extra_roll'
  | 'double_sprint'
  | 'nudge_reload'
  | 'drop_mine_behind';

export interface TwistCard {
  id: TwistCardId;
  title: string;
  subtitle: string;
  description: string;
  needsDiceRoll?: boolean;
}

export interface TwistHorseMiniGame {
  kind: 'twist_card';
  horseId: number;
  card: TwistCard;
  rolled: [DieValue, DieValue] | null;
  resultText: string | null;
  done: boolean;
}

export type ActiveMiniGame =
  | TaiXiuHorseMiniGame
  | DuelHorseMiniGame
  | PlaceMineMiniGame
  | TwistHorseMiniGame;

export type TurnPhase = 'input_dice' | 'choose_action' | 'minigame';

export interface GameLogEntry {
  id: number;
  text: string;
  tone: 'neutral' | 'good' | 'bad' | 'twist';
}

export interface GameConfig {
  playerNames: string[];
  horsesPerPlayer: 2 | 3 | 4;
}

export interface GameState {
  screen: ScreenState;
  horsesPerPlayer: 2 | 3 | 4;
  players: Player[];
  currentPlayerIndex: number;
  turnDirection: 1 | -1;
  turnNumber: number;
  phase: TurnPhase;
  globalRule: GlobalRuleId;
  mines: PlacedMine[];
  selectedDie1: DieValue | null;
  selectedDie2: DieValue | null;
  remainingDice: DieValue[];
  diceLockedForTurn: boolean;
  nudgeUsedThisTurn: boolean;
  consecutiveDoubles: number;
  pendingExtraTurn: boolean;
  activeMiniGame: ActiveMiniGame | null;
  selectedHorseId: number | null;
  lastBanner: {
    id: number;
    title: string;
    detail: string;
    tone: 'neutral' | 'good' | 'bad' | 'twist';
  } | null;
  logs: GameLogEntry[];
  winnerId: number | null;
  nextEventId: number;
  twistDeckIndex: number;
}
