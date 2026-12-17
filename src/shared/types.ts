export type GameId =
  | 'chess'
  | 'dompic-wave'
  | 'dompic-frequency'
  | 'dompic-tower'
  | 'imposter'
  | 'i-betcha';

export interface GameCatalogEntry {
  id: GameId;
  name: string;
  category: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  hasPoints: boolean;
  scoringSummary: string;
  coverImage: string;
  accentHex: string;
  rules: string[];
}

export interface Player {
  id: string;
  name: string;
  wins: number;
  points: number;
  isHost: boolean;
  ownerClientId: string;
  connected: boolean;
  isLocalExtra?: boolean;
}

export interface RoundAward {
  playerId: string;
  playerName: string;
  placement: number; // 1, 2, 3, etc.
  pointsAwarded: number;
  winAwarded: number;
  detail?: string;
}

export interface RoundSummary {
  id: string;
  gameId: GameId;
  gameName: string;
  roundNumber: number;
  headline: string;
  subline: string;
  awards: RoundAward[];
  timestamp: number;
}

// --- Chess State ---
export interface ChessMatch {
  id: string;
  roundIndex: number;
  whiteId: string;
  blackId: string;
  fen: string;
  turn: 'w' | 'b';
  moves: string[];
  lastMove: { from: string; to: string } | null;
  status: 'active' | 'checkmate' | 'draw' | 'resigned';
  winnerId: string | null;
  loserId: string | null;
  endReason?: string;
}

export interface ChessGameState {
  gameId: 'chess';
  roundNumber: number;
  phase: 'playing' | 'results';
  bracketRound: number;
  activeMatches: ChessMatch[];
  currentMatchIndex: number;
  advancingIds: string[];
  eliminatedOrder: string[]; // earliest eliminated first
  championId: string | null;
}

// --- DompicWave State ---
export interface WaveGuess {
  playerId: string;
  playerName: string;
  frequency: number;
  difference: number;
}

export interface DompicWaveGameState {
  gameId: 'dompic-wave';
  roundNumber: number;
  phase: 'active' | 'results';
  targetFrequency: number;
  submittedPlayerIds: string[];
  guesses: WaveGuess[]; // hidden (empty) until results
}

// --- DompicFrequency State ---
export interface FrequencyPick {
  playerId: string;
  playerName: string;
  pickedMidi: number;
  pickedNote: string;
  pickedFrequency: number;
  semitoneDiff: number;
  differenceHz: number;
  elapsedMs: number;
}

export interface DompicFrequencyGameState {
  gameId: 'dompic-frequency';
  roundNumber: number;
  phase: 'active' | 'results';
  targetMidi: number;
  targetNote: string;
  targetFrequency: number;
  roundStartedAt: number;
  submittedPlayerIds: string[];
  picks: FrequencyPick[]; // hidden until results
}

// --- DompicTower State ---
export interface TowerLayer {
  index: number;
  blocks: [boolean, boolean, boolean]; // left, center, right
}

export interface DompicTowerGameState {
  gameId: 'dompic-tower';
  roundNumber: number;
  phase: 'playing' | 'collapsed';
  layers: TowerLayer[];
  turnOrder: string[];
  turnIndex: number;
  wobble: number; // 0 to 100
  movesCount: number;
  lastPull: {
    playerId: string;
    playerName: string;
    layerIndex: number;
    slot: 0 | 1 | 2;
    wobbleDelta: number;
  } | null;
  lastSafePlayerId: string | null;
  collapsedByPlayerId: string | null;
  winnerId: string | null;
}

// --- Imposter State ---
export interface ImposterClue {
  playerId: string;
  playerName: string;
  clue: string;
}

export interface ImposterGameState {
  gameId: 'imposter';
  roundNumber: number;
  phase: 'reveal' | 'clues' | 'vote' | 'results';
  category: string;
  // Personalized per-viewer map: only reveals secretWord for viewer's crewmate slots
  secretWordByPlayerId: Record<string, string | null>;
  imposterIds: string[]; // empty until results phase!
  revealedPlayerIds: string[];
  clues: ImposterClue[];
  clueOrder: string[];
  clueTurnIndex: number;
  votedPlayerIds: string[];
  votes: Record<string, string>; // voterId -> suspectId (hidden until results)
  eliminatedPlayerId: string | null;
  impostersCaught: boolean | null;
  revealedSecretWord: string | null;
}

// --- I betcha! State ---
export interface BetchaGuess {
  playerId: string;
  playerName: string;
  value: number;
  difference: number; // hidden (0) until results
}

export interface BetchaPayout {
  playerId: string;
  playerName: string;
  wagered: number;
  wonOnCorrect: number;
  lostOnWrong: number;
  finalCash: number;
  netChange: number;
  guessValue: number;
  guessDiff: number;
}

export interface IBetchaGameState {
  gameId: 'i-betcha';
  roundNumber: number;
  phase: 'answering' | 'betting' | 'results';
  prompt: string;
  unit: string;
  submittedAnswerIds: string[];
  guesses: BetchaGuess[]; // empty until betting phase
  submittedBetIds: string[];
  betsByPlayerId: Record<string, Record<string, number>>; // hidden until results
  actualAnswer: number | null; // hidden until results
  factNote: string | null; // hidden until results
  winningAnswerPlayerIds: string[]; // closest guesser(s), hidden until results
  payouts: BetchaPayout[]; // empty until results
}

export type ActiveGameState =
  | ChessGameState
  | DompicWaveGameState
  | DompicFrequencyGameState
  | DompicTowerGameState
  | ImposterGameState
  | IBetchaGameState;

export interface PublicRoomSummary {
  code: string;
  name: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  hasPassword: boolean;
  activeGameName: string | null;
  createdAt: number;
}

export interface LobbyState {
  code: string;
  name: string;
  isPublic: boolean;
  hasPassword: boolean;
  hostPassword?: string | null;
  hostClientId: string;
  players: Player[];
  selectedGameId: GameId;
  activeGame: ActiveGameState | null;
  lastRoundSummary: RoundSummary | null;
  roundHistory: RoundSummary[];
  createdAt: number;
}

export type ServerMessage =
  | { type: 'lobby:state'; lobby: LobbyState; clientId: string }
  | { type: 'lobby:error'; message: string }
  | { type: 'lobby:left' }
  | { type: 'rooms:list'; rooms: PublicRoomSummary[] };

export type ClientMessage =
  | {
      type: 'lobby:create';
      playerName: string;
      roomName?: string;
      isPublic?: boolean;
      password?: string;
      clientId: string;
      playAlone?: boolean;
    }
  | { type: 'lobby:join'; code: string; playerName: string; password?: string; clientId: string }
  | { type: 'lobby:rejoin'; code: string; clientId: string }
  | { type: 'lobby:leave' }
  | { type: 'rooms:subscribe' }
  | { type: 'lobby:update_security'; isPublic?: boolean; password: string | null }
  | { type: 'lobby:add_local_player'; name: string }
  | { type: 'lobby:remove_player'; playerId: string }
  | { type: 'lobby:select_game'; gameId: GameId }
  | { type: 'game:start'; gameId: GameId }
  | { type: 'game:next_round' }
  | { type: 'game:return_to_lobby' }
  | { type: 'chess:move'; matchId: string; from: string; to: string; promotion?: string }
  | { type: 'chess:resign'; matchId: string; playerId: string }
  | { type: 'wave:submit'; playerId: string; frequency: number }
  | { type: 'frequency:submit'; playerId: string; midi: number; elapsedMs: number }
  | { type: 'tower:pull'; playerId: string; layerIndex: number; slot: 0 | 1 | 2 }
  | { type: 'imposter:confirm_reveal'; playerId: string }
  | { type: 'imposter:start_clues' }
  | { type: 'imposter:submit_clue'; playerId: string; clue: string }
  | { type: 'imposter:skip_to_vote' }
  | { type: 'imposter:cast_vote'; voterId: string; suspectId: string }
  | { type: 'betcha:answer'; playerId: string; value: number }
  | { type: 'betcha:bet'; playerId: string; bets: Record<string, number> };
