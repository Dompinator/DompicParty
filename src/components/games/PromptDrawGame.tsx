import { useEffect, useMemo, useState } from 'react';
import { Award, Check, CheckCircle2, Palette, Sparkles } from 'lucide-react';
import type { ClientMessage, DrawingStroke, LobbyState, PromptDrawGameState } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { DrawingCanvas } from './DrawingCanvas';
import { GameShell } from './GameShell';

interface PromptDrawGameProps {
  lobby: LobbyState;
  game: PromptDrawGameState;
  clientId: string;
  send: (msg: ClientMessage) => void;
}

export function PromptDrawGame({
  lobby,
  game,
  clientId,
  send,
}: PromptDrawGameProps) {
  const [promptInput, setPromptInput] = useState('');
  const [localStrokes, setLocalStrokes] = useState<DrawingStroke[]>([]);
  const [handoffId, setHandoffId] = useState<string | null>(null);

  const myPlayers = useMemo(
    () => lobby.players.filter((p) => p.ownerClientId === clientId),
    [lobby.players, clientId],
  );

  const nextPromptPlayer = useMemo(
    () => myPlayers.find((p) => !game.submittedPromptIds.includes(p.id)) || null,
    [myPlayers, game.submittedPromptIds],
  );

  const nextDrawPlayer = useMemo(
    () => myPlayers.find((p) => !game.finishedPlayerIds.includes(p.id)) || null,
    [myPlayers, game.finishedPlayerIds],
  );

  const nextVotePlayer = useMemo(
    () => myPlayers.find((p) => !game.votedPlayerIds.includes(p.id)) || null,
    [myPlayers, game.votedPlayerIds],
  );

  useEffect(() => {
    setPromptInput('');
    setLocalStrokes([]);
    setHandoffId(null);
  }, [game.roundNumber, game.phase]);

  useEffect(() => {
    if (game.phase === 'results') {
      partyAudio.playChime('win');
    }
  }, [game.phase]);

  const handleSubmitPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nextPromptPlayer || promptInput.trim().length < 2) return;
    send({
      type: 'promptdraw:submit_prompt',
      playerId: nextPromptPlayer.id,
      prompt: promptInput.trim(),
    });
    setPromptInput('');
    setHandoffId(null);
  };

  const handleFinishDrawing = () => {
    if (!nextDrawPlayer) return;
    send({
      type: 'promptdraw:finish',
      playerId: nextDrawPlayer.id,
      strokes: localStrokes,
    });
    setLocalStrokes([]);
    setHandoffId(null);
  };

  return (
    <GameShell
      lobby={lobby}
      clientId={clientId}
      gameTitle="PromptDraw"
      roundNumber={game.roundNumber}
      totalRounds={game.totalRounds}
      matchScores={game.matchScores}
      matchPodium={game.matchPodium}
      scoreUnitLabel="pts"
      subtitle="Write custom prompts first, draw each chosen prompt with no timer, click FINISH, and vote for 5 / 3 / 1 pts."
      showHostRoundControls={game.phase === 'results'}
      send={send}
    >
      {/* Phase 1: Everyone Writes a Custom Prompt */}
      {game.phase === 'prompt_submit' && (
        <div className="mx-auto max-w-[660px] rounded-2xl border border-white/12 bg-[#1b1525]/95 p-6 sm:p-8">
          {!nextPromptPlayer ? (
            <div className="py-6 text-center">
              <h2 className="font-display text-2xl font-extrabold text-white">
                Prompt submitted!
              </h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Waiting for everyone to write a custom prompt ({game.submittedPromptIds.length} /{' '}
                {lobby.players.length})…
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {lobby.players.map((p) => {
                  const done = game.submittedPromptIds.includes(p.id);
                  return (
                    <span
                      key={p.id}
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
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
          ) : myPlayers.length > 1 && handoffId !== nextPromptPlayer.id ? (
            <div className="py-8 text-center">
              <div className="text-xs font-bold text-[#fb923c]">Custom Prompt Turn</div>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
                Pass to {nextPromptPlayer.name}
              </h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Write 1 creative drawing prompt for the lobby. We play all {lobby.players.length}{' '}
                prompts!
              </p>
              <button
                type="button"
                onClick={() => setHandoffId(nextPromptPlayer.id)}
                className="mt-5 rounded-xl bg-gradient-to-r from-[#fb923c] to-[#ffd184] px-6 py-2.5 text-xs font-extrabold text-[#24130a] cursor-pointer"
              >
                Ready as {nextPromptPlayer.name}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitPrompt} className="space-y-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#fb923c]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Writing Prompt as {nextPromptPlayer.name}
                </div>
                <h2 className="mt-1.5 font-display text-2xl font-extrabold text-white">
                  Write a custom drawing prompt
                </h2>
                <p className="mt-1 text-xs text-[#a99fb3]">
                  Every player writes 1 prompt ({lobby.players.length} rounds total). Example: “A frog DJ at a rooftop party”.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <input
                  type="text"
                  maxLength={90}
                  autoFocus
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder="Type anything funny or creative to draw…"
                  className="flex-1 min-w-[210px] rounded-xl border border-white/15 bg-[#100d18] px-4 py-3 text-sm text-white placeholder:text-[#7c7189] focus:border-[#fb923c] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={promptInput.trim().length < 2}
                  className="rounded-xl bg-gradient-to-r from-[#fb923c] to-[#ffd184] px-6 py-3 text-xs font-extrabold text-[#24130a] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Submit Prompt
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Phase 2: Everyone Draws the Chosen Random Prompt (NO TIMER — press FINISH) */}
      {game.phase === 'drawing' && (
        <div className="mx-auto max-w-[820px] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#fb923c]/35 bg-[#1b1525]/95 px-6 py-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#fb923c]">
                Random Prompt · No Timer
              </div>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
                {game.activePrompt}
              </h2>
            </div>
            <div className="text-right text-xs text-[#cfc2db] tabular-nums">
              <div className="font-mono font-bold text-[#ffd184]">
                {game.finishedPlayerIds.length} / {lobby.players.length} Finished
              </div>
              <div className="text-[11px] text-[#9b8fa8]">Voting starts when everyone presses FINISH</div>
            </div>
          </div>

          {!nextDrawPlayer ? (
            <div className="rounded-2xl border border-white/10 bg-[#1b1525]/95 p-8 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#34d399]" />
              <h3 className="mt-3 font-display text-xl font-extrabold text-white">
                Artwork locked in!
              </h3>
              <p className="mt-1.5 text-sm text-[#a99fb3]">
                Waiting for remaining players to press FINISH ({game.finishedPlayerIds.length} /{' '}
                {lobby.players.length})…
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                {lobby.players.map((p) => {
                  const done = game.finishedPlayerIds.includes(p.id);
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
          ) : myPlayers.length > 1 && handoffId !== nextDrawPlayer.id ? (
            <div className="rounded-2xl border border-white/10 bg-[#1b1525]/95 p-8 text-center">
              <Palette className="mx-auto h-9 w-9 text-[#fb923c]" />
              <h3 className="mt-3 font-display text-2xl font-extrabold text-white">
                Pass to {nextDrawPlayer.name} to Draw
              </h3>
              <p className="mt-1.5 text-sm text-[#a99fb3]">
                Prompt: <span className="font-bold text-white">“{game.activePrompt}”</span>
              </p>
              <button
                type="button"
                onClick={() => setHandoffId(nextDrawPlayer.id)}
                className="mt-5 rounded-xl bg-gradient-to-r from-[#fb923c] to-[#ffd184] px-6 py-2.5 text-xs font-extrabold text-[#24130a] cursor-pointer"
              >
                Start Drawing as {nextDrawPlayer.name}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <DrawingCanvas
                strokes={localStrokes}
                editable
                onStrokeComplete={(stroke) => setLocalStrokes((prev) => [...prev, stroke])}
                onUndo={() => setLocalStrokes((prev) => prev.slice(0, -1))}
                onClear={() => setLocalStrokes([])}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#1b1525]/95 px-5 py-3.5">
                <div className="text-xs text-[#cfc2db]">
                  Drawing as <span className="font-bold text-white">{nextDrawPlayer.name}</span> · Take
                  your time!
                </div>
                <button
                  type="button"
                  onClick={handleFinishDrawing}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#34d399] to-[#2dd4bf] px-7 py-3 text-sm font-extrabold text-[#082119] transition-transform duration-150 ease-settle hover:-translate-y-0.5 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  FINISH
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Phase 3: Vote on the Best Drawing */}
      {game.phase === 'voting' && (
        <div className="mx-auto max-w-[1040px] space-y-5">
          <div className="rounded-2xl border border-white/12 bg-[#1b1525]/95 px-6 py-4 text-center">
            <div className="text-xs font-bold uppercase tracking-wider text-[#ff9acb]">
              Gallery Vote · “{game.activePrompt}”
            </div>
            {nextVotePlayer ? (
              <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                Vote for the best drawing, {nextVotePlayer.name}!
              </h2>
            ) : (
              <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                Vote locked! Waiting for remaining votes ({game.votedPlayerIds.length} /{' '}
                {lobby.players.length})…
              </h2>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {game.submissions.map((sub, idx) => {
              const isOwn = nextVotePlayer ? sub.playerId === nextVotePlayer.id : false;
              const disabled = !nextVotePlayer || (lobby.players.length >= 2 && isOwn);
              return (
                <div
                  key={sub.playerId}
                  className="flex flex-col justify-between rounded-2xl border border-white/12 bg-[#1b1525]/95 p-3.5"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#cfc2db]">
                      <span>Entry #{idx + 1}</span>
                      {isOwn && <span className="text-[#9b8fa8]">Your drawing</span>}
                    </div>
                    <DrawingCanvas strokes={sub.strokes} editable={false} />
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      nextVotePlayer &&
                      send({
                        type: 'promptdraw:vote',
                        voterId: nextVotePlayer.id,
                        targetPlayerId: sub.playerId,
                      })
                    }
                    className={`mt-3 w-full rounded-xl py-2.5 text-xs font-extrabold transition-colors ${
                      disabled
                        ? 'border border-white/10 bg-white/[0.03] text-[#7c7189] cursor-not-allowed'
                        : 'bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] text-[#28101d] hover:brightness-105 cursor-pointer'
                    }`}
                  >
                    {isOwn && lobby.players.length >= 2 ? 'Cannot Vote Self' : 'Vote Best'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Phase 4: Voting Results */}
      {game.phase === 'results' && (
        <div className="mx-auto mt-6 max-w-[1040px] space-y-5">
          <div className="rounded-2xl border border-white/12 bg-[#1b1525]/95 px-6 py-4 text-center">
            <div className="text-xs font-bold text-[#fb923c]">
              Prompt: “{game.activePrompt}”
              {game.promptAuthorName ? ` · written by ${game.promptAuthorName}` : ''}
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
              Voting Results (5 / 3 / 1 pts)
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {game.submissions.map((sub, idx) => (
              <div
                key={sub.playerId}
                className={`rounded-2xl border p-3.5 ${
                  idx === 0
                    ? 'border-[#ffd184]/55 bg-[#ffd184]/10'
                    : 'border-white/12 bg-[#1b1525]/95'
                }`}
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {idx === 0 && <Award className="h-4 w-4 shrink-0 text-[#ffd184]" />}
                    <span className="truncate font-display text-sm font-extrabold text-white">
                      {sub.playerName}
                    </span>
                  </div>
                  <div className="font-mono text-xs font-bold text-[#ff9acb] tabular-nums shrink-0">
                    {sub.votes} {sub.votes === 1 ? 'vote' : 'votes'}
                    {sub.pointsAwarded > 0 ? ` · +${sub.pointsAwarded} pts` : ''}
                  </div>
                </div>
                <DrawingCanvas strokes={sub.strokes} editable={false} />
              </div>
            ))}
          </div>
        </div>
      )}
    </GameShell>
  );
}
