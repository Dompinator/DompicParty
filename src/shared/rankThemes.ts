import type {
  DompicRankConsensusItem,
  DompicRankPlayerResult,
  Player,
  RoundAward,
} from './types.ts';

export interface RankThemeDeck {
  theme: string;
  items: string[];
}

export const RANK_THEME_DECKS: RankThemeDeck[] = [
  {
    theme: 'Best Countries to Visit',
    items: ['Japan', 'Italy', 'Norway', 'Brazil', 'Greece', 'Australia', 'Canada', 'Iceland', 'Thailand', 'Switzerland'],
  },
  {
    theme: 'Best Dog Breeds',
    items: ['Golden Retriever', 'Corgi', 'German Shepherd', 'French Bulldog', 'Shiba Inu', 'Husky', 'Dachshund', 'Border Collie', 'Beagle', 'Samoyed'],
  },
  {
    theme: 'Best Cat Breeds',
    items: ['Maine Coon', 'Siamese', 'British Shorthair', 'Scottish Fold', 'Bengal', 'Ragdoll', 'Sphynx', 'Orange Tabby', 'Persian', 'Norwegian Forest'],
  },
  {
    theme: 'Best World Cities',
    items: ['Tokyo', 'Paris', 'New York', 'London', 'Barcelona', 'Seoul', 'Rome', 'Amsterdam', 'Sydney', 'Rio de Janeiro'],
  },
  {
    theme: 'Best Pizza Toppings',
    items: ['Pepperoni', 'Extra Mozzarella', 'Mushrooms', 'Fresh Basil', 'Bacon', 'Pineapple', 'Spicy Jalapenos', 'Italian Sausage', 'Red Onion', 'Black Olives'],
  },
  {
    theme: 'Best Superpowers',
    items: ['Teleportation', 'Time Travel', 'Invisibility', 'Flight', 'Mind Reading', 'Super Speed', 'Shape-Shifting', 'Telekinesis', 'Healing Factor', 'Stopping Time'],
  },
  {
    theme: 'Best Breakfast Foods',
    items: ['Pancakes', 'Belgian Waffles', 'Crispy Bacon', 'Scrambled Eggs', 'French Toast', 'Avocado Toast', 'Cinnamon Rolls', 'Hash Browns', 'Fresh Croissant', 'Breakfast Burrito'],
  },
  {
    theme: 'Best Ice Cream Flavors',
    items: ['Cookies & Cream', 'Chocolate Chip Cookie Dough', 'Mint Chocolate Chip', 'Salted Caramel', 'Strawberry', 'Pistachio', 'Vanilla Bean', 'Rocky Road', 'Mango Sorbet', 'Chocolate Fudge'],
  },
  {
    theme: 'Best Movie Theater Snacks',
    items: ['Buttered Popcorn', 'Nachos & Cheese', 'Sour Patch Kids', 'M&Ms', 'Soft Pretzel', 'Slushie', 'Reese’s Pieces', 'Caramel Corn', 'Milk Duds', 'Gummy Bears'],
  },
  {
    theme: 'Best Video Game Worlds',
    items: ['Minecraft', 'Hyrule (Zelda)', 'Mushroom Kingdom', 'Tamriel (Skyrim)', 'Pokemon Region', 'Grand Theft Auto', 'Stardew Valley', 'Night City', 'Halo Ring', 'Animal Crossing Island'],
  },
  {
    theme: 'Best Everyday Drinks',
    items: ['Iced Coffee', 'Fresh Orange Juice', 'Hot Chocolate', 'Lemonade', 'Matcha Latte', 'Root Beer', 'Strawberry Smoothie', 'Sparkling Water', 'Milkshake', 'Iced Tea'],
  },
  {
    theme: 'Best Zoo Animals',
    items: ['Red Panda', 'Penguin', 'Snow Leopard', 'Giraffe', 'Elephant', 'Otter', 'Cheetah', 'Flamingo', 'Gorilla', 'Koala'],
  },
  {
    theme: 'Best Board & Party Games',
    items: ['UNO', 'Monopoly', 'Codenames', 'Chess', 'Mario Party', 'Catan', 'Pictionary', 'Jenga', 'Scrabble', 'Risk'],
  },
  {
    theme: 'Best Fast Food Sides',
    items: ['Curly Fries', 'Onion Rings', 'Chicken Nuggets', 'Mozzarella Sticks', 'Waffle Fries', 'Loaded Fries', 'Mac & Cheese', 'Hash Brown Bites', 'Garlic Bread', 'Milkshake'],
  },
  {
    theme: 'Best Mythical Creatures',
    items: ['Dragon', 'Phoenix', 'Griffin', 'Kraken', 'Unicorn', 'Pegasus', 'Mermaid', 'Kitsune', 'Minotaur', 'Werewolf'],
  },
  {
    theme: 'Best Summer Activities',
    items: ['Beach Swimming', 'Campfire S’mores', 'Road Trip', 'Water Park', 'Barbecue Cookout', 'Stargazing', 'Outdoor Concert', 'Kayaking', 'Mini Golf', 'Rooftop Hangout'],
  },
  {
    theme: 'Best Music Genres',
    items: ['Pop', 'Hip-Hop', 'Rock', 'Electronic / EDM', 'Jazz', 'Indie', 'R&B', 'Lo-Fi Beats', 'Classical', 'Country'],
  },
  {
    theme: 'Best Dinosaurs',
    items: ['T-Rex', 'Velociraptor', 'Triceratops', 'Stegosaurus', 'Brachiosaurus', 'Pterodactyl', 'Ankylosaurus', 'Spinosaurus', 'Mosasaurus', 'Diplodocus'],
  },
  {
    theme: 'Best Fruits',
    items: ['Mango', 'Strawberry', 'Watermelon', 'Pineapple', 'Peach', 'Blueberry', 'Honeycrisp Apple', 'Cherry', 'Kiwi', 'Banana'],
  },
  {
    theme: 'Best Holidays of the Year',
    items: ['Halloween', 'Christmas', 'New Year’s Eve', 'Summer Vacation', 'Thanksgiving', 'Birthday Week', '4th of July', 'Spring Break', 'Valentine’s Day', 'April Fools'],
  },
];

function shuffleStrings(arr: string[]): string[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickRankThemeSet(
  usedThemes: string[],
  themeHint?: string,
): { theme: string; items: string[] } {
  const cleanHint = (themeHint || '').trim().toLowerCase();
  if (cleanHint) {
    const matched = RANK_THEME_DECKS.find(
      (d) =>
        d.theme.toLowerCase().includes(cleanHint) ||
        cleanHint.split(/\s+/).some((w) => w.length >= 3 && d.theme.toLowerCase().includes(w)),
    );
    if (matched) {
      return {
        theme: matched.theme,
        items: shuffleStrings(matched.items).slice(0, 6),
      };
    }
  }

  const unused = RANK_THEME_DECKS.filter((d) => !usedThemes.includes(d.theme));
  const pool = unused.length > 0 ? unused : RANK_THEME_DECKS;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  return {
    theme: chosen.theme,
    items: shuffleStrings(chosen.items).slice(0, 6),
  };
}

export function computeRankRoundOutcome(
  items: string[],
  rankingsByPlayerId: Record<string, string[]>,
  players: Player[],
): {
  consensus: DompicRankConsensusItem[];
  playerResults: DompicRankPlayerResult[];
  awards: RoundAward[];
  matchPointUpdates: Record<string, number>;
  tieBreakerUpdates: Record<string, number>;
} {
  const n = items.length;
  const itemStats = items.map((word) => {
    let rankSum = 0;
    let votes = 0;
    let firstPlaceVotes = 0;
    for (const p of players) {
      const list = rankingsByPlayerId[p.id];
      if (!Array.isArray(list)) continue;
      const idx = list.indexOf(word);
      if (idx !== -1) {
        rankSum += idx + 1;
        votes += 1;
        if (idx === 0) firstPlaceVotes += 1;
      }
    }
    const avgRank = votes > 0 ? Math.round((rankSum / votes) * 100) / 100 : (n + 1) / 2;
    return { word, avgRank, firstPlaceVotes };
  });

  itemStats.sort(
    (a, b) =>
      a.avgRank - b.avgRank ||
      b.firstPlaceVotes - a.firstPlaceVotes ||
      a.word.localeCompare(b.word),
  );

  const consensus: DompicRankConsensusItem[] = itemStats.map((entry, idx) => ({
    word: entry.word,
    consensusRank: idx + 1,
    avgRank: entry.avgRank,
    firstPlaceVotes: entry.firstPlaceVotes,
  }));

  const consensusRankByWord = new Map<string, number>(
    consensus.map((c) => [c.word, c.consensusRank]),
  );

  const playerScoring = players.map((p) => {
    const list = rankingsByPlayerId[p.id] || [...items];
    let alignmentScore = 0;
    list.forEach((word, idx) => {
      const myRank = idx + 1;
      const cRank = consensusRankByWord.get(word) ?? myRank;
      const diff = Math.abs(myRank - cRank);
      const exactBonus = diff === 0 ? 3 : 0;
      alignmentScore += Math.max(0, 5 - diff) + exactBonus;
    });
    return {
      playerId: p.id,
      playerName: p.name,
      rankedWords: list,
      alignmentScore,
    };
  });

  const sortedForAwards = [...playerScoring].sort(
    (a, b) => b.alignmentScore - a.alignmentScore || a.playerName.localeCompare(b.playerName),
  );

  const ptsTable = [5, 3, 1];
  const distinctScores: number[] = [];
  for (const s of sortedForAwards) {
    if (!distinctScores.includes(s.alignmentScore)) distinctScores.push(s.alignmentScore);
  }

  const awards: RoundAward[] = sortedForAwards.map((s) => {
    const tierIndex = distinctScores.indexOf(s.alignmentScore);
    const placement = tierIndex + 1;
    const pointsAwarded = tierIndex < ptsTable.length ? ptsTable[tierIndex] : 0;
    return {
      playerId: s.playerId,
      playerName: s.playerName,
      placement,
      pointsAwarded,
      winAwarded: 0,
      detail: `${s.alignmentScore} sync pts · #1: ${s.rankedWords[0] || ''}`,
    };
  });

  const pointsByPlayerId = Object.fromEntries(awards.map((a) => [a.playerId, a.pointsAwarded]));
  const playerResults: DompicRankPlayerResult[] = sortedForAwards.map((s) => ({
    ...s,
    pointsAwarded: pointsByPlayerId[s.playerId] || 0,
  }));

  const tieBreakerUpdates = Object.fromEntries(
    playerScoring.map((s) => [s.playerId, s.alignmentScore]),
  );

  return {
    consensus,
    playerResults,
    awards,
    matchPointUpdates: pointsByPlayerId,
    tieBreakerUpdates,
  };
}
