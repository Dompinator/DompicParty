import { useEffect, useRef, useState } from 'react';
import { MessageSquare, RotateCcw, Send, Trophy } from 'lucide-react';
import type { ClientMessage, LobbyChatMessage, Player, RoundSummary } from '../shared/types';

const CHEER_REACTIONS = ['GG', 'Fire', 'Clap', 'Nice!'];

interface LeaderboardPanelProps {
  players: Player[];
  roundHistory: RoundSummary[];
  chat?: LobbyChatMessage[];
  viewerName: string;
  isHost: boolean;
  send: (msg: ClientMessage) => void;
}

export function LeaderboardPanel({
  players,
  roundHistory,
  chat = [],
  viewerName,
  isHost,
  send,
}: LeaderboardPanelProps) {
  const [tab, setTab] = useState<'standings' | 'chat'>('standings');
  const [chatText, setChatText] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const sorted = [...players].sort(
    (a, b) => b.wins - a.wins || b.points - a.points || a.name.localeCompare(b.name),
  );

  useEffect(() => {
    if (tab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chat.length, tab]);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatText.trim();
    if (!clean) return;
    send({ type: 'lobby:chat', playerName: viewerName, text: clean });
    setChatText('');
  };

  return (
    <aside
      id="leaderboard"
      aria-label="Lobby standings and chat"
      className="flex flex-col rounded-2xl border border-white/10 bg-[#1b1525]/92"
    >
      {/* Tabs */}
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('standings')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'standings'
                ? 'bg-[#ff65ad]/18 text-white'
                : 'text-[#9b8fa8] hover:text-white'
            }`}
          >
            <Trophy className="h-3.5 w-3.5 text-[#ff9acb]" />
            Standings
          </button>
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'chat'
                ? 'bg-[#a77aff]/20 text-white'
                : 'text-[#9b8fa8] hover:text-white'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5 text-[#c5a8ff]" />
            Chat
            {chat.length > 0 && (
              <span className="font-mono text-[10px] text-[#c5a8ff] tabular-nums">
                ({chat.length})
              </span>
            )}
          </button>
        </div>

        {isHost && tab === 'standings' && (
          confirmReset ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  send({ type: 'lobby:reset_scores' });
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-red-500/20 px-2 py-1 text-[11px] font-bold text-red-200 hover:bg-red-500/30 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg px-1.5 py-1 text-[11px] text-[#9b8fa8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              title="Reset lobby wins and points"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-semibold text-[#b5a9c2] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )
        )}
      </div>

      {tab === 'standings' ? (
        <>
          <div className="flex-1 space-y-1.5 overflow-y-auto p-3 max-h-[380px]">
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
                      {player.ready ? ' · Ready' : ''}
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
              <span className="text-white">Multi-Round Podium</span> winner. Chess awards{' '}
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
        </>
      ) : (
        <div className="flex flex-1 flex-col justify-between p-3 min-h-[380px]">
          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 max-h-[310px] text-xs">
            {chat.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#8d819c]">
                Say hello or drop a quick cheer while waiting for the next game.
              </div>
            ) : (
              chat.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl px-2.5 py-2 ${
                    msg.isSystem
                      ? 'bg-[#a77aff]/12 text-[#dfd0ff] font-semibold'
                      : 'bg-white/[0.04] text-[#e6dceb]'
                  }`}
                >
                  {msg.isSystem ? (
                    <span>{msg.text}</span>
                  ) : (
                    <>
                      <span className="font-bold text-[#ff9acb]">{msg.playerName}: </span>
                      <span>{msg.text}</span>
                    </>
                  )}
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="mt-3 space-y-2 border-t border-white/10 pt-2.5">
            <div className="flex items-center gap-1.5">
              {CHEER_REACTIONS.map((cheer) => (
                <button
                  key={cheer}
                  type="button"
                  onClick={() =>
                    send({ type: 'lobby:react', playerName: viewerName, emoji: cheer })
                  }
                  className="flex-1 rounded-lg border border-white/10 bg-white/[0.04] py-1 text-[11px] font-bold text-[#e6dceb] hover:border-[#ff65ad]/40 hover:text-white cursor-pointer"
                >
                  {cheer}
                </button>
              ))}
            </div>

            <form onSubmit={handleSendChat} className="flex gap-1.5">
              <input
                type="text"
                maxLength={140}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Lobby chat…"
                className="flex-1 min-w-0 rounded-xl border border-white/15 bg-[#100d18] px-3 py-2 text-xs text-white placeholder:text-[#7c7189] focus:border-[#a77aff] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!chatText.trim()}
                aria-label="Send lobby message"
                className="inline-flex items-center justify-center rounded-xl bg-[#a77aff] px-3 py-2 text-xs font-extrabold text-[#190f2b] disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </aside>
  );
}
