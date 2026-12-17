import type { ReactNode } from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import type { ClientMessage, LobbyState, MatchPodiumEntry } from '../../shared/types';
import { partyAudio } from '../../utils/audio';
import { MatchPodium } from './MatchPodium';

interface GameShellProps {
  lobby: LobbyState;
  clientId: string;
  gameTitle: string;
  roundNumber: number;
  totalRounds?: number;
  matchScores?: Record<string, number>;
  matchPodium?: MatchPodiumEntry[];
  scoreUnitLabel?: string;
  subtitle: string;
  showHostRoundControls?: boolean;
  send: (msg: ClientMessage) => void;
  children: ReactNode;
}

export function GameShell({
  lobby,
  clientId,
  gameTitle,
  roundNumber,
  totalRounds = 1,
  matchScores,
  matchPodium,
  scoreUnitLabel = 'pts',
  subtitle,
  showHostRoundControls = false,
  send,
  children,
}: GameShellProps) {
  const isHost = lobby.hostClientId === clientId;
  const isSeriesComplete = totalRounds > 1 && roundNumber >= totalRounds;

  const handleExit = () => {
    partyAudio.stopAll();
    send({ type: 'game:return_to_lobby' });
  };

  const handleNextRound = () => {
    partyAudio.stopAll();
    send({ type: 'game:next_round' });
  };

  return (
    <div className="min-h-[calc(100dvh-72px)] bg-[#100d18]">
      <div className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6">
        {/* Top Game Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="text-xs font-medium text-[#ff9acb]">
              Room {lobby.code} · Round {roundNumber}
              {totalRounds > 1 ? ` of ${totalRounds}` : ''}
            </div>
            <h1 className="mt-0.5 font-display text-2xl font-extrabold text-white">
              {gameTitle}
            </h1>
            <p className="mt-0.5 text-xs text-[#a99fb3]">{subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {showHostRoundControls && isHost && (
              <button
                type="button"
                onClick={handleNextRound}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-4 py-2.5 text-xs font-extrabold text-[#28101d] transition-transform duration-150 ease-settle hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {totalRounds > 1
                  ? isSeriesComplete
                    ? `Play New ${totalRounds}-Round Match`
                    : `Next Round (${roundNumber + 1}/${totalRounds})`
                  : 'Next Round'}
              </button>
            )}
            {isHost ? (
              <button
                type="button"
                onClick={handleExit}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#231b30] px-4 py-2.5 text-xs font-bold text-[#e9e0f2] transition-colors hover:bg-[#312542] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Return to Lobby
              </button>
            ) : (
              <span className="text-xs text-[#9f93ac]">
                {lobby.players.length} players in room
              </span>
            )}
          </div>
        </div>

        {showHostRoundControls && totalRounds > 1 && (
          <MatchPodium
            players={lobby.players}
            roundNumber={roundNumber}
            totalRounds={totalRounds}
            matchScores={matchScores}
            matchPodium={matchPodium}
            scoreUnitLabel={scoreUnitLabel}
          />
        )}

        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
