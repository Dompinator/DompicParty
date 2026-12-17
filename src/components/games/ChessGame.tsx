import { useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Flag, RefreshCw } from 'lucide-react';
import type { ChessGameState, ClientMessage, LobbyState } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { GameShell } from './GameShell';

const PIECES: Record<'w' | 'b', Record<string, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟︎' },
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

interface ChessGameProps {
  lobby: LobbyState;
  game: ChessGameState;
  clientId: string;
  send: (msg: ClientMessage) => void;
}

export function ChessGame({ lobby, game, clientId, send }: ChessGameProps) {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [manualFlip, setManualFlip] = useState(false);

  const match = game.activeMatches[game.currentMatchIndex] || null;
  const whitePlayer = lobby.players.find((p) => p.id === match?.whiteId);
  const blackPlayer = lobby.players.find((p) => p.id === match?.blackId);

  const controlsWhite = Boolean(whitePlayer && whitePlayer.ownerClientId === clientId);
  const controlsBlack = Boolean(blackPlayer && blackPlayer.ownerClientId === clientId);
  const activePlayerId = match ? (match.turn === 'w' ? match.whiteId : match.blackId) : null;
  const canControlActiveTurn =
    match?.status === 'active' &&
    ((match.turn === 'w' && controlsWhite) || (match.turn === 'b' && controlsBlack));

  const flipped = useMemo(() => {
    if (manualFlip) return true;
    if (controlsBlack && !controlsWhite) return true;
    return false;
  }, [manualFlip, controlsBlack, controlsWhite]);

  const chess = useMemo(() => {
    if (!match) return new Chess();
    return new Chess(match.fen);
  }, [match]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !canControlActiveTurn) return new Map<string, { capture: boolean; promotion: boolean }>();
    const moves = chess.moves({ square: selectedSquare, verbose: true });
    const map = new Map<string, { capture: boolean; promotion: boolean }>();
    for (const m of moves) {
      map.set(m.to, {
        capture: Boolean(m.captured),
        promotion: Boolean(m.promotion),
      });
    }
    return map;
  }, [chess, selectedSquare, canControlActiveTurn]);

  useEffect(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
  }, [match?.fen, match?.id]);

  useEffect(() => {
    if (game.phase === 'results') {
      partyAudio.playChime('win');
    }
  }, [game.phase]);

  const boardSquares = useMemo(() => {
    const rankOrder = flipped ? [...RANKS].reverse() : RANKS;
    const fileOrder = flipped ? [...FILES].reverse() : FILES;
    const list: Square[] = [];
    for (const r of rankOrder) {
      for (const f of fileOrder) {
        list.push(`${f}${r}` as Square);
      }
    }
    return list;
  }, [flipped]);

  const handleSquareClick = (sq: Square) => {
    if (!match || !canControlActiveTurn) return;

    const targetInfo = legalTargets.get(sq);
    if (selectedSquare && targetInfo) {
      if (targetInfo.promotion) {
        setPendingPromotion({ from: selectedSquare, to: sq });
        return;
      }
      partyAudio.playChime('move');
      send({
        type: 'chess:move',
        matchId: match.id,
        from: selectedSquare,
        to: sq,
      });
      setSelectedSquare(null);
      return;
    }

    const piece = chess.get(sq);
    if (piece && piece.color === match.turn) {
      setSelectedSquare(sq === selectedSquare ? null : sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const submitPromotion = (piece: 'q' | 'r' | 'b' | 'n') => {
    if (!match || !pendingPromotion) return;
    partyAudio.playChime('move');
    send({
      type: 'chess:move',
      matchId: match.id,
      from: pendingPromotion.from,
      to: pendingPromotion.to,
      promotion: piece,
    });
    setPendingPromotion(null);
    setSelectedSquare(null);
  };

  return (
    <GameShell
      lobby={lobby}
      clientId={clientId}
      gameTitle="Chess"
      roundNumber={game.roundNumber}
      subtitle={
        lobby.players.length > 2
          ? `Knockout Bracket · Round ${game.bracketRound} (Match ${game.currentMatchIndex + 1} of ${game.activeMatches.length})`
          : 'Head-to-Head Classic Chess · Winner earns +1 Win and +5 pts'
      }
      showHostRoundControls={game.phase === 'results'}
      send={send}
    >
      {game.phase === 'playing' && match ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,600px)_1fr]">
          {/* Board */}
          <div className="rounded-2xl border border-white/10 bg-[#1a1424] p-3 sm:p-4">
            <div className="grid aspect-square w-full grid-cols-8 overflow-hidden rounded-lg select-none">
              {boardSquares.map((sq) => {
                const fileIdx = FILES.indexOf(sq[0]);
                const rankNum = Number(sq[1]);
                const isLight = (fileIdx + rankNum) % 2 === 1;
                const piece = chess.get(sq);
                const isSelected = selectedSquare === sq;
                const isLast =
                  match.lastMove?.from === sq || match.lastMove?.to === sq;
                const isKingInCheck =
                  chess.inCheck() && piece?.type === 'k' && piece.color === match.turn;
                const legal = legalTargets.get(sq);

                return (
                  <button
                    key={sq}
                    type="button"
                    onClick={() => handleSquareClick(sq)}
                    className={`relative flex items-center justify-center text-[clamp(24px,4.5vw,52px)] leading-none cursor-pointer ${
                      isLight ? 'bg-[#e8d7bd]' : 'bg-[#8c6684]'
                    } ${isLast ? 'ring-2 ring-inset ring-amber-300/70' : ''} ${
                      isSelected ? 'ring-4 ring-inset ring-[#ff5ba8]' : ''
                    } ${isKingInCheck ? 'ring-4 ring-inset ring-red-500' : ''}`}
                  >
                    {piece && (
                      <span
                        className={
                          piece.color === 'w'
                            ? 'text-[#fffaf0] drop-shadow-[0_1px_2px_rgba(35,20,30,0.85)]'
                            : 'text-[#211824] drop-shadow-[0_1px_1px_rgba(255,255,255,0.25)]'
                        }
                      >
                        {PIECES[piece.color][piece.type]}
                      </span>
                    )}
                    {legal && !legal.capture && (
                      <span className="pointer-events-none absolute h-[24%] w-[24%] rounded-full bg-[#231928]/35" />
                    )}
                    {legal && legal.capture && (
                      <span className="pointer-events-none absolute inset-[6%] rounded-full border-4 border-[#231928]/45" />
                    )}
                  </button>
                );
              })}
            </div>

            {pendingPromotion && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#ff65ad]/35 bg-[#ff65ad]/10 px-4 py-2.5">
                <span className="text-xs font-bold text-white">Choose pawn promotion:</span>
                <div className="flex gap-2">
                  {(['q', 'r', 'b', 'n'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => submitPromotion(p)}
                      className="rounded-lg border border-white/15 bg-[#2a2038] px-3 py-1.5 text-lg text-white hover:bg-[#ff65ad] hover:text-[#28101d] cursor-pointer"
                    >
                      {PIECES[match.turn][p]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Match Sidebar */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-[#1b1525] p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-sm font-bold text-white">Match Status</h2>
                <button
                  type="button"
                  onClick={() => setManualFlip((f) => !f)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-[#d9cde6] hover:bg-white/[0.09] cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Flip Board
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div
                  className={`rounded-xl border p-3 ${
                    match.turn === 'w'
                      ? 'border-[#ff65ad]/45 bg-[#ff65ad]/10'
                      : 'border-white/10 bg-white/[0.02]'
                  }`}
                >
                  <div className="text-[11px] text-[#a99fb3]">White</div>
                  <div className="mt-1 truncate text-sm font-bold text-white">
                    {whitePlayer?.name || 'White'}
                  </div>
                </div>
                <div
                  className={`rounded-xl border p-3 ${
                    match.turn === 'b'
                      ? 'border-[#ff65ad]/45 bg-[#ff65ad]/10'
                      : 'border-white/10 bg-white/[0.02]'
                  }`}
                >
                  <div className="text-[11px] text-[#a99fb3]">Black</div>
                  <div className="mt-1 truncate text-sm font-bold text-white">
                    {blackPlayer?.name || 'Black'}
                  </div>
                </div>
              </div>

              <div className="mt-4 text-xs text-[#c7bad3]">
                {chess.inCheck()
                  ? `Check! ${(match.turn === 'w' ? whitePlayer : blackPlayer)?.name} must respond.`
                  : canControlActiveTurn
                  ? `Your move (${match.turn === 'w' ? whitePlayer?.name : blackPlayer?.name}).`
                  : `Waiting for ${(match.turn === 'w' ? whitePlayer : blackPlayer)?.name} to move…`}
              </div>

              {canControlActiveTurn && activePlayerId && (
                <button
                  type="button"
                  onClick={() =>
                    send({ type: 'chess:resign', matchId: match.id, playerId: activePlayerId })
                  }
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#ff65ad]/30 bg-[#3a2031] px-3.5 py-2 text-xs font-bold text-[#ffc3d9] hover:brightness-110 cursor-pointer"
                >
                  <Flag className="h-3.5 w-3.5" />
                  Resign Match
                </button>
              )}
            </div>

            {/* Move Log */}
            <div className="rounded-2xl border border-white/10 bg-[#1b1525] p-5">
              <h3 className="font-display text-sm font-bold text-white">Move History</h3>
              <div className="mt-3 max-h-56 space-y-1 overflow-y-auto font-mono text-xs tabular-nums">
                {match.moves.length === 0 ? (
                  <p className="font-sans text-[#9489a0]">No moves played yet.</p>
                ) : (
                  Array.from({ length: Math.ceil(match.moves.length / 2) }, (_, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-[36px_1fr_1fr] gap-2 rounded px-2 py-1 bg-white/[0.02]"
                    >
                      <span className="text-[#8e829b]">{idx + 1}.</span>
                      <span className="text-white">{match.moves[idx * 2]}</span>
                      <span className="text-[#cfc2db]">{match.moves[idx * 2 + 1] || ''}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-[700px] rounded-2xl border border-white/10 bg-[#1b1525] p-6 sm:p-8">
          <div className="rounded-xl border border-[#ff65ad]/30 bg-[#ff65ad]/10 p-5 text-center">
            <h2 className="font-display text-2xl font-extrabold text-white">
              {lobby.lastRoundSummary?.headline || 'Chess Round Complete'}
            </h2>
            <p className="mt-1.5 text-sm text-[#d2c5df]">
              {lobby.lastRoundSummary?.subline}
            </p>
          </div>

          {lobby.lastRoundSummary && lobby.lastRoundSummary.awards.length > 0 && (
            <div className="mt-5 space-y-2">
              {lobby.lastRoundSummary.awards.map((award) => (
                <div
                  key={award.playerId}
                  className="grid grid-cols-[32px_minmax(0,1fr)_auto_auto] items-center gap-3 rounded-xl border border-white/8 bg-white/[0.03] px-4 py-3"
                >
                  <span className="font-mono text-xs font-bold text-[#ffd184] tabular-nums">
                    #{award.placement}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-white">{award.playerName}</div>
                    <div className="text-xs text-[#a99fb3]">{award.detail}</div>
                  </div>
                  <div className="font-mono text-xs font-bold text-[#ff9acb] tabular-nums">
                    {award.winAwarded > 0 ? `+${award.winAwarded} Win` : ''}
                  </div>
                  <div className="font-mono text-xs font-bold text-white tabular-nums">
                    +{award.pointsAwarded} pts
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </GameShell>
  );
}
