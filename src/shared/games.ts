import type { GameCatalogEntry } from './types.ts';

export const GAME_CATALOG: GameCatalogEntry[] = [
  {
    id: 'dompic-wave',
    name: 'DompicWave',
    category: 'Audio',
    description:
      'Listen to a hidden tone between 100 and 1,000 Hz, tune the rotary dial by ear, and lock in your guess over 5 rounds.',
    minPlayers: 2,
    maxPlayers: 20,
    hasPoints: true,
    scoringSummary: '5 Rounds · 5/3/1 pts · +1 Win at Podium',
    coverImage: './src/assets/images/game_dompic_wave_cover_1797516676641.jpg',
    accentHex: '#ff65ad',
    rules: [
      'Each round plays one secret frequency (100–1,000 Hz) behind a transparent overlay—no replay.',
      'Drag the rotary dial (or use arrow keys) to match the pitch by ear across 5 rounds.',
      'Each round awards 5 / 3 / 1 pts; after Round 5, the Podium #1 Champion earns +1 Win.'
    ]
  },
  {
    id: 'dompic-frequency',
    name: 'DompicFrequency',
    category: 'Music',
    description:
      'Hear one random piano note across all 88 keys (A0–C8) and race over 5 rounds to top the Podium.',
    minPlayers: 2,
    maxPlayers: 20,
    hasPoints: true,
    scoringSummary: '5 Rounds · 5/3/1 pts · +1 Win at Podium',
    coverImage: './src/assets/images/game_dompic_frequency_cover_1797516676292.jpg',
    accentHex: '#a77aff',
    rules: [
      'A random note from any octave plays once behind a transparent overlay—no replay.',
      'Locate and lock in the matching key on the full 88-key all-octaves piano.',
      'Each round awards 5 / 3 / 1 pts; the top scorer after Round 5 wins the Podium and +1 Win.'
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
    coverImage: './src/assets/images/game_chess_cover_1797516677025.jpg',
    accentHex: '#ff9acb',
    rules: [
      'Full legal chess move validation, castling, en passant, and promotion.',
      '3+ players play a winner-advances knockout bracket.',
      'Champion wins +1 Win and +5 pts immediately (2nd +3 pts, 3rd +1 pt in brackets).'
    ]
  },
  {
    id: 'dompic-tower',
    name: 'DompicTower',
    category: 'Skill',
    description:
      'Pull blocks from lower layers and stack them higher without tipping the tower across a 5-round series.',
    minPlayers: 2,
    maxPlayers: 8,
    hasPoints: false,
    scoringSummary: '5 Rounds · +1 Win at Podium',
    coverImage: './src/assets/images/game_dompic_tower_cover_1797516676425.jpg',
    accentHex: '#f59e0b',
    rules: [
      'Take turns pulling one wooden block from below the top completed row.',
      'Never leave a layer supported by only one outer edge block, or it collapses.',
      'Each round awards 1 match point to the last safe builder; the 5-Round Podium #1 wins +1 Win.'
    ]
  },
  {
    id: 'imposter',
    name: 'Imposter',
    category: 'Social',
    description:
      'Everyone gets the secret word except the Imposter. Play 5 rounds of clues and secret votes to crown the Podium winner.',
    minPlayers: 3,
    maxPlayers: 20,
    hasPoints: false,
    scoringSummary: '5 Rounds · +1 Win at Podium',
    coverImage: './src/assets/images/game_imposter_cover_1797516676945.jpg',
    accentHex: '#38bdf8',
    rules: [
      'Crewmates see the secret word; the Imposter only sees the category.',
      'Each player drops a clue, then everyone votes on the suspect.',
      'Winning sides score match points each round; the Round 5 Podium #1 Champion earns +1 Win.'
    ]
  },
  {
    id: 'i-betcha',
    name: 'I betcha!',
    category: 'Trivia & Betting',
    description:
      'Five rounds of outrageous numerical facts! Guess the number, bet your $1,000 bankroll per round, and take the Round 5 Podium.',
    minPlayers: 2,
    maxPlayers: 20,
    hasPoints: true,
    scoringSummary: '5 Rounds · 5/3/1 pts · +1 Win at Podium',
    coverImage: './src/assets/images/game_i_betcha_cover_1797518801968.jpg',
    accentHex: '#ffd184',
    rules: [
      'A fill-in-the-blank numerical fact appears (e.g. "Egypt has ____ pyramids").',
      'Everyone submits a guess, then bets up to $1,000 per round on any player’s answer—including their own.',
      'Each round scores 5 / 3 / 1 pts; after Round 5, the Podium Champion earns +1 Win.'
    ]
  },
  {
    id: 'dompic-sketch',
    name: 'DompicSketch',
    category: 'Drawing',
    description:
      'Write a secret word, draw it in 60 seconds, and race in live chat to guess! Drawer gets +1 pt per solver, guessers get +3 pts—3 rounds to the Podium.',
    minPlayers: 2,
    maxPlayers: 20,
    hasPoints: true,
    scoringSummary: '3 Rounds · +3 Guess / +1 Draw · +1 Win at Podium',
    coverImage: './src/assets/images/game_dompic_sketch_cover_1797520503786.jpg',
    accentHex: '#34d399',
    rules: [
      'The drawer writes their own secret word and has 60 seconds to sketch it live.',
      'Everyone else guesses in the chat on the right—each correct guess scores +3 pts and gives the drawer +1 pt.',
      'After 3 rounds, the top scorer on the Podium earns +1 Win.'
    ]
  },
  {
    id: 'prompt-draw',
    name: 'PromptDraw',
    category: 'Creative',
    description:
      'Everyone writes a custom prompt first, draws each random prompt with no timer until pressing FINISH, and votes for 5 / 3 / 1 pts across all player prompts.',
    minPlayers: 2,
    maxPlayers: 20,
    hasPoints: true,
    scoringSummary: '1 Round per Prompt · 5/3/1 pts · +1 Win at Podium',
    coverImage: './src/assets/images/game_prompt_draw_cover_1797520505552.jpg',
    accentHex: '#fb923c',
    rules: [
      'Every player writes 1 custom prompt at the start of the match.',
      'A random prompt is chosen each round—draw freely with no timer and click FINISH when done.',
      'Vote for the best artwork for 5 / 3 / 1 pts; after all prompts are played, the Podium winner gets +1 Win.'
    ]
  },
  {
    id: 'dompic-rank',
    name: 'DompicRANK',
    category: 'Party Ranking',
    description:
      'Rank 6 picks from #1 Best to #6 Worst! Toggle Player Choices (every player writes 6 words) or let AI pick 6 themed items, with optional Blind Rank.',
    minPlayers: 2,
    maxPlayers: 20,
    hasPoints: true,
    scoringSummary: 'Multi-Round · 5/3/1 pts · +1 Win at Podium',
    coverImage: './src/assets/images/game_dompic_rank_cover_1797594180399.jpg',
    accentHex: '#fbbf24',
    rules: [
      'Host toggles Player Choices (every player writes 6 words) or AI Theme mode (countries, dogs, cats, cities & more) plus optional Blind Rank.',
      'Rank all 6 words from #1 (Best) down to #6 (Worst)—in Blind Rank, items appear one-by-one and lock in place immediately.',
      'Matching the lobby consensus scores 5 / 3 / 1 pts each round, crowning +1 Win at the final Podium.'
    ]
  }
];

export function getGameCatalogEntry(id: string): GameCatalogEntry {
  return GAME_CATALOG.find((g) => g.id === id) ?? GAME_CATALOG[0];
}
