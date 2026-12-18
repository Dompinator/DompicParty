import { useEffect, useMemo, useState } from 'react';
import {
  Blocks,
  Check,
  Code2,
  Copy,
  EyeOff,
  Gamepad2,
  Globe,
  Link2,
  ListOrdered,
  Lock,
  LockOpen,
  Pencil,
  Play,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import type { CustomGameDefinition } from '../shared/customGameTypes';
import { GAME_CATALOG, getGameCatalogEntry } from '../shared/games';
import type { ClientMessage, DompicRankSettings, GameId, LobbyState } from '../shared/types';
import { GameCover } from './GameCover';
import { LeaderboardPanel } from './LeaderboardPanel';
import { LobbyGamesModal } from './LobbyGamesModal';

interface LobbyViewProps {
  lobby: LobbyState;
  clientId: string;
  serverCustomGames: CustomGameDefinition[];
  communityGames: CustomGameDefinition[];
  error: string | null;
  send: (msg: ClientMessage) => void;
  onOpenSandbox: (editGame?: CustomGameDefinition) => void;
}

export function LobbyView({
  lobby,
  clientId,
  serverCustomGames,
  communityGames,
  error,
  send,
  onOpenSandbox,
}: LobbyViewProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [localName, setLocalName] = useState('');
  const [showAddLocal, setShowAddLocal] = useState(false);
  const [showSecurityPanel, setShowSecurityPanel] = useState(false);
  const [showGamesModal, setShowGamesModal] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState(lobby.hostPassword || '');
  const rankSettings: DompicRankSettings = lobby.rankSettings || {
    playerChoices: false,
    blindRank: false,
    themeHint: '',
  };
  const [themeHintDraft, setThemeHintDraft] = useState(rankSettings.themeHint || '');

  useEffect(() => {
    setThemeHintDraft(lobby.rankSettings?.themeHint || '');
  }, [lobby.rankSettings?.themeHint]);

  const isHost = lobby.hostClientId === clientId;

  const updateRankSettings = (patch: Partial<DompicRankSettings>) => {
    if (!isHost) return;
    send({
      type: 'lobby:set_rank_settings',
      settings: {
        playerChoices: patch.playerChoices ?? rankSettings.playerChoices,
        blindRank: patch.blindRank ?? rankSettings.blindRank,
        themeHint: (patch.themeHint ?? themeHintDraft).trim().slice(0, 60),
      },
    });
  };

  // Merge server runtime custom games + Firestore community games without duplicates
  const allCommunityGames = useMemo(() => {
    const map = new Map<string, CustomGameDefinition>();
    for (const cg of communityGames) map.set(cg.id, cg);
    for (const cg of serverCustomGames) map.set(cg.id, cg);
    return Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
  }, [communityGames, serverCustomGames]);

  const selectedCustom =
    lobby.selectedGameId === 'custom'
      ? allCommunityGames.find((g) => g.id === lobby.selectedCustomGameId) ||
        allCommunityGames[0] ||
        null
      : null;
  const selectedBuiltIn = getGameCatalogEntry(lobby.selectedGameId);

  const myPrimaryPlayer = lobby.players.find(
    (p) => p.ownerClientId === clientId && !p.isLocalExtra,
  ) || lobby.players.find((p) => p.ownerClientId === clientId);

  const activeName = selectedCustom ? selectedCustom.name : selectedBuiltIn.name;
  const activeMinPlayers = selectedCustom ? selectedCustom.minPlayers : selectedBuiltIn.minPlayers;
  const activeMaxPlayers = selectedCustom ? selectedCustom.maxPlayers : selectedBuiltIn.maxPlayers;
  const enoughPlayers =
    lobby.players.length >= activeMinPlayers && lobby.players.length <= activeMaxPlayers;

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
      const url = `${window.location.origin}${window.location.pathname}?room=${lobby.code}`;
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

  const handleSelectCommunityGame = (cg: CustomGameDefinition) => {
    if (!serverCustomGames.some((s) => s.id === cg.id)) {
      send({ type: 'custom:publish', game: cg });
    }
    send({ type: 'lobby:select_game', gameId: 'custom', customGameId: cg.id });
  };

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_305px] lg:items-stretch">
        {/* Main Column: Players + Game Stage */}
        <section className="flex min-w-0 flex-col gap-4">
          {/* Players & Room Bar */}
          <div className="rounded-2xl border border-white/10 bg-[#1b1525]/92 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="min-w-0">
                <h2 className="truncate font-display text-sm font-bold text-white">
                  {lobby.name} · {lobby.players.length}{' '}
                  {lobby.players.length === 1 ? 'player' : 'players'}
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
                  onClick={() => setShowGamesModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#ff65ad]/50 bg-[#ff65ad]/16 px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-[#ff65ad]/26 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Gamepad2 className="h-3.5 w-3.5 text-[#ff9acb]" />
                  Games ({GAME_CATALOG.length + allCommunityGames.length})
                </button>

                <button
                  type="button"
                  onClick={copyCode}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-[#e7deed] transition-colors hover:bg-white/[0.09] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-[#ff9acb]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedCode ? 'Copied' : 'Copy Code'}
                </button>
                <button
                  type="button"
                  onClick={copyInviteLink}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-[#e7deed] transition-colors hover:bg-white/[0.09] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedLink ? (
                    <Check className="h-3.5 w-3.5 text-[#ff9acb]" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  {copiedLink ? 'Link Copied' : 'Invite Link'}
                </button>
                {myPrimaryPlayer && (
                  <button
                    type="button"
                    onClick={() =>
                      send({ type: 'lobby:toggle_ready', playerId: myPrimaryPlayer.id })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      myPrimaryPlayer.ready
                        ? 'border-[#34d399]/50 bg-[#34d399]/18 text-[#a7f3d0]'
                        : 'border-white/12 bg-white/[0.04] text-[#e7deed] hover:bg-white/[0.09]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {myPrimaryPlayer.ready ? 'Ready' : 'Ready Up'}
                  </button>
                )}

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
                      {lobby.hasPassword ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <LockOpen className="h-3.5 w-3.5" />
                      )}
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
                    Visibility:{' '}
                    {lobby.isPublic ? 'Public (shown in Discover)' : 'Private (code only)'}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      send({
                        type: 'lobby:update_security',
                        isPublic: !lobby.isPublic,
                        password: lobby.hostPassword ?? null,
                      })
                    }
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
                    <div
                      className="mt-1.5 w-full truncate text-xs font-semibold text-white"
                      title={player.name}
                    >
                      {player.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#a99fb3]">
                      {player.ready ? (
                        <span className="font-bold text-[#34d399]">Ready</span>
                      ) : player.isHost ? (
                        'Host'
                      ) : player.isLocalExtra ? (
                        'Local slot'
                      ) : isMine ? (
                        'You'
                      ) : player.connected ? (
                        'Online'
                      ) : (
                        'Offline'
                      )}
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
            {selectedCustom ? (
              <div>
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                  <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border border-[#a77aff]/40 bg-gradient-to-br from-[#a77aff]/25 to-[#ff65ad]/20 text-[#dfd0ff]">
                    {selectedCustom.editorMode === 'blocks' ? (
                      <Blocks className="h-12 w-12" />
                    ) : (
                      <Code2 className="h-12 w-12" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#c5a8ff]">
                      Community · {selectedCustom.category} · {selectedCustom.minPlayers}–
                      {selectedCustom.maxPlayers} players ·{' '}
                      {selectedCustom.roundsToWin && selectedCustom.roundsToWin > 1
                        ? `${selectedCustom.roundsToWin} Rounds Podium`
                        : '1 Round'}{' '}
                      · {selectedCustom.hasPoints ? '5/3/1 pts + 1 Win' : '1 Win'}
                    </div>
                    <h1 className="mt-1.5 font-display text-3xl font-extrabold text-white">
                      {selectedCustom.name}
                    </h1>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#b5a9c2]">
                      {selectedCustom.description ||
                        'Custom gamemode built in DompicPARTY Sandbox.'}
                    </p>
                  </div>
                </div>

                <div className="mt-7 border-t border-white/10 pt-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#a99fb3]">
                    Created by <span className="font-bold text-white">{selectedCustom.createdBy}</span> ·{' '}
                    Built with{' '}
                    <span className="font-semibold text-[#ff9acb]">
                      {selectedCustom.editorMode === 'blocks'
                        ? `Block Codes (${selectedCustom.sections.length} section${
                            selectedCustom.sections.length === 1 ? '' : 's'
                          })`
                        : 'JavaScript Code Creator'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenSandbox(selectedCustom)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-bold text-white hover:bg-white/[0.1] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#a77aff]" />
                    Edit in Sandbox
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                  <GameCover
                    src={selectedBuiltIn.coverImage}
                    alt={`${selectedBuiltIn.name} cover`}
                    className="h-28 w-28 shrink-0 rounded-2xl border border-white/12"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#ff9acb]">
                      DompicORIGINALS · {selectedBuiltIn.category} · {selectedBuiltIn.minPlayers}–
                      {selectedBuiltIn.maxPlayers} players · {selectedBuiltIn.scoringSummary}
                    </div>
                    <h1 className="mt-1.5 font-display text-3xl font-extrabold text-white">
                      {selectedBuiltIn.name}
                    </h1>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#b5a9c2]">
                      {selectedBuiltIn.description}
                    </p>
                  </div>
                </div>

                <div className="mt-7 border-t border-white/10 pt-5">
                  <h3 className="text-xs font-bold tracking-wide text-[#e2d8eb]">How to play</h3>
                  <ul className="mt-2.5 space-y-2 text-sm text-[#a99fb3]">
                    {selectedBuiltIn.rules.map((rule, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <span className="font-mono text-xs font-bold text-[#ff9acb] tabular-nums">
                          0{i + 1}.
                        </span>
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {selectedBuiltIn.id === 'dompic-rank' && (
                  <div className="mt-6 rounded-2xl border border-[#fbbf24]/30 bg-[#140f1e] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#fbbf24]">
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        DompicRANK Settings
                      </div>
                      <span className="text-[11px] text-[#a99fb3]">
                        {isHost
                          ? 'Configure before starting the match'
                          : 'Controlled by the lobby host'}
                      </span>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {/* Toggle 1: Player Choices */}
                      <button
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          updateRankSettings({ playerChoices: !rankSettings.playerChoices })
                        }
                        className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                          rankSettings.playerChoices
                            ? 'border-[#fbbf24]/60 bg-[#fbbf24]/12'
                            : 'border-white/10 bg-[#1b1525]'
                        } ${isHost ? 'hover:border-[#fbbf24]/60 cursor-pointer' : 'cursor-default'}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                            {rankSettings.playerChoices ? (
                              <ListOrdered className="h-3.5 w-3.5 text-[#fbbf24]" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5 text-[#a77aff]" />
                            )}
                            Player Choices
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-[#a99fb3]">
                            {rankSettings.playerChoices
                              ? 'ON: Every player submits 6 custom words to rank.'
                              : 'OFF: 6 themed words chosen by AI (countries, dogs, cats, cities…).'}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-extrabold ${
                            rankSettings.playerChoices
                              ? 'bg-[#fbbf24] text-[#24130a]'
                              : 'bg-white/10 text-[#cfc2db]'
                          }`}
                        >
                          {rankSettings.playerChoices ? 'ON' : 'OFF'}
                        </span>
                      </button>

                      {/* Toggle 2: Blind Rank */}
                      <button
                        type="button"
                        disabled={!isHost}
                        onClick={() => updateRankSettings({ blindRank: !rankSettings.blindRank })}
                        className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                          rankSettings.blindRank
                            ? 'border-[#ff65ad]/60 bg-[#ff65ad]/12'
                            : 'border-white/10 bg-[#1b1525]'
                        } ${isHost ? 'hover:border-[#ff65ad]/60 cursor-pointer' : 'cursor-default'}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                            <EyeOff className="h-3.5 w-3.5 text-[#ff9acb]" />
                            Blind Rank Mode
                          </div>
                          <p className="mt-1 text-[11px] leading-snug text-[#a99fb3]">
                            {rankSettings.blindRank
                              ? 'ON: Reveal 1 mystery word at a time and lock #1–#6 immediately.'
                              : 'OFF: See all 6 words together before locking #1–#6.'}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-extrabold ${
                            rankSettings.blindRank
                              ? 'bg-[#ff65ad] text-[#28101d]'
                              : 'bg-white/10 text-[#cfc2db]'
                          }`}
                        >
                          {rankSettings.blindRank ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>

                    {!rankSettings.playerChoices && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          updateRankSettings({ themeHint: themeHintDraft });
                        }}
                        className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3"
                      >
                        <input
                          type="text"
                          disabled={!isHost}
                          maxLength={60}
                          value={themeHintDraft}
                          onChange={(e) => setThemeHintDraft(e.target.value)}
                          onBlur={() => {
                            if (
                              isHost &&
                              themeHintDraft.trim() !== (rankSettings.themeHint || '').trim()
                            ) {
                              updateRankSettings({ themeHint: themeHintDraft });
                            }
                          }}
                          placeholder="Optional AI theme topic (e.g. Countries, Dogs, Cities — or leave blank for random)…"
                          className="min-w-[200px] flex-1 rounded-lg border border-white/12 bg-[#100d18] px-3 py-1.5 text-xs text-white placeholder:text-[#7c7189] focus:border-[#fbbf24] focus:outline-none disabled:opacity-70"
                        />
                        {isHost && (
                          <button
                            type="submit"
                            className="rounded-lg border border-[#fbbf24]/40 bg-[#fbbf24]/14 px-3 py-1.5 text-xs font-bold text-[#fbbf24] hover:bg-[#fbbf24]/24 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Apply Topic
                          </button>
                        )}
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}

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
                  {activeName} requires {activeMinPlayers} to {activeMaxPlayers} players (currently{' '}
                  {lobby.players.length}). Share the invite link or add a local slot above.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  {isHost ? (
                    <button
                      type="button"
                      disabled={!enoughPlayers}
                      onClick={() =>
                        selectedCustom
                          ? send({
                              type: 'game:start',
                              gameId: 'custom',
                              customGameId: selectedCustom.id,
                            })
                          : send({ type: 'game:start', gameId: selectedBuiltIn.id })
                      }
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] transition-transform duration-150 ease-settle hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Start {activeName}
                    </button>
                  ) : (
                    <div className="text-sm font-medium text-[#c5b9d1]">
                      Waiting for the host to launch {activeName}…
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowGamesModal(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-white/[0.09] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Gamepad2 className="h-4 w-4 text-[#ff9acb]" />
                    Games
                  </button>
                </div>

                {lobby.lastRoundSummary && (
                  <div className="text-xs text-[#a99fb3]">
                    Last round:{' '}
                    <span className="font-semibold text-white">
                      {lobby.lastRoundSummary.headline}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </section>
        </section>

        {/* Standings & Chat */}
        <LeaderboardPanel
          players={lobby.players}
          roundHistory={lobby.roundHistory}
          chat={lobby.chat}
          viewerName={myPrimaryPlayer?.name || 'Player'}
          isHost={isHost}
          send={send}
        />
      </div>

      <LobbyGamesModal
        open={showGamesModal}
        isHost={isHost}
        selectedGameId={lobby.selectedGameId}
        selectedCustomGameId={selectedCustom?.id}
        communityGames={allCommunityGames}
        onClose={() => setShowGamesModal(false)}
        onSelectOriginal={(gameId) =>
          send({ type: 'lobby:select_game', gameId: gameId as GameId })
        }
        onSelectCommunity={handleSelectCommunityGame}
        onOpenSandbox={() => onOpenSandbox()}
      />
    </main>
  );
}
