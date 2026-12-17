import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { Chess } from 'chess.js';
import type {
  ActiveGameState,
  BetchaGuess,
  BetchaPayout,
  ChessGameState,
  ChessMatch,
  ClientMessage,
  DompicFrequencyGameState,
  DompicTowerGameState,
  DompicWaveGameState,
  GameId,
  IBetchaGameState,
  ImposterGameState,
  LobbyState,
  Player,
  PublicRoomSummary,
  RoundAward,
  RoundSummary,
  ServerMessage,
  TowerLayer,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

// --- Server-only secret store for games that hide info from players ---
interface ServerSecretState {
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
}

interface InternalLobby {
  state: LobbyState;
  password: string | null;
  secrets: ServerSecretState;
}

interface ClientConnection {
  ws: WebSocket;
  clientId: string | null;
  roomCode: string | null;
}

const lobbies = new Map<string, InternalLobby>();
const clients = new Set<ClientConnection>();

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MIN_PIANO_MIDI = 21; // A0
const MAX_PIANO_MIDI = 108; // C8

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

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function makeRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
  } while (lobbies.has(code));
  return code;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function sendToClient(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function sanitizeLobbyForClient(internal: InternalLobby, viewerClientId: string): LobbyState {
  const lobby = structuredClone(internal.state);
  lobby.hasPassword = Boolean(internal.password);
  lobby.hostPassword = internal.state.hostClientId === viewerClientId ? internal.password : null;
  const active = lobby.activeGame;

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

  return lobby;
}

const GAME_NAMES: Record<GameId, string> = {
  'dompic-wave': 'DompicWave',
  'dompic-frequency': 'DompicFrequency',
  chess: 'Chess',
  'dompic-tower': 'DompicTower',
  imposter: 'Imposter',
  'i-betcha': 'I betcha!',
};

function getPublicRooms(): PublicRoomSummary[] {
  const list: PublicRoomSummary[] = [];
  for (const internal of lobbies.values()) {
    if (!internal.state.isPublic) continue;
    const host = internal.state.players.find((p) => p.isHost) || internal.state.players[0];
    list.push({
      code: internal.state.code,
      name: internal.state.name,
      hostName: host?.name || 'Host',
      playerCount: internal.state.players.length,
      maxPlayers: 20,
      hasPassword: Boolean(internal.password),
      activeGameName: internal.state.activeGame
        ? GAME_NAMES[internal.state.activeGame.gameId]
        : null,
      createdAt: internal.state.createdAt,
    });
  }
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

function broadcastPublicRooms() {
  const rooms = getPublicRooms();
  for (const conn of clients) {
    if (!conn.roomCode) {
      sendToClient(conn.ws, { type: 'rooms:list', rooms });
    }
  }
}

function broadcastLobby(code: string) {
  const internal = lobbies.get(code);
  if (!internal) return;
  for (const conn of clients) {
    if (conn.roomCode === code && conn.clientId) {
      sendToClient(conn.ws, {
        type: 'lobby:state',
        lobby: sanitizeLobbyForClient(internal, conn.clientId),
        clientId: conn.clientId,
      });
    }
  }
  broadcastPublicRooms();
}

function recordRoundSummary(
  internal: InternalLobby,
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

// --- Game Initializers ---

function createWaveState(roundNumber: number): { state: DompicWaveGameState; secrets: ServerSecretState['wave'] } {
  const low = Math.log(100);
  const high = Math.log(1000);
  const targetFrequency = Math.round(Math.exp(low + Math.random() * (high - low)));
  return {
    state: {
      gameId: 'dompic-wave',
      roundNumber,
      phase: 'active',
      targetFrequency,
      submittedPlayerIds: [],
      guesses: [],
    },
    secrets: { guesses: [] },
  };
}

function createFrequencyState(roundNumber: number): {
  state: DompicFrequencyGameState;
  secrets: ServerSecretState['frequency'];
} {
  const targetMidi =
    MIN_PIANO_MIDI + Math.floor(Math.random() * (MAX_PIANO_MIDI - MIN_PIANO_MIDI + 1));
  const targetNote = midiToNoteName(targetMidi);
  const targetFrequency = midiToFrequency(targetMidi);

  return {
    state: {
      gameId: 'dompic-frequency',
      roundNumber,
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
    phase: 'playing',
    bracketRound,
    activeMatches: matches,
    currentMatchIndex: 0,
    advancingIds,
    eliminatedOrder,
    championId: null,
  };
}

function createTowerState(players: Player[], roundNumber: number): DompicTowerGameState {
  const layers: TowerLayer[] = Array.from({ length: 14 }, (_, index) => ({
    index,
    blocks: [true, true, true],
  }));
  const turnOrder = shuffle(players.map((p) => p.id));
  return {
    gameId: 'dompic-tower',
    roundNumber,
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
): { state: ImposterGameState; secrets: ServerSecretState['imposter'] } {
  const deck = IMPOSTER_WORD_DECK[Math.floor(Math.random() * IMPOSTER_WORD_DECK.length)];
  const secretWord = deck.words[Math.floor(Math.random() * deck.words.length)];
  const imposterCount = players.length >= 7 ? 2 : 1;
  const shuffledIds = shuffle(players.map((p) => p.id));
  const imposterIds = shuffledIds.slice(0, imposterCount);

  return {
    state: {
      gameId: 'imposter',
      roundNumber,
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

function createBetchaState(roundNumber: number): {
  state: IBetchaGameState;
  secrets: ServerSecretState['betcha'];
} {
  const fact = BETCHA_FACTS[Math.floor(Math.random() * BETCHA_FACTS.length)];
  return {
    state: {
      gameId: 'i-betcha',
      roundNumber,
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

function startGameForLobby(internal: InternalLobby, gameId: GameId, roundNumber: number): string | null {
  const players = internal.state.players;
  internal.secrets = {};

  if (gameId === 'dompic-wave') {
    if (players.length < 2 || players.length > 20) return 'DompicWave requires 2 to 20 players.';
    const { state, secrets } = createWaveState(roundNumber);
    internal.state.activeGame = state;
    internal.secrets.wave = secrets;
    return null;
  }

  if (gameId === 'dompic-frequency') {
    if (players.length < 2 || players.length > 20) return 'DompicFrequency requires 2 to 20 players.';
    const { state, secrets } = createFrequencyState(roundNumber);
    internal.state.activeGame = state;
    internal.secrets.frequency = secrets;
    return null;
  }

  if (gameId === 'chess') {
    if (players.length < 2 || players.length > 32) return 'Chess requires 2 to 32 players.';
    internal.state.activeGame = createChessBracketRound(
      players.map((p) => p.id),
      roundNumber,
      1,
      [],
    );
    return null;
  }

  if (gameId === 'dompic-tower') {
    if (players.length < 2 || players.length > 8) return 'DompicTower requires 2 to 8 players.';
    internal.state.activeGame = createTowerState(players, roundNumber);
    return null;
  }

  if (gameId === 'imposter') {
    if (players.length < 3 || players.length > 20) return 'Imposter requires 3 to 20 players.';
    const { state, secrets } = createImposterState(players, roundNumber);
    internal.state.activeGame = state;
    internal.secrets.imposter = secrets;
    return null;
  }

  if (gameId === 'i-betcha') {
    if (players.length < 2 || players.length > 20) return 'I betcha! requires 2 to 20 players.';
    const { state, secrets } = createBetchaState(roundNumber);
    internal.state.activeGame = state;
    internal.secrets.betcha = secrets;
    return null;
  }

  return 'Unknown game mode.';
}

// --- Scoring helpers for 5 / 3 / 1 + 1 Win ---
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

function advanceChessAfterMatchEnd(internal: InternalLobby, game: ChessGameState, match: ChessMatch) {
  if (match.status === 'draw') {
    // Draw in 1v1 ends the round with no winner; in tournament, replay match automatically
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

  if (match.winnerId) {
    game.advancingIds.push(match.winnerId);
  }
  if (match.loserId) {
    game.eliminatedOrder.push(match.loserId);
  }

  const nextIndex = game.currentMatchIndex + 1;
  if (nextIndex < game.activeMatches.length) {
    game.currentMatchIndex = nextIndex;
    return;
  }

  // Round of bracket finished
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

  // Start next knockout bracket round
  const nextBracket = createChessBracketRound(
    game.advancingIds,
    game.roundNumber,
    game.bracketRound + 1,
    game.eliminatedOrder,
  );
  internal.state.activeGame = nextBracket;
}

function handleMessage(conn: ClientConnection, raw: string) {
  let msg: ClientMessage;
  try {
    msg = JSON.parse(raw) as ClientMessage;
  } catch {
    sendToClient(conn.ws, { type: 'lobby:error', message: 'Invalid message payload.' });
    return;
  }

  if (msg.type === 'rooms:subscribe') {
    sendToClient(conn.ws, { type: 'rooms:list', rooms: getPublicRooms() });
    return;
  }

  if (msg.type === 'lobby:create') {
    const cleanName = msg.playerName.trim().slice(0, 18);
    if (!cleanName) {
      sendToClient(conn.ws, { type: 'lobby:error', message: 'Enter a player name first.' });
      return;
    }

    const code = makeRoomCode();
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

    const lobby: LobbyState = {
      code,
      name: cleanRoomName,
      isPublic,
      hasPassword: Boolean(cleanPassword),
      hostClientId: clientId,
      players,
      selectedGameId: 'dompic-wave',
      activeGame: null,
      lastRoundSummary: null,
      roundHistory: [],
      createdAt: Date.now(),
    };

    lobbies.set(code, { state: lobby, password: cleanPassword, secrets: {} });
    conn.clientId = clientId;
    conn.roomCode = code;
    broadcastLobby(code);
    return;
  }

  if (msg.type === 'lobby:join') {
    const code = msg.code.trim().toUpperCase();
    const cleanName = msg.playerName.trim().slice(0, 18);
    const clientId = msg.clientId || makeId('client');
    const internal = lobbies.get(code);

    if (!cleanName) {
      sendToClient(conn.ws, { type: 'lobby:error', message: 'Enter a player name first.' });
      return;
    }
    if (!internal) {
      sendToClient(conn.ws, { type: 'lobby:error', message: `Room "${code}" was not found.` });
      return;
    }

    const existing = internal.state.players.find((p) => p.ownerClientId === clientId && !p.isLocalExtra);
    if (!existing && internal.password) {
      const attempt = (msg.password || '').trim();
      if (attempt !== internal.password) {
        sendToClient(conn.ws, { type: 'lobby:error', message: 'Incorrect lobby password.' });
        return;
      }
    }

    if (existing) {
      existing.name = cleanName;
      existing.connected = true;
    } else {
      if (internal.state.players.length >= 20) {
        sendToClient(conn.ws, { type: 'lobby:error', message: 'This lobby is full (20 players max).' });
        return;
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

    conn.clientId = clientId;
    conn.roomCode = code;
    broadcastLobby(code);
    return;
  }

  if (msg.type === 'lobby:rejoin') {
    const code = msg.code.trim().toUpperCase();
    const internal = lobbies.get(code);
    if (!internal) {
      sendToClient(conn.ws, { type: 'lobby:left' });
      return;
    }
    const owned = internal.state.players.filter((p) => p.ownerClientId === msg.clientId);
    if (owned.length === 0) {
      sendToClient(conn.ws, { type: 'lobby:left' });
      return;
    }
    for (const p of owned) {
      p.connected = true;
    }
    conn.clientId = msg.clientId;
    conn.roomCode = code;
    broadcastLobby(code);
    return;
  }

  if (!conn.roomCode || !conn.clientId) {
    sendToClient(conn.ws, { type: 'lobby:error', message: 'You are not connected to a lobby.' });
    return;
  }

  const internal = lobbies.get(conn.roomCode);
  if (!internal) {
    sendToClient(conn.ws, { type: 'lobby:left' });
    return;
  }

  const code = conn.roomCode;
  const clientId = conn.clientId;
  const isHost = internal.state.hostClientId === clientId;

  if (msg.type === 'lobby:leave') {
    internal.state.players = internal.state.players.filter((p) => p.ownerClientId !== clientId);
    conn.roomCode = null;
    sendToClient(conn.ws, { type: 'lobby:left' });

    if (internal.state.players.length === 0) {
      lobbies.delete(code);
      broadcastPublicRooms();
      return;
    }
    if (isHost) {
      const nextHost = internal.state.players.find((p) => p.connected) || internal.state.players[0];
      internal.state.hostClientId = nextHost.ownerClientId;
      for (const p of internal.state.players) {
        p.isHost = p.ownerClientId === nextHost.ownerClientId && !p.isLocalExtra;
      }
    }
    if (internal.state.activeGame && internal.state.players.length < 2) {
      internal.state.activeGame = null;
    }
    broadcastLobby(code);
    return;
  }

  if (msg.type === 'lobby:update_security') {
    if (!isHost) return;
    if (typeof msg.isPublic === 'boolean') {
      internal.state.isPublic = msg.isPublic;
    }
    if (msg.password === null) {
      internal.password = null;
      internal.state.hasPassword = false;
    } else if (typeof msg.password === 'string') {
      const clean = msg.password.trim().slice(0, 24);
      internal.password = clean || null;
      internal.state.hasPassword = Boolean(clean);
    }
    broadcastLobby(code);
    return;
  }

  if (msg.type === 'lobby:add_local_player') {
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
    broadcastLobby(code);
    return;
  }

  if (msg.type === 'lobby:remove_player') {
    if (!isHost) return;
    const target = internal.state.players.find((p) => p.id === msg.playerId);
    if (!target || (target.isHost && !target.isLocalExtra)) return;
    internal.state.players = internal.state.players.filter((p) => p.id !== msg.playerId);
    if (internal.state.activeGame) {
      internal.state.activeGame = null;
    }
    broadcastLobby(code);
    return;
  }

  if (msg.type === 'lobby:select_game') {
    if (!isHost) return;
    internal.state.selectedGameId = msg.gameId;
    broadcastLobby(code);
    return;
  }

  if (msg.type === 'game:start') {
    if (!isHost) return;
    internal.state.selectedGameId = msg.gameId;
    const nextRoundNum =
      internal.state.roundHistory.filter((r) => r.gameId === msg.gameId).length + 1;
    const err = startGameForLobby(internal, msg.gameId, nextRoundNum);
    if (err) {
      sendToClient(conn.ws, { type: 'lobby:error', message: err });
      return;
    }
    broadcastLobby(code);
    return;
  }

  if (msg.type === 'game:next_round') {
    if (!isHost || !internal.state.activeGame) return;
    const gameId = internal.state.activeGame.gameId;
    const nextRoundNum = internal.state.activeGame.roundNumber + 1;
    const err = startGameForLobby(internal, gameId, nextRoundNum);
    if (err) {
      sendToClient(conn.ws, { type: 'lobby:error', message: err });
      return;
    }
    broadcastLobby(code);
    return;
  }

  if (msg.type === 'game:return_to_lobby') {
    if (!isHost) return;
    internal.state.activeGame = null;
    internal.secrets = {};
    broadcastLobby(code);
    return;
  }

  // --- Active Game Actions ---
  const game = internal.state.activeGame;
  if (!game) return;

  const ownsPlayer = (playerId: string) => {
    const p = internal.state.players.find((pl) => pl.id === playerId);
    return Boolean(p && p.ownerClientId === clientId);
  };

  if (msg.type === 'wave:submit' && game.gameId === 'dompic-wave' && game.phase === 'active') {
    if (!ownsPlayer(msg.playerId)) return;
    if (game.submittedPlayerIds.includes(msg.playerId)) return;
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
          ? `Tie! ${winners.map((w) => w.playerName).join(' & ')} win!`
          : `${winners[0]?.playerName || 'Winner'} wins DompicWave!`;
      recordRoundSummary(
        internal,
        'dompic-wave',
        'DompicWave',
        game.roundNumber,
        headline,
        `Target tone was ${game.targetFrequency} Hz. 1st +5 pts/+1 Win, 2nd +3 pts, 3rd +1 pt.`,
        awards,
      );
    }

    broadcastLobby(code);
    return;
  }

  if (
    msg.type === 'frequency:submit' &&
    game.gameId === 'dompic-frequency' &&
    game.phase === 'active'
  ) {
    if (!ownsPlayer(msg.playerId)) return;
    if (game.submittedPlayerIds.includes(msg.playerId)) return;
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
          ? `Tie! ${winners.map((w) => w.playerName).join(' & ')} win!`
          : `${winners[0]?.playerName || 'Winner'} wins DompicFrequency!`;
      recordRoundSummary(
        internal,
        'dompic-frequency',
        'DompicFrequency',
        game.roundNumber,
        headline,
        `Target note was ${game.targetNote} (${game.targetFrequency} Hz). 1st +5 pts/+1 Win, 2nd +3 pts, 3rd +1 pt.`,
        awards,
      );
    }

    broadcastLobby(code);
    return;
  }

  if (msg.type === 'chess:move' && game.gameId === 'chess' && game.phase === 'playing') {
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

      broadcastLobby(code);
    } catch {
      // Ignore illegal moves
    }
    return;
  }

  if (msg.type === 'chess:resign' && game.gameId === 'chess' && game.phase === 'playing') {
    const match = game.activeMatches[game.currentMatchIndex];
    if (!match || match.id !== msg.matchId || match.status !== 'active') return;
    if (msg.playerId !== match.whiteId && msg.playerId !== match.blackId) return;
    if (!ownsPlayer(msg.playerId)) return;

    match.status = 'resigned';
    match.loserId = msg.playerId;
    match.winnerId = msg.playerId === match.whiteId ? match.blackId : match.whiteId;
    match.endReason = 'Resignation';
    advanceChessAfterMatchEnd(internal, game, match);
    broadcastLobby(code);
    return;
  }

  if (msg.type === 'tower:pull' && game.gameId === 'dompic-tower' && game.phase === 'playing') {
    const expectedPlayerId = game.turnOrder[game.turnIndex];
    if (msg.playerId !== expectedPlayerId || !ownsPlayer(msg.playerId)) return;

    // Cannot pull from top 2 rows if top row is incomplete, or top row itself
    const maxPullableLayer = game.layers.length - 2;
    if (msg.layerIndex < 0 || msg.layerIndex > maxPullableLayer) return;
    const layer = game.layers[msg.layerIndex];
    if (!layer || !layer.blocks[msg.slot]) return;

    const player = internal.state.players.find((p) => p.id === msg.playerId);
    if (!player) return;

    // Remove pulled block
    layer.blocks[msg.slot] = false;
    const [left, center, right] = layer.blocks;
    const remainingCount = Number(left) + Number(center) + Number(right);

    // Structural stability check:
    // 0 blocks left OR only 1 outer block without center -> immediate collapse!
    const structuralFail = remainingCount === 0 || (remainingCount === 1 && !center);

    // Compute wobble gain based on asymmetry & tower height
    let wobbleDelta = 4;
    if (!center && left && right) {
      wobbleDelta = 11 + Math.floor(game.movesCount * 0.45);
    } else if (center && (left !== right)) {
      wobbleDelta = 8 + Math.floor(game.movesCount * 0.35);
    }
    if (msg.layerIndex < 4) {
      wobbleDelta += 4;
    }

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

      recordRoundSummary(
        internal,
        'dompic-tower',
        'DompicTower',
        game.roundNumber,
        `${winnerName} wins DompicTower!`,
        `${player.name} toppled the tower after ${game.movesCount} moves. ${winnerName} earns +1 Win.`,
        [
          {
            playerId: winnerId,
            playerName: winnerName,
            placement: 1,
            pointsAwarded: 0,
            winAwarded: 1,
            detail: 'Last safe builder',
          },
        ],
      );
      broadcastLobby(code);
      return;
    }

    // Stack pulled block on top of tower
    const topLayer = game.layers[game.layers.length - 1];
    const fillOrder: Array<0 | 1 | 2> = [1, 0, 2];
    const openSlot = fillOrder.find((s) => !topLayer.blocks[s]);
    if (openSlot !== undefined) {
      topLayer.blocks[openSlot] = true;
    } else {
      game.layers.push({
        index: game.layers.length,
        blocks: [false, true, false],
      });
    }

    game.lastSafePlayerId = player.id;
    game.turnIndex = (game.turnIndex + 1) % game.turnOrder.length;
    broadcastLobby(code);
    return;
  }

  // --- Imposter Actions ---
  if (game.gameId === 'imposter') {
    const secret = internal.secrets.imposter;
    if (!secret) return;

    if (msg.type === 'imposter:confirm_reveal' && game.phase === 'reveal') {
      if (!ownsPlayer(msg.playerId)) return;
      if (!game.revealedPlayerIds.includes(msg.playerId)) {
        game.revealedPlayerIds.push(msg.playerId);
      }
      if (game.revealedPlayerIds.length >= internal.state.players.length) {
        game.phase = 'clues';
      }
      broadcastLobby(code);
      return;
    }

    if (msg.type === 'imposter:start_clues' && game.phase === 'reveal') {
      if (!isHost) return;
      game.phase = 'clues';
      broadcastLobby(code);
      return;
    }

    if (msg.type === 'imposter:submit_clue' && game.phase === 'clues') {
      const expectedId = game.clueOrder[game.clueTurnIndex];
      if (msg.playerId !== expectedId || !ownsPlayer(msg.playerId)) return;
      const clueText = msg.clue.trim().slice(0, 32);
      if (!clueText) return;
      const player = internal.state.players.find((p) => p.id === msg.playerId);
      if (!player) return;

      game.clues.push({
        playerId: player.id,
        playerName: player.name,
        clue: clueText,
      });
      if (game.clueTurnIndex + 1 >= game.clueOrder.length) {
        game.phase = 'vote';
      } else {
        game.clueTurnIndex += 1;
      }
      broadcastLobby(code);
      return;
    }

    if (msg.type === 'imposter:skip_to_vote' && game.phase === 'clues') {
      if (!isHost) return;
      game.phase = 'vote';
      broadcastLobby(code);
      return;
    }

    if (msg.type === 'imposter:cast_vote' && game.phase === 'vote') {
      if (!ownsPlayer(msg.voterId)) return;
      if (game.votedPlayerIds.includes(msg.voterId)) return;
      if (!internal.state.players.some((p) => p.id === msg.suspectId)) return;

      game.votedPlayerIds.push(msg.voterId);
      secret.votes[msg.voterId] = msg.suspectId;

      if (game.votedPlayerIds.length >= internal.state.players.length) {
        // Tally votes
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

        const awards: RoundAward[] = [];
        if (caught) {
          // Crewmates who caught the imposter win!
          const sharpCrewmates = internal.state.players.filter(
            (p) => !secret.imposterIds.includes(p.id) && secret.votes[p.id] === eliminatedId,
          );
          const winners =
            sharpCrewmates.length > 0
              ? sharpCrewmates
              : internal.state.players.filter((p) => !secret.imposterIds.includes(p.id));
          for (const w of winners) {
            awards.push({
              playerId: w.id,
              playerName: w.name,
              placement: 1,
              pointsAwarded: 0,
              winAwarded: 1,
              detail: 'Spotted the Imposter',
            });
          }
        } else {
          for (const impId of secret.imposterIds) {
            const imp = internal.state.players.find((p) => p.id === impId);
            if (imp) {
              awards.push({
                playerId: imp.id,
                playerName: imp.name,
                placement: 1,
                pointsAwarded: 0,
                winAwarded: 1,
                detail: 'Survived as Imposter',
              });
            }
          }
        }

        const impNames = secret.imposterIds
          .map((id) => internal.state.players.find((p) => p.id === id)?.name || 'Imposter')
          .join(' & ');

        recordRoundSummary(
          internal,
          'imposter',
          'Imposter',
          game.roundNumber,
          caught ? `Crewmates caught ${impNames}!` : `${impNames} fooled the lobby!`,
          `Secret word was "${secret.secretWord}" (${game.category}). Winners earn +1 Win.`,
          awards,
        );
      }

      broadcastLobby(code);
    }
  }

  // --- I betcha! Actions ---
  if (game.gameId === 'i-betcha') {
    const secret = internal.secrets.betcha;
    if (!secret) return;

    if (msg.type === 'betcha:answer' && game.phase === 'answering') {
      if (!ownsPlayer(msg.playerId)) return;
      if (game.submittedAnswerIds.includes(msg.playerId)) return;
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

      broadcastLobby(code);
      return;
    }

    if (msg.type === 'betcha:bet' && game.phase === 'betting') {
      if (!ownsPlayer(msg.playerId)) return;
      if (game.submittedBetIds.includes(msg.playerId)) return;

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
        // Compute closest answer(s)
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
            if (winningIds.includes(targetId)) {
              wonOnCorrect += amt;
            } else {
              lostOnWrong += amt;
            }
          }

          const finalCash = 1000 + wonOnCorrect - lostOnWrong;
          const netChange = finalCash - 1000;
          const guessVal = secret.answers[p.id] ?? 0;
          const guessDiff = Math.abs(guessVal - secret.actualAnswer);

          return {
            playerId: p.id,
            playerName: p.name,
            wagered,
            wonOnCorrect,
            lostOnWrong,
            finalCash,
            netChange,
            guessValue: guessVal,
            guessDiff,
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

        recordRoundSummary(
          internal,
          'i-betcha',
          'I betcha!',
          game.roundNumber,
          winners.length > 1 ? `Tie! ${winnerNames} win!` : `${winnerNames} wins I betcha!`,
          `Answer: ${secret.actualAnswer}. Closest guess: ${closestNames}.`,
          awards,
        );
      }

      broadcastLobby(code);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeLobbies: lobbies.size });
  });

  app.get('/api/lobbies', (_req, res) => {
    res.json({ rooms: getPublicRooms() });
  });

  app.get('/api/lobbies/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const found = lobbies.get(code);
    res.json({
      exists: Boolean(found),
      playerCount: found ? found.state.players.length : 0,
      hasPassword: found ? Boolean(found.password) : false,
      name: found ? found.state.name : null,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const conn: ClientConnection = { ws, clientId: null, roomCode: null };
    clients.add(conn);
    sendToClient(ws, { type: 'rooms:list', rooms: getPublicRooms() });

    ws.on('message', (data) => {
      handleMessage(conn, data.toString());
    });

    ws.on('close', () => {
      clients.delete(conn);
      if (conn.roomCode && conn.clientId) {
        const internal = lobbies.get(conn.roomCode);
        if (internal) {
          let changed = false;
          for (const p of internal.state.players) {
            if (p.ownerClientId === conn.clientId) {
              p.connected = false;
              changed = true;
            }
          }
          if (changed) {
            broadcastLobby(conn.roomCode);
          }
        }
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`DompicPARTY listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
