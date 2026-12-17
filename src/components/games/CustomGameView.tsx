import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Send, Timer } from 'lucide-react';
import type { CustomGameRuntimeState } from '../../shared/customGameTypes';
import type { ClientMessage, CustomActiveGameState, LobbyState } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { CodeRunnerFrame, type CodeDispatchEvent } from '../sandbox/CodeRunnerFrame';
import { GameShell } from './GameShell';

interface CustomGameViewProps {
  lobby: LobbyState;
  game: CustomActiveGameState;
  clientId: string;
  send: (msg: ClientMessage) => void;
}

export function CustomGameView({ lobby, game, clientId, send }: CustomGameViewProps) {
  const isHost = lobby.hostClientId === clientId;
  const myPlayers = useMemo(
    () => lobby.players.filter((p) => p.ownerClientId === clientId),
    [lobby.players, clientId],
  );
  const [selectedActorId, setSelectedActorId] = useState<string>(
    () => myPlayers[0]?.id || '',
  );
  const [inputDraft, setInputDraft] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [pendingCodeAction, setPendingCodeAction] = useState<CodeDispatchEvent | null>(null);
  const seenActionIdsRef = useRef<Set<string>>(new Set());
  const seqRef = useRef(0);

  useEffect(() => {
    if (!myPlayers.some((p) => p.id === selectedActorId)) {
      setSelectedActorId(myPlayers[0]?.id || '');
    }
  }, [myPlayers, selectedActorId]);

  // Reset processed actions when round changes
  useEffect(() => {
    seenActionIdsRef.current.clear();
    setPendingCodeAction(null);
    setCodeError(null);
  }, [game.roundNumber, game.customGameId]);

  // Play sound effects from server runtime audioQueue
  useEffect(() => {
    if (!game.runtime.audioQueue || game.runtime.audioQueue.length === 0) return;
    for (const item of game.runtime.audioQueue) {
      if (item.kind === 'tone') {
        void partyAudio.playTone(Number(item.value) || 440, item.duration || 0.35, false);
      } else if (item.kind === 'fx') {
        const fx = item.value === 'win' || item.value === 'collapse' ? item.value : 'move';
        partyAudio.playChime(fx);
      }
    }
  }, [game.runtime.audioQueue]);

  // For Code Creator games, host runs incoming lobby player actions in CodeRunnerFrame
  useEffect(() => {
    if (!isHost || game.definition.editorMode !== 'code' || game.runtime.finished) return;
    const pending = game.pendingActions || [];
    for (const act of pending) {
      if (seenActionIdsRef.current.has(act.id)) continue;
      seenActionIdsRef.current.add(act.id);
      seqRef.current += 1;
      setPendingCodeAction({
        seq: seqRef.current,
        action: {
          type: act.kind,
          playerId: act.playerId,
          playerName: act.playerName,
          buttonLabel: act.buttonLabel,
          value: act.value,
          targetPlayerId: act.targetPlayerId,
        },
      });
      break;
    }
  }, [isHost, game.definition.editorMode, game.runtime.finished, game.pendingActions]);

  const handleHostCodeRuntimeUpdate = useCallback(
    (runtime: CustomGameRuntimeState) => {
      if (!isHost) return;
      send({ type: 'custom:code_sync', runtime });
    },
    [isHost, send],
  );

  const actorId = selectedActorId || myPlayers[0]?.id || '';

  const handleButton = (label: string) => {
    if (!actorId || game.runtime.finished) return;
    send({
      type: 'custom:action',
      event: { kind: 'button', playerId: actorId, buttonLabel: label },
    });
  };

  const handleInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actorId || !inputDraft.trim() || game.runtime.finished) return;
    send({
      type: 'custom:action',
      event: { kind: 'input', playerId: actorId, value: inputDraft.trim() },
    });
    setInputDraft('');
  };

  const handlePlayerPick = (targetPlayerId: string) => {
    if (!actorId || game.runtime.finished) return;
    send({
      type: 'custom:action',
      event: { kind: 'player_pick', playerId: actorId, targetPlayerId },
    });
  };

  const sortedPlayers = useMemo(
    () =>
      [...lobby.players].sort(
        (a, b) => (game.runtime.playerScores[b.id] || 0) - (game.runtime.playerScores[a.id] || 0),
      ),
    [lobby.players, game.runtime.playerScores],
  );

  return (
    <GameShell
      lobby={lobby}
      clientId={clientId}
      gameTitle={game.definition.name}
      roundNumber={game.roundNumber}
      totalRounds={game.totalRounds}
      matchScores={game.matchScores}
      matchPodium={game.matchPodium}
      scoreUnitLabel={game.definition.hasPoints ? 'pts' : 'round pts'}
      subtitle={game.definition.description || `Custom ${game.definition.category} gamemode`}
      showHostRoundControls={game.runtime.finished}
      send={send}
    >
      {isHost && game.definition.editorMode === 'code' && (
        <CodeRunnerFrame
          code={game.definition.code}
          gameName={game.definition.name}
          hasPoints={game.definition.hasPoints}
          players={lobby.players}
          runKey={game.roundNumber}
          pendingAction={pendingCodeAction}
          onRuntimeUpdate={handleHostCodeRuntimeUpdate}
          onError={setCodeError}
        />
      )}

      {codeError && (
        <div className="mx-auto mb-4 max-w-[820px] rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 font-mono text-xs text-red-200">
          Custom Code Error: {codeError}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Main Interactive Stage */}
        <div className="rounded-2xl border border-white/10 bg-[#1b1525]/95 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <div className="text-xs font-semibold text-[#ff9acb]">
                Created by {game.definition.createdBy} ·{' '}
                {game.definition.editorMode === 'blocks' ? 'Block Codes' : 'Custom JS'}
              </div>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
                {game.runtime.title}
              </h2>
            </div>

            {game.runtime.timerRemaining !== null && (
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#ffd184]/35 bg-[#ffd184]/10 px-3.5 py-2 font-mono text-base font-extrabold text-[#ffd184] tabular-nums">
                <Timer className="h-4 w-4" />
                {game.runtime.timerRemaining}s
              </div>
            )}
          </div>

          <p className="mt-5 text-base font-medium text-[#e7deed]">
            {game.runtime.prompt}
          </p>

          {myPlayers.length > 1 && !game.runtime.finished && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#9b8fa8]">Acting as:</span>
              {myPlayers.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedActorId(p.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    p.id === actorId
                      ? 'border-[#ff65ad] bg-[#ff65ad]/15 text-white'
                      : 'border-white/10 bg-white/[0.03] text-[#b5a9c2]'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}

          {game.runtime.finished ? (
            <div className="mt-6 rounded-xl border border-[#ff65ad]/35 bg-[#ff65ad]/10 p-5">
              <h3 className="font-display text-xl font-extrabold text-white">
                {game.runtime.winnerHeadline || 'Round Complete!'}
              </h3>
              <div className="mt-4 space-y-2">
                {game.runtime.awards.map((a) => {
                  const summaryAward = lobby.lastRoundSummary?.awards.find(
                    (sa) => sa.playerId === a.playerId,
                  );
                  return (
                    <div
                      key={a.playerId}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#140f1e] px-4 py-3 text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#ffd184] mr-2">
                          #{a.placement}
                        </span>
                        <span className="font-bold text-white">{a.playerName}</span>
                        {a.detail && (
                          <span className="ml-2 text-[#a99fb3]">({a.detail})</span>
                        )}
                      </div>
                      <div className="font-mono font-bold text-[#ff9acb] tabular-nums">
                        {summaryAward && summaryAward.winAwarded > 0 ? '+1 Win · ' : ''}
                        {a.pointsAwarded > 0 ? `+${a.pointsAwarded} pts` : ''}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {game.runtime.elements.map((el) => {
                if (el.kind === 'button') {
                  return (
                    <button
                      key={el.id}
                      type="button"
                      onClick={() => handleButton(el.label)}
                      className="w-full rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-4 text-sm font-extrabold text-[#28101d] transition-transform duration-150 ease-settle hover:-translate-y-0.5 cursor-pointer"
                    >
                      {el.label}
                    </button>
                  );
                }

                if (el.kind === 'input') {
                  return (
                    <form key={el.id} onSubmit={handleInputSubmit} className="flex flex-wrap gap-2.5">
                      <input
                        type="text"
                        value={inputDraft}
                        onChange={(e) => setInputDraft(e.target.value)}
                        placeholder={el.placeholder || 'Type your answer...'}
                        className="flex-1 min-w-[200px] rounded-xl border border-white/15 bg-[#100d18] px-4 py-3 text-sm text-white focus:border-[#ff65ad] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!inputDraft.trim()}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-5 py-3 text-xs font-extrabold text-[#28101d] disabled:opacity-40 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {el.label}
                      </button>
                    </form>
                  );
                }

                if (el.kind === 'player_picker') {
                  return (
                    <div key={el.id} className="space-y-2">
                      <div className="text-xs font-bold text-[#ff9acb]">{el.label}</div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {lobby.players.map((target) => (
                          <button
                            key={target.id}
                            type="button"
                            onClick={() => handlePlayerPick(target.id)}
                            className="rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3 text-left text-xs font-bold text-white hover:border-[#ff65ad] hover:bg-[#ff65ad]/12 cursor-pointer"
                          >
                            {target.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                }

                if (el.kind === 'meter') {
                  const val = Number(game.runtime.vars[el.varName || ''] || 0);
                  const pct = Math.max(
                    0,
                    Math.min(100, (val / Math.max(1, el.maxVal || 10)) * 100),
                  );
                  return (
                    <div key={el.id} className="rounded-xl border border-white/10 bg-[#120d1b] p-3.5">
                      <div className="flex justify-between text-xs text-[#cfc2db]">
                        <span className="font-semibold">{el.label}</span>
                        <span className="font-mono font-bold text-white tabular-nums">
                          {val} / {el.maxVal}
                        </span>
                      </div>
                      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full bg-gradient-to-r from-[#a77aff] to-[#ff65ad] transition-all duration-200"
                        />
                      </div>
                    </div>
                  );
                }

                return null;
              })}
            </div>
          )}
        </div>

        {/* Side Column: Round Scores + Live Feed */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-[#1b1525] p-5">
            <h3 className="font-display text-sm font-bold text-white">Round Scores</h3>
            <div className="mt-3 space-y-1.5">
              {sortedPlayers.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2 text-xs"
                >
                  <span className="truncate font-semibold text-white">
                    #{idx + 1} {p.name}
                  </span>
                  <span className="font-mono font-bold text-[#ff9acb] tabular-nums">
                    {game.runtime.playerScores[p.id] || 0}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#1b1525] p-5">
            <h3 className="font-display text-sm font-bold text-white">Live Feed</h3>
            <div className="mt-2.5 max-h-48 space-y-1.5 overflow-y-auto text-xs text-[#b5a9c2]">
              {game.runtime.logs.length === 0 ? (
                <p className="text-[#7c7189]">No actions yet.</p>
              ) : (
                game.runtime.logs.map((line, i) => <div key={i}>{line}</div>)
              )}
            </div>
          </div>
        </div>
      </div>
    </GameShell>
  );
}
