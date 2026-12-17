import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Blocks,
  Code2,
  Play,
  RotateCcw,
  Save,
  Send,
  Settings,
  Timer,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  compileBlocksToJs,
  createInitialCustomRuntime,
  createStarterBlockGame,
  dispatchCustomBlockEvent,
} from '../../shared/blockRuntime';
import type {
  CustomGameDefinition,
  CustomGameRuntimeState,
} from '../../shared/customGameTypes';
import type { Player } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { BlockWorkspace } from './BlockWorkspace';
import { CodeRunnerFrame, type CodeDispatchEvent } from './CodeRunnerFrame';

const DRAFT_STORAGE_KEY = 'dompic-party-sandbox-draft';

const PLAYTEST_PLAYERS: Player[] = [
  {
    id: 'sim-1',
    name: 'You (Host)',
    wins: 0,
    points: 0,
    isHost: true,
    ownerClientId: 'sim',
    connected: true,
  },
  {
    id: 'sim-2',
    name: 'Maya',
    wins: 0,
    points: 0,
    isHost: false,
    ownerClientId: 'sim',
    connected: true,
  },
  {
    id: 'sim-3',
    name: 'Liam',
    wins: 0,
    points: 0,
    isHost: false,
    ownerClientId: 'sim',
    connected: true,
  },
];

interface SandboxViewProps {
  initialGame?: CustomGameDefinition | null;
  authorName?: string;
  onPublish: (game: CustomGameDefinition) => Promise<CustomGameDefinition | void> | CustomGameDefinition | void;
  onBack: () => void;
}

export function SandboxView({
  initialGame,
  authorName = 'Creator',
  onPublish,
  onBack,
}: SandboxViewProps) {
  const [game, setGame] = useState<CustomGameDefinition>(() => {
    if (initialGame) return structuredClone(initialGame);
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved) as CustomGameDefinition;
      }
    } catch {
      // ignore invalid storage
    }
    return createStarterBlockGame(authorName);
  });

  const [showSettings, setShowSettings] = useState(false);
  const [runKey, setRunKey] = useState(1);
  const [actorId, setActorId] = useState<string>('sim-1');
  const [inputDraft, setInputDraft] = useState('');
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [pendingCodeAction, setPendingCodeAction] = useState<CodeDispatchEvent | null>(null);
  const seqRef = useRef(0);

  const [blockRuntime, setBlockRuntime] = useState<CustomGameRuntimeState>(() =>
    createInitialCustomRuntime(game, PLAYTEST_PLAYERS),
  );
  const [codeRuntime, setCodeRuntime] = useState<CustomGameRuntimeState | null>(null);

  // Persist draft locally
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(game));
    } catch {
      // ignore quota errors
    }
  }, [game]);

  // Restart block runtime whenever sections/settings reset or user clicks Test Play
  const restartTest = useCallback(() => {
    partyAudio.stopAll();
    setCodeError(null);
    setPendingCodeAction(null);
    setRunKey((k) => k + 1);
    setBlockRuntime(createInitialCustomRuntime(game, PLAYTEST_PLAYERS));
  }, [game]);

  useEffect(() => {
    if (game.editorMode === 'blocks') {
      setBlockRuntime(createInitialCustomRuntime(game, PLAYTEST_PLAYERS));
    }
  }, [game.editorMode, game.sections, game.hasPoints]);

  // Play sound effects emitted by runtime
  const activeRuntime =
    game.editorMode === 'blocks' ? blockRuntime : codeRuntime;

  useEffect(() => {
    if (!activeRuntime || !activeRuntime.audioQueue.length) return;
    for (const item of activeRuntime.audioQueue) {
      if (item.kind === 'tone') {
        void partyAudio.playTone(Number(item.value) || 440, item.duration || 0.35, false);
      } else if (item.kind === 'fx') {
        const fx = item.value === 'win' || item.value === 'collapse' ? item.value : 'move';
        partyAudio.playChime(fx);
      }
    }
  }, [activeRuntime]);

  // Timer countdown for No-Code Block playtest
  useEffect(() => {
    if (
      game.editorMode !== 'blocks' ||
      blockRuntime.finished ||
      blockRuntime.timerRemaining === null ||
      blockRuntime.timerRemaining <= 0
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setBlockRuntime((prev) => {
        if (prev.finished || prev.timerRemaining === null || prev.timerRemaining <= 0) {
          return prev;
        }
        const clone = structuredClone(prev);
        dispatchCustomBlockEvent(game, clone, PLAYTEST_PLAYERS, { kind: 'timer_tick' });
        return clone;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [game, blockRuntime.finished, blockRuntime.timerRemaining]);

  const actingPlayer = useMemo(
    () => PLAYTEST_PLAYERS.find((p) => p.id === actorId) || PLAYTEST_PLAYERS[0],
    [actorId],
  );

  const handlePreviewButton = (label: string) => {
    if (!actingPlayer) return;
    if (game.editorMode === 'blocks') {
      setBlockRuntime((prev) => {
        const clone = structuredClone(prev);
        dispatchCustomBlockEvent(game, clone, PLAYTEST_PLAYERS, {
          kind: 'button',
          playerId: actingPlayer.id,
          buttonLabel: label,
        });
        return clone;
      });
    } else {
      seqRef.current += 1;
      setPendingCodeAction({
        seq: seqRef.current,
        action: {
          type: 'button',
          playerId: actingPlayer.id,
          playerName: actingPlayer.name,
          buttonLabel: label,
        },
      });
    }
  };

  const handlePreviewInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actingPlayer || !inputDraft.trim()) return;
    const val = inputDraft.trim();
    setInputDraft('');

    if (game.editorMode === 'blocks') {
      setBlockRuntime((prev) => {
        const clone = structuredClone(prev);
        dispatchCustomBlockEvent(game, clone, PLAYTEST_PLAYERS, {
          kind: 'input',
          playerId: actingPlayer.id,
          value: val,
        });
        return clone;
      });
    } else {
      seqRef.current += 1;
      setPendingCodeAction({
        seq: seqRef.current,
        action: {
          type: 'input',
          playerId: actingPlayer.id,
          playerName: actingPlayer.name,
          value: val,
        },
      });
    }
  };

  const handlePreviewPlayerPick = (targetPlayerId: string) => {
    if (!actingPlayer) return;
    if (game.editorMode === 'blocks') {
      setBlockRuntime((prev) => {
        const clone = structuredClone(prev);
        dispatchCustomBlockEvent(game, clone, PLAYTEST_PLAYERS, {
          kind: 'player_pick',
          playerId: actingPlayer.id,
          targetPlayerId,
        });
        return clone;
      });
    } else {
      seqRef.current += 1;
      setPendingCodeAction({
        seq: seqRef.current,
        action: {
          type: 'player_pick',
          playerId: actingPlayer.id,
          playerName: actingPlayer.name,
          targetPlayerId,
        },
      });
    }
  };

  const handlePublish = async () => {
    const cleanName = game.name.trim() || 'Untitled Custom Game';
    const ready: CustomGameDefinition = {
      ...game,
      id: game.id || `custom-${Math.random().toString(36).slice(2, 9)}`,
      name: cleanName,
      createdBy: authorName || game.createdBy || 'Creator',
      createdAt: Date.now(),
    };
    try {
      const saved = await onPublish(ready);
      const finalGame = saved || ready;
      setGame(finalGame);
      setPublishNotice(`Published "${finalGame.name}" to your account & Community Games!`);
      window.setTimeout(() => setPublishNotice(null), 3500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to publish gamemode.';
      setCodeError(msg);
    }
  };

  const handleCreateNewBlank = () => {
    const fresh: CustomGameDefinition = {
      ...createStarterBlockGame(authorName),
      id: `custom-${Math.random().toString(36).slice(2, 9)}`,
      name: 'New Custom Game',
      description: 'My brand-new custom gamemode!',
      editorMode: game.editorMode,
    };
    setGame(fresh);
    setShowSettings(false);
    setRunKey((k) => k + 1);
  };

  return (
    <div className="min-h-[calc(100dvh-72px)] bg-[#100d18]">
      <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6">
        {/* Top Sandbox Toolbar */}
        <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#1b1525]/95 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-bold text-[#e6dceb] hover:bg-white/[0.09] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={32}
                  aria-label="Gamemode title"
                  value={game.name}
                  onChange={(e) => setGame({ ...game, name: e.target.value })}
                  className="w-48 sm:w-64 rounded-lg border border-white/12 bg-[#100d18] px-2.5 py-1.5 font-display text-sm font-extrabold text-white focus:border-[#ff65ad] focus:outline-none"
                />
                <span className="hidden sm:inline font-mono text-[11px] font-bold text-[#ff9acb]">
                  {game.editorMode === 'blocks'
                    ? 'No-Code Sandbox · Block Codes'
                    : 'Code Creator · JavaScript'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={restartTest}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-bold text-white hover:bg-white/[0.1] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#34d399]" />
              Restart Test
            </button>

            <button
              type="button"
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-4 py-2 text-xs font-extrabold text-[#28101d] hover:brightness-105 cursor-pointer whitespace-nowrap"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Publish to Lobbies
            </button>

            {/* Top-Right Settings Button */}
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              aria-expanded={showSettings}
              aria-label="Sandbox settings"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap ${
                showSettings
                  ? 'border-[#ff65ad] bg-[#ff65ad]/20 text-white'
                  : 'border-white/15 bg-[#261d35] text-[#e6dceb] hover:bg-[#332746]'
              }`}
            >
              <Settings className="h-4 w-4 text-[#ff9acb]" />
              Settings
            </button>
          </div>

          {/* Settings Popover */}
          {showSettings && (
            <div
              role="dialog"
              aria-label="Sandbox mode and game settings"
              className="absolute right-0 top-[calc(100%+10px)] z-40 w-full max-w-[440px] rounded-2xl border border-white/15 bg-[#1b1525] p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display text-base font-extrabold text-white">
                    Sandbox Settings
                  </h2>
                  <p className="text-[11px] text-[#a99fb3]">
                    Switch between No-Code Block Codes and Code Creator
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="rounded-lg p-1.5 text-[#a99fb3] hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                {/* Mode Switcher */}
                <div>
                  <div className="text-xs font-bold text-[#ff9acb]">Editor Mode</div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setGame({ ...game, editorMode: 'blocks' })}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left cursor-pointer ${
                        game.editorMode === 'blocks'
                          ? 'border-[#ff65ad] bg-[#ff65ad]/15 text-white'
                          : 'border-white/10 bg-[#120d1b] text-[#b5a9c2] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-extrabold">
                        <Blocks className="h-4 w-4 text-[#fbbf24]" />
                        No-Code Sandbox
                      </div>
                      <span className="text-[11px] opacity-80">
                        Scratch-style Block Codes & Sections
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setGame({ ...game, editorMode: 'code' })}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left cursor-pointer ${
                        game.editorMode === 'code'
                          ? 'border-[#a77aff] bg-[#a77aff]/18 text-white'
                          : 'border-white/10 bg-[#120d1b] text-[#b5a9c2] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-extrabold">
                        <Code2 className="h-4 w-4 text-[#a77aff]" />
                        Code Creator
                      </div>
                      <span className="text-[11px] opacity-80">
                        Full JavaScript Game Logic
                      </span>
                    </button>
                  </div>

                  {game.editorMode === 'code' && (
                    <button
                      type="button"
                      onClick={() => {
                        setGame((prev) => ({ ...prev, code: compileBlocksToJs(prev) }));
                        setRunKey((k) => k + 1);
                      }}
                      className="mt-2 w-full rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-[11px] font-bold text-[#dcd0ea] hover:bg-white/[0.1] cursor-pointer"
                    >
                      Convert Current Block Sections → JavaScript Starter
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#c5b9d1]">
                      Category
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={game.category}
                      onChange={(e) => setGame({ ...game, category: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#100d18] px-3 py-1.5 text-xs text-white focus:border-[#ff65ad] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#c5b9d1]">
                      Rounds per Win (Podium)
                    </label>
                    <select
                      value={game.roundsToWin || 1}
                      onChange={(e) =>
                        setGame({ ...game, roundsToWin: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#100d18] px-3 py-1.5 text-xs font-semibold text-white focus:border-[#ff65ad] focus:outline-none"
                    >
                      <option value={1}>1 Round (Instant +1 Win)</option>
                      <option value={3}>3 Rounds (Mini Podium)</option>
                      <option value={5}>5 Rounds (Full Podium)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#c5b9d1]">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    maxLength={220}
                    value={game.description}
                    onChange={(e) => setGame({ ...game, description: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#100d18] px-3 py-2 text-xs text-white focus:border-[#ff65ad] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#c5b9d1]">
                      Min Players
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={game.minPlayers}
                      onChange={(e) =>
                        setGame({ ...game, minPlayers: Number(e.target.value) || 2 })
                      }
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#100d18] px-2.5 py-1.5 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#c5b9d1]">
                      Max Players
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={20}
                      value={game.maxPlayers}
                      onChange={(e) =>
                        setGame({ ...game, maxPlayers: Number(e.target.value) || 20 })
                      }
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#100d18] px-2.5 py-1.5 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#c5b9d1]">
                      Point System
                    </label>
                    <button
                      type="button"
                      onClick={() => setGame({ ...game, hasPoints: !game.hasPoints })}
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#100d18] px-2 py-1.5 text-xs font-bold text-[#ff9acb] cursor-pointer"
                    >
                      {game.hasPoints ? '5/3/1 + Win' : '1 Win Only'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={handleCreateNewBlank}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-[#d6c9e2] hover:bg-white/[0.08] cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    New Project ID
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    className="rounded-lg bg-[#ff65ad] px-4 py-1.5 text-xs font-extrabold text-[#28101d] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {publishNotice && (
          <div className="mt-3 rounded-xl border border-[#34d399]/45 bg-[#34d399]/12 px-4 py-2.5 text-xs font-bold text-[#a7f3d0]">
            {publishNotice}
          </div>
        )}

        {/* Main Split Workspace: Editor Left + Live Playtest Right */}
        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_390px] xl:items-start">
          {/* Left: Block Codes OR Code Creator */}
          <section className="min-w-0">
            {game.editorMode === 'blocks' ? (
              <BlockWorkspace game={game} onChange={setGame} />
            ) : (
              <div className="flex flex-col rounded-2xl border border-white/10 bg-[#161120] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-white">
                      JavaScript Gamemode Code Creator
                    </h2>
                    <p className="text-[11px] text-[#9b8fa8]">
                      API: api.setTitle, setPrompt, showButton, showInput, showPlayerPicker, showMeter, addScore, getScore, setGuess, startTimer, playTone, playFx, finishRankedHigh, finishRankedClosest, finishWinner
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={restartTest}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#a77aff] px-3 py-1.5 text-xs font-extrabold text-[#160f26] cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Run Code
                  </button>
                </div>

                {codeError && (
                  <div className="mt-3 rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-2 font-mono text-xs text-red-200">
                    {codeError}
                  </div>
                )}

                <textarea
                  spellCheck={false}
                  value={game.code}
                  onChange={(e) => setGame({ ...game, code: e.target.value })}
                  rows={22}
                  className="mt-3 w-full rounded-xl border border-white/12 bg-[#0d0a14] p-4 font-mono text-xs leading-relaxed text-[#e8def2] focus:border-[#a77aff] focus:outline-none"
                />

                <CodeRunnerFrame
                  code={game.code}
                  gameName={game.name}
                  hasPoints={game.hasPoints}
                  players={PLAYTEST_PLAYERS}
                  runKey={runKey}
                  pendingAction={pendingCodeAction}
                  onRuntimeUpdate={setCodeRuntime}
                  onError={setCodeError}
                />
              </div>
            )}
          </section>

          {/* Right: Live Playtest Simulator */}
          <aside className="rounded-2xl border border-white/10 bg-[#1b1525]/95 p-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-sm font-bold text-white">Live Playtest</h2>
                <p className="text-[11px] text-[#9b8fa8]">
                  Test multiplayer turns before publishing
                </p>
              </div>
              {activeRuntime?.timerRemaining !== null &&
                activeRuntime?.timerRemaining !== undefined && (
                  <div className="inline-flex items-center gap-1 font-mono text-sm font-extrabold text-[#ffd184] tabular-nums">
                    <Timer className="h-4 w-4" />
                    {activeRuntime.timerRemaining}s
                  </div>
                )}
            </div>

            {/* Simulated Seat Switcher */}
            <div className="mt-3">
              <div className="text-[11px] font-semibold text-[#9b8fa8]">Acting as player:</div>
              <div className="mt-1.5 flex gap-1.5">
                {PLAYTEST_PLAYERS.map((p) => {
                  const active = p.id === actorId;
                  const score = activeRuntime?.playerScores[p.id] || 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setActorId(p.id)}
                      className={`flex-1 rounded-lg border px-2 py-1.5 text-center text-xs cursor-pointer ${
                        active
                          ? 'border-[#ff65ad] bg-[#ff65ad]/15 font-bold text-white'
                          : 'border-white/10 bg-white/[0.03] text-[#b5a9c2]'
                      }`}
                    >
                      <div className="truncate">{p.name}</div>
                      <div className="font-mono text-[10px] text-[#ff9acb] tabular-nums">
                        {score} pts
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Game Stage */}
            {activeRuntime ? (
              <div className="mt-4 rounded-xl border border-white/12 bg-[#120e1c] p-4">
                <div className="text-center">
                  <div className="text-[11px] font-mono text-[#a77aff]">
                    Section: {activeRuntime.currentSectionId}
                  </div>
                  <h3 className="mt-1 font-display text-lg font-extrabold text-white">
                    {activeRuntime.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#cfc2db]">{activeRuntime.prompt}</p>
                </div>

                {activeRuntime.finished ? (
                  <div className="mt-4 space-y-2 rounded-xl border border-[#ffd184]/35 bg-[#ffd184]/10 p-3.5">
                    <div className="text-center font-display text-sm font-extrabold text-[#ffd184]">
                      {activeRuntime.winnerHeadline || 'Round Complete!'}
                    </div>
                    <div className="space-y-1.5">
                      {activeRuntime.awards.map((a) => (
                        <div
                          key={a.playerId}
                          className="flex items-center justify-between text-xs text-white"
                        >
                          <span>
                            #{a.placement} {a.playerName}
                          </span>
                          <span className="font-mono text-[#ff9acb]">
                            {a.winAwarded > 0 ? '+1 Win · ' : ''}
                            {a.pointsAwarded > 0 ? `+${a.pointsAwarded} pts` : a.detail || ''}
                          </span>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={restartTest}
                      className="mt-2 w-full rounded-lg bg-[#ff65ad] py-2 text-xs font-extrabold text-[#28101d] cursor-pointer"
                    >
                      Play Test Again
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {activeRuntime.elements.map((el) => {
                      if (el.kind === 'button') {
                        return (
                          <button
                            key={el.id}
                            type="button"
                            onClick={() => handlePreviewButton(el.label)}
                            className="w-full rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-4 py-3 text-xs font-extrabold text-[#28101d] cursor-pointer"
                          >
                            {el.label}
                          </button>
                        );
                      }

                      if (el.kind === 'input') {
                        return (
                          <form key={el.id} onSubmit={handlePreviewInputSubmit} className="flex gap-2">
                            <input
                              type="text"
                              value={inputDraft}
                              onChange={(e) => setInputDraft(e.target.value)}
                              placeholder={el.placeholder || 'Enter answer...'}
                              className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#0d0a14] px-3 py-2 text-xs text-white focus:border-[#ff65ad] focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="inline-flex items-center gap-1 rounded-lg bg-[#ff65ad] px-3 py-2 text-xs font-extrabold text-[#28101d] cursor-pointer"
                            >
                              <Send className="h-3 w-3" />
                              {el.label}
                            </button>
                          </form>
                        );
                      }

                      if (el.kind === 'player_picker') {
                        return (
                          <div key={el.id} className="space-y-1.5">
                            <div className="text-[11px] font-bold text-[#ff9acb]">{el.label}</div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {PLAYTEST_PLAYERS.map((target) => (
                                <button
                                  key={target.id}
                                  type="button"
                                  onClick={() => handlePreviewPlayerPick(target.id)}
                                  className="rounded-lg border border-white/12 bg-white/[0.04] px-2 py-2 text-[11px] font-bold text-white hover:border-[#ff65ad] cursor-pointer"
                                >
                                  {target.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      }

                      if (el.kind === 'meter') {
                        const rawVal = Number(activeRuntime.vars[el.varName || ''] || 0);
                        const pct = Math.max(
                          0,
                          Math.min(100, (rawVal / Math.max(1, el.maxVal || 10)) * 100),
                        );
                        return (
                          <div key={el.id}>
                            <div className="flex justify-between text-[11px] text-[#b5a9c2]">
                              <span>{el.label}</span>
                              <span className="font-mono text-white">
                                {rawVal}/{el.maxVal}
                              </span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/10">
                              <div
                                style={{ width: `${pct}%` }}
                                className="h-full bg-gradient-to-r from-[#a77aff] to-[#ff65ad] transition-all"
                              />
                            </div>
                          </div>
                        );
                      }

                      return null;
                    })}
                  </div>
                )}

                {activeRuntime.logs.length > 0 && (
                  <div className="mt-4 border-t border-white/10 pt-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#9b8fa8]">
                      Live Feed
                    </div>
                    <div className="mt-1 max-h-24 space-y-1 overflow-y-auto text-[11px] text-[#cbbdd9]">
                      {activeRuntime.logs.map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-white/10 bg-[#120e1c] p-6 text-center text-xs text-[#9b8fa8]">
                Initializing test runtime…
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
