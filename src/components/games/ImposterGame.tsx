import { useEffect, useMemo, useState } from 'react';
import { Check, Eye, EyeOff, Send } from 'lucide-react';
import type { ClientMessage, ImposterGameState, LobbyState } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { GameShell } from './GameShell';

interface ImposterGameProps {
  lobby: LobbyState;
  game: ImposterGameState;
  clientId: string;
  send: (msg: ClientMessage) => void;
}

export function ImposterGame({ lobby, game, clientId, send }: ImposterGameProps) {
  const [peeking, setPeeking] = useState(false);
  const [handoffPlayerId, setHandoffPlayerId] = useState<string | null>(null);
  const [clueInput, setClueInput] = useState('');
  const [selectedSuspect, setSelectedSuspect] = useState<string | null>(null);

  const isHost = lobby.hostClientId === clientId;

  const myPlayers = useMemo(
    () => lobby.players.filter((p) => p.ownerClientId === clientId),
    [lobby.players, clientId],
  );

  const nextRevealPlayer = useMemo(
    () => myPlayers.find((p) => !game.revealedPlayerIds.includes(p.id)) || null,
    [myPlayers, game.revealedPlayerIds],
  );

  const nextVoter = useMemo(
    () => myPlayers.find((p) => !game.votedPlayerIds.includes(p.id)) || null,
    [myPlayers, game.votedPlayerIds],
  );

  const currentCluePlayerId = game.clueOrder[game.clueTurnIndex];
  const currentCluePlayer = lobby.players.find((p) => p.id === currentCluePlayerId);
  const isMyClueTurn = Boolean(currentCluePlayer && currentCluePlayer.ownerClientId === clientId);

  useEffect(() => {
    setPeeking(false);
    setHandoffPlayerId(null);
    setClueInput('');
    setSelectedSuspect(null);
  }, [game.phase, game.roundNumber]);

  useEffect(() => {
    if (game.phase === 'results') {
      partyAudio.playChime('win');
    }
  }, [game.phase]);

  const handleConfirmReveal = () => {
    if (!nextRevealPlayer) return;
    setPeeking(false);
    setHandoffPlayerId(null);
    send({ type: 'imposter:confirm_reveal', playerId: nextRevealPlayer.id });
  };

  const handleClueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCluePlayer || !clueInput.trim()) return;
    send({
      type: 'imposter:submit_clue',
      playerId: currentCluePlayer.id,
      clue: clueInput.trim().slice(0, 32),
    });
    setClueInput('');
  };

  const handleCastVote = () => {
    if (!nextVoter || !selectedSuspect) return;
    send({
      type: 'imposter:cast_vote',
      voterId: nextVoter.id,
      suspectId: selectedSuspect,
    });
    setSelectedSuspect(null);
    setHandoffPlayerId(null);
  };

  return (
    <GameShell
      lobby={lobby}
      clientId={clientId}
      gameTitle="Imposter"
      roundNumber={game.roundNumber}
      totalRounds={game.totalRounds}
      matchScores={game.matchScores}
      matchPodium={game.matchPodium}
      scoreUnitLabel="round pts"
      subtitle={`Category: ${game.category} · 5-round series: winning side scores match points toward the Round 5 Podium (+1 Win).`}
      showHostRoundControls={game.phase === 'results'}
      send={send}
    >
      {game.phase === 'reveal' && (
        <div className="mx-auto max-w-[600px] rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6 sm:p-8 text-center">
          {!nextRevealPlayer ? (
            <div className="py-8">
              <h2 className="font-display text-2xl font-bold text-white">Role confirmed!</h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Waiting for everyone to check their secret role ({game.revealedPlayerIds.length} / {lobby.players.length})…
              </p>
              {isHost && (
                <button
                  type="button"
                  onClick={() => send({ type: 'imposter:start_clues' })}
                  className="mt-6 rounded-xl border border-white/15 bg-[#2a2138] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#382c4a] cursor-pointer"
                >
                  Start Clue Round Now
                </button>
              )}
            </div>
          ) : myPlayers.length > 1 && handoffPlayerId !== nextRevealPlayer.id ? (
            <div className="py-8">
              <div className="text-xs font-semibold text-[#38bdf8]">Private Role Handoff</div>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
                Pass device to {nextRevealPlayer.name}
              </h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Only {nextRevealPlayer.name} should view the next screen.
              </p>
              <button
                type="button"
                onClick={() => setHandoffPlayerId(nextRevealPlayer.id)}
                className="mt-6 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] cursor-pointer"
              >
                Show Role Card for {nextRevealPlayer.name}
              </button>
            </div>
          ) : (
            <div>
              <div className="text-xs font-semibold text-[#ff9acb]">
                Secret Role · {nextRevealPlayer.name}
              </div>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                Check your word privately
              </h2>

              <div className="mt-6 rounded-2xl border border-white/12 bg-[#120d1b] p-6">
                {peeking ? (
                  game.secretWordByPlayerId[nextRevealPlayer.id] ? (
                    <div>
                      <div className="text-xs font-medium text-[#9fe8c8]">
                        You are a Crewmate · Category: {game.category}
                      </div>
                      <div className="mt-2 font-display text-3xl font-extrabold text-white">
                        {game.secretWordByPlayerId[nextRevealPlayer.id]}
                      </div>
                      <p className="mt-2 text-xs text-[#a99fb3]">
                        Give a subtle clue related to this word without saying it directly.
                      </p>
                    </div>
                  ) : (
                    <div>
                      <div className="text-xs font-bold text-[#ff9acb]">
                        YOU ARE THE IMPOSTER
                      </div>
                      <div className="mt-2 font-display text-2xl font-extrabold text-white">
                        Blend in!
                      </div>
                      <p className="mt-2 text-xs text-[#b5a9c2]">
                        Category hint: <span className="font-bold text-white">{game.category}</span>. Listen to clues and fake your way through.
                      </p>
                    </div>
                  )
                ) : (
                  <p className="py-4 text-sm text-[#a99fb3]">
                    Tap below to peek at your role, then hide it before continuing.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setPeeking((v) => !v)}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#261d34] px-4 py-2 text-xs font-bold text-white hover:bg-[#332746] cursor-pointer"
                >
                  {peeking ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {peeking ? 'Hide Role' : 'Reveal My Role'}
                </button>
              </div>

              <button
                type="button"
                onClick={handleConfirmReveal}
                className="mt-6 w-full max-w-xs rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] cursor-pointer"
              >
                Got It — Ready
              </button>
            </div>
          )}
        </div>
      )}

      {game.phase === 'clues' && (
        <div className="mx-auto max-w-[740px] rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <div className="text-xs font-semibold text-[#ff9acb]">
                Category: {game.category} · Clue Round ({game.clues.length} / {game.clueOrder.length})
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-white">
                {isMyClueTurn
                  ? `Your turn to drop a clue (${currentCluePlayer?.name})`
                  : `Waiting for ${currentCluePlayer?.name || 'player'}'s clue…`}
              </h2>
            </div>

            {isHost && (
              <button
                type="button"
                onClick={() => send({ type: 'imposter:skip_to_vote' })}
                className="rounded-xl border border-white/15 bg-[#281f36] px-4 py-2 text-xs font-bold text-white hover:bg-[#352948] cursor-pointer"
              >
                Proceed to Voting
              </button>
            )}
          </div>

          {isMyClueTurn && (
            <form onSubmit={handleClueSubmit} className="mt-5 flex flex-wrap gap-3">
              <input
                type="text"
                maxLength={32}
                value={clueInput}
                onChange={(e) => setClueInput(e.target.value)}
                placeholder="Type a short 1–2 word clue…"
                className="flex-1 min-w-[200px] rounded-xl border border-white/15 bg-[#100d18] px-4 py-3 text-sm text-white placeholder:text-[#7c7189] focus:border-[#ff65ad] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!clueInput.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-5 py-3 text-xs font-extrabold text-[#28101d] disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Submit Clue
              </button>
            </form>
          )}

          <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {game.clues.length === 0 ? (
              <p className="text-sm text-[#9b8fa8]">No clues submitted yet.</p>
            ) : (
              game.clues.map((c, idx) => (
                <div
                  key={`${c.playerId}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/[0.03] px-4 py-3"
                >
                  <span className="text-xs font-semibold text-[#b9aec4]">{c.playerName}</span>
                  <span className="font-display text-sm font-bold text-white">“{c.clue}”</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {game.phase === 'vote' && (
        <div className="mx-auto max-w-[700px] rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6 sm:p-8">
          {!nextVoter ? (
            <div className="py-10 text-center">
              <h2 className="font-display text-2xl font-bold text-white">Vote locked in!</h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Waiting for other players ({game.votedPlayerIds.length} / {lobby.players.length} voted)…
              </p>
            </div>
          ) : myPlayers.length > 1 && handoffPlayerId !== nextVoter.id ? (
            <div className="py-8 text-center">
              <div className="text-xs font-semibold text-[#ff9acb]">Secret Ballot</div>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
                Pass to {nextVoter.name} to vote
              </h2>
              <button
                type="button"
                onClick={() => setHandoffPlayerId(nextVoter.id)}
                className="mt-6 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] cursor-pointer"
              >
                Ready — Vote as {nextVoter.name}
              </button>
            </div>
          ) : (
            <div>
              <div className="text-xs font-semibold text-[#ff9acb]">
                Voting as {nextVoter.name} · {game.votedPlayerIds.length} / {lobby.players.length} voted
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                Who is the Imposter?
              </h2>

              {game.clues.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#b9aec4]">
                  {game.clues.map((c, i) => (
                    <span key={i}>
                      <strong className="text-white">{c.playerName}:</strong> “{c.clue}”
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                {lobby.players
                  .filter((p) => p.id !== nextVoter.id)
                  .map((suspect) => {
                    const active = selectedSuspect === suspect.id;
                    return (
                      <button
                        key={suspect.id}
                        type="button"
                        onClick={() => setSelectedSuspect(suspect.id)}
                        className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#ff65ad] bg-[#ff65ad]/15 text-white'
                            : 'border-white/10 bg-white/[0.03] text-[#e6dceb] hover:bg-white/[0.07]'
                        }`}
                      >
                        <span>{suspect.name}</span>
                        {active && <Check className="h-4 w-4 text-[#ff9acb]" />}
                      </button>
                    );
                  })}
              </div>

              <button
                type="button"
                disabled={!selectedSuspect}
                onClick={handleCastVote}
                className="mt-6 w-full rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] disabled:opacity-40 cursor-pointer"
              >
                Cast Secret Vote
              </button>
            </div>
          )}
        </div>
      )}

      {game.phase === 'results' && (
        <div className="mx-auto max-w-[740px] rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6 sm:p-8">
          <div className="rounded-xl border border-[#ff65ad]/35 bg-[#ff65ad]/10 p-5 text-center">
            <div className="text-xs font-semibold text-[#ffd2e7]">
              Secret Word: “{game.revealedSecretWord}” ({game.category})
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
              {lobby.lastRoundSummary?.headline || 'Round Complete'}
            </h2>
            <p className="mt-1.5 text-sm text-[#d2c5df]">
              Imposter{game.imposterIds.length > 1 ? 's' : ''}:{' '}
              <span className="font-bold text-white">
                {game.imposterIds
                  .map((id) => lobby.players.find((p) => p.id === id)?.name || 'Player')
                  .join(', ')}
              </span>
            </p>
          </div>

          <div className="mt-5 space-y-2">
            {lobby.players.map((p) => {
              const isImp = game.imposterIds.includes(p.id);
              const votedForId = game.votes[p.id];
              const votedForName = lobby.players.find((pl) => pl.id === votedForId)?.name;
              const award = lobby.lastRoundSummary?.awards.find((a) => a.playerId === p.id);
              const wonRound = Boolean(award);
              const gotLobbyWin = Boolean(award && award.winAwarded > 0);
              return (
                <div
                  key={p.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                    wonRound
                      ? 'border-[#ff65ad]/35 bg-[#ff65ad]/10'
                      : 'border-white/8 bg-white/[0.025]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold text-white">
                      {p.name} ·{' '}
                      <span className={isImp ? 'text-[#ff9acb]' : 'text-[#9fe8c8]'}>
                        {isImp ? 'Imposter' : 'Crewmate'}
                      </span>
                    </div>
                    <div className="text-xs text-[#a99fb3]">
                      {votedForName ? `Voted for ${votedForName}` : 'No vote'}
                    </div>
                  </div>
                  <div className="font-mono text-xs font-bold text-[#ff9acb] tabular-nums">
                    {gotLobbyWin
                      ? '+1 Win (Podium)'
                      : wonRound
                      ? '+1 Match Pt'
                      : '0 Match Pts'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </GameShell>
  );
}
