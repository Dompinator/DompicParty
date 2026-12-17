import { useEffect, useMemo, useState } from 'react';
import { Check, Coins, Send } from 'lucide-react';
import type { ClientMessage, IBetchaGameState, LobbyState } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { GameShell } from './GameShell';

const ROUND_BANKROLL = 1000;

interface IBetchaGameProps {
  lobby: LobbyState;
  game: IBetchaGameState;
  clientId: string;
  send: (msg: ClientMessage) => void;
}

export function IBetchaGame({ lobby, game, clientId, send }: IBetchaGameProps) {
  const [answerInput, setAnswerInput] = useState('');
  const [handoffId, setHandoffId] = useState<string | null>(null);
  const [betsDraft, setBetsDraft] = useState<Record<string, number>>({});

  const myPlayers = useMemo(
    () => lobby.players.filter((p) => p.ownerClientId === clientId),
    [lobby.players, clientId],
  );

  const nextAnswerPlayer = useMemo(
    () => myPlayers.find((p) => !game.submittedAnswerIds.includes(p.id)) || null,
    [myPlayers, game.submittedAnswerIds],
  );

  const nextBetPlayer = useMemo(
    () => myPlayers.find((p) => !game.submittedBetIds.includes(p.id)) || null,
    [myPlayers, game.submittedBetIds],
  );

  useEffect(() => {
    setAnswerInput('');
    setHandoffId(null);
    setBetsDraft({});
  }, [game.roundNumber, game.phase]);

  useEffect(() => {
    if (game.phase === 'results') {
      partyAudio.playChime('win');
    }
  }, [game.phase]);

  const totalWagered = useMemo(
    () => Object.values(betsDraft).reduce((sum, v) => sum + (Number.isFinite(v) ? v : 0), 0),
    [betsDraft],
  );
  const remainingCash = ROUND_BANKROLL - totalWagered;

  const handleAnswerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nextAnswerPlayer) return;
    const parsed = Number(answerInput.replace(/,/g, '').trim());
    if (!Number.isFinite(parsed) || parsed < 0) return;

    send({
      type: 'betcha:answer',
      playerId: nextAnswerPlayer.id,
      value: parsed,
    });
    setAnswerInput('');
    setHandoffId(null);
  };

  const adjustBet = (targetId: string, delta: number) => {
    setBetsDraft((prev) => {
      const current = prev[targetId] || 0;
      const maxForThis = current + remainingCash;
      const next = Math.max(0, Math.min(maxForThis, current + delta));
      const copy = { ...prev };
      if (next === 0) {
        delete copy[targetId];
      } else {
        copy[targetId] = next;
      }
      return copy;
    });
  };

  const setAllInOn = (targetId: string) => {
    setBetsDraft({ [targetId]: ROUND_BANKROLL });
  };

  const handleBetSubmit = () => {
    if (!nextBetPlayer || totalWagered < 100 || totalWagered > ROUND_BANKROLL) return;
    send({
      type: 'betcha:bet',
      playerId: nextBetPlayer.id,
      bets: betsDraft,
    });
    setBetsDraft({});
    setHandoffId(null);
  };

  const renderPromptHeadline = (prompt: string) => {
    const parts = prompt.split('____');
    if (parts.length !== 2) return prompt;
    return (
      <>
        {parts[0]}
        <span className="mx-1.5 inline-block min-w-[72px] border-b-2 border-[#ff65ad] px-2 text-[#ff9acb]">
          {game.phase === 'results' && game.actualAnswer !== null
            ? game.actualAnswer.toLocaleString('en-US')
            : '____'}
        </span>
        {parts[1]}
      </>
    );
  };

  return (
    <GameShell
      lobby={lobby}
      clientId={clientId}
      gameTitle="I betcha!"
      roundNumber={game.roundNumber}
      totalRounds={game.totalRounds}
      matchScores={game.matchScores}
      matchPodium={game.matchPodium}
      scoreUnitLabel="pts"
      subtitle="5-round match: guess the missing number, bet up to $1,000 per round, and take the Round 5 Podium for +1 Win."
      showHostRoundControls={game.phase === 'results'}
      send={send}
    >
      {/* Fact Banner */}
      <div className="mx-auto max-w-[820px] rounded-2xl border border-[#ffd184]/30 bg-[#1b1525]/95 p-6 text-center">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#ffd184]">
          {game.phase === 'answering'
            ? 'Step 1 · Write Your Guess'
            : game.phase === 'betting'
            ? 'Step 2 · Bet Your $1,000 Bankroll'
            : 'Fact Revealed'}
        </div>
        <h2 className="mt-2 font-display text-2xl font-extrabold text-white sm:text-3xl text-balance">
          {renderPromptHeadline(game.prompt)}
        </h2>
        {game.phase === 'results' && game.factNote && (
          <p className="mt-2 text-sm text-[#cfc2db]">{game.factNote}</p>
        )}
      </div>

      {/* Phase 1: Answering */}
      {game.phase === 'answering' && (
        <div className="mx-auto mt-5 max-w-[640px] rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6 sm:p-8">
          {!nextAnswerPlayer ? (
            <div className="py-8 text-center">
              <h3 className="font-display text-xl font-bold text-white">Answer submitted!</h3>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Waiting for the rest of the lobby ({game.submittedAnswerIds.length} / {lobby.players.length})…
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {lobby.players.map((p) => {
                  const done = game.submittedAnswerIds.includes(p.id);
                  return (
                    <span
                      key={p.id}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        done ? 'text-[#ffd184]' : 'text-[#7c7189]'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5" />}
                      {p.name}
                    </span>
                  );
                })}
              </div>
            </div>
          ) : myPlayers.length > 1 && handoffId !== nextAnswerPlayer.id ? (
            <div className="py-8 text-center">
              <div className="text-xs font-semibold text-[#ffd184]">Private Answer Handoff</div>
              <h3 className="mt-2 font-display text-2xl font-extrabold text-white">
                Pass to {nextAnswerPlayer.name}
              </h3>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Keep your guess secret before betting begins.
              </p>
              <button
                type="button"
                onClick={() => setHandoffId(nextAnswerPlayer.id)}
                className="mt-6 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] cursor-pointer"
              >
                Ready — Answer as {nextAnswerPlayer.name}
              </button>
            </div>
          ) : (
            <form onSubmit={handleAnswerSubmit} className="space-y-4">
              <div className="text-xs font-medium text-[#ff9acb]">
                Answering as {nextAnswerPlayer.name} · Unit: {game.unit}
              </div>
              <div>
                <label htmlFor="betcha-answer-input" className="block text-sm font-bold text-white">
                  What do you think the number is?
                </label>
                <input
                  id="betcha-answer-input"
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  placeholder={`Enter number (${game.unit})…`}
                  className="mt-2 w-full rounded-xl border border-white/15 bg-[#100d18] px-4 py-3.5 font-mono text-lg text-white placeholder:font-sans placeholder:text-sm placeholder:text-[#746982] focus:border-[#ff65ad] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!answerInput.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                Lock In Answer
              </button>
            </form>
          )}
        </div>
      )}

      {/* Phase 2: Betting ($1,000 per round) */}
      {game.phase === 'betting' && (
        <div className="mx-auto mt-5 max-w-[820px] rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6 sm:p-7">
          {!nextBetPlayer ? (
            <div className="py-10 text-center">
              <h3 className="font-display text-2xl font-bold text-white">Bets locked in!</h3>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Waiting for everyone to place their $1,000 round bets ({game.submittedBetIds.length} / {lobby.players.length})…
              </p>
            </div>
          ) : myPlayers.length > 1 && handoffId !== nextBetPlayer.id ? (
            <div className="py-8 text-center">
              <div className="text-xs font-semibold text-[#ffd184]">Secret Betting Handoff</div>
              <h3 className="mt-2 font-display text-2xl font-extrabold text-white">
                Pass to {nextBetPlayer.name} to place bets
              </h3>
              <p className="mt-2 text-sm text-[#a99fb3]">
                You have $1,000 to bet this round. You can bet on yourself or other players!
              </p>
              <button
                type="button"
                onClick={() => setHandoffId(nextBetPlayer.id)}
                className="mt-6 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] cursor-pointer"
              >
                Ready — Bet as {nextBetPlayer.name}
              </button>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <div className="text-xs font-medium text-[#ff9acb]">
                    Betting as {nextBetPlayer.name} · {game.submittedBetIds.length} / {lobby.players.length} locked
                  </div>
                  <h3 className="mt-1 font-display text-xl font-bold text-white">
                    Bet on who you think is closest
                  </h3>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-[11px] text-[#a99fb3]">Remaining Cash</div>
                    <div className="text-lg font-extrabold text-[#ffd184]">
                      ${remainingCash.toLocaleString('en-US')}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-[11px] text-[#a99fb3]">Wagered</div>
                    <div className="text-lg font-extrabold text-white">
                      ${totalWagered.toLocaleString('en-US')}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                {game.guesses.map((g) => {
                  const currentBet = betsDraft[g.playerId] || 0;
                  const isSelf = g.playerId === nextBetPlayer.id;
                  return (
                    <div
                      key={g.playerId}
                      className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border px-4 py-3.5 ${
                        currentBet > 0
                          ? 'border-[#ffd184]/45 bg-[#ffd184]/8'
                          : 'border-white/10 bg-[#140f1e]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#a99fb3]">
                          {g.playerName}
                          {isSelf ? ' (You)' : ''}
                        </div>
                        <div className="mt-0.5 font-mono text-lg font-extrabold text-white tabular-nums">
                          {g.value.toLocaleString('en-US')} {game.unit}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mr-2 font-mono text-sm font-bold text-[#ffd184] tabular-nums">
                          ${currentBet.toLocaleString('en-US')}
                        </span>
                        <button
                          type="button"
                          disabled={remainingCash < 100}
                          onClick={() => adjustBet(g.playerId, 100)}
                          className="rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-1.5 font-mono text-xs font-bold text-white hover:bg-white/[0.12] disabled:opacity-35 cursor-pointer"
                        >
                          +$100
                        </button>
                        <button
                          type="button"
                          disabled={remainingCash < 250}
                          onClick={() => adjustBet(g.playerId, 250)}
                          className="rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-1.5 font-mono text-xs font-bold text-white hover:bg-white/[0.12] disabled:opacity-35 cursor-pointer"
                        >
                          +$250
                        </button>
                        <button
                          type="button"
                          onClick={() => setAllInOn(g.playerId)}
                          className="rounded-lg border border-[#ff65ad]/40 bg-[#ff65ad]/12 px-2.5 py-1.5 text-xs font-bold text-[#ff9acb] hover:bg-[#ff65ad]/25 cursor-pointer"
                        >
                          All-In
                        </button>
                        {currentBet > 0 && (
                          <button
                            type="button"
                            onClick={() => adjustBet(g.playerId, -currentBet)}
                            className="rounded-lg border border-white/12 px-2.5 py-1.5 text-xs text-[#a99fb3] hover:text-white cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
                <p className="text-xs text-[#a99fb3]">
                  Winning bets double (+100%); wrong bets are lost. Bet at least $100 to lock in.
                </p>
                <button
                  type="button"
                  disabled={totalWagered < 100 || totalWagered > ROUND_BANKROLL}
                  onClick={handleBetSubmit}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Coins className="h-4 w-4" />
                  Lock In Bets (${totalWagered.toLocaleString('en-US')})
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Phase 3: Results */}
      {game.phase === 'results' && (
        <div className="mx-auto mt-5 max-w-[820px] space-y-5">
          {/* Closest Answers */}
          <div className="rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6">
            <h3 className="font-display text-base font-bold text-white">Player Answers</h3>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {game.guesses.map((g) => {
                const isBest = game.winningAnswerPlayerIds.includes(g.playerId);
                return (
                  <div
                    key={g.playerId}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                      isBest
                        ? 'border-[#34d399]/50 bg-[#34d399]/10'
                        : 'border-white/8 bg-white/[0.025]'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold text-white">
                        {g.playerName}
                        {isBest ? ' · Closest Answer' : ''}
                      </div>
                      <div className="font-mono text-xs text-[#a99fb3] tabular-nums">
                        {g.difference === 0 ? 'Exact!' : `${g.difference.toLocaleString('en-US')} off`}
                      </div>
                    </div>
                    <div className="font-mono text-base font-extrabold text-white tabular-nums">
                      {g.value.toLocaleString('en-US')}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Payout Standings */}
          <div className="rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6">
            <div className="border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-bold text-white">
                {lobby.lastRoundSummary?.headline || 'Round Payouts'}
              </h3>
              <p className="mt-0.5 text-xs text-[#a99fb3]">
                Ranked by ending round cash (5 / 3 / 1 pts · Round {game.totalRounds} Podium earns +1 Win)
              </p>
            </div>

            <div className="mt-4 space-y-2">
              {game.payouts.map((entry, idx) => {
                const award = lobby.lastRoundSummary?.awards.find((a) => a.playerId === entry.playerId);
                return (
                  <div
                    key={entry.playerId}
                    className={`grid grid-cols-[32px_minmax(0,1fr)_auto_auto_auto] items-center gap-3 rounded-xl px-4 py-3 ${
                      award && award.winAwarded > 0
                        ? 'border border-[#ff65ad]/35 bg-[#ff65ad]/10'
                        : 'border border-white/8 bg-white/[0.025]'
                    }`}
                  >
                    <span className="font-mono text-xs font-bold text-[#ffd184] tabular-nums">
                      #{award?.placement ?? idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-white">{entry.playerName}</div>
                      <div className="font-mono text-xs text-[#a99fb3] tabular-nums">
                        Bet ${entry.wagered.toLocaleString('en-US')} ·{' '}
                        {entry.netChange >= 0
                          ? `Won +$${entry.netChange.toLocaleString('en-US')}`
                          : `Lost -$${Math.abs(entry.netChange).toLocaleString('en-US')}`}
                      </div>
                    </div>
                    <div className="text-right font-mono text-sm font-extrabold text-[#ffd184] tabular-nums">
                      ${entry.finalCash.toLocaleString('en-US')}
                    </div>
                    <div className="text-right font-mono text-xs font-bold text-[#ff9acb] tabular-nums">
                      {award && award.winAwarded > 0 ? '+1 Win' : ''}
                    </div>
                    <div className="text-right font-mono text-xs font-bold text-white tabular-nums">
                      {award && award.pointsAwarded > 0 ? `+${award.pointsAwarded} pts` : '0 pts'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </GameShell>
  );
}
