import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  EyeOff,
  ListOrdered,
  Lock,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { ClientMessage, DompicRankGameState, LobbyState } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { GameShell } from './GameShell';

interface DompicRankGameProps {
  lobby: LobbyState;
  game: DompicRankGameState;
  clientId: string;
  send: (msg: ClientMessage) => void;
}

const RANK_LABELS = [
  '#1 Best',
  '#2',
  '#3',
  '#4',
  '#5',
  '#6 Worst',
];

export function DompicRankGame({
  lobby,
  game,
  clientId,
  send,
}: DompicRankGameProps) {
  const [handoffId, setHandoffId] = useState<string | null>(null);

  // Player Choices word submission inputs
  const [themeInput, setThemeInput] = useState('');
  const [wordInputs, setWordInputs] = useState<string[]>(['', '', '', '', '', '']);

  // Ranking slots (index 0 = #1 Best ... index 5 = #6 Worst)
  const [slots, setSlots] = useState<Array<string | null>>([
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);

  const myPlayers = useMemo(
    () => lobby.players.filter((p) => p.ownerClientId === clientId),
    [lobby.players, clientId],
  );

  const nextWordsPlayer = useMemo(
    () => myPlayers.find((p) => !game.submittedWordsPlayerIds.includes(p.id)) || null,
    [myPlayers, game.submittedWordsPlayerIds],
  );

  const nextRankPlayer = useMemo(
    () => myPlayers.find((p) => !game.submittedRankPlayerIds.includes(p.id)) || null,
    [myPlayers, game.submittedRankPlayerIds],
  );

  useEffect(() => {
    setHandoffId(null);
    setThemeInput('');
    setWordInputs(['', '', '', '', '', '']);
    setSlots([null, null, null, null, null, null]);
    setSelectedWord(null);
  }, [game.roundNumber, game.phase]);

  useEffect(() => {
    if (game.phase === 'results') {
      partyAudio.playChime('win');
    }
  }, [game.phase]);

  // Validation for Player Choices 6-word submission
  const cleanedWordStats = useMemo(() => {
    const trimmed = wordInputs.map((w) => w.trim().replace(/\s+/g, ' '));
    const nonEmpty = trimmed.filter(Boolean);
    const uniqueCount = new Set(nonEmpty.map((w) => w.toLowerCase())).size;
    return {
      trimmed,
      allFilled: nonEmpty.length === 6,
      allUnique: uniqueCount === nonEmpty.length,
      ready: nonEmpty.length === 6 && uniqueCount === 6,
    };
  }, [wordInputs]);

  const handleSubmitWords = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nextWordsPlayer || !cleanedWordStats.ready) return;
    send({
      type: 'rank:submit_words',
      playerId: nextWordsPlayer.id,
      theme: themeInput.trim(),
      words: cleanedWordStats.trimmed,
    });
    setThemeInput('');
    setWordInputs(['', '', '', '', '', '']);
    setHandoffId(null);
  };

  // Blind Rank helpers
  const placedCount = useMemo(() => slots.filter((s) => s !== null).length, [slots]);
  const blindCurrentWord =
    game.settings.blindRank && placedCount < game.items.length
      ? game.items[placedCount]
      : null;

  const handleBlindPlace = (slotIdx: number) => {
    if (!nextRankPlayer || !blindCurrentWord || slots[slotIdx] !== null) return;
    const next = [...slots];
    next[slotIdx] = blindCurrentWord;
    setSlots(next);
    partyAudio.playChime('move');

    if (next.every((s): s is string => s !== null)) {
      send({
        type: 'rank:submit_ranking',
        playerId: nextRankPlayer.id,
        rankedWords: next,
      });
      setSlots([null, null, null, null, null, null]);
      setHandoffId(null);
    }
  };

  // Open Rank helpers
  const placedWordsSet = useMemo(
    () => new Set(slots.filter((s): s is string => s !== null)),
    [slots],
  );
  const unplacedWords = useMemo(
    () => game.items.filter((item) => !placedWordsSet.has(item)),
    [game.items, placedWordsSet],
  );

  const handleOpenWordClick = (word: string) => {
    if (placedWordsSet.has(word)) return;
    const firstEmpty = slots.findIndex((s) => s === null);
    if (firstEmpty !== -1 && selectedWord !== word) {
      // Quick-fill into next open slot so ranking takes 6 effortless clicks
      const next = [...slots];
      next[firstEmpty] = word;
      setSlots(next);
      setSelectedWord(null);
      return;
    }
    setSelectedWord((prev) => (prev === word ? null : word));
  };

  const handleOpenSlotClick = (slotIdx: number) => {
    const existing = slots[slotIdx];
    if (existing) {
      // Remove back to unplaced pool
      const next = [...slots];
      next[slotIdx] = null;
      setSlots(next);
      return;
    }
    const wordToPlace = selectedWord || unplacedWords[0] || null;
    if (!wordToPlace) return;
    const next = [...slots];
    next[slotIdx] = wordToPlace;
    setSlots(next);
    setSelectedWord(null);
  };

  const handleSwapSlot = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= slots.length) return;
    const next = [...slots];
    [next[fromIdx], next[toIdx]] = [next[toIdx], next[fromIdx]];
    setSlots(next);
  };

  const handleSubmitOpenRanking = () => {
    if (!nextRankPlayer || !slots.every((s): s is string => s !== null)) return;
    partyAudio.playChime('move');
    send({
      type: 'rank:submit_ranking',
      playerId: nextRankPlayer.id,
      rankedWords: slots,
    });
    setSlots([null, null, null, null, null, null]);
    setSelectedWord(null);
    setHandoffId(null);
  };

  const modeSummary = `${game.settings.blindRank ? 'Blind Rank' : 'Open Rank'} · ${
    game.settings.playerChoices ? 'Player Choices (6 Words)' : game.sourceLabel || 'AI Theme'
  }`;

  return (
    <GameShell
      lobby={lobby}
      clientId={clientId}
      gameTitle="DompicRANK"
      roundNumber={game.roundNumber}
      totalRounds={game.totalRounds}
      matchScores={game.matchScores}
      matchPodium={game.matchPodium}
      scoreUnitLabel="pts"
      subtitle={`${modeSummary} — Rank 6 picks from #1 Best to #6 Worst. Match consensus for 5 / 3 / 1 pts!`}
      showHostRoundControls={game.phase === 'results'}
      send={send}
    >
      {/* Generating Phase (server AI round setup) */}
      {game.phase === 'generating' && (
        <div className="mx-auto max-w-[620px] rounded-2xl border border-white/12 bg-[#1b1525]/95 p-10 text-center">
          <Sparkles className="mx-auto h-9 w-9 text-[#fbbf24]" />
          <h2 className="mt-3 font-display text-2xl font-extrabold text-white">
            Generating AI ranking theme…
          </h2>
          <p className="mt-1.5 text-sm text-[#a99fb3]">
            {game.settings.themeHint
              ? `Picking 6 words about “${game.settings.themeHint}”…`
              : 'Choosing a fresh theme and 6 items for everyone to rank…'}
          </p>
        </div>
      )}

      {/* Phase 1 (Player Choices ON): Every player submits 6 words */}
      {game.phase === 'word_submit' && (
        <div className="mx-auto max-w-[700px] rounded-2xl border border-white/12 bg-[#1b1525]/95 p-6 sm:p-8">
          {!nextWordsPlayer ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#34d399]" />
              <h2 className="mt-3 font-display text-2xl font-extrabold text-white">
                Your 6 words are locked in!
              </h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Waiting for everyone to submit their 6 words ({game.submittedWordsPlayerIds.length}{' '}
                / {lobby.players.length})…
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {lobby.players.map((p) => {
                  const done = game.submittedWordsPlayerIds.includes(p.id);
                  return (
                    <span
                      key={p.id}
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        done ? 'text-[#34d399]' : 'text-[#7c7189]'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5" />}
                      {p.name}
                    </span>
                  );
                })}
              </div>
            </div>
          ) : myPlayers.length > 1 && handoffId !== nextWordsPlayer.id ? (
            <div className="py-8 text-center">
              <div className="text-xs font-bold text-[#fbbf24]">Player Choices Turn</div>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
                Pass to {nextWordsPlayer.name}
              </h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Write 6 unique words for the lobby to rank from #1 Best to #6 Worst.
              </p>
              <button
                type="button"
                onClick={() => setHandoffId(nextWordsPlayer.id)}
                className="mt-5 rounded-xl bg-gradient-to-r from-[#fbbf24] to-[#fb923c] px-6 py-2.5 text-xs font-extrabold text-[#24130a] cursor-pointer"
              >
                Ready as {nextWordsPlayer.name}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitWords} className="space-y-5">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#fbbf24]">
                  <ListOrdered className="h-3.5 w-3.5" />
                  Player Choices · Writing as {nextWordsPlayer.name}
                </div>
                <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                  Write 6 words for everyone to rank
                </h2>
                <p className="mt-1 text-xs text-[#a99fb3]">
                  Add an optional topic title, then enter 6 distinct words or picks. All{' '}
                  {lobby.players.length} players’ lists will be ranked across {game.totalRounds}{' '}
                  rounds!
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#cfc2db]">
                  Topic / Theme Title (Optional)
                </label>
                <input
                  type="text"
                  maxLength={52}
                  value={themeInput}
                  onChange={(e) => setThemeInput(e.target.value)}
                  placeholder={`e.g. Best Fast Food Chains (${nextWordsPlayer.name}'s Top 6)`}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#100d18] px-4 py-2.5 text-sm text-white placeholder:text-[#7c7189] focus:border-[#fbbf24] focus:outline-none"
                />
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {wordInputs.map((val, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-6 text-right font-mono text-xs font-bold text-[#fbbf24] tabular-nums">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      maxLength={36}
                      autoFocus={idx === 0}
                      value={val}
                      onChange={(e) => {
                        const next = [...wordInputs];
                        next[idx] = e.target.value;
                        setWordInputs(next);
                      }}
                      placeholder={`Word #${idx + 1}`}
                      className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#100d18] px-3.5 py-2.5 text-sm text-white placeholder:text-[#7c7189] focus:border-[#fbbf24] focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              {cleanedWordStats.allFilled && !cleanedWordStats.allUnique && (
                <p className="text-xs font-semibold text-[#ff9acb]">
                  All 6 words must be distinct so players can rank them cleanly.
                </p>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs text-[#9b8fa8] tabular-nums">
                  {cleanedWordStats.trimmed.filter(Boolean).length} / 6 words filled
                </span>
                <button
                  type="submit"
                  disabled={!cleanedWordStats.ready}
                  className="rounded-xl bg-gradient-to-r from-[#fbbf24] to-[#fb923c] px-6 py-3 text-xs font-extrabold text-[#24130a] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Submit 6 Words
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Phase 2: Ranking (#1 Best -> #6 Worst) */}
      {game.phase === 'ranking' && (
        <div className="mx-auto max-w-[920px] space-y-5">
          {/* Theme Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#fbbf24]/35 bg-[#1b1525]/95 px-6 py-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#fbbf24]">
                {game.settings.blindRank ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <ListOrdered className="h-3.5 w-3.5" />
                )}
                {game.settings.blindRank ? 'Blind Rank Mode' : 'Open Rank Mode'} · {game.sourceLabel}
              </div>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
                {game.theme}
              </h2>
            </div>
            <div className="text-right text-xs text-[#cfc2db] tabular-nums">
              <div className="font-mono font-bold text-[#ffd184]">
                {game.submittedRankPlayerIds.length} / {lobby.players.length} Ranked
              </div>
              <div className="text-[11px] text-[#9b8fa8]">#1 is Best · #6 is Worst</div>
            </div>
          </div>

          {!nextRankPlayer ? (
            <div className="rounded-2xl border border-white/10 bg-[#1b1525]/95 p-8 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#34d399]" />
              <h3 className="mt-3 font-display text-xl font-extrabold text-white">
                Ranking locked in!
              </h3>
              <p className="mt-1.5 text-sm text-[#a99fb3]">
                Waiting for remaining players to finish ranking ({game.submittedRankPlayerIds.length}{' '}
                / {lobby.players.length})…
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                {lobby.players.map((p) => {
                  const done = game.submittedRankPlayerIds.includes(p.id);
                  return (
                    <span
                      key={p.id}
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        done ? 'text-[#34d399]' : 'text-[#7c7189]'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5" />}
                      {p.name}
                    </span>
                  );
                })}
              </div>
            </div>
          ) : myPlayers.length > 1 && handoffId !== nextRankPlayer.id ? (
            <div className="rounded-2xl border border-white/10 bg-[#1b1525]/95 p-8 text-center">
              <ListOrdered className="mx-auto h-9 w-9 text-[#fbbf24]" />
              <h3 className="mt-3 font-display text-2xl font-extrabold text-white">
                Pass to {nextRankPlayer.name} to Rank
              </h3>
              <p className="mt-1.5 text-sm text-[#a99fb3]">
                Theme: <span className="font-bold text-white">{game.theme}</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setSlots([null, null, null, null, null, null]);
                  setSelectedWord(null);
                  setHandoffId(nextRankPlayer.id);
                }}
                className="mt-5 rounded-xl bg-gradient-to-r from-[#fbbf24] to-[#fb923c] px-6 py-2.5 text-xs font-extrabold text-[#24130a] cursor-pointer"
              >
                Start Ranking as {nextRankPlayer.name}
              </button>
            </div>
          ) : game.settings.blindRank ? (
            /* BLIND RANK BOARD */
            <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <div className="flex flex-col justify-between rounded-2xl border border-[#fbbf24]/35 bg-[#1b1525]/95 p-6">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#fbbf24] tabular-nums">
                    Reveal {Math.min(6, placedCount + 1)} of 6 · {nextRankPlayer.name}
                  </div>
                  <div className="mt-4 rounded-2xl border border-white/12 bg-[#120d1b] px-5 py-8 text-center">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#a99fb3]">
                      Current Mystery Pick
                    </div>
                    <div className="mt-2 font-display text-3xl font-extrabold text-white">
                      {blindCurrentWord || 'All 6 Placed'}
                    </div>
                  </div>
                </div>
                <p className="mt-4 text-xs leading-relaxed text-[#a99fb3]">
                  Pick a slot from <span className="font-bold text-white">#1 Best</span> to{' '}
                  <span className="font-bold text-white">#6 Worst</span>. Once locked in a slot, it
                  cannot be moved!
                </p>
              </div>

              <div className="rounded-2xl border border-white/12 bg-[#1b1525]/95 p-5 space-y-2.5">
                {RANK_LABELS.map((label, idx) => {
                  const lockedWord = slots[idx];
                  const isOpen = lockedWord === null;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!isOpen || !blindCurrentWord}
                      onClick={() => handleBlindPlace(idx)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                        isOpen
                          ? 'border-[#fbbf24]/40 bg-[#120d1b] hover:border-[#fbbf24] hover:bg-[#fbbf24]/12 cursor-pointer'
                          : 'border-white/10 bg-white/[0.04] cursor-default'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-16 shrink-0 font-mono text-xs font-extrabold tabular-nums ${
                            idx === 0
                              ? 'text-[#fbbf24]'
                              : idx === 5
                              ? 'text-[#ff9acb]'
                              : 'text-[#cfc2db]'
                          }`}
                        >
                          {label}
                        </span>
                        <span
                          className={`truncate text-sm font-bold ${
                            lockedWord ? 'text-white' : 'text-[#8c7f9b]'
                          }`}
                        >
                          {lockedWord ||
                            (blindCurrentWord
                              ? `Lock “${blindCurrentWord}” here`
                              : 'Empty')}
                        </span>
                      </div>
                      {lockedWord ? (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[#fbbf24]" />
                      ) : (
                        <span className="text-[11px] font-bold text-[#fbbf24] shrink-0">Place</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* OPEN RANK BOARD */
            <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <div className="flex flex-col justify-between rounded-2xl border border-white/12 bg-[#1b1525]/95 p-5">
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-extrabold text-white">
                      Word Pool ({unplacedWords.length} left)
                    </h3>
                    <span className="text-xs text-[#a99fb3]">{nextRankPlayer.name}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#a99fb3]">
                    Click words in order (Best to Worst) or use arrows on the right to reorder.
                  </p>

                  <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                    {game.items.map((word) => {
                      const placed = placedWordsSet.has(word);
                      const isSelected = selectedWord === word;
                      return (
                        <button
                          key={word}
                          type="button"
                          disabled={placed}
                          onClick={() => handleOpenWordClick(word)}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm font-bold transition-colors ${
                            placed
                              ? 'border-white/6 bg-white/[0.02] text-[#6d627a] line-through cursor-not-allowed'
                              : isSelected
                              ? 'border-[#fbbf24] bg-[#fbbf24]/18 text-white cursor-pointer'
                              : 'border-white/12 bg-[#120d1b] text-white hover:border-[#fbbf24]/55 cursor-pointer'
                          }`}
                        >
                          <span className="truncate">{word}</span>
                          {!placed && (
                            <span className="text-[11px] font-semibold text-[#fbbf24] shrink-0">
                              + Add
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 border-t border-white/10 pt-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSlots([null, null, null, null, null, null]);
                      setSelectedWord(null);
                    }}
                    className="rounded-xl border border-white/12 px-3.5 py-2 text-xs font-semibold text-[#cfc2db] hover:text-white cursor-pointer"
                  >
                    Clear All
                  </button>
                  <button
                    type="button"
                    disabled={!slots.every((s) => s !== null)}
                    onClick={handleSubmitOpenRanking}
                    className="rounded-xl bg-gradient-to-r from-[#34d399] to-[#2dd4bf] px-5 py-2.5 text-xs font-extrabold text-[#082119] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Lock In Ranking
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-white/12 bg-[#1b1525]/95 p-5 space-y-2.5">
                {RANK_LABELS.map((label, idx) => {
                  const word = slots[idx];
                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                        word
                          ? 'border-white/15 bg-[#120d1b]'
                          : 'border-dashed border-white/15 bg-white/[0.02]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenSlotClick(idx)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                      >
                        <span
                          className={`w-16 shrink-0 font-mono text-xs font-extrabold tabular-nums ${
                            idx === 0
                              ? 'text-[#fbbf24]'
                              : idx === 5
                              ? 'text-[#ff9acb]'
                              : 'text-[#cfc2db]'
                          }`}
                        >
                          {label}
                        </span>
                        <span
                          className={`truncate text-sm font-bold ${
                            word ? 'text-white' : 'text-[#7c7189]'
                          }`}
                        >
                          {word || 'Click to place next word'}
                        </span>
                      </button>

                      {word && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleSwapSlot(idx, idx - 1)}
                            aria-label="Move up"
                            className="rounded-lg p-1.5 text-[#b5a9c2] hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === 5}
                            onClick={() => handleSwapSlot(idx, idx + 1)}
                            aria-label="Move down"
                            className="rounded-lg p-1.5 text-[#b5a9c2] hover:bg-white/10 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenSlotClick(idx)}
                            aria-label="Remove from slot"
                            className="rounded-lg p-1.5 text-[#b5a9c2] hover:bg-white/10 hover:text-[#ff9acb] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Phase 3: Results (Consensus Ranking + Player Alignment Scores) */}
      {game.phase === 'results' && (
        <div className="mx-auto mt-6 max-w-[1040px] space-y-5">
          <div className="rounded-2xl border border-[#fbbf24]/35 bg-[#1b1525]/95 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#fbbf24]">
                  {game.theme} · {game.sourceLabel}
                </div>
                <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                  Lobby Consensus Ranking (#1 Best to #6 Worst)
                </h2>
              </div>
              <span className="text-xs text-[#a99fb3]">
                Lower average rank = higher consensus spot
              </span>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {game.consensus.map((item) => (
                <div
                  key={item.word}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                    item.consensusRank === 1
                      ? 'border-[#fbbf24]/60 bg-[#fbbf24]/12'
                      : 'border-white/10 bg-[#120d1b]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`font-mono text-sm font-extrabold tabular-nums ${
                        item.consensusRank === 1 ? 'text-[#fbbf24]' : 'text-[#ff9acb]'
                      }`}
                    >
                      #{item.consensusRank}
                    </span>
                    <span className="truncate font-display text-sm font-extrabold text-white">
                      {item.word}
                    </span>
                  </div>
                  <div className="text-right text-[11px] font-mono text-[#b5a9c2] tabular-nums shrink-0">
                    <div>Avg {item.avgRank.toFixed(2)}</div>
                    {item.firstPlaceVotes > 0 && (
                      <div className="text-[#fbbf24]">{item.firstPlaceVotes} #1 votes</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {game.playerResults.map((res, idx) => (
              <div
                key={res.playerId}
                className={`rounded-2xl border p-4 ${
                  idx === 0
                    ? 'border-[#fbbf24]/55 bg-[#fbbf24]/10'
                    : 'border-white/12 bg-[#1b1525]/95'
                }`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {idx === 0 && <Trophy className="h-4 w-4 shrink-0 text-[#fbbf24]" />}
                    <span className="truncate font-display text-sm font-extrabold text-white">
                      {res.playerName}
                    </span>
                  </div>
                  <div className="font-mono text-xs font-bold text-[#ff9acb] tabular-nums shrink-0">
                    {res.alignmentScore} sync
                    {res.pointsAwarded > 0 ? ` · +${res.pointsAwarded} pts` : ''}
                  </div>
                </div>

                <ol className="mt-3 space-y-1.5">
                  {res.rankedWords.map((word, rankIdx) => (
                    <li
                      key={`${res.playerId}-${rankIdx}`}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-mono font-bold text-[#a99fb3] tabular-nums">
                        #{rankIdx + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold text-white">
                        {word}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
      )}
    </GameShell>
  );
}
