import { Blocks, Check, Code2, Gamepad2, Plus, X } from 'lucide-react';
import type { CustomGameDefinition } from '../shared/customGameTypes';
import { GAME_CATALOG } from '../shared/games';
import type { GameId } from '../shared/types';
import { GameCover } from './GameCover';

interface LobbyGamesModalProps {
  open: boolean;
  isHost: boolean;
  selectedGameId: GameId;
  selectedCustomGameId?: string;
  communityGames: CustomGameDefinition[];
  onClose: () => void;
  onSelectOriginal: (gameId: Exclude<GameId, 'custom'>) => void;
  onSelectCommunity: (game: CustomGameDefinition) => void;
  onOpenSandbox: () => void;
}

export function LobbyGamesModal({
  open,
  isHost,
  selectedGameId,
  selectedCustomGameId,
  communityGames,
  onClose,
  onSelectOriginal,
  onSelectCommunity,
  onOpenSandbox,
}: LobbyGamesModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lobby Games Picker"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#1b1525] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="h-5 w-5 text-[#ff65ad]" />
            <div>
              <h2 className="font-display text-lg font-extrabold text-white">Games</h2>
              <p className="text-xs text-[#a99fb3]">
                {isHost
                  ? 'Select a gamemode from DompicORIGINALS or Community'
                  : 'Browse available games (Host chooses the next gamemode)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSandbox();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#a77aff]/40 bg-[#a77aff]/15 px-3.5 py-2 text-xs font-bold text-[#e3d4ff] hover:bg-[#a77aff]/25 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Create in Sandbox
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close games dialog"
              className="rounded-xl p-2 text-[#a99fb3] hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6 space-y-8">
          {/* Section 1: DompicORIGINALS */}
          <section>
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="font-display text-base font-extrabold tracking-tight text-white">
                DompicORIGINALS
              </h3>
              <span className="font-mono text-xs text-[#ff9acb] tabular-nums">
                {GAME_CATALOG.length} games
              </span>
            </div>

            <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {GAME_CATALOG.map((game) => {
                const selected = selectedGameId !== 'custom' && selectedGameId === game.id;
                return (
                  <button
                    key={game.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      onSelectOriginal(game.id as Exclude<GameId, 'custom'>);
                      onClose();
                    }}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                      selected
                        ? 'border-[#ff65ad] bg-[#ff65ad]/14'
                        : 'border-white/10 bg-[#140f1e] hover:border-white/25 hover:bg-[#20182f]'
                    } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
                  >
                    <GameCover
                      src={game.coverImage}
                      alt={`${game.name} cover`}
                      className="h-14 w-14 shrink-0 rounded-lg border border-white/10"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-sm font-extrabold text-white">
                          {game.name}
                        </span>
                        {selected && <Check className="h-4 w-4 shrink-0 text-[#ff9acb]" />}
                      </div>
                      <div className="mt-0.5 text-[11px] font-semibold text-[#ff9acb]">
                        {game.category} · {game.minPlayers}–{game.maxPlayers}p
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#a99fb3]">
                        {game.scoringSummary}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 2: Community */}
          <section>
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="font-display text-base font-extrabold tracking-tight text-white">
                Community
              </h3>
              <span className="font-mono text-xs text-[#c5a8ff] tabular-nums">
                {communityGames.length} games
              </span>
            </div>

            {communityGames.length === 0 ? (
              <div className="mt-3.5 rounded-xl border border-white/8 bg-[#140f1e] px-5 py-8 text-center">
                <p className="text-sm font-semibold text-white">No Community games yet</p>
                <p className="mt-1 text-xs text-[#9b8fa8]">
                  Build and publish a custom Block Code or JS gamemode in the Sandbox to see it here!
                </p>
              </div>
            ) : (
              <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {communityGames.map((cg) => {
                  const selected =
                    selectedGameId === 'custom' && selectedCustomGameId === cg.id;
                  return (
                    <button
                      key={cg.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => {
                        onSelectCommunity(cg);
                        onClose();
                      }}
                      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                        selected
                          ? 'border-[#a77aff] bg-[#a77aff]/16'
                          : 'border-white/10 bg-[#140f1e] hover:border-[#a77aff]/45 hover:bg-[#20182f]'
                      } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
                    >
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-[#a77aff]/35 bg-[#a77aff]/15 text-[#dfd0ff]">
                        {cg.editorMode === 'blocks' ? (
                          <Blocks className="h-6 w-6" />
                        ) : (
                          <Code2 className="h-6 w-6" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-display text-sm font-extrabold text-white">
                            {cg.name}
                          </span>
                          {selected && <Check className="h-4 w-4 shrink-0 text-[#c5a8ff]" />}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-[#c5a8ff]">
                          {cg.category} · {cg.minPlayers}–{cg.maxPlayers}p
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#a99fb3]">
                          by {cg.createdBy} ·{' '}
                          {cg.roundsToWin && cg.roundsToWin > 1
                            ? `${cg.roundsToWin} Rounds`
                            : '1 Round'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
