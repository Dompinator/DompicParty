import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Volume2 } from 'lucide-react';
import type { ClientMessage, DompicWaveGameState, LobbyState } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { GameShell } from './GameShell';

const MIN_FREQ = 100;
const MAX_FREQ = 1000;
const PLAY_DURATION_MS = 1450;

interface DompicWaveGameProps {
  lobby: LobbyState;
  game: DompicWaveGameState;
  clientId: string;
  send: (msg: ClientMessage) => void;
}

function clampFreq(val: number): number {
  return Math.max(MIN_FREQ, Math.min(MAX_FREQ, Math.round(val)));
}

function freqToAngle(freq: number): number {
  const ratio = Math.log(freq / MIN_FREQ) / Math.log(MAX_FREQ / MIN_FREQ);
  return -135 + Math.max(0, Math.min(1, ratio)) * 270;
}

export function DompicWaveGame({ lobby, game, clientId, send }: DompicWaveGameProps) {
  const [guessFreq, setGuessFreq] = useState<number>(() =>
    clampFreq(Math.sqrt(MIN_FREQ * MAX_FREQ)),
  );
  const [handoffConfirmedId, setHandoffConfirmedId] = useState<string | null>(null);
  const [overlayState, setOverlayState] = useState<'needs_tap' | 'playing' | 'done'>('needs_tap');
  const heardTurnsRef = useRef<Set<string>>(new Set());
  const dialRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const myPlayers = useMemo(
    () => lobby.players.filter((p) => p.ownerClientId === clientId),
    [lobby.players, clientId],
  );

  const nextUnsubmitted = useMemo(
    () => myPlayers.find((p) => !game.submittedPlayerIds.includes(p.id)) || null,
    [myPlayers, game.submittedPlayerIds],
  );

  const needsHandoff =
    myPlayers.length > 1 && nextUnsubmitted && handoffConfirmedId !== nextUnsubmitted.id;

  const turnKey = nextUnsubmitted ? `${game.roundNumber}:${nextUnsubmitted.id}` : null;

  useEffect(() => {
    setGuessFreq(clampFreq(Math.sqrt(MIN_FREQ * MAX_FREQ)));
    setHandoffConfirmedId(null);
    partyAudio.stopAll();
  }, [game.roundNumber]);

  // Trigger one-time target sound under transparent overlay
  useEffect(() => {
    if (game.phase !== 'active' || !turnKey || needsHandoff) return;

    if (heardTurnsRef.current.has(turnKey)) {
      setOverlayState('done');
      return;
    }

    let cancelled = false;
    let doneTimer: number | null = null;

    setOverlayState('playing');
    partyAudio.tryPlayOnce(game.targetFrequency, 1.35, 'sine').then((started) => {
      if (cancelled) return;
      if (started) {
        heardTurnsRef.current.add(turnKey);
        doneTimer = window.setTimeout(() => {
          if (!cancelled) setOverlayState('done');
        }, PLAY_DURATION_MS);
      } else {
        setOverlayState('needs_tap');
      }
    });

    return () => {
      cancelled = true;
      if (doneTimer !== null) window.clearTimeout(doneTimer);
    };
  }, [game.phase, game.targetFrequency, turnKey, needsHandoff]);

  useEffect(() => {
    if (game.phase === 'results') {
      partyAudio.stopAll();
      partyAudio.playChime('win');
    }
  }, [game.phase]);

  useEffect(() => {
    return () => {
      partyAudio.stopAll();
    };
  }, []);

  const handleTapToPlayOnce = async () => {
    if (!turnKey || heardTurnsRef.current.has(turnKey)) return;
    setOverlayState('playing');
    const ok = await partyAudio.tryPlayOnce(game.targetFrequency, 1.35, 'sine');
    if (ok) {
      heardTurnsRef.current.add(turnKey);
      window.setTimeout(() => {
        setOverlayState('done');
      }, PLAY_DURATION_MS);
    } else {
      setOverlayState('needs_tap');
    }
  };

  const updateDialFromPointer = (clientX: number, clientY: number) => {
    const el = dialRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    let progress = (angle - 135 + 360) % 360;
    if (progress > 270) {
      progress = 360 - progress < progress - 270 ? 0 : 270;
    }
    const normalized = progress / 270;
    const nextVal = clampFreq(MIN_FREQ * Math.pow(MAX_FREQ / MIN_FREQ, normalized));
    setGuessFreq(nextVal);
    partyAudio.updateSweep(nextVal);
  };

  const handleLockIn = () => {
    if (!nextUnsubmitted || overlayState !== 'done') return;
    partyAudio.stopSweep();
    send({
      type: 'wave:submit',
      playerId: nextUnsubmitted.id,
      frequency: guessFreq,
    });
    setGuessFreq(clampFreq(Math.sqrt(MIN_FREQ * MAX_FREQ)));
    setHandoffConfirmedId(null);
  };

  const rotorAngle = freqToAngle(guessFreq);

  return (
    <GameShell
      lobby={lobby}
      clientId={clientId}
      gameTitle="DompicWave"
      roundNumber={game.roundNumber}
      totalRounds={game.totalRounds}
      matchScores={game.matchScores}
      matchPodium={game.matchPodium}
      scoreUnitLabel="pts"
      subtitle="5-round audio duel: the hidden tone plays once (no replay). Top the Round 5 Podium for +1 Win."
      showHostRoundControls={game.phase === 'results'}
      send={send}
    >
      {game.phase === 'active' ? (
        <div className="relative mx-auto max-w-[680px] overflow-hidden rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6 sm:p-8">
          {!nextUnsubmitted ? (
            <div className="py-10 text-center">
              <h2 className="font-display text-2xl font-bold text-white">Guess locked in!</h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Waiting for the rest of the lobby ({game.submittedPlayerIds.length} / {lobby.players.length} submitted)…
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {lobby.players.map((p) => {
                  const done = game.submittedPlayerIds.includes(p.id);
                  return (
                    <span
                      key={p.id}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        done ? 'text-[#ff9acb]' : 'text-[#7c7189]'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5" />}
                      {p.name}
                    </span>
                  );
                })}
              </div>
            </div>
          ) : needsHandoff ? (
            <div className="py-8 text-center">
              <div className="text-xs font-semibold text-[#ff9acb]">Private Turn Handoff</div>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
                Pass to {nextUnsubmitted.name}
              </h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                When you tap Ready, the target tone plays once immediately—no replay.
              </p>
              <button
                type="button"
                onClick={() => setHandoffConfirmedId(nextUnsubmitted.id)}
                className="mt-6 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] cursor-pointer"
              >
                Ready — Play Sound for {nextUnsubmitted.name}
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center text-center">
                <div className="text-xs font-medium text-[#ff9acb]">
                  Tuning as {nextUnsubmitted.name} · {game.submittedPlayerIds.length} / {lobby.players.length} locked
                </div>
                <p className="mt-1 text-xs text-[#a99fb3]">
                  Target tone played once (replay disabled). Tune your dial to match it and lock in.
                </p>

                {/* Rotary Dial */}
                <div className="mt-7 flex flex-col items-center">
                  <div
                    ref={dialRef}
                    tabIndex={0}
                    role="slider"
                    aria-label="Frequency guess dial"
                    aria-valuemin={MIN_FREQ}
                    aria-valuemax={MAX_FREQ}
                    aria-valuenow={guessFreq}
                    aria-valuetext={`${guessFreq} Hz`}
                    onPointerDown={(e) => {
                      if (overlayState !== 'done' || e.button !== 0) return;
                      draggingRef.current = true;
                      dialRef.current?.setPointerCapture(e.pointerId);
                      updateDialFromPointer(e.clientX, e.clientY);
                      partyAudio.startSweep(guessFreq);
                    }}
                    onPointerMove={(e) => {
                      if (draggingRef.current) {
                        updateDialFromPointer(e.clientX, e.clientY);
                      }
                    }}
                    onPointerUp={() => {
                      draggingRef.current = false;
                      partyAudio.stopSweep();
                    }}
                    onPointerCancel={() => {
                      draggingRef.current = false;
                      partyAudio.stopSweep();
                    }}
                    onBlur={() => {
                      draggingRef.current = false;
                      partyAudio.stopSweep();
                    }}
                    onKeyDown={(e) => {
                      if (overlayState !== 'done') return;
                      const step = Math.max(2, Math.round(guessFreq * 0.025));
                      let next: number | null = null;
                      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = guessFreq + step;
                      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = guessFreq - step;
                      else if (e.key === 'Home') next = MIN_FREQ;
                      else if (e.key === 'End') next = MAX_FREQ;
                      if (next !== null) {
                        e.preventDefault();
                        const clamped = clampFreq(next);
                        setGuessFreq(clamped);
                        partyAudio.playTone(clamped, 0.25, false);
                      }
                    }}
                    className="relative h-60 w-60 select-none rounded-full border border-white/15 bg-[radial-gradient(circle_at_35%_22%,#3f3150_0,#241c31_58%,#16111e_100%)] shadow-2xl cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-[#ff9acb]"
                  >
                    {Array.from({ length: 29 }, (_, idx) => {
                      const angle = -135 + idx * (270 / 28);
                      const isMajor = idx % 4 === 0;
                      return (
                        <span
                          key={idx}
                          style={{
                            transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-108px)`,
                          }}
                          className={`pointer-events-none absolute left-1/2 top-1/2 rounded-full ${
                            isMajor ? 'h-3 w-0.5 bg-[#ffd6ea]' : 'h-2 w-px bg-white/35'
                          }`}
                        />
                      );
                    })}

                    <div
                      style={{ transform: `translate(-50%, -50%) rotate(${rotorAngle}deg)` }}
                      className="pointer-events-none absolute left-1/2 top-1/2 h-44 w-44 rounded-full border border-white/20 bg-[radial-gradient(circle_at_35%_23%,#625370_0,#392d45_45%,#1d1626_100%)] shadow-inner"
                    >
                      <span className="absolute left-1/2 top-2.5 h-6 w-1.5 -translate-x-1/2 rounded-full bg-gradient-to-b from-white via-[#ff65ad] to-[#b8286f] shadow-[0_0_12px_rgba(255,101,173,0.9)]" />
                    </div>

                    <div className="pointer-events-none absolute left-1/2 top-1/2 flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-white/20 bg-[#1c1526]">
                      <span className="font-mono text-2xl font-extrabold text-white tabular-nums">
                        {guessFreq}
                      </span>
                      <span className="text-[10px] font-bold tracking-widest text-[#ff9acb]">
                        HERTZ
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex w-60 justify-between font-mono text-[11px] text-[#9b8fa8] tabular-nums">
                    <span>100 Hz</span>
                    <span>1,000 Hz</span>
                  </div>
                  <p className="mt-2 text-xs text-[#9b8fa8]">
                    Drag the dial to hear your dial pitch, or use arrow keys.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleLockIn}
                  className="mt-6 w-full max-w-xs rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] transition-transform duration-150 ease-settle hover:-translate-y-0.5 cursor-pointer"
                >
                  Lock In {guessFreq} Hz
                </button>
              </div>

              {/* Transparent One-Time Sound Overlay */}
              {overlayState !== 'done' && (
                <div
                  onClick={overlayState === 'needs_tap' ? handleTapToPlayOnce : undefined}
                  className={`absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#100d18]/72 p-6 text-center backdrop-blur-[3px] ${
                    overlayState === 'needs_tap' ? 'cursor-pointer' : ''
                  }`}
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#ff65ad]/50 bg-[#ff65ad]/15 text-[#ff9acb]">
                    <Volume2 className="h-7 w-7" />
                  </div>
                  <h2 className="mt-4 font-display text-2xl font-extrabold text-white">
                    {overlayState === 'playing' ? 'Listen closely…' : 'Tap to hear the tone'}
                  </h2>
                  <p className="mt-1.5 max-w-xs text-xs text-[#d6c9e2]">
                    {overlayState === 'playing'
                      ? 'Playing the hidden frequency once. No replay—get ready to guess!'
                      : 'Plays once immediately when tapped, then you must guess.'}
                  </p>
                  {overlayState === 'playing' ? (
                    <div className="mt-5 h-1.5 w-48 overflow-hidden rounded-full bg-white/15">
                      <div className="h-full w-full origin-left animate-[shrink_1.45s_linear_forwards] bg-[#ff65ad]" />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleTapToPlayOnce();
                      }}
                      className="mt-5 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-2.5 text-xs font-extrabold text-[#28101d] cursor-pointer"
                    >
                      Play Once Now
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="mx-auto max-w-[740px] rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6 sm:p-8">
          <div className="rounded-xl border border-[#ff65ad]/30 bg-[#ff65ad]/10 p-5 text-center">
            <div className="text-xs font-semibold text-[#ffd2e7]">
              Target Frequency: {game.targetFrequency} Hz
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
              {lobby.lastRoundSummary?.headline || 'Round Complete'}
            </h2>
            <button
              type="button"
              onClick={() => partyAudio.playTone(game.targetFrequency, 1.35, false)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#1b1525] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#2a2138] cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#ff9acb]" />
              Hear Target ({game.targetFrequency} Hz)
            </button>
          </div>

          <div className="mt-5 space-y-2">
            {game.guesses.map((entry, idx) => {
              const award = lobby.lastRoundSummary?.awards.find((a) => a.playerId === entry.playerId);
              return (
                <div
                  key={entry.playerId}
                  className={`grid grid-cols-[32px_minmax(0,1fr)_auto_auto] items-center gap-3 rounded-xl px-4 py-3 ${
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
                      {entry.frequency} Hz · {entry.difference} Hz off
                    </div>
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
      )}
    </GameShell>
  );
}
