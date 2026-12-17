import { useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  Globe,
  Link2,
  Lock,
  LockOpen,
  Play,
  UserPlus,
  X,
} from 'lucide-react';
import { GAME_CATALOG, getGameCatalogEntry } from '../shared/games';
import type { ClientMessage, GameId, LobbyState } from '../shared/types';
import { GameCover } from './GameCover';
import { LeaderboardPanel } from './LeaderboardPanel';

interface LobbyViewProps {
  lobby: LobbyState;
  clientId: string;
  error: string | null;
  send: (msg: ClientMessage) => void;
}

export function LobbyView({ lobby, clientId, error, send }: LobbyViewProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [localName, setLocalName] = useState('');
  const [showAddLocal, setShowAddLocal] = useState(false);
  const [showSecurityPanel, setShowSecurityPanel] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState(lobby.hostPassword || '');

  const isHost = lobby.hostClientId === clientId;
  const selectedGame = getGameCatalogEntry(lobby.selectedGameId);
  const enoughPlayers =
    lobby.players.length >= selectedGame.minPlayers &&
    lobby.players.length <= selectedGame.maxPlayers;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(lobby.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const copyInviteLink = async () => {
    try {
      const url = `${window.location.origin}/?room=${lobby.code}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAddLocal = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = localName.trim().slice(0, 18);
    if (!clean) return;
    send({ type: 'lobby:add_local_player', name: clean });
    setLocalName('');
    setShowAddLocal(false);
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = passwordDraft.trim().slice(0, 24);
    if (!clean) return;
    send({ type: 'lobby:update_security', password: clean });
    setShowSecurityPanel(false);
  };

  const handleDisablePassword = () => {
    send({ type: 'lobby:update_security', password: null });
    setPasswordDraft('');
    setShowSecurityPanel(false);
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)_285px] lg:items-stretch">
        {/* Discover Games Panel */}
        <aside
          id="discover"
          aria-label="Choose a game"
          className="flex flex-col rounded-2xl border border-white/10 bg-[#1b1525]/92"
        >
          <div className="border-b border-white/10 px-4 py-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-sm font-bold tracking-wide text-white">Gamemodes</h2>
              <span className="font-mono text-xs text-[#ff9acb] tabular-nums">
                {GAME_CATALOG.length} games
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#9b8fa8]">
              {isHost ? 'Select what to play next' : 'Host selects the gamemode'}
            </p>
          </div>

          <div className="flex gap-2 overflow-x-auto p-2.5 lg:flex-col lg:overflow-y-auto">
            {GAME_CATALOG.map((game) => {
              const selected = game.id === lobby.selectedGameId;
              return (
                <button
                  key={game.id}
                  type="button"
                  disabled={!isHost}
                  onClick={() => send({ type: 'lobby:select_game', gameId: game.id as GameId })}
                  aria-pressed={selected}
                  className={`flex min-w-[200px] lg:min-w-0 items-center gap-3 rounded-xl border p-2.5 text-left transition-all duration-150 ease-settle ${
                    selected
                      ? 'border-[#ff65ad]/50 bg-[#ff65ad]/12'
                      : 'border-transparent bg-white/[0.025] hover:bg-white/[0.05]'
                  } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  <GameCover
                    src={game.coverImage}
                    alt={`${game.name} cover`}
                    className="h-11 w-11 shrink-0 rounded-lg border border-white/10"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-white">{game.name}</div>
                    <div className="mt-0.5 truncate text-[11px] text-[#a99fb3]">
                      {game.category} · {game.minPlayers}–{game.maxPlayers}p
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#7d718a]" />
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center Column: Players + Game Stage */}
        <section className="flex min-w-0 flex-col gap-4">
          {/* Players & Room Bar */}
          <div className="rounded-2xl border border-white/10 bg-[#1b1525]/92 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="min-w-0">
                <h2 className="truncate font-display text-sm font-bold text-white">
                  {lobby.name} · {lobby.players.length} {lobby.players.length === 1 ? 'player' : 'players'}
                </h2>
                <div className="mt-0.5 text-xs text-[#a99fb3]">
                  Code: <span className="font-mono text-[#ffd2e7]">{lobby.code}</span> ·{' '}
                  {lobby.isPublic ? 'Public (in Discover)' : 'Private'} ·{' '}
                  {lobby.hasPassword ? 'Password On' : 'No Password'}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyCode}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-[#e7deed] transition-colors hover:bg-white/[0.09] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5 text-[#ff9acb]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedCode ? 'Copied' : 'Copy Code'}
                </button>
                <button
                  type="button"
                  onClick={copyInviteLink}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-[#e7deed] transition-colors hover:bg-white/[0.09] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5 text-[#ff9acb]" /> : <Link2 className="h-3.5 w-3.5" />}
                  {copiedLink ? 'Link Copied' : 'Invite Link'}
                </button>
                {isHost && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setPasswordDraft(lobby.hostPassword || '');
                        setShowSecurityPanel((prev) => !prev);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        lobby.hasPassword
                          ? 'border-[#ff65ad]/45 bg-[#ff65ad]/15 text-[#ffd2e7]'
                          : 'border-white/12 bg-white/[0.04] text-[#e7deed] hover:bg-white/[0.09]'
                      }`}
                    >
                      {lobby.hasPassword ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
                      Password
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddLocal((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#a77aff]/35 bg-[#a77aff]/12 px-3 py-1.5 text-xs font-semibold text-[#e3d4ff] transition-colors hover:bg-[#a77aff]/20 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Add Local Player
                    </button>
                  </>
                )}
              </div>
            </div>

            {showSecurityPanel && isHost && (
              <div className="mt-3 rounded-xl border border-white/12 bg-[#130f1d] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Globe className="h-3.5 w-3.5 text-[#a77aff]" />
                    Visibility: {lobby.isPublic ? 'Public (shown in Discover)' : 'Private (code only)'}
                  </div>
                  <button
                    type="button"
                    onClick={() => send({ type: 'lobby:update_security', isPublic: !lobby.isPublic, password: lobby.hostPassword ?? null })}
                    className="rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1 text-xs font-semibold text-white hover:bg-white/[0.1] cursor-pointer"
                  >
                    Switch to {lobby.isPublic ? 'Private' : 'Public'}
                  </button>
                </div>

                <form onSubmit={handleSavePassword} className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={24}
                    value={passwordDraft}
                    onChange={(e) => setPasswordDraft(e.target.value)}
                    placeholder="Set lobby password..."
                    className="flex-1 min-w-[180px] rounded-lg border border-white/15 bg-[#100d18] px-3 py-2 text-xs text-white placeholder:text-[#7c7189] focus:border-[#ff65ad] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!passwordDraft.trim()}
                    className="rounded-lg bg-[#ff65ad] px-3.5 py-2 text-xs font-bold text-[#28101d] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {lobby.hasPassword ? 'Update Password' : 'Turn Password On'}
                  </button>
                  {lobby.hasPassword && (
                    <button
                      type="button"
                      onClick={handleDisablePassword}
                      className="rounded-lg border border-[#ff65ad]/35 px-3 py-2 text-xs font-semibold text-[#ffc0d9] hover:bg-[#ff65ad]/10 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Turn Off
                    </button>
                  )}
                </form>
              </div>
            )}

            {showAddLocal && isHost && (
              <form onSubmit={handleAddLocal} className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  maxLength={18}
                  value={localName}
                  onChange={(e) => setLocalName(e.target.value)}
                  placeholder="Couch player name..."
                  className="flex-1 min-w-[180px] rounded-lg border border-white/15 bg-[#100d18] px-3 py-2 text-xs text-white placeholder:text-[#7c7189] focus:border-[#ff65ad] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#ff65ad] px-3.5 py-2 text-xs font-bold text-[#28101d] hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Add Slot
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddLocal(false)}
                  className="rounded-lg border border-white/12 px-3 py-2 text-xs text-[#b5a9c2] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            )}

            <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
              {lobby.players.map((player, idx) => {
                const isMine = player.ownerClientId === clientId;
                const avatarGradients = [
                  'from-[#8b5dc6] to-[#d65b9a]',
                  'from-[#4d83b6] to-[#8b70d1]',
                  'from-[#3f967d] to-[#6e80cc]',
                ];
                return (
                  <div
                    key={player.id}
                    className={`relative flex w-[108px] shrink-0 flex-col items-center rounded-xl border px-2.5 py-2.5 text-center ${
                      isMine
                        ? 'border-[#ff65ad]/35 bg-[#ff65ad]/8'
                        : 'border-white/8 bg-white/[0.025]'
                    }`}
                  >
                    {isHost && (!player.isHost || player.isLocalExtra) && (
                      <button
                        type="button"
                        onClick={() => send({ type: 'lobby:remove_player', playerId: player.id })}
                        aria-label={`Remove ${player.name}`}
                        className="absolute right-1 top-1 rounded p-0.5 text-[#8c7f9b] hover:bg-white/10 hover:text-white cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br ${
                        avatarGradients[idx % avatarGradients.length]
                      } text-xs font-extrabold text-white`}
                    >
                      {player.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="mt-1.5 w-full truncate text-xs font-semibold text-white" title={player.name}>
                      {player.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#a99fb3]">
                      {player.isHost
                        ? 'Host'
                        : player.isLocalExtra
                        ? 'Local slot'
                        : isMine
                        ? 'You'
                        : player.connected
                        ? 'Online'
                        : 'Offline'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Room Stage: Selected Game Preview */}
          <section
            id="stage"
            className="flex flex-1 flex-col justify-between rounded-2xl border border-white/10 bg-[#1b1525]/92 p-6 md:p-8"
          >
            <div>
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                <GameCover
                  src={selectedGame.coverImage}
                  alt={`${selectedGame.name} cover`}
                  className="h-28 w-28 shrink-0 rounded-2xl border border-white/12"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#ff9acb]">
                    {selectedGame.category} · {selectedGame.minPlayers}–{selectedGame.maxPlayers} players ·{' '}
                    {selectedGame.scoringSummary}
                  </div>
                  <h1 className="mt-1.5 font-display text-3xl font-extrabold text-white">
                    {selectedGame.name}
                  </h1>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#b5a9c2]">
                    {selectedGame.description}
                  </p>
                </div>
              </div>

              <div className="mt-7 border-t border-white/10 pt-5">
                <h3 className="text-xs font-bold tracking-wide text-[#e2d8eb]">How to play</h3>
                <ul className="mt-2.5 space-y-2 text-sm text-[#a99fb3]">
                  {selectedGame.rules.map((rule, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs font-bold text-[#ff9acb] tabular-nums">
                        0{i + 1}.
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-8 border-t border-white/10 pt-5">
              {error && (
                <div
                  role="status"
                  className="mb-4 rounded-xl border border-[#ff65ad]/30 bg-[#ff65ad]/10 px-4 py-2.5 text-xs text-[#ffd2e7]"
                >
                  {error}
                </div>
              )}

              {!enoughPlayers && (
                <p className="mb-3 text-xs text-[#ffd184]">
                  {selectedGame.name} requires {selectedGame.minPlayers} to {selectedGame.maxPlayers}{' '}
                  players (currently {lobby.players.length}). Share the invite link or add a local slot above.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4">
                {isHost ? (
                  <button
                    type="button"
                    disabled={!enoughPlayers}
                    onClick={() => send({ type: 'game:start', gameId: selectedGame.id })}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] transition-transform duration-150 ease-settle hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Start {selectedGame.name}
                  </button>
                ) : (
                  <div className="text-sm font-medium text-[#c5b9d1]">
                    Waiting for the host to launch {selectedGame.name}…
                  </div>
                )}

                {lobby.lastRoundSummary && (
                  <div className="text-xs text-[#a99fb3]">
                    Last round: <span className="font-semibold text-white">{lobby.lastRoundSummary.headline}</span>
                  </div>
                )}
              </div>
            </div>
          </section>
        </section>

        {/* Leaderboard */}
        <LeaderboardPanel players={lobby.players} roundHistory={lobby.roundHistory} />
      </div>
    </main>
  );
}
