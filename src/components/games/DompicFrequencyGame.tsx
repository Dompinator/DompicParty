import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Volume2 } from 'lucide-react';
import type { ClientMessage, DompicFrequencyGameState, LobbyState } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { GameShell } from './GameShell';

interface PianoKey {
  midi: number;
  note: string;
  pitchClass: string;
  octave: number;
  isBlack: boolean;
  frequency: number;
  whiteIndexBefore: number;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BLACK_CLASSES = new Set(['C#', 'D#', 'F#', 'G#', 'A#']);
const WHITE_KEY_WIDTH = 30;
const PLAY_DURATION_MS = 1550;

function buildAllOctavesPiano(): { keys: PianoKey[]; whiteCount: number } {
  const keys: PianoKey[] = [];
  let whiteCount = 0;

  // Full 88-key piano: MIDI 21 (A0) to MIDI 108 (C8)
  for (let midi = 21; midi <= 108; midi += 1) {
    const pitchClass = NOTE_NAMES[midi % 12];
    const octave = Math.floor(midi / 12) - 1;
    const isBlack = BLACK_CLASSES.has(pitchClass);
    const frequency = Math.round(440 * Math.pow(2, (midi - 69) / 12) * 10) / 10;
    keys.push({
      midi,
      note: `${pitchClass}${octave}`,
      pitchClass,
      octave,
      isBlack,
      frequency,
      whiteIndexBefore: whiteCount,
    });
    if (!isBlack) whiteCount += 1;
  }

  return { keys, whiteCount };
}

const PIANO_DATA = buildAllOctavesPiano();
const OCTAVE_JUMPS = [
  { label: 'Oct 0–1', midi: 24 },
  { label: 'Oct 2', midi: 36 },
  { label: 'Oct 3', midi: 48 },
  { label: 'Oct 4 (Mid C)', midi: 60 },
  { label: 'Oct 5', midi: 72 },
  { label: 'Oct 6', midi: 84 },
  { label: 'Oct 7–8', midi: 96 },
];

interface DompicFrequencyGameProps {
  lobby: LobbyState;
  game: DompicFrequencyGameState;
  clientId: string;
  send: (msg: ClientMessage) => void;
}

export function DompicFrequencyGame({
  lobby,
  game,
  clientId,
  send,
}: DompicFrequencyGameProps) {
  const [selectedMidi, setSelectedMidi] = useState<number | null>(null);
  const [handoffConfirmedId, setHandoffConfirmedId] = useState<string | null>(null);
  const [overlayState, setOverlayState] = useState<'needs_tap' | 'playing' | 'done'>('needs_tap');
  const heardTurnsRef = useRef<Set<string>>(new Set());
  const turnStartRef = useRef<number>(Date.now());
  const pianoScrollRef = useRef<HTMLDivElement | null>(null);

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

  const selectedKey = useMemo(
    () => PIANO_DATA.keys.find((k) => k.midi === selectedMidi) || null,
    [selectedMidi],
  );

  useEffect(() => {
    setSelectedMidi(null);
    setHandoffConfirmedId(null);
    partyAudio.stopAll();
  }, [game.roundNumber]);

  // Center scroll near Middle C (Octave 4) when active piano renders
  useEffect(() => {
    if (game.phase !== 'active' || !pianoScrollRef.current) return;
    const midC = PIANO_DATA.keys.find((k) => k.midi === 60);
    if (midC) {
      const container = pianoScrollRef.current;
      const targetX = Math.max(0, midC.whiteIndexBefore * WHITE_KEY_WIDTH - container.clientWidth / 2 + 90);
      container.scrollLeft = targetX;
    }
  }, [game.phase, game.roundNumber, turnKey]);

  // Transparent overlay one-time sound playback
  useEffect(() => {
    if (game.phase !== 'active' || !turnKey || needsHandoff) return;

    if (heardTurnsRef.current.has(turnKey)) {
      setOverlayState('done');
      return;
    }

    let cancelled = false;
    let doneTimer: number | null = null;

    setOverlayState('playing');
    partyAudio.tryPlayOnce(game.targetFrequency, 1.5, 'piano').then((started) => {
      if (cancelled) return;
      if (started) {
        heardTurnsRef.current.add(turnKey);
        doneTimer = window.setTimeout(() => {
          if (!cancelled) {
            setOverlayState('done');
            turnStartRef.current = Date.now();
          }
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
    const ok = await partyAudio.tryPlayOnce(game.targetFrequency, 1.5, 'piano');
    if (ok) {
      heardTurnsRef.current.add(turnKey);
      window.setTimeout(() => {
        setOverlayState('done');
        turnStartRef.current = Date.now();
      }, PLAY_DURATION_MS);
    } else {
      setOverlayState('needs_tap');
    }
  };

  const jumpToOctave = (midi: number) => {
    const key = PIANO_DATA.keys.find((k) => k.midi === midi);
    if (!key || !pianoScrollRef.current) return;
    pianoScrollRef.current.scrollTo({
      left: Math.max(0, key.whiteIndexBefore * WHITE_KEY_WIDTH - 40),
      behavior: 'smooth',
    });
  };

  const handleSubmit = () => {
    if (!nextUnsubmitted || selectedMidi === null || overlayState !== 'done') return;
    const elapsedMs = Math.max(200, Date.now() - turnStartRef.current);
    send({
      type: 'frequency:submit',
      playerId: nextUnsubmitted.id,
      midi: selectedMidi,
      elapsedMs,
    });
    setSelectedMidi(null);
    setHandoffConfirmedId(null);
  };

  const whiteKeys = useMemo(() => PIANO_DATA.keys.filter((k) => !k.isBlack), []);
  const blackKeys = useMemo(() => PIANO_DATA.keys.filter((k) => k.isBlack), []);

  return (
    <GameShell
      lobby={lobby}
      clientId={clientId}
      gameTitle="DompicFrequency"
      roundNumber={game.roundNumber}
      totalRounds={game.totalRounds}
      matchScores={game.matchScores}
      matchPodium={game.matchPodium}
      scoreUnitLabel="pts"
      subtitle="5-round match: a random note across all octaves (A0–C8) plays once. Top the Round 5 Podium for +1 Win."
      showHostRoundControls={game.phase === 'results'}
      send={send}
    >
      {game.phase === 'active' ? (
        <div className="relative mx-auto max-w-[1160px] overflow-hidden rounded-2xl border border-white/10 bg-[#1b1525]/95 p-5 sm:p-7">
          {!nextUnsubmitted ? (
            <div className="py-12 text-center">
              <h2 className="font-display text-2xl font-bold text-white">Key locked in!</h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                Waiting for other players ({game.submittedPlayerIds.length} / {lobby.players.length} answered)…
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {lobby.players.map((p) => {
                  const done = game.submittedPlayerIds.includes(p.id);
                  return (
                    <span
                      key={p.id}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        done ? 'text-[#a77aff]' : 'text-[#7c7189]'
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
            <div className="py-10 text-center">
              <div className="text-xs font-semibold text-[#c5a8ff]">Private Ear Check</div>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
                Pass to {nextUnsubmitted.name}
              </h2>
              <p className="mt-2 text-sm text-[#a99fb3]">
                When ready, the random piano note will play once immediately—no replay.
              </p>
              <button
                type="button"
                onClick={() => setHandoffConfirmedId(nextUnsubmitted.id)}
                className="mt-6 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] cursor-pointer"
              >
                Ready — Play Note for {nextUnsubmitted.name}
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <div className="text-xs font-medium text-[#c5a8ff]">
                    Answering as {nextUnsubmitted.name} · {game.submittedPlayerIds.length} / {lobby.players.length} locked · No replay
                  </div>
                  <h2 className="mt-1 font-display text-xl font-bold text-white">
                    Pick the matching key across all octaves (A0 – C8)
                  </h2>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-[11px] text-[#a99fb3]">Selected key</div>
                    <div className="font-mono text-sm font-bold text-[#ff9acb] tabular-nums">
                      {selectedKey ? `${selectedKey.note} · ${selectedKey.frequency} Hz` : 'None'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!selectedKey || overlayState !== 'done'}
                    onClick={handleSubmit}
                    className="rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-5 py-2.5 text-xs font-extrabold text-[#28101d] transition-transform duration-150 ease-settle hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Lock In Guess
                  </button>
                </div>
              </div>

              {/* Octave Quick Jump */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#9b8fa8]">Jump to octave:</span>
                {OCTAVE_JUMPS.map((jump) => (
                  <button
                    key={jump.midi}
                    type="button"
                    onClick={() => jumpToOctave(jump.midi)}
                    className="rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-[#e6dceb] hover:bg-white/[0.1] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {jump.label}
                  </button>
                ))}
              </div>

              {/* Full 88-Key All-Octaves Piano */}
              <div
                ref={pianoScrollRef}
                className="mt-4 overflow-x-auto rounded-xl border border-white/12 bg-[#0d0a14] p-3 pb-4"
              >
                <div
                  style={{ width: `${whiteKeys.length * WHITE_KEY_WIDTH}px` }}
                  className="relative h-48 select-none"
                >
                  {/* White Keys */}
                  <div className="flex h-full">
                    {whiteKeys.map((k) => {
                      const active = selectedMidi === k.midi;
                      const isC = k.pitchClass === 'C';
                      return (
                        <button
                          key={k.midi}
                          type="button"
                          disabled={overlayState !== 'done'}
                          onClick={() => setSelectedMidi(k.midi)}
                          style={{ width: `${WHITE_KEY_WIDTH}px` }}
                          className={`relative flex h-full shrink-0 flex-col items-center justify-end border-r border-[#c8bfd4] pb-2 text-[10px] font-bold transition-colors cursor-pointer first:rounded-l-md last:rounded-r-md ${
                            active
                              ? 'bg-[#ff65ad] text-[#28101d]'
                              : isC
                              ? 'bg-[#f4eefb] text-[#2b1f3b] hover:bg-[#ffd6ea]'
                              : 'bg-white text-[#4b3e5d] hover:bg-[#ffe8f3]'
                          }`}
                        >
                          <span className={isC ? 'font-mono font-extrabold' : 'font-mono opacity-75'}>
                            {k.note}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Black Keys */}
                  {blackKeys.map((k) => {
                    const active = selectedMidi === k.midi;
                    const leftPx = k.whiteIndexBefore * WHITE_KEY_WIDTH - 10;
                    return (
                      <button
                        key={k.midi}
                        type="button"
                        disabled={overlayState !== 'done'}
                        onClick={() => setSelectedMidi(k.midi)}
                        style={{ left: `${leftPx}px`, width: '20px' }}
                        title={`${k.note} (${k.frequency} Hz)`}
                        className={`absolute top-0 z-10 flex h-[118px] items-end justify-center rounded-b-md border border-black/80 pb-1.5 font-mono text-[8px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#ff65ad] text-[#28101d] ring-2 ring-white'
                            : 'bg-gradient-to-b from-[#2b2236] to-[#110d18] text-[#cbbdd9] hover:from-[#49375e] hover:to-[#241a31]'
                        }`}
                      >
                        {k.pitchClass}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="mt-3 text-center text-xs text-[#9b8fa8]">
                Scroll horizontally or use the octave buttons to reach every note from A0 to C8.
              </p>

              {/* Transparent One-Time Sound Overlay */}
              {overlayState !== 'done' && (
                <div
                  onClick={overlayState === 'needs_tap' ? handleTapToPlayOnce : undefined}
                  className={`absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#100d18]/72 p-6 text-center backdrop-blur-[3px] ${
                    overlayState === 'needs_tap' ? 'cursor-pointer' : ''
                  }`}
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#a77aff]/55 bg-[#a77aff]/15 text-[#d7c2ff]">
                    <Volume2 className="h-7 w-7" />
                  </div>
                  <h2 className="mt-4 font-display text-2xl font-extrabold text-white">
                    {overlayState === 'playing' ? 'Listen to the note…' : 'Tap to hear the random note'}
                  </h2>
                  <p className="mt-1.5 max-w-sm text-xs text-[#d6c9e2]">
                    {overlayState === 'playing'
                      ? 'Playing once from a random octave—no replay. Get ready to find it on the piano!'
                      : 'Plays once immediately when tapped, then you must choose a key.'}
                  </p>
                  {overlayState === 'playing' ? (
                    <div className="mt-5 h-1.5 w-48 overflow-hidden rounded-full bg-white/15">
                      <div className="h-full w-full origin-left animate-[shrink_1.55s_linear_forwards] bg-[#a77aff]" />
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
        <div className="mx-auto max-w-[780px] rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6 sm:p-8">
          <div className="rounded-xl border border-[#a77aff]/35 bg-[#a77aff]/12 p-5 text-center">
            <div className="text-xs font-semibold text-[#dfd0ff]">
              Target Note: {game.targetNote} ({game.targetFrequency} Hz)
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
              {lobby.lastRoundSummary?.headline || 'Round Complete'}
            </h2>
            <button
              type="button"
              onClick={() => partyAudio.playPianoNote(game.targetFrequency, 1.5)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#1b1525] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#2a2138] cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5 text-[#c5a8ff]" />
              Hear Target ({game.targetNote})
            </button>
          </div>

          <div className="mt-5 space-y-2">
            {game.picks.map((entry, idx) => {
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
                      {entry.pickedNote} ({entry.pickedFrequency} Hz) ·{' '}
                      {entry.semitoneDiff === 0
                        ? 'Exact match!'
                        : `${entry.semitoneDiff} ${entry.semitoneDiff === 1 ? 'semitone' : 'semitones'} off`}{' '}
                      · {(entry.elapsedMs / 1000).toFixed(2)}s
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => partyAudio.playPianoNote(entry.pickedFrequency, 1.0)}
                    className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-[#dfd0ff] hover:bg-white/10 cursor-pointer"
                  >
                    Hear
                  </button>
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
