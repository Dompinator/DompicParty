import type { Player, RoundSummary } from '../shared/types';

interface LeaderboardPanelProps {
  players: Player[];
  roundHistory: RoundSummary[];
}

export function LeaderboardPanel({ players, roundHistory }: LeaderboardPanelProps) {
  const sorted = [...players].sort(
    (a, b) => b.wins - a.wins || b.points - a.points || a.name.localeCompare(b.name),
  );

  return (
    <aside
      id="leaderboard"
      aria-label="Lobby leaderboard"
      className="flex flex-col rounded-2xl border border-white/10 bg-[#1b1525]/92"
    >
      <div className="border-b border-white/10 px-4 py-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-sm font-bold tracking-wide text-white">
            Leaderboard
          </h2>
          <span className="font-mono text-xs text-[#ff9acb] tabular-nums">
            Wins / Pts
          </span>
        </div>
        <p className="mt-0.5 text-xs text-[#9b8fa8]">Persistent standings this lobby</p>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
        {sorted.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#9b8fa8]">No players yet.</div>
        ) : (
          sorted.map((player, index) => (
            <div
              key={player.id}
              className={`grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl px-2.5 py-2.5 ${
                index === 0 && (player.wins > 0 || player.points > 0)
                  ? 'border border-[#ff65ad]/30 bg-[#ff65ad]/10'
                  : 'bg-white/[0.03]'
              }`}
            >
              <span
                className={`text-center font-mono text-xs font-bold tabular-nums ${
                  index === 0 ? 'text-[#ffd184]' : 'text-[#92879d]'
                }`}
              >
                #{index + 1}
              </span>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-[#f0e9f4]">{player.name}</div>
                <div className="mt-0.5 text-[11px] text-[#9489a0]">
                  {player.isHost ? 'Host' : player.isLocalExtra ? 'Local' : 'Player'}
                  {!player.connected ? ' · Offline' : ''}
                </div>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-xs font-bold text-[#ff9acb]">
                  {player.wins} {player.wins === 1 ? 'Win' : 'Wins'}
                </div>
                <div className="text-[11px] text-[#b9aec4]">{player.points} pts</div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-white/10 p-3.5 text-xs leading-relaxed text-[#9f93ac]">
        <div className="font-semibold text-[#e6dceb]">Scoring rules</div>
        <p className="mt-1">
          Round games award <span className="text-[#ff9acb]">+1 Win</span> to the{' '}
          <span className="text-white">5-Round Podium</span> winner (and{' '}
          <span className="text-white">5/3/1</span> pts per round). Chess awards{' '}
          <span className="text-[#ff9acb]">+1 Win</span> each tournament.
        </p>

        {roundHistory.length > 0 && (
          <div className="mt-3 border-t border-white/10 pt-3">
            <div className="font-semibold text-[#e6dceb]">Latest rounds</div>
            <div className="mt-1.5 space-y-1.5 max-h-36 overflow-y-auto">
              {roundHistory.slice(0, 5).map((round) => (
                <div key={round.id} className="text-[11px] text-[#b5a9c2]">
                  <span className="font-semibold text-white">{round.gameName}</span> ·{' '}
                  {round.headline}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
