import { useMemo, useState } from 'react';
import { Blocks, Code2, Gamepad2, Pencil, RefreshCw, Search, Trophy } from 'lucide-react';
import type { CustomGameDefinition } from '../shared/customGameTypes';
import { GAME_CATALOG } from '../shared/games';
import type { GameCatalogEntry, GameId } from '../shared/types';
import { GameCover } from './GameCover';

interface GameBrowserViewProps {
  communityGames: CustomGameDefinition[];
  onRefreshCommunity: () => void;
  onHostGame: (gameId?: GameId, customGameId?: string, gameLabel?: string) => void;
  onOpenInSandbox: (game: CustomGameDefinition) => void;
}

export function GameBrowserView({
  communityGames,
  onRefreshCommunity,
  onHostGame,
  onOpenInSandbox,
}: GameBrowserViewProps) {
  const [queryText, setQueryText] = useState('');
  const [selectedOriginal, setSelectedOriginal] = useState<GameCatalogEntry | null>(null);

  const normalizedQuery = queryText.trim().toLowerCase();

  const filteredOriginals = useMemo(
    () =>
      GAME_CATALOG.filter(
        (g) =>
          !normalizedQuery ||
          g.name.toLowerCase().includes(normalizedQuery) ||
          g.category.toLowerCase().includes(normalizedQuery) ||
          g.description.toLowerCase().includes(normalizedQuery),
      ),
    [normalizedQuery],
  );

  const filteredCommunity = useMemo(
    () =>
      communityGames.filter(
        (g) =>
          !normalizedQuery ||
          g.name.toLowerCase().includes(normalizedQuery) ||
          g.category.toLowerCase().includes(normalizedQuery) ||
          g.createdBy.toLowerCase().includes(normalizedQuery) ||
          g.description.toLowerCase().includes(normalizedQuery),
      ),
    [communityGames, normalizedQuery],
  );

  return (
    <main className="mx-auto w-full max-w-[1120px] px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-[#e6b5d0]">
            <Gamepad2 className="h-3.5 w-3.5 text-[#ff65ad]" />
            Game Browser
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-white">
            Browse every gamemode
          </h1>
          <p className="mt-1.5 text-sm text-[#a99fb3]">
            Explore official <span className="font-semibold text-white">DompicORIGINALS</span> and player-made{' '}
            <span className="font-semibold text-[#c5a8ff]">Community</span> games from the Sandbox.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8c7f9b]" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search games or creators…"
              className="w-56 sm:w-64 rounded-xl border border-white/15 bg-[#161120] py-2 pl-9 pr-3 text-xs text-white placeholder:text-[#7c7189] focus:border-[#ff65ad] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onRefreshCommunity}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-[#e6dceb] hover:bg-white/[0.09] cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Section 1: DompicORIGINALS */}
      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-white">DompicORIGINALS</h2>
            <p className="text-xs text-[#9b8fa8]">Built-in party modes with 5-round podiums & Chess brackets</p>
          </div>
          <span className="font-mono text-xs font-bold text-[#ff9acb] tabular-nums">
            {filteredOriginals.length} games
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredOriginals.map((game) => {
            const expanded = selectedOriginal?.id === game.id;
            return (
              <div
                key={game.id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#1b1525]/92 p-4 transition-colors hover:border-white/20"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    <GameCover
                      src={game.coverImage}
                      alt={`${game.name} cover`}
                      className="h-16 w-16 shrink-0 rounded-xl border border-white/12"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-[#ff9acb]">
                        {game.category} · {game.minPlayers}–{game.maxPlayers}p
                      </div>
                      <h3 className="mt-0.5 font-display text-lg font-extrabold text-white">
                        {game.name}
                      </h3>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[#ffd184]">
                        <Trophy className="h-3 w-3 shrink-0" />
                        <span className="truncate">{game.scoringSummary}</span>
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#b5a9c2]">{game.description}</p>

                  {expanded && (
                    <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-xs text-[#cfc2db]">
                      {game.rules.map((rule, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#ff9acb] tabular-nums">
                            0{i + 1}.
                          </span>
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() => setSelectedOriginal(expanded ? null : game)}
                    className="rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.09] cursor-pointer"
                  >
                    {expanded ? 'Hide Rules' : 'View Rules'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onHostGame(game.id, undefined, game.name)}
                    className="rounded-lg bg-[#ff65ad]/18 px-3 py-1.5 text-xs font-bold text-[#ff9acb] hover:bg-[#ff65ad]/28 cursor-pointer"
                  >
                    Host Lobby
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 2: Community */}
      <section className="mt-10">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-white">Community</h2>
            <p className="text-xs text-[#9b8fa8]">
              Custom Scratch-Block & JavaScript gamemodes published by DompicPARTY creators
            </p>
          </div>
          <span className="font-mono text-xs font-bold text-[#c5a8ff] tabular-nums">
            {filteredCommunity.length} games
          </span>
        </div>

        {filteredCommunity.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-white/10 bg-[#171122] px-6 py-10 text-center">
            <p className="text-sm font-bold text-white">No Community games published yet</p>
            <p className="mt-1 text-xs text-[#a99fb3]">
              Sign in and open the Sandbox to publish the first Block Code or JavaScript gamemode!
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCommunity.map((cg) => (
              <div
                key={cg.id}
                className="flex flex-col justify-between rounded-2xl border border-[#a77aff]/25 bg-[#1b1525]/92 p-4"
              >
                <div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#a77aff]/35 bg-[#a77aff]/15 text-[#dfd0ff]">
                      {cg.editorMode === 'blocks' ? (
                        <Blocks className="h-6 w-6" />
                      ) : (
                        <Code2 className="h-6 w-6" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-[#c5a8ff]">
                        {cg.category} · {cg.minPlayers}–{cg.maxPlayers}p ·{' '}
                        {cg.roundsToWin && cg.roundsToWin > 1
                          ? `${cg.roundsToWin} Rounds`
                          : '1 Round'}
                      </div>
                      <h3 className="mt-0.5 truncate font-display text-lg font-extrabold text-white">
                        {cg.name}
                      </h3>
                      <div className="text-[11px] text-[#9b8fa8]">
                        by <span className="font-semibold text-[#e6dceb]">{cg.createdBy}</span> ·{' '}
                        {cg.editorMode === 'blocks' ? 'Block Codes' : 'JavaScript'}
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#b5a9c2]">
                    {cg.description || 'Custom gamemode built in DompicPARTY Sandbox.'}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() => onOpenInSandbox(cg)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.09] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#a77aff]" />
                    Inspect / Remix
                  </button>
                  <button
                    type="button"
                    onClick={() => onHostGame('custom', cg.id, cg.name)}
                    className="rounded-lg bg-[#a77aff]/20 px-3 py-1.5 text-xs font-bold text-[#dfd0ff] hover:bg-[#a77aff]/32 cursor-pointer"
                  >
                    Play in Lobby
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
