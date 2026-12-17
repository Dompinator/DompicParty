import type { GameCatalogEntry } from './types.ts';

export const GAME_CATALOG: GameCatalogEntry[] = [
  {
    id: 'dompic-wave',
    name: 'DompicWave',
    category: 'Audio',
    description:
      'Listen to a hidden tone between 100 and 1,000 Hz, tune the rotary dial by ear, and lock in your guess before the big reveal.',
    minPlayers: 2,
    maxPlayers: 20,
    hasPoints: true,
    scoringSummary: '5 / 3 / 1 pts + 1 Win for 1st',
    coverImage: '/src/assets/images/game_dompic_wave_cover_1797516676641.jpg',
    accentHex: '#ff65ad',
    rules: [
      'A secret target tone (100–1,000 Hz) plays once under a transparent overlay—no replay.',
      'Drag the rotary dial (or use arrow keys) to match the pitch by ear.',
      'Closest guess wins +1 Win and +5 pts; 2nd earns +3 pts; 3rd earns +1 pt.'
    ]
  },
  {
    id: 'dompic-frequency',
    name: 'DompicFrequency',
    category: 'Music',
    description:
      'Hear one random piano note across all 88 keys (A0–C8) and find the exact key on the full-octave grand piano.',
    minPlayers: 2,
    maxPlayers: 20,
    hasPoints: true,
    scoringSummary: '5 / 3 / 1 pts + 1 Win for 1st',
    coverImage: '/src/assets/images/game_dompic_frequency_cover_1797516676292.jpg',
    accentHex: '#a77aff',
    rules: [
      'A random note from any octave plays once behind a transparent overlay—no replay.',
      'Locate and lock in the matching key on the full 88-key all-octaves piano.',
      'Closest semitone match (tie-break by speed) wins +1 Win and +5 pts; 2nd +3 pts; 3rd +1 pt.'
    ]
  },
  {
    id: 'chess',
    name: 'Chess',
    category: 'Strategy',
    description:
      'Classic rules-enforced chess. Two players duel head-to-head; larger lobbies enter a live knockout bracket.',
    minPlayers: 2,
    maxPlayers: 32,
    hasPoints: true,
    scoringSummary: '5 / 3 / 1 pts + 1 Win for Champion',
    coverImage: '/src/assets/images/game_chess_cover_1797516677025.jpg',
    accentHex: '#ff9acb',
    rules: [
      'Full legal chess move validation, castling, en passant, and promotion.',
      '3+ players play a winner-advances knockout bracket.',
      'Champion wins +1 Win and +5 pts (2nd +3 pts, 3rd +1 pt in brackets).'
    ]
  },
  {
    id: 'dompic-tower',
    name: 'DompicTower',
    category: 'Skill',
    description:
      'Pull blocks from lower layers and stack them higher without tipping the tower’s center of gravity.',
    minPlayers: 2,
    maxPlayers: 8,
    hasPoints: false,
    scoringSummary: '1 Win for Round Winner',
    coverImage: '/src/assets/images/game_dompic_tower_cover_1797516676425.jpg',
    accentHex: '#f59e0b',
    rules: [
      'Take turns pulling one wooden block from below the top completed row.',
      'Never leave a layer supported by only one outer edge block, or it collapses.',
      'Last safe builder before the crash wins the round and earns +1 Win.'
    ]
  },
  {
    id: 'imposter',
    name: 'Imposter',
    category: 'Social',
    description:
      'Everyone gets the secret word except the Imposter. Drop subtle one-word clues, spot the bluff, and vote them out.',
    minPlayers: 3,
    maxPlayers: 20,
    hasPoints: false,
    scoringSummary: '1 Win for Winning Side',
    coverImage: '/src/assets/images/game_imposter_cover_1797516676945.jpg',
    accentHex: '#38bdf8',
    rules: [
      'Crewmates see the secret word; the Imposter only sees the category.',
      'Each player drops a clue, then everyone votes on the suspect.',
      'Imposter wins +1 Win if undetected; sharp Crewmates win +1 Win if caught.'
    ]
  },
  {
    id: 'i-betcha',
    name: 'I betcha!',
    category: 'Trivia & Betting',
    description:
      'A wild fact pops up with a missing number. Write your best guess, then bet your $1,000 round bankroll on whoever you think nailed it—even yourself!',
    minPlayers: 2,
    maxPlayers: 20,
    hasPoints: true,
    scoringSummary: '5 / 3 / 1 pts + 1 Win for 1st',
    coverImage: '/src/assets/images/game_i_betcha_cover_1797518801968.jpg',
    accentHex: '#ffd184',
    rules: [
      'A fill-in-the-blank numerical fact appears (e.g. "Egypt has ____ pyramids").',
      'Everyone submits a guess, then bets their $1,000 per round on any player’s answer—including their own.',
      'Winning bets double; wrong bets are lost. Top bankroll wins +1 Win and +5 pts (2nd +3, 3rd +1).'
    ]
  }
];

export function getGameCatalogEntry(id: string): GameCatalogEntry {
  return GAME_CATALOG.find((g) => g.id === id) ?? GAME_CATALOG[0];
}
