import { useEffect, useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ClientMessage, DompicTowerGameState, LobbyState } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { GameShell } from './GameShell';

interface DompicTowerGameProps {
  lobby: LobbyState;
  game: DompicTowerGameState;
  clientId: string;
  send: (msg: ClientMessage) => void;
}

export function DompicTowerGame({ lobby, game, clientId, send }: DompicTowerGameProps) {
  const activePlayerId = game.turnOrder[game.turnIndex];
  const activePlayer = lobby.players.find((p) => p.id === activePlayerId);
  const isMyTurn = Boolean(activePlayer && activePlayer.ownerClientId === clientId);
  const maxPullableLayer = game.layers.length - 2;

  useEffect(() => {
    if (game.phase === 'collapsed') {
      partyAudio.playChime('collapse');
    }
  }, [game.phase]);

  const stabilityLabel = useMemo(() => {
    if (game.phase === 'collapsed') return 'Collapsed';
    if (game.wobble < 35) return 'Steady';
    if (game.wobble < 68) return 'Leaning';
    return 'Critical';
  }, [game.phase, game.wobble]);

  const tiltDeg =
    game.phase === 'collapsed'
      ? 11
      : Number(((game.wobble / 100) * 3.8 * (game.movesCount % 2 === 0 ? 1 : -1)).toFixed(2));

  const layersTopDown = useMemo(() => [...game.layers].reverse(), [game.layers]);

  const winnerPlayer = lobby.players.find((p) => p.id === game.winnerId);
  const loserPlayer = lobby.players.find((p) => p.id === game.collapsedByPlayerId);

  return (
    <GameShell
      lobby={lobby}
      clientId={clientId}
      gameTitle="DompicTower"
      roundNumber={game.roundNumber}
      totalRounds={game.totalRounds}
      matchScores={game.matchScores}
      matchPodium={game.matchPodium}
      scoreUnitLabel="round pts"
      subtitle="5-round match: pull lower blocks without tipping the tower. Highest match score on Round 5 Podium earns +1 Win."
      showHostRoundControls={game.phase === 'collapsed'}
      send={send}
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Tower Stage */}
        <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-[#1b1525]/95 px-4 py-8 sm:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-center gap-3 text-xs">
            <span className="font-semibold text-[#e6dceb]">
              {game.phase === 'collapsed'
                ? `Tower collapsed on ${loserPlayer?.name || 'player'}'s move!`
                : isMyTurn
                ? `Your turn (${activePlayer?.name}) — pull any highlighted block`
                : `Waiting for ${activePlayer?.name || 'player'} to pull a block…`}
            </span>
          </div>

          <div
            style={{ transform: `rotate(${tiltDeg}deg)` }}
            className="flex flex-col items-center gap-1 transition-transform duration-300 ease-settle origin-bottom"
          >
            {layersTopDown.map((layer) => {
              const pullable =
                game.phase === 'playing' && isMyTurn && layer.index <= maxPullableLayer;
              const isOdd = layer.index % 2 === 1;
              const count =
                Number(layer.blocks[0]) + Number(layer.blocks[1]) + Number(layer.blocks[2]);

              return (
                <div
                  key={layer.index}
                  className={`flex items-center justify-center gap-1.5 ${
                    isOdd ? 'px-3 opacity-95' : ''
                  }`}
                >
                  {([0, 1, 2] as const).map((slot) => {
                    const present = layer.blocks[slot];
                    if (!present) {
                      return <div key={slot} className="h-5 w-14 sm:w-16 rounded border border-dashed border-white/8" />;
                    }

                    const isRisky = count <= 2 && (slot === 1 || !layer.blocks[1]);
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={!pullable}
                        onClick={() => {
                          if (!activePlayer) return;
                          partyAudio.playChime('move');
                          send({
                            type: 'tower:pull',
                            playerId: activePlayer.id,
                            layerIndex: layer.index,
                            slot,
                          });
                        }}
                        title={
                          pullable
                            ? `Pull Layer ${layer.index + 1} (${slot === 0 ? 'Left' : slot === 1 ? 'Center' : 'Right'})`
                            : `Layer ${layer.index + 1}`
                        }
                        className={`h-5 w-14 sm:w-16 rounded border transition-all duration-150 ease-settle ${
                          isOdd
                            ? 'bg-gradient-to-b from-[#a8754f] to-[#7c5032] border-[#d6a67d]/35'
                            : 'bg-gradient-to-b from-[#be865b] to-[#8c5a37] border-[#e7b98f]/40'
                        } ${
                          pullable
                            ? `cursor-pointer hover:-translate-y-0.5 hover:brightness-115 ${
                                isRisky ? 'hover:ring-2 hover:ring-amber-300' : 'hover:ring-2 hover:ring-[#ff65ad]'
                              }`
                            : 'cursor-default opacity-80'
                        }`}
                      />
                    );
                  })}
                </div>
              );
            })}

            {/* Pedestal */}
            <div className="mt-1.5 h-4 w-56 rounded-lg border border-white/15 bg-gradient-to-b from-[#342844] to-[#1a1324]" />
          </div>
        </div>

        {/* Tower Telemetry & Turn Order */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-[#1b1525] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-white">Tower Stability</h2>
              <span className="font-mono text-xs font-bold text-[#ff9acb] tabular-nums">
                {game.wobble}% · {stabilityLabel}
              </span>
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                style={{ width: `${game.wobble}%` }}
                className={`h-full transition-all duration-300 ${
                  game.wobble >= 70
                    ? 'bg-red-500'
                    : game.wobble >= 35
                    ? 'bg-amber-400'
                    : 'bg-[#ff65ad]'
                }`}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
                <div className="text-[#9b8fa8]">Tower Height</div>
                <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                  {game.layers.length} rows
                </div>
              </div>
              <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3">
                <div className="text-[#9b8fa8]">Safe Pulls</div>
                <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                  {game.movesCount}
                </div>
              </div>
            </div>

            {game.lastPull && (
              <p className="mt-3 text-xs text-[#b5a9c2]">
                Last pull: <span className="font-semibold text-white">{game.lastPull.playerName}</span>{' '}
                (Row {game.lastPull.layerIndex + 1})
              </p>
            )}

            {game.phase === 'collapsed' && (
              <div className="mt-4 rounded-xl border border-[#ff65ad]/35 bg-[#ff65ad]/12 p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <AlertTriangle className="h-4 w-4 text-[#ff9acb]" />
                  {winnerPlayer?.name || 'Winner'} takes Round {game.roundNumber}/{game.totalRounds}
                </div>
                <p className="mt-1 text-xs text-[#d6c9e2]">
                  {loserPlayer?.name} knocked down the tower. {winnerPlayer?.name} earns +1 match point toward the Round {game.totalRounds} Podium.
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#1b1525] p-5">
            <h3 className="font-display text-sm font-bold text-white">Turn Order</h3>
            <div className="mt-3 space-y-1.5">
              {game.turnOrder.map((pid, idx) => {
                const p = lobby.players.find((pl) => pl.id === pid);
                const active = game.phase === 'playing' && idx === game.turnIndex;
                return (
                  <div
                    key={pid}
                    className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs ${
                      active
                        ? 'border border-[#ff65ad]/40 bg-[#ff65ad]/12 font-bold text-white'
                        : 'bg-white/[0.025] text-[#b5a9c2]'
                    }`}
                  >
                    <span>{p?.name || 'Player'}</span>
                    <span>{active ? 'Current turn' : `Turn ${idx + 1}`}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </GameShell>
  );
}
