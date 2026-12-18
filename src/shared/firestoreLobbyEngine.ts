import { Chess } from 'chess.js';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  createInitialCustomRuntime,
  createStarterBlockGame,
  dispatchCustomBlockEvent,
} from './blockRuntime';
import type { CustomGameDefinition, CustomGameRuntimeState } from './customGameTypes';
import { computeRankRoundOutcome, pickRankThemeSet } from './rankThemes';
import type {
  ActiveGameState,
  BetchaGuess,
  BetchaPayout,
  ChessGameState,
  ChessMatch,
  ClientMessage,
  CustomActiveGameState,
  DompicFrequencyGameState,
  DompicRankGameState,
  DompicRankSettings,
  DompicSketchGameState,
  DompicTowerGameState,
  DompicWaveGameState,
  DrawingStroke,
  GameId,
  IBetchaGameState,
  ImposterGameState,
  LobbyState,
  MatchPodiumEntry,
  Player,
  PromptDrawGameState,
  PublicRoomSummary,
  RoundAward,
  RoundSummary,
  TowerLayer,
} from './types';

interface RoomSecretState {
  imposter?: {
    secretWord: string;
    imposterIds: string[];
    votes: Record<string, string>;
  };
  wave?: {
    guesses: Array<{ playerId: string; playerName: string; frequency: number; difference: number }>;
  };
  frequency?: {
    picks: Array<{
      playerId: string;
      playerName: string;
      pickedMidi: number;
      pickedNote: string;
      pickedFrequency: number;
      semitoneDiff: number;
      differenceHz: number;
      elapsedMs: number;
    }>;
  };
  betcha?: {
    actualAnswer: number;
    factNote: string;
    answers: Record<string, number>;
    betsByPlayerId: Record<string, Record<string, number>>;
  };
  sketch?: {
    secretWord: string;
    drawingEndsAt: number | null;
  };
  promptDraw?: {
    promptsByPlayerId: Record<string, string>;
    drawingsByPlayerId: Record<string, DrawingStroke[]>;
    votesByVoterId: Record<string, string>;
  };
  rank?: {
    setsByPlayerId: Record<string, { theme: string; words: string[] }>;
    rankingsByPlayerId: Record<string, string[]>;
  };
}

interface MatchSeriesState {
  gameKey: string;
  roundNumber: number;
  totalRounds: number;
  scores: Record<string, number>;
  tieBreakers: Record<string, number>;
  sketchDrawerOrder?: string[];
  promptPool?: Array<{ id: string; authorId: string; authorName: string; text: string }>;
  rankSetsPool?: Array<{
    id: string;
    authorId: string;
    authorName: string;
    theme: string;
    words: string[];
  }>;
  usedRankThemes?: string[];
}

export interface InternalFirestoreRoom {
  state: LobbyState;
  password: string | null;
  secrets: RoomSecretState;
  matchSeries: MatchSeriesState | null;
}

const starterCustomGame = createStarterBlockGame('Dompic');
starterCustomGame.id = 'custom-starter-speedtap';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MIN_PIANO_MIDI = 21;
const MAX_PIANO_MIDI = 108;

function midiToNoteName(midi: number): string {
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[midi % 12]}${octave}`;
}

function midiToFrequency(midi: number): number {
  return Math.round(440 * Math.pow(2, (midi - 69) / 12) * 10) / 10;
}

const IMPOSTER_WORD_DECK: Array<{ category: string; words: string[] }> = [
  {
    category: 'Food & Drink',
    words: ['Espresso', 'Croissant', 'Ramen', 'Tiramisu', 'Avocado', 'Pancakes', 'Sushi', 'Pretzel'],
  },
  {
    category: 'Places',
    words: ['Lighthouse', 'Subway Station', 'Rooftop Bar', 'Observatory', 'Library', 'Bowling Alley', 'Airport', 'Bakery'],
  },
  {
    category: 'Everyday Objects',
    words: ['Umbrella', 'Compass', 'Typewriter', 'Flashlight', 'Backpack', 'Sunglasses', 'Thermos', 'Keychain'],
  },
  {
    category: 'Animals',
    words: ['Penguin', 'Octopus', 'Chameleon', 'Flamingo', 'Hedgehog', 'Dolphin', 'Koala', 'Falcon'],
  },
  {
    category: 'Games & Tech',
    words: ['Synthesizer', 'Joystick', 'Chessboard', 'Headphones', 'Microphone', 'Arcade Cabinet', 'Telescope', 'Drone'],
  },
  {
    category: 'Movies & Pop',
    words: ['Time Machine', 'Treasure Map', 'Spotlight', 'Secret Agent', 'Space Shuttle', 'Roller Coaster', 'Magic Trick', 'Vinyl Record'],
  },
];

const BETCHA_FACTS: Array<{ prompt: string; answer: number; unit: string; note: string }> = [
  { prompt: 'Egypt has ____ pyramids.', answer: 118, unit: 'pyramids', note: 'There are 118 documented ancient pyramids in Egypt.' },
  { prompt: 'An adult human body has ____ bones.', answer: 206, unit: 'bones', note: 'Babies are born with ~270, which fuse into 206 adult bones.' },
  { prompt: 'The Eiffel Tower has ____ steps from the ground to the top.', answer: 1665, unit: 'steps', note: 'Climbing all the way to the summit is 1,665 steps.' },
  { prompt: 'A standard grand piano has ____ keys.', answer: 88, unit: 'keys', note: '52 white keys and 36 black keys make 88 total.' },
  { prompt: 'Mount Everest is ____ meters tall.', answer: 8849, unit: 'meters', note: 'Official elevation is 8,848.86 meters above sea level.' },
  { prompt: 'Sweden has approximately ____ islands.', answer: 267570, unit: 'islands', note: 'Sweden has more islands than any other country (~267,570).' },
  { prompt: 'Jupiter has ____ confirmed moons.', answer: 95, unit: 'moons', note: 'Astronomers have confirmed 95 moons orbiting Jupiter.' },
  { prompt: 'A standard golf ball has around ____ dimples.', answer: 336, unit: 'dimples', note: 'Most classic golf balls feature 336 dimples for lift.' },
  { prompt: 'The Great Wall of China spans ____ km in total.', answer: 21196, unit: 'km', note: 'All branches together measure 21,196 kilometers.' },
  { prompt: 'A cheetah can sprint up to ____ km/h.', answer: 120, unit: 'km/h', note: 'Cheetahs top out near 120 km/h (75 mph) in short bursts.' },
  { prompt: 'Honeybees flap their wings ____ times per second.', answer: 200, unit: 'flaps/sec', note: 'That rapid 200 Hz buzz creates their signature hum.' },
  { prompt: 'The RMS Titanic sank in the year ____.', answer: 1912, unit: 'year', note: 'The Titanic sank on April 15, 1912.' },
  { prompt: 'A single bolt of lightning heats the air to ____ °C.', answer: 30000, unit: '°C', note: 'Roughly 30,000 °C — about 5x hotter than the Sun’s surface.' },
  { prompt: 'There are ____ cards in a standard Uno deck.', answer: 108, unit: 'cards', note: 'A classic Uno deck contains 108 cards.' },
  { prompt: 'A full marathon is ____ meters long.', answer: 42195, unit: 'meters', note: '42.195 km (26.2 miles) is the official marathon distance.' },
  { prompt: 'Octopuses have ____ hearts.', answer: 3, unit: 'hearts', note: 'Two pump blood to the gills, and one pumps to the body.' },
  { prompt: 'Sharks have existed on Earth for ____ million years.', answer: 400, unit: 'million yrs', note: 'Fossil scales show sharks predate trees at ~400 million years.' },
  { prompt: 'There are ____ squares on a standard chessboard.', answer: 64, unit: 'squares', note: 'An 8x8 grid equals 64 squares.' },
  { prompt: 'The deepest point in the ocean is ____ meters down.', answer: 10935, unit: 'meters', note: 'Challenger Deep in the Mariana Trench reaches ~10,935 m.' },
  { prompt: 'The average cumulus cloud weighs about ____ metric tons.', answer: 500, unit: 'tons', note: 'All those tiny water droplets add up to ~500 metric tons.' },
  { prompt: 'A regulation NBA basketball hoop is ____ inches in diameter.', answer: 18, unit: 'inches', note: 'An NBA rim measures 18 inches (45.7 cm) across.' },
  { prompt: 'There are ____ bones in a giraffe’s neck.', answer: 7, unit: 'bones', note: 'Just like humans, giraffes only have 7 neck vertebrae!' },
];

const GAME_NAMES: Record<GameId, string> = {
  'dompic-wave': 'DompicWave',
  'dompic-frequency': 'DompicFrequency',
  chess: 'Chess',
  'dompic-tower': 'DompicTower',
  imposter: 'Imposter',
  'i-betcha': 'I betcha!',
  'dompic-sketch': 'DompicSketch',
  'prompt-draw': 'PromptDraw',
  'dompic-rank': 'DompicRANK',
  custom: 'Custom Game',
};

const MATCH_TOTAL_ROUNDS: Record<Exclude<GameId, 'custom'>, number> = {
  chess: 1,
  'dompic-wave': 5,
  'dompic-frequency': 5,
  'dompic-tower': 5,
  imposter: 5,
  'i-betcha': 5,
  'dompic-sketch': 3,
  'prompt-draw': 2,
  'dompic-rank': 5,
};

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function makeRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Firestore forbids `undefined` field values AND nested arrays (e.g. `[[x, y]]` in DrawingStroke.points).
 * We cleanly strip `undefined` and wrap any array nested inside another array as `{ __fsArr: [...] }`.
 */
function encodeValueForFirestore(value: unknown, insideArray = false): unknown {
  if (Array.isArray(value)) {
    const mapped = value.map((item) => encodeValueForFirestore(item, true));
    if (insideArray) {
      return { __fsArr: mapped };
    }
    return mapped;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = encodeValueForFirestore(v, false);
      }
    }
    return out;
  }
  return value;
}

function decodeValueFromFirestore(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => decodeValueFromFirestore(item));
  }
  if (value !== null && typeof value === 'object') {
    const rec = value as Record<string, unknown>;
    if (Array.isArray(rec.__fsArr) && Object.keys(rec).length === 1) {
      return rec.__fsArr.map((item) => decodeValueFromFirestore(item));
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rec)) {
      out[k] = decodeValueFromFirestore(v);
    }
    return out;
  }
  return value;
}

function getActiveGameDisplayName(game: ActiveGameState | null): string {
  if (!game) return '';
  if (game.gameId === 'custom') return game.definition.name.slice(0, 64);
  return GAME_NAMES[game.gameId] || '';
}

function roomDocToInternal(raw: Record<string, unknown>): InternalFirestoreRoom | null {
  if (!raw || !raw.lobbyState) return null;
  const decodedState = decodeValueFromFirestore(raw.lobbyState) as LobbyState;
  const decodedSecrets = decodeValueFromFirestore(raw.secrets || {}) as RoomSecretState;
  const decodedSeriesRaw = decodeValueFromFirestore(raw.matchSeries || {}) as Record<string, unknown>;
  const matchSeries =
    decodedSeriesRaw && typeof decodedSeriesRaw.gameKey === 'string'
      ? (decodedSeriesRaw as unknown as MatchSeriesState)
      : null;

  return {
    state: decodedState,
    password: raw.roomPassword ? String(raw.roomPassword) : null,
    secrets: decodedSecrets || {},
    matchSeries,
  };
}

export function sanitizeFirestoreLobbyForViewer(
  rawDoc: Record<string, unknown>,
  viewerClientId: string,
): { lobby: LobbyState; sketchDrawingEndsAt: number | null } | null {
  const internal = roomDocToInternal(rawDoc);
  if (!internal) return null;

  const lobby = structuredClone(internal.state);
  lobby.hasPassword = Boolean(internal.password);
  lobby.hostPassword = internal.state.hostClientId === viewerClientId ? internal.password : null;

  const active = lobby.activeGame;
  let sketchDrawingEndsAt: number | null = null;

  if (active && active.gameId === 'imposter' && active.phase !== 'results') {
    const secret = internal.secrets.imposter;
    const maskedWords: Record<string, string | null> = {};
    for (const player of lobby.players) {
      if (player.ownerClientId === viewerClientId && secret) {
        maskedWords[player.id] = secret.imposterIds.includes(player.id) ? null : secret.secretWord;
      }
    }
    active.secretWordByPlayerId = maskedWords;
    active.imposterIds = [];
    active.votes = {};
    active.revealedSecretWord = null;
  }

  if (active && active.gameId === 'dompic-sketch') {
    sketchDrawingEndsAt = internal.secrets.sketch?.drawingEndsAt ?? null;
    if (active.phase === 'drawing' && sketchDrawingEndsAt) {
      active.timeRemaining = Math.max(0, Math.ceil((sketchDrawingEndsAt - Date.now()) / 1000));
    }
    if (active.phase !== 'results') {
      const isDrawerViewer = lobby.players.some(
        (p) => p.id === active.drawerId && p.ownerClientId === viewerClientId,
      );
      active.revealedWord = isDrawerViewer
        ? internal.secrets.sketch?.secretWord || null
        : null;
    }
  }

  if (active && active.gameId === 'prompt-draw') {
    if (active.phase === 'prompt_submit' || active.phase === 'drawing') {
      active.submissions = [];
      active.votesByVoterId = {};
    } else if (active.phase === 'voting') {
      active.votesByVoterId = {};
    }
  }

  return { lobby, sketchDrawingEndsAt };
}

function buildUpdateFieldsFromInternal(internal: InternalFirestoreRoom) {
  const host = internal.state.players.find((p) => p.isHost) || internal.state.players[0];
  const hostName = (host?.name || 'Host').slice(0, 32) || 'Host';
  const cleanPassword = (internal.password || '').slice(0, 32);

  return {
    name: (internal.state.name || 'Party Room').slice(0, 48) || 'Party Room',
    isPublic: Boolean(internal.state.isPublic),
    hasPassword: Boolean(cleanPassword),
    roomPassword: cleanPassword,
    hostClientId: (internal.state.hostClientId || 'host').slice(0, 64),
    hostName,
    playerCount: Math.max(1, Math.min(32, internal.state.players.length)),
    activeGameName: getActiveGameDisplayName(internal.state.activeGame),
    lobbyState: encodeValueForFirestore({
      ...internal.state,
      hasPassword: Boolean(cleanPassword),
      hostPassword: null,
    }),
    secrets: encodeValueForFirestore(internal.secrets || {}),
    matchSeries: encodeValueForFirestore(internal.matchSeries || {}),
    updatedAt: serverTimestamp(),
  };
}

// --- Shared Game Logic Helpers (exact parity with server.ts) ---

function recordRoundSummary(
  internal: InternalFirestoreRoom,
  gameId: GameId,
  gameName: string,
  roundNumber: number,
  headline: string,
  subline: string,
  awards: RoundAward[],
) {
  for (const award of awards) {
    const target = internal.state.players.find((p) => p.id === award.playerId);
    if (target) {
      target.wins += award.winAwarded;
      target.points += award.pointsAwarded;
    }
  }

  const summary: RoundSummary = {
    id: makeId('round'),
    gameId,
    gameName,
    roundNumber,
    headline,
    subline,
    awards,
    timestamp: Date.now(),
  };

  internal.state.lastRoundSummary = summary;
  internal.state.roundHistory = [summary, ...internal.state.roundHistory].slice(0, 25);
}

function ensureMatchSeries(
  internal: InternalFirestoreRoom,
  gameKey: string,
  totalRounds: number,
  forceReset: boolean,
): MatchSeriesState {
  const existing = internal.matchSeries;
  let roundNumber = 1;

  if (!forceReset && existing && existing.gameKey === gameKey) {
    if (existing.roundNumber < existing.totalRounds) {
      existing.roundNumber += 1;
      return existing;
    }
    roundNumber = 1;
  }

  const scores: Record<string, number> = {};
  const tieBreakers: Record<string, number> = {};
  for (const p of internal.state.players) {
    scores[p.id] = 0;
    tieBreakers[p.id] = 0;
  }

  const created: MatchSeriesState = {
    gameKey,
    roundNumber,
    totalRounds,
    scores,
    tieBreakers,
  };
  internal.matchSeries = created;
  return created;
}

function finalizeMultiRoundOutcome(
  internal: InternalFirestoreRoom,
  game: Exclude<ActiveGameState, ChessGameState>,
  gameId: GameId,
  gameName: string,
  rawRoundAwards: RoundAward[],
  matchPointUpdates: Record<string, number>,
  tieBreakerUpdates: Record<string, number>,
  roundHeadline: string,
  roundSubline: string,
) {
  const series = internal.matchSeries;
  if (!series) {
    recordRoundSummary(internal, gameId, gameName, game.roundNumber, roundHeadline, roundSubline, rawRoundAwards);
    return;
  }

  for (const [pid, delta] of Object.entries(matchPointUpdates)) {
    series.scores[pid] = (series.scores[pid] || 0) + delta;
  }
  for (const [pid, tb] of Object.entries(tieBreakerUpdates)) {
    series.tieBreakers[pid] = (series.tieBreakers[pid] || 0) + tb;
  }

  game.matchScores = { ...series.scores };

  const isFinalRound = series.roundNumber >= series.totalRounds;
  if (!isFinalRound) {
    const noWinAwards = rawRoundAwards.map((a) => ({ ...a, winAwarded: 0 }));
    game.matchPodium = [];
    recordRoundSummary(
      internal,
      gameId,
      gameName,
      series.roundNumber,
      `Round ${series.roundNumber}/${series.totalRounds} · ${roundHeadline}`,
      `${roundSubline} Podium Win awarded after Round ${series.totalRounds}.`,
      noWinAwards,
    );
    return;
  }

  const entries = internal.state.players.map((p) => ({
    playerId: p.id,
    playerName: p.name,
    matchScore: series.scores[p.id] || 0,
    tieBreaker: series.tieBreakers[p.id] || 0,
  }));

  entries.sort(
    (a, b) =>
      b.matchScore - a.matchScore ||
      b.tieBreaker - a.tieBreaker ||
      a.playerName.localeCompare(b.playerName),
  );

  let place = 1;
  const podium: MatchPodiumEntry[] = entries.map((e, idx) => {
    if (
      idx > 0 &&
      (e.matchScore !== entries[idx - 1].matchScore ||
        e.tieBreaker !== entries[idx - 1].tieBreaker)
    ) {
      place = idx + 1;
    }
    return {
      playerId: e.playerId,
      playerName: e.playerName,
      placement: place,
      matchScore: e.matchScore,
      winAwarded: place === 1 && entries.length > 0 ? 1 : 0,
    };
  });

  game.matchPodium = podium;

  const podiumWinnerIds = new Set(podium.filter((p) => p.winAwarded > 0).map((p) => p.playerId));
  const mergedAwards: RoundAward[] = rawRoundAwards.map((a) => ({
    ...a,
    winAwarded: podiumWinnerIds.has(a.playerId) ? 1 : 0,
  }));

  for (const winnerEntry of podium.filter((p) => p.winAwarded > 0)) {
    if (!mergedAwards.some((a) => a.playerId === winnerEntry.playerId)) {
      mergedAwards.push({
        playerId: winnerEntry.playerId,
        playerName: winnerEntry.playerName,
        placement: 1,
        pointsAwarded: 0,
        winAwarded: 1,
        detail: `${series.totalRounds}-round Podium Champion`,
      });
    }
  }

  const championNames = podium
    .filter((p) => p.winAwarded > 0)
    .map((p) => p.playerName)
    .join(' & ');
  const headline =
    series.totalRounds === 1
      ? roundHeadline
      : podiumWinnerIds.size > 1
      ? `Podium Tie! ${championNames} win ${gameName}!`
      : `${championNames} wins the ${series.totalRounds}-Round ${gameName} Podium!`;

  recordRoundSummary(
    internal,
    gameId,
    gameName,
    series.roundNumber,
    headline,
    series.totalRounds === 1
      ? roundSubline
      : `${championNames} tops the ${series.totalRounds}-round Podium and earns +1 Win!`,
    mergedAwards,
  );
}

function computePlacementAwards<T extends { playerId: string; playerName: string }>(
  sortedEntries: T[],
  scoreKeyFn: (entry: T) => number,
  detailFn: (entry: T) => string,
): RoundAward[] {
  const awards: RoundAward[] = [];
  const pointsByRank = [5, 3, 1];
  let currentRank = 1;

  for (let i = 0; i < sortedEntries.length; i += 1) {
    if (i > 0 && scoreKeyFn(sortedEntries[i]) !== scoreKeyFn(sortedEntries[i - 1])) {
      currentRank = i + 1;
    }
    const pts = currentRank <= 3 ? pointsByRank[currentRank - 1] : 0;
    const win = currentRank === 1 ? 1 : 0;
    if (pts > 0 || win > 0 || i < 5) {
      awards.push({
        playerId: sortedEntries[i].playerId,
        playerName: sortedEntries[i].playerName,
        placement: currentRank,
        pointsAwarded: pts,
        winAwarded: win,
        detail: detailFn(sortedEntries[i]),
      });
    }
  }
  return awards;
}

function createWaveState(
  roundNumber: number,
  series: MatchSeriesState,
): { state: DompicWaveGameState; secrets: RoomSecretState['wave'] } {
  const low = Math.log(100);
  const high = Math.log(1000);
  const targetFrequency = Math.round(Math.exp(low + Math.random() * (high - low)));
  return {
    state: {
      gameId: 'dompic-wave',
      roundNumber,
      totalRounds: series.totalRounds,
      matchScores: { ...series.scores },
      matchPodium: [],
      phase: 'active',
      targetFrequency,
      submittedPlayerIds: [],
      guesses: [],
    },
    secrets: { guesses: [] },
  };
}

function createFrequencyState(
  roundNumber: number,
  series: MatchSeriesState,
): { state: DompicFrequencyGameState; secrets: RoomSecretState['frequency'] } {
  const targetMidi =
    MIN_PIANO_MIDI + Math.floor(Math.random() * (MAX_PIANO_MIDI - MIN_PIANO_MIDI + 1));
  const targetNote = midiToNoteName(targetMidi);
  const targetFrequency = midiToFrequency(targetMidi);

  return {
    state: {
      gameId: 'dompic-frequency',
      roundNumber,
      totalRounds: series.totalRounds,
      matchScores: { ...series.scores },
      matchPodium: [],
      phase: 'active',
      targetMidi,
      targetNote,
      targetFrequency,
      roundStartedAt: Date.now(),
      submittedPlayerIds: [],
      picks: [],
    },
    secrets: { picks: [] },
  };
}

function createChessBracketRound(
  playerIds: string[],
  roundNumber: number,
  bracketRound: number,
  eliminatedOrder: string[],
): ChessGameState {
  const shuffled = bracketRound === 1 ? shuffle(playerIds) : [...playerIds];
  const matches: ChessMatch[] = [];
  const advancingIds: string[] = [];

  for (let i = 0; i < shuffled.length; i += 2) {
    if (i + 1 >= shuffled.length) {
      advancingIds.push(shuffled[i]);
    } else {
      const chess = new Chess();
      matches.push({
        id: makeId('match'),
        roundIndex: bracketRound,
        whiteId: shuffled[i],
        blackId: shuffled[i + 1],
        fen: chess.fen(),
        turn: 'w',
        moves: [],
        lastMove: null,
        status: 'active',
        winnerId: null,
        loserId: null,
      });
    }
  }

  return {
    gameId: 'chess',
    roundNumber,
    totalRounds: 1,
    phase: 'playing',
    bracketRound,
    activeMatches: matches,
    currentMatchIndex: 0,
    advancingIds,
    eliminatedOrder,
    championId: null,
  };
}

function createTowerState(
  players: Player[],
  roundNumber: number,
  series: MatchSeriesState,
): DompicTowerGameState {
  const layers: TowerLayer[] = Array.from({ length: 14 }, (_, index) => ({
    index,
    blocks: [true, true, true],
  }));
  const turnOrder = shuffle(players.map((p) => p.id));
  return {
    gameId: 'dompic-tower',
    roundNumber,
    totalRounds: series.totalRounds,
    matchScores: { ...series.scores },
    matchPodium: [],
    phase: 'playing',
    layers,
    turnOrder,
    turnIndex: 0,
    wobble: 4,
    movesCount: 0,
    lastPull: null,
    lastSafePlayerId: null,
    collapsedByPlayerId: null,
    winnerId: null,
  };
}

function createImposterState(
  players: Player[],
  roundNumber: number,
  series: MatchSeriesState,
): { state: ImposterGameState; secrets: RoomSecretState['imposter'] } {
  const deck = IMPOSTER_WORD_DECK[Math.floor(Math.random() * IMPOSTER_WORD_DECK.length)];
  const secretWord = deck.words[Math.floor(Math.random() * deck.words.length)];
  const imposterCount = players.length >= 7 ? 2 : 1;
  const shuffledIds = shuffle(players.map((p) => p.id));
  const imposterIds = shuffledIds.slice(0, imposterCount);

  return {
    state: {
      gameId: 'imposter',
      roundNumber,
      totalRounds: series.totalRounds,
      matchScores: { ...series.scores },
      matchPodium: [],
      phase: 'reveal',
      category: deck.category,
      secretWordByPlayerId: {},
      imposterIds: [],
      revealedPlayerIds: [],
      clues: [],
      clueOrder: shuffle(players.map((p) => p.id)),
      clueTurnIndex: 0,
      votedPlayerIds: [],
      votes: {},
      eliminatedPlayerId: null,
      impostersCaught: null,
      revealedSecretWord: null,
    },
    secrets: {
      secretWord,
      imposterIds,
      votes: {},
    },
  };
}

function createBetchaState(
  roundNumber: number,
  series: MatchSeriesState,
): { state: IBetchaGameState; secrets: RoomSecretState['betcha'] } {
  const fact = BETCHA_FACTS[Math.floor(Math.random() * BETCHA_FACTS.length)];
  return {
    state: {
      gameId: 'i-betcha',
      roundNumber,
      totalRounds: series.totalRounds,
      matchScores: { ...series.scores },
      matchPodium: [],
      phase: 'answering',
      prompt: fact.prompt,
      unit: fact.unit,
      submittedAnswerIds: [],
      guesses: [],
      submittedBetIds: [],
      betsByPlayerId: {},
      actualAnswer: null,
      factNote: null,
      winningAnswerPlayerIds: [],
      payouts: [],
    },
    secrets: {
      actualAnswer: fact.answer,
      factNote: fact.note,
      answers: {},
      betsByPlayerId: {},
    },
  };
}

function maskWordHint(word: string): string {
  return word
    .trim()
    .split('')
    .map((ch) => (ch === ' ' ? '  ' : '_'))
    .join(' ');
}

function createSketchState(
  players: Player[],
  roundNumber: number,
  series: MatchSeriesState,
): { state: DompicSketchGameState; secrets: RoomSecretState['sketch'] } {
  if (!series.sketchDrawerOrder || series.sketchDrawerOrder.length === 0) {
    series.sketchDrawerOrder = shuffle(players.map((p) => p.id));
  }
  const drawerId =
    series.sketchDrawerOrder[(roundNumber - 1) % series.sketchDrawerOrder.length] ||
    players[0].id;
  const drawer = players.find((p) => p.id === drawerId) || players[0];

  return {
    state: {
      gameId: 'dompic-sketch',
      roundNumber,
      totalRounds: series.totalRounds,
      matchScores: { ...series.scores },
      matchPodium: [],
      phase: 'word_pick',
      drawerId: drawer.id,
      drawerName: drawer.name,
      wordHint: '',
      wordLength: 0,
      revealedWord: null,
      strokes: [],
      chat: [],
      guessedPlayerIds: [],
      timeRemaining: 60,
      roundPointsByPlayerId: Object.fromEntries(players.map((p) => [p.id, 0])),
    },
    secrets: {
      secretWord: '',
      drawingEndsAt: null,
    },
  };
}

function createPromptDrawState(
  roundNumber: number,
  series: MatchSeriesState,
): { state: PromptDrawGameState; secrets: RoomSecretState['promptDraw'] } {
  const pool = series.promptPool || [];
  const hasPromptReady = roundNumber > 1 && pool.length > 0;
  const chosen = hasPromptReady ? pool.pop()! : null;

  return {
    state: {
      gameId: 'prompt-draw',
      roundNumber,
      totalRounds: series.totalRounds,
      matchScores: { ...series.scores },
      matchPodium: [],
      phase: chosen ? 'drawing' : 'prompt_submit',
      submittedPromptIds: [],
      activePrompt: chosen ? chosen.text : null,
      promptAuthorName: chosen ? chosen.authorName : null,
      finishedPlayerIds: [],
      votedPlayerIds: [],
      submissions: [],
      votesByVoterId: {},
    },
    secrets: {
      promptsByPlayerId: {},
      drawingsByPlayerId: {},
      votesByVoterId: {},
    },
  };
}

function normalizeRankSettings(raw?: Partial<DompicRankSettings> | null): DompicRankSettings {
  return {
    playerChoices: Boolean(raw?.playerChoices),
    blindRank: Boolean(raw?.blindRank),
    themeHint: typeof raw?.themeHint === 'string' ? raw.themeHint.trim().slice(0, 60) : '',
  };
}

function createRankState(
  roundNumber: number,
  series: MatchSeriesState,
  settings: DompicRankSettings,
): { state: DompicRankGameState; secrets: RoomSecretState['rank'] } {
  if (settings.playerChoices) {
    const pool = series.rankSetsPool || [];
    const hasSetReady = roundNumber > 1 && pool.length > 0;
    const chosen = hasSetReady ? pool.pop()! : null;

    return {
      state: {
        gameId: 'dompic-rank',
        roundNumber,
        totalRounds: series.totalRounds,
        matchScores: { ...series.scores },
        matchPodium: [],
        settings,
        phase: chosen ? 'ranking' : 'word_submit',
        theme: chosen ? chosen.theme : '',
        sourceLabel: chosen ? `${chosen.authorName}'s 6 Words` : 'Player Choices',
        promptAuthorId: chosen ? chosen.authorId : null,
        promptAuthorName: chosen ? chosen.authorName : null,
        submittedWordsPlayerIds: [],
        items: chosen ? shuffle(chosen.words) : [],
        submittedRankPlayerIds: [],
        consensus: [],
        playerResults: [],
      },
      secrets: {
        setsByPlayerId: {},
        rankingsByPlayerId: {},
      },
    };
  }

  const used = series.usedRankThemes || [];
  const chosenDeck = pickRankThemeSet(used, settings.themeHint);
  series.usedRankThemes = [...used, chosenDeck.theme];

  return {
    state: {
      gameId: 'dompic-rank',
      roundNumber,
      totalRounds: series.totalRounds,
      matchScores: { ...series.scores },
      matchPodium: [],
      settings,
      phase: 'ranking',
      theme: chosenDeck.theme,
      sourceLabel: 'Theme Deck',
      promptAuthorId: null,
      promptAuthorName: null,
      submittedWordsPlayerIds: [],
      items: chosenDeck.items,
      submittedRankPlayerIds: [],
      consensus: [],
      playerResults: [],
    },
    secrets: {
      setsByPlayerId: {},
      rankingsByPlayerId: {},
    },
  };
}

function finishSketchRound(
  internal: InternalFirestoreRoom,
  game: DompicSketchGameState,
  reasonHeadline: string,
) {
  const secretWord = internal.secrets.sketch?.secretWord || '';
  game.phase = 'results';
  game.revealedWord = secretWord;
  game.timeRemaining = 0;
  if (internal.secrets.sketch) {
    internal.secrets.sketch.drawingEndsAt = null;
  }

  const playersSorted = internal.state.players
    .map((p) => ({
      playerId: p.id,
      playerName: p.name,
      pts: game.roundPointsByPlayerId[p.id] || 0,
      isDrawer: p.id === game.drawerId,
    }))
    .sort((a, b) => b.pts - a.pts || a.playerName.localeCompare(b.playerName));

  let rank = 1;
  const awards: RoundAward[] = playersSorted.map((entry, idx) => {
    if (idx > 0 && entry.pts !== playersSorted[idx - 1].pts) {
      rank = idx + 1;
    }
    return {
      playerId: entry.playerId,
      playerName: entry.playerName,
      placement: rank,
      pointsAwarded: entry.pts,
      winAwarded: 0,
      detail: entry.isDrawer
        ? `Drawer (${game.guessedPlayerIds.length} guessed right)`
        : game.guessedPlayerIds.includes(entry.playerId)
        ? 'Guessed the word (+3 pts)'
        : 'Did not guess in time',
    };
  });

  const matchPointUpdates = Object.fromEntries(
    playersSorted.map((entry) => [entry.playerId, entry.pts]),
  );

  finalizeMultiRoundOutcome(
    internal,
    game,
    'dompic-sketch',
    'DompicSketch',
    awards,
    matchPointUpdates,
    matchPointUpdates,
    reasonHeadline,
    `Word was "${secretWord}". ${game.guessedPlayerIds.length} guessed correctly.`,
  );
}

function sanitizeDrawingStrokes(rawStrokes: DrawingStroke[]): DrawingStroke[] {
  if (!Array.isArray(rawStrokes)) return [];
  return rawStrokes.slice(-150).map((s, idx) => {
    const isFill = s?.kind === 'fill';
    return {
      id: String(s?.id || `s-${idx}`).slice(0, 48),
      kind: isFill ? 'fill' : 'stroke',
      color: typeof s?.color === 'string' ? s.color.slice(0, 24) : '#111827',
      size: isFill ? 1 : Math.max(2, Math.min(40, Number(s?.size) || 6)),
      points: Array.isArray(s?.points)
        ? s.points.slice(0, isFill ? 1 : 300).map((pt) => [
            Math.max(0, Math.min(1, Number(pt?.[0]) || 0)),
            Math.max(0, Math.min(1, Number(pt?.[1]) || 0)),
          ])
        : [],
    };
  });
}

function advanceChessAfterMatchEnd(
  internal: InternalFirestoreRoom,
  game: ChessGameState,
  match: ChessMatch,
) {
  if (match.status === 'draw') {
    if (internal.state.players.length === 2) {
      game.phase = 'results';
      game.championId = null;
      recordRoundSummary(
        internal,
        'chess',
        'Chess',
        game.roundNumber,
        'Match drawn',
        match.endReason || 'No wins or points awarded on a draw.',
        [],
      );
      return;
    }
    const fresh = new Chess();
    match.fen = fresh.fen();
    match.turn = 'w';
    match.moves = [];
    match.lastMove = null;
    match.status = 'active';
    match.winnerId = null;
    match.loserId = null;
    match.endReason = 'Draw replay';
    return;
  }

  if (match.winnerId) game.advancingIds.push(match.winnerId);
  if (match.loserId) game.eliminatedOrder.push(match.loserId);

  const nextIndex = game.currentMatchIndex + 1;
  if (nextIndex < game.activeMatches.length) {
    game.currentMatchIndex = nextIndex;
    return;
  }

  if (game.advancingIds.length === 1) {
    const championId = game.advancingIds[0];
    game.championId = championId;
    game.phase = 'results';

    const awards: RoundAward[] = [];
    const getName = (id: string) => internal.state.players.find((p) => p.id === id)?.name || 'Player';

    awards.push({
      playerId: championId,
      playerName: getName(championId),
      placement: 1,
      pointsAwarded: 5,
      winAwarded: 1,
      detail: 'Champion',
    });

    const elim = game.eliminatedOrder;
    if (elim.length >= 1) {
      const secondId = elim[elim.length - 1];
      awards.push({
        playerId: secondId,
        playerName: getName(secondId),
        placement: 2,
        pointsAwarded: 3,
        winAwarded: 0,
        detail: '2nd place',
      });
    }
    if (elim.length >= 2) {
      const thirdId = elim[elim.length - 2];
      awards.push({
        playerId: thirdId,
        playerName: getName(thirdId),
        placement: 3,
        pointsAwarded: 1,
        winAwarded: 0,
        detail: '3rd place',
      });
    }

    recordRoundSummary(
      internal,
      'chess',
      'Chess',
      game.roundNumber,
      `${getName(championId)} wins Chess!`,
      `${getName(championId)} takes +1 Win and +5 pts.`,
      awards,
    );
    return;
  }

  internal.state.activeGame = createChessBracketRound(
    game.advancingIds,
    game.roundNumber,
    game.bracketRound + 1,
    game.eliminatedOrder,
  );
}

function startGameForRoom(
  internal: InternalFirestoreRoom,
  gameId: GameId,
  customDef: CustomGameDefinition | undefined,
  forceNewSeries: boolean,
): string | null {
  const players = internal.state.players;
  internal.secrets = {};

  if (gameId === 'custom') {
    if (!customDef) return 'Custom gamemode not found. Please republish it from the Sandbox.';
    if (players.length < customDef.minPlayers || players.length > customDef.maxPlayers) {
      return `${customDef.name} requires ${customDef.minPlayers} to ${customDef.maxPlayers} players.`;
    }
    const rounds = Math.max(1, Math.min(10, Math.round(customDef.roundsToWin || 1)));
    const series = ensureMatchSeries(internal, `custom:${customDef.id}`, rounds, forceNewSeries);
    const runtime =
      customDef.editorMode === 'blocks'
        ? createInitialCustomRuntime(customDef, players)
        : {
            currentSectionId: 'code',
            title: customDef.name,
            prompt: customDef.description || 'Starting custom game...',
            elements: [],
            vars: {},
            playerScores: Object.fromEntries(players.map((p) => [p.id, 0])),
            playerGuesses: {},
            turnIndex: 0,
            turnOrder: players.map((p) => p.id),
            timerRemaining: null,
            logs: [],
            audioQueue: [],
            finished: false,
            winnerHeadline: null,
            awards: [],
          };

    const customState: CustomActiveGameState = {
      gameId: 'custom',
      customGameId: customDef.id,
      roundNumber: series.roundNumber,
      totalRounds: series.totalRounds,
      matchScores: { ...series.scores },
      matchPodium: [],
      definition: structuredClone(customDef),
      runtime,
    };
    internal.state.activeGame = customState;
    return null;
  }

  const rankSettings = normalizeRankSettings(internal.state.rankSettings);
  const totalRounds =
    gameId === 'prompt-draw'
      ? Math.max(2, players.length)
      : gameId === 'dompic-rank'
      ? rankSettings.playerChoices
        ? Math.max(2, players.length)
        : 5
      : MATCH_TOTAL_ROUNDS[gameId];
  const series = ensureMatchSeries(internal, gameId, totalRounds, forceNewSeries);

  if (gameId === 'dompic-wave') {
    if (players.length < 2 || players.length > 20) return 'DompicWave requires 2 to 20 players.';
    const { state, secrets } = createWaveState(series.roundNumber, series);
    internal.state.activeGame = state;
    internal.secrets.wave = secrets;
    return null;
  }

  if (gameId === 'dompic-frequency') {
    if (players.length < 2 || players.length > 20) return 'DompicFrequency requires 2 to 20 players.';
    const { state, secrets } = createFrequencyState(series.roundNumber, series);
    internal.state.activeGame = state;
    internal.secrets.frequency = secrets;
    return null;
  }

  if (gameId === 'chess') {
    if (players.length < 2 || players.length > 32) return 'Chess requires 2 to 32 players.';
    internal.state.activeGame = createChessBracketRound(
      players.map((p) => p.id),
      internal.state.roundHistory.filter((r) => r.gameId === 'chess').length + 1,
      1,
      [],
    );
    return null;
  }

  if (gameId === 'dompic-tower') {
    if (players.length < 2 || players.length > 8) return 'DompicTower requires 2 to 8 players.';
    internal.state.activeGame = createTowerState(players, series.roundNumber, series);
    return null;
  }

  if (gameId === 'imposter') {
    if (players.length < 3 || players.length > 20) return 'Imposter requires 3 to 20 players.';
    const { state, secrets } = createImposterState(players, series.roundNumber, series);
    internal.state.activeGame = state;
    internal.secrets.imposter = secrets;
    return null;
  }

  if (gameId === 'i-betcha') {
    if (players.length < 2 || players.length > 20) return 'I betcha! requires 2 to 20 players.';
    const { state, secrets } = createBetchaState(series.roundNumber, series);
    internal.state.activeGame = state;
    internal.secrets.betcha = secrets;
    return null;
  }

  if (gameId === 'dompic-sketch') {
    if (players.length < 2 || players.length > 20) return 'DompicSketch requires 2 to 20 players.';
    const { state, secrets } = createSketchState(players, series.roundNumber, series);
    internal.state.activeGame = state;
    internal.secrets.sketch = secrets;
    return null;
  }

  if (gameId === 'prompt-draw') {
    if (players.length < 2 || players.length > 20) return 'PromptDraw requires 2 to 20 players.';
    const { state, secrets } = createPromptDrawState(series.roundNumber, series);
    internal.state.activeGame = state;
    internal.secrets.promptDraw = secrets;
    return null;
  }

  if (gameId === 'dompic-rank') {
    if (players.length < 2 || players.length > 20) return 'DompicRANK requires 2 to 20 players.';
    const { state, secrets } = createRankState(series.roundNumber, series, rankSettings);
    internal.state.activeGame = state;
    internal.secrets.rank = secrets;
    return null;
  }

  return 'Unknown game mode.';
}

// --- Firestore Subscriptions & Room Lifecycle ---

export function subscribePublicFirestoreRooms(
  onUpdate: (rooms: PublicRoomSummary[]) => void,
  onReady?: () => void,
): Unsubscribe {
  const path = 'rooms';
  const q = query(collection(db, path), where('isPublic', '==', true), limit(25));
  return onSnapshot(
    q,
    (snapshot) => {
      onReady?.();
      const rooms: PublicRoomSummary[] = snapshot.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const createdTs = data.createdAt as { toMillis?: () => number } | undefined;
          const activeName = String(data.activeGameName || '').trim();
          return {
            code: String(data.code || d.id),
            name: String(data.name || 'Party Room'),
            hostName: String(data.hostName || 'Host'),
            playerCount: Number(data.playerCount || 1),
            maxPlayers: 20,
            hasPassword: Boolean(data.hasPassword),
            activeGameName: activeName || null,
            createdAt: createdTs?.toMillis ? createdTs.toMillis() : Date.now(),
          };
        })
        .sort((a, b) => b.createdAt - a.createdAt);
      onUpdate(rooms);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeFirestoreRoom(
  roomCode: string,
  viewerClientId: string,
  onRoom: (result: { lobby: LobbyState; sketchDrawingEndsAt: number | null } | null) => void,
): Unsubscribe {
  const cleanCode = roomCode.trim().toUpperCase();
  const path = `rooms/${cleanCode}`;
  return onSnapshot(
    doc(db, 'rooms', cleanCode),
    (snapshot) => {
      if (!snapshot.exists()) {
        onRoom(null);
        return;
      }
      const parsed = sanitizeFirestoreLobbyForViewer(
        snapshot.data() as Record<string, unknown>,
        viewerClientId,
      );
      onRoom(parsed);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    },
  );
}

export async function lookupFirestoreRoomMeta(
  roomCode: string,
): Promise<{ exists: boolean; hasPassword: boolean }> {
  const cleanCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 4) return { exists: false, hasPassword: false };
  try {
    const snap = await getDoc(doc(db, 'rooms', cleanCode));
    if (!snap.exists()) return { exists: false, hasPassword: false };
    const data = snap.data() as Record<string, unknown>;
    return { exists: true, hasPassword: Boolean(data.hasPassword) };
  } catch {
    return { exists: false, hasPassword: false };
  }
}

export async function createFirestoreRoom(
  msg: Extract<ClientMessage, { type: 'lobby:create' }>,
): Promise<{ ok: true; code: string } | { ok: false; message: string }> {
  const cleanName = msg.playerName.trim().slice(0, 18);
  if (!cleanName) return { ok: false, message: 'Enter a player name first.' };

  const clientId = msg.clientId || makeId('client');
  const hostId = makeId('player');
  const cleanRoomName = (msg.roomName || '').trim().slice(0, 28) || `${cleanName}'s Room`;
  const isPublic = msg.isPublic !== false;
  const cleanPassword = (msg.password || '').trim().slice(0, 24) || null;
  const players: Player[] = [
    {
      id: hostId,
      name: cleanName,
      wins: 0,
      points: 0,
      isHost: true,
      ownerClientId: clientId,
      connected: true,
    },
  ];

  if (msg.playAlone) {
    players.push({
      id: makeId('player'),
      name: `${cleanName} (2)`,
      wins: 0,
      points: 0,
      isHost: false,
      ownerClientId: clientId,
      connected: true,
      isLocalExtra: true,
    });
  }

  let code = makeRoomCode();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const existing = await getDoc(doc(db, 'rooms', code)).catch(() => null);
    if (!existing || !existing.exists()) break;
    code = makeRoomCode();
  }

  const validInitialGame: GameId =
    msg.initialGameId && msg.initialGameId in GAME_NAMES ? msg.initialGameId : 'dompic-wave';
  const initialCustomId =
    validInitialGame === 'custom' && msg.initialCustomGameId
      ? msg.initialCustomGameId.slice(0, 64)
      : null;

  const lobby: LobbyState = {
    code,
    name: cleanRoomName,
    isPublic,
    hasPassword: Boolean(cleanPassword),
    hostClientId: clientId,
    players,
    selectedGameId: validInitialGame,
    selectedCustomGameId: initialCustomId,
    rankSettings: { playerChoices: false, blindRank: false, themeHint: '' },
    activeGame: null,
    lastRoundSummary: null,
    roundHistory: [],
    chat: [],
    createdAt: Date.now(),
  };

  const internal: InternalFirestoreRoom = {
    state: lobby,
    password: cleanPassword,
    secrets: {},
    matchSeries: null,
  };

  const path = `rooms/${code}`;
  try {
    await setDoc(doc(db, 'rooms', code), {
      code,
      ...buildUpdateFieldsFromInternal(internal),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, code };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinFirestoreRoom(
  msg: Extract<ClientMessage, { type: 'lobby:join' }>,
): Promise<{ ok: true; code: string } | { ok: false; message: string }> {
  const code = msg.code.trim().toUpperCase();
  const cleanName = msg.playerName.trim().slice(0, 18);
  const clientId = msg.clientId || makeId('client');
  if (!cleanName) return { ok: false, message: 'Enter a player name first.' };
  if (!/^[A-Z0-9_-]{4,12}$/.test(code)) {
    return { ok: false, message: `Room "${code}" was not found.` };
  }

  const roomRef = doc(db, 'rooms', code);
  const path = `rooms/${code}`;

  class ExpectedRoomError extends Error {}

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) {
        throw new ExpectedRoomError(`Room "${code}" was not found.`);
      }
      const internal = roomDocToInternal(snap.data() as Record<string, unknown>);
      if (!internal) {
        throw new ExpectedRoomError(`Room "${code}" data is unavailable.`);
      }

      const existing = internal.state.players.find(
        (p) => p.ownerClientId === clientId && !p.isLocalExtra,
      );
      if (!existing && internal.password) {
        const attempt = (msg.password || '').trim();
        if (attempt !== internal.password) {
          throw new ExpectedRoomError('Incorrect lobby password.');
        }
      }

      if (existing) {
        existing.name = cleanName;
        existing.connected = true;
      } else {
        if (internal.state.players.length >= 20) {
          throw new ExpectedRoomError('This lobby is full (20 players max).');
        }
        internal.state.players.push({
          id: makeId('player'),
          name: cleanName,
          wins: 0,
          points: 0,
          isHost: false,
          ownerClientId: clientId,
          connected: true,
        });
      }

      tx.update(roomRef, buildUpdateFieldsFromInternal(internal));
    });

    return { ok: true, code };
  } catch (error) {
    if (error instanceof ExpectedRoomError) {
      return { ok: false, message: error.message };
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function leaveFirestoreRoom(
  roomCode: string,
  clientId: string,
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const roomRef = doc(db, 'rooms', code);
  const path = `rooms/${code}`;
  let needsFinalDelete = false;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      const internal = roomDocToInternal(data);
      if (!internal) return;

      const isHost = internal.state.hostClientId === clientId;
      const remaining = internal.state.players.filter((p) => p.ownerClientId !== clientId);

      if (remaining.length === 0) {
        if (Number(data.playerCount || 1) <= 1) {
          tx.delete(roomRef);
          return;
        }
        // Shrink playAlone/multi-local-player room down to 1 before deleting (enforces rules delete invariant)
        internal.state.players = [internal.state.players[0]];
        tx.update(roomRef, buildUpdateFieldsFromInternal(internal));
        needsFinalDelete = true;
        return;
      }

      internal.state.players = remaining;
      if (isHost) {
        const nextHost = remaining.find((p) => p.connected) || remaining[0];
        internal.state.hostClientId = nextHost.ownerClientId;
        for (const p of remaining) {
          p.isHost = p.ownerClientId === nextHost.ownerClientId && !p.isLocalExtra;
        }
      }
      if (internal.state.activeGame && remaining.length < 2) {
        internal.state.activeGame = null;
      }
      tx.update(roomRef, buildUpdateFieldsFromInternal(internal));
    });

    if (needsFinalDelete) {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        if (Number(snap.data()?.playerCount || 1) <= 1) {
          tx.delete(roomRef);
        }
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function resolveCustomGameDefinition(
  customGameId: string | undefined,
  knownGames: CustomGameDefinition[],
): Promise<CustomGameDefinition | undefined> {
  if (!customGameId) return undefined;
  if (customGameId === starterCustomGame.id) return starterCustomGame;
  const local = knownGames.find((g) => g.id === customGameId);
  if (local) return local;

  try {
    const snap = await getDoc(doc(db, 'communityGames', customGameId));
    if (!snap.exists()) return undefined;
    const d = snap.data() as Record<string, unknown>;
    return {
      id: snap.id,
      name: String(d.name || 'Custom Game'),
      category: String(d.category || 'Custom'),
      description: String(d.description || ''),
      minPlayers: Number(d.minPlayers || 2),
      maxPlayers: Number(d.maxPlayers || 20),
      hasPoints: Boolean(d.hasPoints),
      roundsToWin: Number(d.roundsToWin || 1),
      editorMode: d.editorMode === 'code' ? 'code' : 'blocks',
      sections: Array.isArray(d.sections) ? (d.sections as CustomGameDefinition['sections']) : [],
      code: String(d.code || ''),
      createdBy: String(d.createdBy || 'Creator'),
      createdAt: Date.now(),
    };
  } catch {
    return undefined;
  }
}

export async function dispatchFirestoreRoomAction(
  roomCode: string,
  clientId: string,
  msg: ClientMessage,
  knownCustomGames: CustomGameDefinition[],
): Promise<{ ok: true } | { ok: false; message: string }> {
  const code = roomCode.trim().toUpperCase();
  const roomRef = doc(db, 'rooms', code);
  const path = `rooms/${code}`;

  class ExpectedGameError extends Error {}

  // Pre-fetch custom definition outside transaction if starting or advancing a custom game
  let preloadedCustomDef: CustomGameDefinition | undefined;
  if (msg.type === 'game:start' && msg.gameId === 'custom') {
    preloadedCustomDef = await resolveCustomGameDefinition(msg.customGameId, knownCustomGames);
  } else if (msg.type === 'game:next_round') {
    try {
      const snap = await getDoc(roomRef);
      const data = snap.data() as Record<string, unknown> | undefined;
      const lobbyState = data?.lobbyState as LobbyState | undefined;
      if (lobbyState?.activeGame?.gameId === 'custom') {
        preloadedCustomDef =
          (await resolveCustomGameDefinition(lobbyState.activeGame.customGameId, knownCustomGames)) ||
          lobbyState.activeGame.definition;
      }
    } catch {
      // handled inside transaction
    }
  }

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const internal = roomDocToInternal(snap.data() as Record<string, unknown>);
      if (!internal) return;

      const isHost = internal.state.hostClientId === clientId;
      const ownsPlayer = (playerId: string) =>
        internal.state.players.some((pl) => pl.id === playerId && pl.ownerClientId === clientId);

      let mutated = false;

      if (msg.type === 'lobby:update_security') {
        if (!isHost) return;
        if (typeof msg.isPublic === 'boolean') internal.state.isPublic = msg.isPublic;
        if (msg.password === null) {
          internal.password = null;
          internal.state.hasPassword = false;
        } else if (typeof msg.password === 'string') {
          const clean = msg.password.trim().slice(0, 24);
          internal.password = clean || null;
          internal.state.hasPassword = Boolean(clean);
        }
        mutated = true;
      } else if (msg.type === 'lobby:add_local_player') {
        if (!isHost) return;
        const cleanName = msg.name.trim().slice(0, 18);
        if (!cleanName || internal.state.players.length >= 20) return;
        internal.state.players.push({
          id: makeId('player'),
          name: cleanName,
          wins: 0,
          points: 0,
          isHost: false,
          ownerClientId: clientId,
          connected: true,
          isLocalExtra: true,
        });
        mutated = true;
      } else if (msg.type === 'lobby:remove_player') {
        if (!isHost) return;
        const target = internal.state.players.find((p) => p.id === msg.playerId);
        if (!target || (target.isHost && !target.isLocalExtra)) return;
        internal.state.players = internal.state.players.filter((p) => p.id !== msg.playerId);
        if (internal.state.activeGame) internal.state.activeGame = null;
        mutated = true;
      } else if (msg.type === 'lobby:select_game') {
        if (!isHost) return;
        internal.state.selectedGameId = msg.gameId;
        internal.state.selectedCustomGameId =
          msg.gameId === 'custom' ? msg.customGameId || null : null;
        mutated = true;
      } else if (msg.type === 'lobby:set_rank_settings') {
        if (!isHost) return;
        internal.state.rankSettings = normalizeRankSettings(msg.settings);
        mutated = true;
      } else if (msg.type === 'lobby:chat') {
        const cleanText = String(msg.text || '').trim().slice(0, 140);
        if (!cleanText) return;
        const ownerPlayer = internal.state.players.find((p) => p.ownerClientId === clientId);
        const senderName = (ownerPlayer?.name || msg.playerName || 'Player').trim().slice(0, 18);
        internal.state.chat = [
          ...(internal.state.chat || []),
          {
            id: makeId('lchat'),
            playerId: ownerPlayer?.id || clientId,
            playerName: senderName,
            text: cleanText,
            timestamp: Date.now(),
          },
        ].slice(-50);
        mutated = true;
      } else if (msg.type === 'lobby:react') {
        const cleanEmoji = String(msg.emoji || '').trim().slice(0, 12);
        if (!cleanEmoji) return;
        const ownerPlayer = internal.state.players.find((p) => p.ownerClientId === clientId);
        const senderName = (ownerPlayer?.name || msg.playerName || 'Player').trim().slice(0, 18);
        internal.state.chat = [
          ...(internal.state.chat || []),
          {
            id: makeId('lreact'),
            playerId: ownerPlayer?.id || clientId,
            playerName: senderName,
            text: `${senderName}: ${cleanEmoji}`,
            emoji: cleanEmoji,
            isSystem: true,
            timestamp: Date.now(),
          },
        ].slice(-50);
        mutated = true;
      } else if (msg.type === 'lobby:toggle_ready') {
        const target = internal.state.players.find(
          (p) => p.id === msg.playerId && p.ownerClientId === clientId,
        );
        if (!target) return;
        target.ready = !target.ready;
        mutated = true;
      } else if (msg.type === 'lobby:reset_scores') {
        if (!isHost) return;
        for (const p of internal.state.players) {
          p.wins = 0;
          p.points = 0;
          p.ready = false;
        }
        internal.state.lastRoundSummary = null;
        internal.state.roundHistory = [];
        internal.state.chat = [
          ...(internal.state.chat || []),
          {
            id: makeId('lsys'),
            playerId: 'system',
            playerName: 'System',
            text: 'Host reset lobby standings for a fresh series.',
            isSystem: true,
            timestamp: Date.now(),
          },
        ].slice(-50);
        mutated = true;
      } else if (msg.type === 'game:start') {
        if (!isHost) return;
        internal.state.selectedGameId = msg.gameId;
        const customId =
          msg.gameId === 'custom'
            ? msg.customGameId || internal.state.selectedCustomGameId || undefined
            : undefined;
        internal.state.selectedCustomGameId = customId || null;
        const def =
          preloadedCustomDef ||
          (customId ? knownCustomGames.find((g) => g.id === customId) : undefined);
        const err = startGameForRoom(internal, msg.gameId, def, true);
        if (err) throw new ExpectedGameError(err);
        mutated = true;
      } else if (msg.type === 'game:next_round') {
        if (!isHost || !internal.state.activeGame) return;
        const current = internal.state.activeGame;
        const def =
          current.gameId === 'custom'
            ? preloadedCustomDef || current.definition
            : undefined;
        const err = startGameForRoom(internal, current.gameId, def, false);
        if (err) throw new ExpectedGameError(err);
        mutated = true;
      } else if (msg.type === 'game:return_to_lobby') {
        if (!isHost) return;
        internal.state.activeGame = null;
        internal.secrets = {};
        internal.matchSeries = null;
        mutated = true;
      } else {
        // --- Active Game Actions ---
        const game = internal.state.activeGame;
        if (!game) return;

        if (msg.type === 'wave:submit' && game.gameId === 'dompic-wave' && game.phase === 'active') {
          if (!ownsPlayer(msg.playerId) || game.submittedPlayerIds.includes(msg.playerId)) return;
          const player = internal.state.players.find((p) => p.id === msg.playerId);
          if (!player) return;

          const clamped = Math.max(100, Math.min(1000, Math.round(msg.frequency)));
          const diff = Math.abs(clamped - game.targetFrequency);
          game.submittedPlayerIds.push(msg.playerId);
          internal.secrets.wave?.guesses.push({
            playerId: player.id,
            playerName: player.name,
            frequency: clamped,
            difference: diff,
          });

          if (game.submittedPlayerIds.length >= internal.state.players.length) {
            const sorted = (internal.secrets.wave?.guesses || []).slice().sort(
              (a, b) => a.difference - b.difference || a.playerName.localeCompare(b.playerName),
            );
            game.guesses = sorted;
            game.phase = 'results';

            const awards = computePlacementAwards(
              sorted,
              (g) => g.difference,
              (g) => `${g.frequency} Hz (${g.difference} Hz off)`,
            );
            const winners = awards.filter((a) => a.winAwarded > 0);
            const headline =
              winners.length > 1
                ? `Tie! ${winners.map((w) => w.playerName).join(' & ')}`
                : `${winners[0]?.playerName || 'Winner'} was closest!`;

            finalizeMultiRoundOutcome(
              internal,
              game,
              'dompic-wave',
              'DompicWave',
              awards,
              Object.fromEntries(awards.map((a) => [a.playerId, a.pointsAwarded])),
              Object.fromEntries(sorted.map((g) => [g.playerId, -g.difference])),
              headline,
              `Target tone was ${game.targetFrequency} Hz.`,
            );
          }
          mutated = true;
        } else if (
          msg.type === 'frequency:submit' &&
          game.gameId === 'dompic-frequency' &&
          game.phase === 'active'
        ) {
          if (!ownsPlayer(msg.playerId) || game.submittedPlayerIds.includes(msg.playerId)) return;
          const player = internal.state.players.find((p) => p.id === msg.playerId);
          if (!player) return;

          const pickedMidi = Math.max(MIN_PIANO_MIDI, Math.min(MAX_PIANO_MIDI, Math.round(msg.midi)));
          const pickedNote = midiToNoteName(pickedMidi);
          const pickedFrequency = midiToFrequency(pickedMidi);
          const semitoneDiff = Math.abs(pickedMidi - game.targetMidi);
          const differenceHz = Math.round(Math.abs(pickedFrequency - game.targetFrequency) * 10) / 10;
          const elapsedMs = Math.max(200, Math.round(msg.elapsedMs));

          game.submittedPlayerIds.push(msg.playerId);
          internal.secrets.frequency?.picks.push({
            playerId: player.id,
            playerName: player.name,
            pickedMidi,
            pickedNote,
            pickedFrequency,
            semitoneDiff,
            differenceHz,
            elapsedMs,
          });

          if (game.submittedPlayerIds.length >= internal.state.players.length) {
            const sorted = (internal.secrets.frequency?.picks || []).slice().sort(
              (a, b) =>
                a.semitoneDiff - b.semitoneDiff ||
                a.elapsedMs - b.elapsedMs ||
                a.playerName.localeCompare(b.playerName),
            );
            game.picks = sorted;
            game.phase = 'results';

            const awards = computePlacementAwards(
              sorted,
              (p) => p.semitoneDiff * 100000 + Math.round(p.elapsedMs / 50),
              (p) =>
                `${p.pickedNote} (${p.pickedFrequency} Hz) · ${
                  p.semitoneDiff === 0 ? 'Exact' : `${p.semitoneDiff} st off`
                } · ${(p.elapsedMs / 1000).toFixed(2)}s`,
            );
            const winners = awards.filter((a) => a.winAwarded > 0);
            const headline =
              winners.length > 1
                ? `Tie! ${winners.map((w) => w.playerName).join(' & ')}`
                : `${winners[0]?.playerName || 'Winner'} nailed ${game.targetNote}!`;

            finalizeMultiRoundOutcome(
              internal,
              game,
              'dompic-frequency',
              'DompicFrequency',
              awards,
              Object.fromEntries(awards.map((a) => [a.playerId, a.pointsAwarded])),
              Object.fromEntries(
                sorted.map((p) => [p.playerId, -(p.semitoneDiff * 10000 + Math.round(p.elapsedMs / 100))]),
              ),
              headline,
              `Target note was ${game.targetNote} (${game.targetFrequency} Hz).`,
            );
          }
          mutated = true;
        } else if (msg.type === 'chess:move' && game.gameId === 'chess' && game.phase === 'playing') {
          const match = game.activeMatches[game.currentMatchIndex];
          if (!match || match.id !== msg.matchId || match.status !== 'active') return;
          const activePlayerId = match.turn === 'w' ? match.whiteId : match.blackId;
          if (!ownsPlayer(activePlayerId)) return;

          const chess = new Chess(match.fen);
          try {
            const move = chess.move({
              from: msg.from,
              to: msg.to,
              promotion: (msg.promotion as 'q' | 'r' | 'b' | 'n') || 'q',
            });
            if (!move) return;
            match.fen = chess.fen();
            match.turn = chess.turn();
            match.moves.push(move.san);
            match.lastMove = { from: move.from, to: move.to };

            if (chess.isCheckmate()) {
              match.status = 'checkmate';
              match.winnerId = activePlayerId;
              match.loserId = activePlayerId === match.whiteId ? match.blackId : match.whiteId;
              match.endReason = 'Checkmate';
              advanceChessAfterMatchEnd(internal, game, match);
            } else if (chess.isDraw()) {
              match.status = 'draw';
              match.endReason = chess.isStalemate() ? 'Stalemate' : 'Draw';
              advanceChessAfterMatchEnd(internal, game, match);
            }
            mutated = true;
          } catch {
            // ignore illegal chess moves
          }
        } else if (msg.type === 'chess:resign' && game.gameId === 'chess' && game.phase === 'playing') {
          const match = game.activeMatches[game.currentMatchIndex];
          if (!match || match.id !== msg.matchId || match.status !== 'active') return;
          if (msg.playerId !== match.whiteId && msg.playerId !== match.blackId) return;
          if (!ownsPlayer(msg.playerId)) return;

          match.status = 'resigned';
          match.loserId = msg.playerId;
          match.winnerId = msg.playerId === match.whiteId ? match.blackId : match.whiteId;
          match.endReason = 'Resignation';
          advanceChessAfterMatchEnd(internal, game, match);
          mutated = true;
        } else if (msg.type === 'tower:pull' && game.gameId === 'dompic-tower' && game.phase === 'playing') {
          const expectedPlayerId = game.turnOrder[game.turnIndex];
          if (msg.playerId !== expectedPlayerId || !ownsPlayer(msg.playerId)) return;
          const maxPullableLayer = game.layers.length - 2;
          if (msg.layerIndex < 0 || msg.layerIndex > maxPullableLayer) return;
          const layer = game.layers[msg.layerIndex];
          if (!layer || !layer.blocks[msg.slot]) return;
          const player = internal.state.players.find((p) => p.id === msg.playerId);
          if (!player) return;

          layer.blocks[msg.slot] = false;
          const [left, center, right] = layer.blocks;
          const remainingCount = Number(left) + Number(center) + Number(right);
          const structuralFail = remainingCount === 0 || (remainingCount === 1 && !center);

          let wobbleDelta = 4;
          if (!center && left && right) {
            wobbleDelta = 11 + Math.floor(game.movesCount * 0.45);
          } else if (center && left !== right) {
            wobbleDelta = 8 + Math.floor(game.movesCount * 0.35);
          }
          if (msg.layerIndex < 4) wobbleDelta += 4;

          const nextWobble = Math.min(100, game.wobble + wobbleDelta);
          const collapsed = structuralFail || nextWobble >= 100;

          game.movesCount += 1;
          game.wobble = collapsed ? 100 : nextWobble;
          game.lastPull = {
            playerId: player.id,
            playerName: player.name,
            layerIndex: msg.layerIndex,
            slot: msg.slot,
            wobbleDelta,
          };

          if (collapsed) {
            game.phase = 'collapsed';
            game.collapsedByPlayerId = player.id;
            const fallbackWinner =
              game.turnOrder[(game.turnIndex + game.turnOrder.length - 1) % game.turnOrder.length];
            const winnerId = game.lastSafePlayerId || fallbackWinner;
            game.winnerId = winnerId;
            const winnerName = internal.state.players.find((p) => p.id === winnerId)?.name || 'Winner';

            finalizeMultiRoundOutcome(
              internal,
              game,
              'dompic-tower',
              'DompicTower',
              [
                {
                  playerId: winnerId,
                  playerName: winnerName,
                  placement: 1,
                  pointsAwarded: 0,
                  winAwarded: 0,
                  detail: 'Last safe builder',
                },
              ],
              { [winnerId]: 1 },
              { [winnerId]: 1 },
              `${winnerName} survived the collapse!`,
              `${player.name} toppled the tower after ${game.movesCount} moves.`,
            );
          } else {
            const topLayer = game.layers[game.layers.length - 1];
            const fillOrder: Array<0 | 1 | 2> = [1, 0, 2];
            const openSlot = fillOrder.find((s) => !topLayer.blocks[s]);
            if (openSlot !== undefined) {
              topLayer.blocks[openSlot] = true;
            } else {
              game.layers.push({ index: game.layers.length, blocks: [false, true, false] });
            }
            game.lastSafePlayerId = player.id;
            game.turnIndex = (game.turnIndex + 1) % game.turnOrder.length;
          }
          mutated = true;
        } else if (game.gameId === 'imposter' && internal.secrets.imposter) {
          const secret = internal.secrets.imposter;
          if (msg.type === 'imposter:confirm_reveal' && game.phase === 'reveal') {
            if (!ownsPlayer(msg.playerId)) return;
            if (!game.revealedPlayerIds.includes(msg.playerId)) {
              game.revealedPlayerIds.push(msg.playerId);
            }
            if (game.revealedPlayerIds.length >= internal.state.players.length) {
              game.phase = 'clues';
            }
            mutated = true;
          } else if (msg.type === 'imposter:start_clues' && game.phase === 'reveal') {
            if (!isHost) return;
            game.phase = 'clues';
            mutated = true;
          } else if (msg.type === 'imposter:submit_clue' && game.phase === 'clues') {
            const expectedId = game.clueOrder[game.clueTurnIndex];
            if (msg.playerId !== expectedId || !ownsPlayer(msg.playerId)) return;
            const clueText = msg.clue.trim().slice(0, 32);
            if (!clueText) return;
            const player = internal.state.players.find((p) => p.id === msg.playerId);
            if (!player) return;
            game.clues.push({ playerId: player.id, playerName: player.name, clue: clueText });
            if (game.clueTurnIndex + 1 >= game.clueOrder.length) {
              game.phase = 'vote';
            } else {
              game.clueTurnIndex += 1;
            }
            mutated = true;
          } else if (msg.type === 'imposter:skip_to_vote' && game.phase === 'clues') {
            if (!isHost) return;
            game.phase = 'vote';
            mutated = true;
          } else if (msg.type === 'imposter:cast_vote' && game.phase === 'vote') {
            if (!ownsPlayer(msg.voterId) || game.votedPlayerIds.includes(msg.voterId)) return;
            if (!internal.state.players.some((p) => p.id === msg.suspectId)) return;

            game.votedPlayerIds.push(msg.voterId);
            secret.votes[msg.voterId] = msg.suspectId;

            if (game.votedPlayerIds.length >= internal.state.players.length) {
              const counts = new Map<string, number>();
              for (const suspectId of Object.values(secret.votes)) {
                counts.set(suspectId, (counts.get(suspectId) || 0) + 1);
              }
              let topSuspect: string | null = null;
              let topCount = 0;
              let tied = false;
              for (const [suspectId, count] of counts.entries()) {
                if (count > topCount) {
                  topCount = count;
                  topSuspect = suspectId;
                  tied = false;
                } else if (count === topCount) {
                  tied = true;
                }
              }

              const eliminatedId = tied ? null : topSuspect;
              const caught = Boolean(eliminatedId && secret.imposterIds.includes(eliminatedId));
              game.phase = 'results';
              game.imposterIds = [...secret.imposterIds];
              game.votes = { ...secret.votes };
              game.eliminatedPlayerId = eliminatedId;
              game.impostersCaught = caught;
              game.revealedSecretWord = secret.secretWord;

              const roundAwards: RoundAward[] = [];
              const matchPointUpdates: Record<string, number> = {};
              if (caught) {
                const sharp = internal.state.players.filter(
                  (p) => !secret.imposterIds.includes(p.id) && secret.votes[p.id] === eliminatedId,
                );
                const winners =
                  sharp.length > 0
                    ? sharp
                    : internal.state.players.filter((p) => !secret.imposterIds.includes(p.id));
                for (const w of winners) {
                  matchPointUpdates[w.id] = 1;
                  roundAwards.push({
                    playerId: w.id,
                    playerName: w.name,
                    placement: 1,
                    pointsAwarded: 0,
                    winAwarded: 0,
                    detail: 'Spotted the Imposter',
                  });
                }
              } else {
                for (const impId of secret.imposterIds) {
                  const imp = internal.state.players.find((p) => p.id === impId);
                  if (imp) {
                    matchPointUpdates[imp.id] = 1;
                    roundAwards.push({
                      playerId: imp.id,
                      playerName: imp.name,
                      placement: 1,
                      pointsAwarded: 0,
                      winAwarded: 0,
                      detail: 'Survived as Imposter',
                    });
                  }
                }
              }

              const impNames = secret.imposterIds
                .map((id) => internal.state.players.find((p) => p.id === id)?.name || 'Imposter')
                .join(' & ');

              finalizeMultiRoundOutcome(
                internal,
                game,
                'imposter',
                'Imposter',
                roundAwards,
                matchPointUpdates,
                matchPointUpdates,
                caught ? `Crewmates caught ${impNames}!` : `${impNames} fooled the lobby!`,
                `Secret word was "${secret.secretWord}" (${game.category}).`,
              );
            }
            mutated = true;
          }
        } else if (game.gameId === 'i-betcha' && internal.secrets.betcha) {
          const secret = internal.secrets.betcha;
          if (msg.type === 'betcha:answer' && game.phase === 'answering') {
            if (!ownsPlayer(msg.playerId) || game.submittedAnswerIds.includes(msg.playerId)) return;
            if (!Number.isFinite(msg.value)) return;
            const cleanVal = Math.max(0, Math.round(msg.value * 100) / 100);
            game.submittedAnswerIds.push(msg.playerId);
            secret.answers[msg.playerId] = cleanVal;

            if (game.submittedAnswerIds.length >= internal.state.players.length) {
              game.guesses = internal.state.players.map((p) => ({
                playerId: p.id,
                playerName: p.name,
                value: secret.answers[p.id] ?? 0,
                difference: 0,
              }));
              game.phase = 'betting';
            }
            mutated = true;
          } else if (msg.type === 'betcha:bet' && game.phase === 'betting') {
            if (!ownsPlayer(msg.playerId) || game.submittedBetIds.includes(msg.playerId)) return;

            const sanitizedBets: Record<string, number> = {};
            let totalWagered = 0;
            for (const target of internal.state.players) {
              const rawAmt = Number(msg.bets[target.id] || 0);
              const amt = Number.isFinite(rawAmt) ? Math.max(0, Math.floor(rawAmt)) : 0;
              if (amt > 0) {
                sanitizedBets[target.id] = amt;
                totalWagered += amt;
              }
            }
            if (totalWagered > 1000) return;

            game.submittedBetIds.push(msg.playerId);
            secret.betsByPlayerId[msg.playerId] = sanitizedBets;

            if (game.submittedBetIds.length >= internal.state.players.length) {
              const withDiffs: BetchaGuess[] = game.guesses.map((g) => ({
                ...g,
                difference: Math.abs(g.value - secret.actualAnswer),
              }));
              const minDiff = Math.min(...withDiffs.map((g) => g.difference));
              const winningIds = withDiffs
                .filter((g) => g.difference === minDiff)
                .map((g) => g.playerId);

              game.guesses = withDiffs.sort((a, b) => a.difference - b.difference);
              game.winningAnswerPlayerIds = winningIds;
              game.actualAnswer = secret.actualAnswer;
              game.factNote = secret.factNote;
              game.betsByPlayerId = secret.betsByPlayerId;

              const payouts: BetchaPayout[] = internal.state.players.map((p) => {
                const bets = secret.betsByPlayerId[p.id] || {};
                let wagered = 0;
                let wonOnCorrect = 0;
                let lostOnWrong = 0;
                for (const [targetId, amt] of Object.entries(bets)) {
                  wagered += amt;
                  if (winningIds.includes(targetId)) wonOnCorrect += amt;
                  else lostOnWrong += amt;
                }
                const finalCash = 1000 + wonOnCorrect - lostOnWrong;
                const guessVal = secret.answers[p.id] ?? 0;
                return {
                  playerId: p.id,
                  playerName: p.name,
                  wagered,
                  wonOnCorrect,
                  lostOnWrong,
                  finalCash,
                  netChange: finalCash - 1000,
                  guessValue: guessVal,
                  guessDiff: Math.abs(guessVal - secret.actualAnswer),
                };
              });

              payouts.sort(
                (a, b) =>
                  b.finalCash - a.finalCash ||
                  a.guessDiff - b.guessDiff ||
                  a.playerName.localeCompare(b.playerName),
              );

              game.payouts = payouts;
              game.phase = 'results';

              const awards = computePlacementAwards(
                payouts,
                (entry) => entry.finalCash * 1000000 - Math.round(entry.guessDiff * 100),
                (entry) =>
                  `$${entry.finalCash.toLocaleString('en-US')} (${
                    entry.netChange >= 0 ? `+$${entry.netChange}` : `-$${Math.abs(entry.netChange)}`
                  })`,
              );

              const winners = awards.filter((a) => a.winAwarded > 0);
              const winnerNames = winners.map((w) => w.playerName).join(' & ');
              const closestNames = withDiffs
                .filter((g) => winningIds.includes(g.playerId))
                .map((g) => `${g.playerName} (${g.value})`)
                .join(' & ');

              finalizeMultiRoundOutcome(
                internal,
                game,
                'i-betcha',
                'I betcha!',
                awards,
                Object.fromEntries(awards.map((a) => [a.playerId, a.pointsAwarded])),
                Object.fromEntries(payouts.map((p) => [p.playerId, p.finalCash])),
                winners.length > 1 ? `Tie! ${winnerNames}` : `${winnerNames} topped the round!`,
                `Answer: ${secret.actualAnswer}. Closest guess: ${closestNames}.`,
              );
            }
            mutated = true;
          }
        } else if (game.gameId === 'dompic-sketch' && internal.secrets.sketch) {
          const secret = internal.secrets.sketch;
          if (msg.type === 'sketch:set_word' && game.phase === 'word_pick') {
            if (msg.playerId !== game.drawerId || !ownsPlayer(msg.playerId)) return;
            const cleanWord = msg.word.trim().replace(/\s+/g, ' ').slice(0, 32);
            if (cleanWord.length < 2) return;

            secret.secretWord = cleanWord;
            secret.drawingEndsAt = Date.now() + 60_000;
            game.wordHint = maskWordHint(cleanWord);
            game.wordLength = cleanWord.replace(/\s+/g, '').length;
            game.strokes = [];
            game.timeRemaining = 60;
            game.phase = 'drawing';
            game.chat = [
              {
                id: makeId('schat'),
                playerId: 'system',
                playerName: 'DompicSketch',
                text: `${game.drawerName} chose a word! You have 60 seconds to guess.`,
                isCorrect: false,
                isSystem: true,
                timestamp: Date.now(),
              },
            ];
            mutated = true;
          } else if (msg.type === 'sketch:stroke' && game.phase === 'drawing') {
            if (msg.playerId !== game.drawerId || !ownsPlayer(msg.playerId)) return;
            const clean = sanitizeDrawingStrokes([msg.stroke])[0];
            if (!clean || clean.points.length === 0) return;
            const existingIdx = game.strokes.findIndex((s) => s.id === clean.id);
            if (existingIdx >= 0) {
              game.strokes[existingIdx] = clean;
            } else if (game.strokes.length < 150) {
              game.strokes.push(clean);
            }
            mutated = true;
          } else if (msg.type === 'sketch:undo' && game.phase === 'drawing') {
            if (msg.playerId !== game.drawerId || !ownsPlayer(msg.playerId)) return;
            game.strokes.pop();
            mutated = true;
          } else if (msg.type === 'sketch:clear' && game.phase === 'drawing') {
            if (msg.playerId !== game.drawerId || !ownsPlayer(msg.playerId)) return;
            game.strokes = [];
            mutated = true;
          } else if (msg.type === 'sketch:guess' && game.phase === 'drawing') {
            if (!ownsPlayer(msg.playerId) || msg.playerId === game.drawerId) return;
            const player = internal.state.players.find((p) => p.id === msg.playerId);
            if (!player) return;

            const cleanText = msg.text.trim().slice(0, 64);
            if (!cleanText || game.guessedPlayerIds.includes(player.id)) return;

            const normalizedGuess = cleanText.toLowerCase().replace(/\s+/g, ' ');
            const normalizedSecret = secret.secretWord.trim().toLowerCase().replace(/\s+/g, ' ');

            if (normalizedSecret && normalizedGuess === normalizedSecret) {
              game.guessedPlayerIds.push(player.id);
              game.roundPointsByPlayerId[player.id] =
                (game.roundPointsByPlayerId[player.id] || 0) + 3;
              game.roundPointsByPlayerId[game.drawerId] =
                (game.roundPointsByPlayerId[game.drawerId] || 0) + 1;
              game.chat = [
                ...game.chat,
                {
                  id: makeId('schat'),
                  playerId: player.id,
                  playerName: player.name,
                  text: `${player.name} guessed the word! (+3 pts)`,
                  isCorrect: true,
                  isSystem: true,
                  timestamp: Date.now(),
                },
              ].slice(-80);

              const totalGuessers = internal.state.players.filter(
                (p) => p.id !== game.drawerId,
              ).length;
              if (game.guessedPlayerIds.length >= totalGuessers) {
                finishSketchRound(internal, game, 'Everyone guessed the word!');
              }
            } else {
              game.chat = [
                ...game.chat,
                {
                  id: makeId('schat'),
                  playerId: player.id,
                  playerName: player.name,
                  text: cleanText,
                  isCorrect: false,
                  timestamp: Date.now(),
                },
              ].slice(-80);
            }
            mutated = true;
          }
        } else if (game.gameId === 'prompt-draw' && internal.secrets.promptDraw) {
          const secret = internal.secrets.promptDraw;
          if (msg.type === 'promptdraw:submit_prompt' && game.phase === 'prompt_submit') {
            if (!ownsPlayer(msg.playerId) || game.submittedPromptIds.includes(msg.playerId)) return;
            const cleanPrompt = msg.prompt.trim().replace(/\s+/g, ' ').slice(0, 90);
            if (cleanPrompt.length < 2) return;

            game.submittedPromptIds.push(msg.playerId);
            secret.promptsByPlayerId[msg.playerId] = cleanPrompt;

            if (game.submittedPromptIds.length >= internal.state.players.length) {
              const pool = shuffle(
                internal.state.players.map((p) => ({
                  id: makeId('pd'),
                  authorId: p.id,
                  authorName: p.name,
                  text: secret.promptsByPlayerId[p.id] || `Draw ${p.name}'s idea`,
                })),
              );
              const chosen = pool.pop()!;
              if (internal.matchSeries) {
                internal.matchSeries.promptPool = pool;
              }
              game.activePrompt = chosen.text;
              game.promptAuthorName = chosen.authorName;
              game.phase = 'drawing';
            }
            mutated = true;
          } else if (msg.type === 'promptdraw:finish' && game.phase === 'drawing') {
            if (!ownsPlayer(msg.playerId) || game.finishedPlayerIds.includes(msg.playerId)) return;
            game.finishedPlayerIds.push(msg.playerId);
            secret.drawingsByPlayerId[msg.playerId] = sanitizeDrawingStrokes(msg.strokes);

            if (game.finishedPlayerIds.length >= internal.state.players.length) {
              game.submissions = shuffle(internal.state.players).map((p) => ({
                playerId: p.id,
                playerName: p.name,
                strokes: secret.drawingsByPlayerId[p.id] || [],
                votes: 0,
                pointsAwarded: 0,
              }));
              game.phase = 'voting';
            }
            mutated = true;
          } else if (msg.type === 'promptdraw:vote' && game.phase === 'voting') {
            if (!ownsPlayer(msg.voterId) || game.votedPlayerIds.includes(msg.voterId)) return;
            if (!internal.state.players.some((p) => p.id === msg.targetPlayerId)) return;
            if (internal.state.players.length >= 2 && msg.targetPlayerId === msg.voterId) return;

            game.votedPlayerIds.push(msg.voterId);
            secret.votesByVoterId[msg.voterId] = msg.targetPlayerId;

            if (game.votedPlayerIds.length >= internal.state.players.length) {
              const voteCounts: Record<string, number> = {};
              for (const p of internal.state.players) voteCounts[p.id] = 0;
              for (const targetId of Object.values(secret.votesByVoterId)) {
                voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
              }

              const updatedSubmissions = game.submissions
                .map((sub) => ({ ...sub, votes: voteCounts[sub.playerId] || 0 }))
                .sort((a, b) => b.votes - a.votes || a.playerName.localeCompare(b.playerName));

              const awards = computePlacementAwards(
                updatedSubmissions,
                (s) => -s.votes,
                (s) => `${s.votes} ${s.votes === 1 ? 'vote' : 'votes'}`,
              );

              const awardMap = new Map(awards.map((a) => [a.playerId, a.pointsAwarded]));
              game.submissions = updatedSubmissions.map((sub) => ({
                ...sub,
                pointsAwarded: awardMap.get(sub.playerId) || 0,
              }));
              game.votesByVoterId = { ...secret.votesByVoterId };
              game.phase = 'results';

              const winners = awards.filter((a) => a.winAwarded > 0);
              const headline =
                winners.length > 1
                  ? `Tie! ${winners.map((w) => w.playerName).join(' & ')}`
                  : `${winners[0]?.playerName || 'Winner'} won the vote!`;

              finalizeMultiRoundOutcome(
                internal,
                game,
                'prompt-draw',
                'PromptDraw',
                awards,
                Object.fromEntries(awards.map((a) => [a.playerId, a.pointsAwarded])),
                voteCounts,
                headline,
                `Prompt: "${game.activePrompt || ''}".`,
              );
            }
            mutated = true;
          }
        } else if (game.gameId === 'dompic-rank' && internal.secrets.rank) {
          const secret = internal.secrets.rank;
          if (msg.type === 'rank:submit_words' && game.phase === 'word_submit') {
            if (!ownsPlayer(msg.playerId) || game.submittedWordsPlayerIds.includes(msg.playerId)) return;
            const player = internal.state.players.find((p) => p.id === msg.playerId);
            if (!player) return;

            const rawWords = Array.isArray(msg.words) ? msg.words : [];
            const seen = new Set<string>();
            const cleanedWords: string[] = [];
            for (const w of rawWords) {
              const clean = String(w || '').trim().replace(/\s+/g, ' ').slice(0, 36);
              const key = clean.toLowerCase();
              if (clean && !seen.has(key)) {
                seen.add(key);
                cleanedWords.push(clean);
              }
            }
            if (cleanedWords.length !== 6) return;

            const cleanTheme =
              String(msg.theme || '').trim().replace(/\s+/g, ' ').slice(0, 52) ||
              `${player.name}'s Top 6`;

            game.submittedWordsPlayerIds.push(msg.playerId);
            secret.setsByPlayerId[msg.playerId] = { theme: cleanTheme, words: cleanedWords };

            if (game.submittedWordsPlayerIds.length >= internal.state.players.length) {
              const pool = shuffle(
                internal.state.players.map((p) => {
                  const entry = secret.setsByPlayerId[p.id];
                  return {
                    id: makeId('rk'),
                    authorId: p.id,
                    authorName: p.name,
                    theme: entry?.theme || `${p.name}'s Top 6`,
                    words:
                      entry?.words || ['Pick 1', 'Pick 2', 'Pick 3', 'Pick 4', 'Pick 5', 'Pick 6'],
                  };
                }),
              );
              const chosen = pool.pop()!;
              if (internal.matchSeries) {
                internal.matchSeries.rankSetsPool = pool;
              }
              game.theme = chosen.theme;
              game.items = shuffle(chosen.words);
              game.promptAuthorId = chosen.authorId;
              game.promptAuthorName = chosen.authorName;
              game.sourceLabel = `${chosen.authorName}'s 6 Words`;
              game.phase = 'ranking';
            }
            mutated = true;
          } else if (msg.type === 'rank:submit_ranking' && game.phase === 'ranking') {
            if (!ownsPlayer(msg.playerId) || game.submittedRankPlayerIds.includes(msg.playerId)) return;
            if (!Array.isArray(msg.rankedWords) || msg.rankedWords.length !== game.items.length) return;

            const expectedSet = new Set(game.items);
            const uniqueSubmitted = new Set(msg.rankedWords);
            if (uniqueSubmitted.size !== game.items.length) return;
            for (const word of msg.rankedWords) {
              if (!expectedSet.has(word)) return;
            }

            game.submittedRankPlayerIds.push(msg.playerId);
            secret.rankingsByPlayerId[msg.playerId] = [...msg.rankedWords];

            if (game.submittedRankPlayerIds.length >= internal.state.players.length) {
              const outcome = computeRankRoundOutcome(
                game.items,
                secret.rankingsByPlayerId,
                internal.state.players,
              );
              game.consensus = outcome.consensus;
              game.playerResults = outcome.playerResults;
              game.phase = 'results';

              const winners = outcome.awards.filter((a) => a.pointsAwarded === 5);
              const winnerNames = winners.map((w) => w.playerName).join(' & ');
              const headline =
                winners.length > 1
                  ? `Tie! ${winnerNames} matched the lobby`
                  : `${winnerNames || 'Winner'} nailed the consensus!`;

              finalizeMultiRoundOutcome(
                internal,
                game,
                'dompic-rank',
                'DompicRANK',
                outcome.awards,
                outcome.matchPointUpdates,
                outcome.tieBreakerUpdates,
                headline,
                `${game.theme} · #1 Consensus: ${outcome.consensus[0]?.word || ''}`,
              );
            }
            mutated = true;
          }
        } else if (game.gameId === 'custom') {
          if (msg.type === 'custom:action' && !game.runtime.finished) {
            if (!ownsPlayer(msg.event.playerId)) return;
            if (game.definition.editorMode === 'blocks') {
              dispatchCustomBlockEvent(game.definition, game.runtime, internal.state.players, msg.event);
              if (game.runtime.finished) {
                const awards: RoundAward[] = game.runtime.awards.map((a) => ({ ...a }));
                finalizeMultiRoundOutcome(
                  internal,
                  game,
                  'custom',
                  game.definition.name,
                  awards,
                  Object.fromEntries(
                    awards.map((a) => [
                      a.playerId,
                      game.definition.hasPoints ? a.pointsAwarded : a.winAwarded > 0 ? 1 : 0,
                    ]),
                  ),
                  Object.fromEntries(
                    internal.state.players.map((p) => [p.id, game.runtime.playerScores[p.id] || 0]),
                  ),
                  game.runtime.winnerHeadline || `${game.definition.name} finished!`,
                  game.definition.description || 'Custom gamemode round completed.',
                );
              }
              mutated = true;
            } else if (game.definition.editorMode === 'code') {
              const actor = internal.state.players.find((p) => p.id === msg.event.playerId);
              if (!actor) return;
              game.pendingActions = [
                ...(game.pendingActions || []),
                {
                  id: makeId('cact'),
                  kind: msg.event.kind,
                  playerId: msg.event.playerId,
                  playerName: actor.name,
                  buttonLabel: msg.event.kind === 'button' ? msg.event.buttonLabel : undefined,
                  value: msg.event.kind === 'input' ? msg.event.value : undefined,
                  targetPlayerId:
                    msg.event.kind === 'player_pick' ? msg.event.targetPlayerId : undefined,
                },
              ].slice(-40);
              mutated = true;
            }
          } else if (msg.type === 'custom:code_sync' && game.definition.editorMode === 'code') {
            if (!isHost) return;
            const wasFinished = game.runtime.finished;
            game.runtime = msg.runtime;
            if (!wasFinished && game.runtime.finished) {
              const awards: RoundAward[] = game.runtime.awards.map((a) => ({ ...a }));
              finalizeMultiRoundOutcome(
                internal,
                game,
                'custom',
                game.definition.name,
                awards,
                Object.fromEntries(
                  awards.map((a) => [
                    a.playerId,
                    game.definition.hasPoints ? a.pointsAwarded : a.winAwarded > 0 ? 1 : 0,
                  ]),
                ),
                Object.fromEntries(
                  internal.state.players.map((p) => [p.id, game.runtime.playerScores[p.id] || 0]),
                ),
                game.runtime.winnerHeadline || `${game.definition.name} finished!`,
                game.definition.description || 'Custom code round completed.',
              );
            }
            mutated = true;
          }
        }
      }

      if (mutated) {
        tx.update(roomRef, buildUpdateFieldsFromInternal(internal));
      }
    });

    return { ok: true };
  } catch (error) {
    if (error instanceof ExpectedGameError) {
      return { ok: false, message: error.message };
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function expireFirestoreSketchRoundIfNeeded(roomCode: string): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const roomRef = doc(db, 'rooms', code);
  const path = `rooms/${code}`;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const internal = roomDocToInternal(snap.data() as Record<string, unknown>);
      if (!internal) return;
      const active = internal.state.activeGame;
      const endsAt = internal.secrets.sketch?.drawingEndsAt;
      if (
        active &&
        active.gameId === 'dompic-sketch' &&
        active.phase === 'drawing' &&
        endsAt &&
        Date.now() >= endsAt
      ) {
        finishSketchRound(internal, active, "Time's up!");
        tx.update(roomRef, buildUpdateFieldsFromInternal(internal));
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function tickFirestoreCustomBlockTimer(roomCode: string): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const roomRef = doc(db, 'rooms', code);
  const path = `rooms/${code}`;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const internal = roomDocToInternal(snap.data() as Record<string, unknown>);
      if (!internal) return;
      const active = internal.state.activeGame;
      if (
        !active ||
        active.gameId !== 'custom' ||
        active.definition.editorMode !== 'blocks' ||
        active.runtime.finished ||
        active.runtime.timerRemaining === null ||
        active.runtime.timerRemaining <= 0
      ) {
        return;
      }

      dispatchCustomBlockEvent(active.definition, active.runtime, internal.state.players, {
        kind: 'timer_tick',
      });
      if (active.runtime.finished) {
        const awards: RoundAward[] = active.runtime.awards.map((a) => ({ ...a }));
        finalizeMultiRoundOutcome(
          internal,
          active,
          'custom',
          active.definition.name,
          awards,
          Object.fromEntries(
            awards.map((a) => [
              a.playerId,
              active.definition.hasPoints ? a.pointsAwarded : a.winAwarded > 0 ? 1 : 0,
            ]),
          ),
          Object.fromEntries(
            internal.state.players.map((p) => [p.id, active.runtime.playerScores[p.id] || 0]),
          ),
          active.runtime.winnerHeadline || `${active.definition.name} finished!`,
          active.definition.description || 'Custom gamemode round completed.',
        );
      }
      tx.update(roomRef, buildUpdateFieldsFromInternal(internal));
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
