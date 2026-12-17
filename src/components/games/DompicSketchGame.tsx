import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pencil, Send, Timer } from 'lucide-react';
import type { ClientMessage, DompicSketchGameState, DrawingStroke, LobbyState } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { DrawingCanvas } from './DrawingCanvas';
import { GameShell } from './GameShell';

const WORD_IDEAS = [
  'Lighthouse',
  'Skateboard',
  'Pizza Slice',
  'Astronaut',
  'Roller Coaster',
  'Submarine',
  'Campfire',
  'Pineapple',
];

interface DompicSketchGameProps {
  lobby: LobbyState;
  game: DompicSketchGameState;
  clientId: string;
  send: (msg: ClientMessage) => void;
}

export function DompicSketchGame({
  lobby,
  game,
  clientId,
  send,
}: DompicSketchGameProps) {
  const [wordDraft, setWordDraft] = useState('');
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const myPlayers = useMemo(
    () => lobby.players.filter((p) => p.ownerClientId === clientId),
    [lobby.players, clientId],
  );

  const isDrawerOwned = useMemo(
    () => myPlayers.some((p) => p.id === game.drawerId),
    [myPlayers, game.drawerId],
  );

  const activeGuesser = useMemo(
    () =>
      myPlayers.find(
        (p) => p.id !== game.drawerId && !game.guessedPlayerIds.includes(p.id),
      ) || null,
    [myPlayers, game.drawerId, game.guessedPlayerIds],
  );

  const alreadyGuessedAllMine = useMemo(() => {
    const nonDrawerMine = myPlayers.filter((p) => p.id !== game.drawerId);
    return nonDrawerMine.length > 0 && nonDrawerMine.every((p) => game.guessedPlayerIds.includes(p.id));
  }, [myPlayers, game.drawerId, game.guessedPlayerIds]);

  useEffect(() => {
    setWordDraft('');
    setChatInput('');
  }, [game.roundNumber, game.phase]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [game.chat.length]);

  useEffect(() => {
    if (game.phase === 'results') {
      partyAudio.playChime('win');
    }
  }, [game.phase]);

  const handleSetWord = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = wordDraft.trim();
    if (!isDrawerOwned || clean.length < 2) return;
    send({
      type: 'sketch:set_word',
      playerId: game.drawerId,
      word: clean,
    });
  };

  const handleSendGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGuesser || !chatInput.trim()) return;
    send({
      type: 'sketch:guess',
      playerId: activeGuesser.id,
      text: chatInput.trim(),
    });
    setChatInput('');
  };

  const handleStroke = (stroke: DrawingStroke) => {
    if (!isDrawerOwned) return;
    send({
      type: 'sketch:stroke',
      playerId: game.drawerId,
      stroke,
    });
  };

  return (
    <GameShell
      lobby={lobby}
      clientId={clientId}
      gameTitle="DompicSketch"
      roundNumber={game.roundNumber}
      totalRounds={game.totalRounds}
      matchScores={game.matchScores}
      matchPodium={game.matchPodium}
      scoreUnitLabel="pts"
      subtitle="Write a secret word, draw it in 60 seconds, and race in chat to guess (+3 pts guesser · +1 pt/solver drawer · 3 rounds)."
      showHostRoundControls={game.phase === 'results'}
      send={send}
    >
      {/* Phase 1: Drawer Picks Word */}
      {game.phase === 'word_pick' && (
        <div className="mx-auto max-w-[640px] rounded-2xl border border-white/12 bg-[#1b1525]/95 p-6 sm:p-8 text-center">
          {isDrawerOwned ? (
            <>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#34d399]">
                <Pencil className="h-3.5 w-3.5" />
                Your Turn to Draw ({game.drawerName})
              </div>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
                Write a secret word to draw
              </h2>
              <p className="mt-1.5 text-xs text-[#b5a9c2]">
                Once you submit, a 60-second timer starts and everyone else guesses in the chat!
              </p>

              <form onSubmit={handleSetWord} className="mt-5 flex flex-wrap gap-2.5">
                <input
                  type="text"
                  maxLength={32}
                  autoFocus
                  value={wordDraft}
                  onChange={(e) => setWordDraft(e.target.value)}
                  placeholder="Type any word or short phrase…"
                  className="flex-1 min-w-[200px] rounded-xl border border-white/15 bg-[#100d18] px-4 py-3 text-sm font-semibold text-white placeholder:text-[#7c7189] focus:border-[#34d399] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={wordDraft.trim().length < 2}
                  className="rounded-xl bg-gradient-to-r from-[#34d399] to-[#2dd4bf] px-5 py-3 text-xs font-extrabold text-[#0b2019] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Start 60s Drawing
                </button>
              </form>

              <div className="mt-5 border-t border-white/10 pt-4">
                <div className="text-[11px] font-semibold text-[#9b8fa8]">
                  Need inspiration? Click one:
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                  {WORD_IDEAS.map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => setWordDraft(idea)}
                      className="rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-xs text-[#e6dceb] hover:border-[#34d399]/50 cursor-pointer"
                    >
                      {idea}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="py-8">
              <div className="text-xs font-bold uppercase tracking-wider text-[#34d399]">
                Get Ready to Guess
              </div>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
                {game.drawerName} is writing a secret word…
              </h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                When the canvas opens, type your guesses in the chat on the right!
              </p>
            </div>
          )}
        </div>
      )}

      {/* Phase 2: Drawing + Right-Side Guess Chat */}
      {game.phase === 'drawing' && (
        <div className="space-y-4">
          {/* Word + Timer Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/12 bg-[#1b1525]/95 px-5 py-3.5">
            <div>
              <div className="text-[11px] font-semibold text-[#a99fb3]">
                Drawer: <span className="font-bold text-white">{game.drawerName}</span> ·{' '}
                {game.guessedPlayerIds.length} guessed right
              </div>
              {isDrawerOwned && game.revealedWord ? (
                <div className="mt-0.5 font-display text-xl font-extrabold text-[#34d399]">
                  Draw: {game.revealedWord}
                </div>
              ) : (
                <div className="mt-0.5 font-mono text-lg font-extrabold tracking-widest text-white">
                  {game.wordHint}{' '}
                  <span className="ml-2 font-sans text-xs font-medium tracking-normal text-[#a99fb3]">
                    ({game.wordLength} letters)
                  </span>
                </div>
              )}
            </div>

            <div
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 font-mono text-lg font-extrabold tabular-nums ${
                game.timeRemaining <= 10
                  ? 'border-red-400/50 bg-red-500/15 text-red-200'
                  : 'border-[#ffd184]/35 bg-[#ffd184]/10 text-[#ffd184]'
              }`}
            >
              <Timer className="h-4 w-4" />
              {game.timeRemaining}s
            </div>
          </div>

          {/* Canvas Left + Chat Right */}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-stretch">
            <DrawingCanvas
              strokes={game.strokes}
              editable={isDrawerOwned}
              onStrokeLive={handleStroke}
              onStrokeComplete={handleStroke}
              onUndo={() => send({ type: 'sketch:undo', playerId: game.drawerId })}
              onClear={() => send({ type: 'sketch:clear', playerId: game.drawerId })}
            />

            {/* Chat on the right */}
            <aside className="flex flex-col rounded-2xl border border-white/12 bg-[#1b1525]/95 p-4 h-[460px] lg:h-auto">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div>
                  <h3 className="font-display text-sm font-bold text-white">Guess Chat</h3>
                  <p className="text-[11px] text-[#9b8fa8]">
                    +3 pts for guessing · +1 pt per solver for drawer
                  </p>
                </div>
              </div>

              <div className="my-3 flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
                {game.chat.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl px-3 py-2 ${
                      msg.isCorrect
                        ? 'border border-[#34d399]/40 bg-[#34d399]/14 font-bold text-[#a7f3d0]'
                        : msg.isSystem
                        ? 'bg-[#a77aff]/12 text-[#dfd0ff]'
                        : 'bg-white/[0.04] text-[#e6dceb]'
                    }`}
                  >
                    {msg.isSystem ? (
                      <div className="flex items-center gap-1.5">
                        {msg.isCorrect && <Check className="h-3.5 w-3.5 shrink-0" />}
                        <span>{msg.text}</span>
                      </div>
                    ) : (
                      <div>
                        <span className="font-bold text-[#ff9acb]">{msg.playerName}: </span>
                        <span>{msg.text}</span>
                      </div>
                    )}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              {activeGuesser ? (
                <form onSubmit={handleSendGuess} className="flex gap-2 border-t border-white/10 pt-3">
                  <input
                    type="text"
                    maxLength={64}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={`Guess as ${activeGuesser.name}…`}
                    className="flex-1 min-w-0 rounded-xl border border-white/15 bg-[#100d18] px-3 py-2 text-xs text-white placeholder:text-[#7c7189] focus:border-[#ff65ad] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    aria-label="Send guess"
                    className="inline-flex items-center justify-center rounded-xl bg-[#ff65ad] px-3.5 py-2 text-xs font-extrabold text-[#28101d] disabled:opacity-40 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              ) : (
                <div className="border-t border-white/10 pt-3 text-center text-xs font-semibold text-[#9b8fa8]">
                  {isDrawerOwned && !alreadyGuessedAllMine
                    ? 'You are drawing this round!'
                    : alreadyGuessedAllMine
                    ? 'You guessed it! Waiting for others…'
                    : 'Spectating round'}
                </div>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* Phase 3: Round Results */}
      {game.phase === 'results' && (
        <div className="mx-auto mt-6 max-w-[920px] grid gap-5 md:grid-cols-[minmax(0,1fr)_340px]">
          <div className="rounded-2xl border border-white/12 bg-[#1b1525]/95 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#a99fb3]">
                Drawing by {game.drawerName}
              </span>
              <span className="font-display text-base font-extrabold text-[#34d399]">
                Word: {game.revealedWord}
              </span>
            </div>
            <DrawingCanvas strokes={game.strokes} editable={false} />
          </div>

          <div className="rounded-2xl border border-white/12 bg-[#1b1525]/95 p-5">
            <h3 className="font-display text-base font-bold text-white">Round Points</h3>
            <p className="mt-0.5 text-xs text-[#9b8fa8]">
              +3 pts per guesser · +1 pt per solver for {game.drawerName}
            </p>
            <div className="mt-4 space-y-2">
              {lobby.players.map((p) => {
                const pts = game.roundPointsByPlayerId[p.id] || 0;
                const isDrawer = p.id === game.drawerId;
                const guessed = game.guessedPlayerIds.includes(p.id);
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
                      pts > 0
                        ? 'border-[#34d399]/35 bg-[#34d399]/10 text-white'
                        : 'border-white/8 bg-white/[0.025] text-[#b5a9c2]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold">{p.name}</div>
                      <div className="text-[11px] text-[#9b8fa8]">
                        {isDrawer
                          ? `Drawer · ${game.guessedPlayerIds.length} solved`
                          : guessed
                          ? 'Guessed correctly'
                          : 'Missed'}
                      </div>
                    </div>
                    <span className="font-mono font-extrabold text-[#34d399] tabular-nums">
                      +{pts} pts
                    </span>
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
