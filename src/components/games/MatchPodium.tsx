import { Award, Crown, Medal } from 'lucide-react';
import type { MatchPodiumEntry, Player } from '../../shared/types';

interface MatchPodiumProps {
  players: Player[];
  roundNumber: number;
  totalRounds: number;
  matchScores?: Record<string, number>;
  matchPodium?: MatchPodiumEntry[];
  scoreUnitLabel?: string;
}

export function MatchPodium({
  players,
  roundNumber,
  totalRounds,
  matchScores = {},
  matchPodium = [],
  scoreUnitLabel = 'pts',
}: MatchPodiumProps) {
  if (totalRounds <= 1) return null;

  const isFinalPodium = matchPodium.length > 0 && roundNumber >= totalRounds;

  const liveStandings = [...players]
    .map((p) => ({
      playerId: p.id,
      playerName: p.name,
      score: matchScores[p.id] || 0,
    }))
    .sort((a, b) => b.score - a.score || a.playerName.localeCompare(b.playerName));

  if (!isFinalPodium) {
    return (
      <div className="mx-auto mt-5 max-w-[820px] rounded-2xl border border-white/10 bg-[#1b1525]/95 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <div className="text-xs font-semibold text-[#ffd184]">
              Match Progress · Round {roundNumber} of {totalRounds}
            </div>
            <h3 className="mt-0.5 font-display text-base font-bold text-white">
              Series Standings toward the Round {totalRounds} Podium
            </h3>
          </div>
          <span className="font-mono text-xs text-[#a99fb3]">
            {totalRounds - roundNumber}{' '}
            {totalRounds - roundNumber === 1 ? 'round' : 'rounds'} left before +1 Win
          </span>
        </div>

        <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
          {liveStandings.map((entry, idx) => (
            <div
              key={entry.playerId}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                idx === 0
                  ? 'border-[#ffd184]/40 bg-[#ffd184]/8'
                  : 'border-white/8 bg-white/[0.025]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono text-xs font-bold text-[#ffd184] tabular-nums">
                  #{idx + 1}
                </span>
                <span className="truncate text-xs font-bold text-white">{entry.playerName}</span>
              </div>
              <span className="font-mono text-xs font-extrabold text-[#ff9acb] tabular-nums">
                {entry.score} {scoreUnitLabel}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const first = matchPodium[0];
  const second = matchPodium[1];
  const third = matchPodium[2];

  const winnersText = matchPodium
    .filter((p) => p.winAwarded > 0)
    .map((p) => p.playerName)
    .join(' & ');

  return (
    <div className="mx-auto mt-6 max-w-[820px] rounded-2xl border border-[#ffd184]/40 bg-gradient-to-b from-[#251b34] to-[#171122] p-6 sm:p-8">
      <div className="text-center">
        <div className="text-xs font-bold uppercase tracking-widest text-[#ffd184]">
          {totalRounds}-Round Podium Finale
        </div>
        <h2 className="mt-1.5 font-display text-2xl font-extrabold text-white sm:text-3xl">
          {winnersText} {matchPodium.filter((p) => p.winAwarded > 0).length > 1 ? 'win' : 'wins'}{' '}
          +1 Lobby Win!
        </h2>
        <p className="mt-1 text-xs text-[#cfc2db]">
          Final match standings across all {totalRounds} rounds
        </p>
      </div>

      {/* 3-Step Visual Podium */}
      <div className="mt-7 grid grid-cols-3 items-end gap-3 sm:gap-5">
        {/* 2nd Place (Left) */}
        <div className="flex flex-col items-center">
          {second ? (
            <>
              <div className="mb-2 text-center">
                <Medal className="mx-auto h-5 w-5 text-[#c8c0d8]" />
                <div className="mt-1 max-w-[120px] truncate font-display text-sm font-bold text-white">
                  {second.playerName}
                </div>
                <div className="font-mono text-xs text-[#c8c0d8] tabular-nums">
                  {second.matchScore} {scoreUnitLabel}
                </div>
              </div>
              <div className="flex h-24 w-full flex-col items-center justify-center rounded-t-xl border border-b-0 border-white/15 bg-gradient-to-b from-[#3b304d] to-[#231b31]">
                <span className="font-mono text-xl font-extrabold text-[#d8d0e6]">2nd</span>
              </div>
            </>
          ) : (
            <div className="h-24 w-full" />
          )}
        </div>

        {/* 1st Place Champion (Center) */}
        <div className="flex flex-col items-center">
          {first && (
            <>
              <div className="mb-2 text-center">
                <Crown className="mx-auto h-7 w-7 text-[#ffd184]" />
                <div className="mt-1 max-w-[140px] truncate font-display text-base font-extrabold text-white">
                  {first.playerName}
                </div>
                <div className="font-mono text-xs font-bold text-[#ffd184] tabular-nums">
                  {first.matchScore} {scoreUnitLabel} · +1 Win
                </div>
              </div>
              <div className="flex h-36 w-full flex-col items-center justify-center rounded-t-xl border border-b-0 border-[#ffd184]/50 bg-gradient-to-b from-[#ff65ad]/35 via-[#a77aff]/25 to-[#2b1d3d]">
                <span className="font-mono text-2xl font-extrabold text-[#ffd184]">1st</span>
                <span className="mt-1 font-mono text-[11px] font-bold text-[#ffd2e7]">
                  +1 WIN
                </span>
              </div>
            </>
          )}
        </div>

        {/* 3rd Place (Right) */}
        <div className="flex flex-col items-center">
          {third ? (
            <>
              <div className="mb-2 text-center">
                <Award className="mx-auto h-5 w-5 text-[#e69a5c]" />
                <div className="mt-1 max-w-[120px] truncate font-display text-sm font-bold text-white">
                  {third.playerName}
                </div>
                <div className="font-mono text-xs text-[#e69a5c] tabular-nums">
                  {third.matchScore} {scoreUnitLabel}
                </div>
              </div>
              <div className="flex h-16 w-full flex-col items-center justify-center rounded-t-xl border border-b-0 border-[#e69a5c]/30 bg-gradient-to-b from-[#45312a] to-[#231920]">
                <span className="font-mono text-lg font-extrabold text-[#e69a5c]">3rd</span>
              </div>
            </>
          ) : (
            <div className="h-16 w-full" />
          )}
        </div>
      </div>

      {/* Full Podium Table */}
      <div className="mt-5 space-y-1.5 border-t border-white/10 pt-4">
        {matchPodium.map((entry) => (
          <div
            key={entry.playerId}
            className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-xs ${
              entry.winAwarded > 0
                ? 'border border-[#ffd184]/40 bg-[#ffd184]/10 font-bold text-white'
                : 'bg-white/[0.03] text-[#cbbdd9]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-mono font-bold text-[#ffd184] tabular-nums">
                #{entry.placement}
              </span>
              <span className="truncate">{entry.playerName}</span>
            </div>
            <div className="flex items-center gap-4 font-mono tabular-nums">
              <span>
                {entry.matchScore} {scoreUnitLabel}
              </span>
              {entry.winAwarded > 0 && (
                <span className="font-bold text-[#ff9acb]">+1 Win</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
