import { useState } from 'react';
import { Compass, Lock, Plus, RefreshCw, Users } from 'lucide-react';
import type { PublicRoomSummary } from '../shared/types';

interface HomeViewProps {
  publicRooms: PublicRoomSummary[];
  onOpenHost: () => void;
  onSelectPublicRoom: (room: PublicRoomSummary) => void;
  onOpenCodeJoin: (code?: string) => void;
  onRefreshRooms: () => void;
}

export function HomeView({
  publicRooms,
  onOpenHost,
  onSelectPublicRoom,
  onOpenCodeJoin,
  onRefreshRooms,
}: HomeViewProps) {
  const [showDiscover, setShowDiscover] = useState(false);
  const [codeInput, setCodeInput] = useState('');

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    onOpenCodeJoin(clean);
  };

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-72px)] max-w-[1100px] flex-col items-center justify-center px-6 py-12">
      <section className="w-full max-w-[680px] text-center">
        <p className="text-xs font-semibold tracking-widest uppercase text-[#e6b5d0]">
          Bring everyone together
        </p>
        <h1 className="mt-4 text-balance font-display text-5xl font-extrabold tracking-tight text-white sm:text-6xl">
          The party starts <span className="text-[#ff65ad]">here.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-[#a99fb3]">
          Host a lobby or discover open rooms to join friends. Every round winner earns 1 Win on the lobby leaderboard.
        </p>

        {/* Main Menu: Just Discover and HOST */}
        <div className="mx-auto mt-9 grid max-w-[460px] grid-cols-1 gap-3.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setShowDiscover(true);
              onRefreshRooms();
            }}
            aria-expanded={showDiscover}
            className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border px-6 py-3.5 text-sm font-bold transition-all duration-150 ease-settle hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer ${
              showDiscover
                ? 'border-[#ff65ad]/60 bg-[#2b203a] text-white'
                : 'border-white/15 bg-[#241c31] text-white hover:bg-[#312642]'
            }`}
          >
            <Compass className="h-4 w-4 text-[#ff9acb]" />
            Discover
          </button>

          <button
            type="button"
            onClick={onOpenHost}
            className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3.5 text-sm font-extrabold text-[#28101d] transition-transform duration-150 ease-settle hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            HOST
          </button>
        </div>
      </section>

      {/* Discover Public Rooms Panel */}
      {showDiscover && (
        <section
          aria-label="Discover public rooms"
          className="mt-10 w-full max-w-[780px] rounded-2xl border border-white/12 bg-[#1b1525]/95 p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Public Rooms</h2>
              <p className="mt-0.5 text-xs text-[#a99fb3]">
                Select any room below to enter your name and join, or enter a private room code.
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshRooms}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-[#e6dceb] hover:bg-white/[0.09] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>

          <form onSubmit={handleCodeSubmit} className="mt-4 flex flex-wrap gap-2.5">
            <input
              type="text"
              maxLength={8}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="Have a private room code? e.g. K7M9P2"
              className="flex-1 min-w-[210px] rounded-xl border border-white/15 bg-[#100d18] px-4 py-2.5 font-mono text-xs tracking-wider text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-[#7c7189] focus:border-[#ff65ad] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl border border-white/15 bg-[#2a2138] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#382c4a] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Join by Code
            </button>
          </form>

          <div className="mt-5 space-y-2.5">
            {publicRooms.length === 0 ? (
              <div className="rounded-xl border border-white/8 bg-[#120e1b] px-5 py-10 text-center">
                <p className="text-sm font-semibold text-white">No public rooms open right now</p>
                <p className="mt-1 text-xs text-[#a99fb3]">
                  Click HOST above to start a public lobby that friends can discover here.
                </p>
              </div>
            ) : (
              publicRooms.map((room) => (
                <button
                  key={room.code}
                  type="button"
                  onClick={() => onSelectPublicRoom(room)}
                  className="flex w-full items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#140f1e] px-4 py-3.5 text-left transition-colors hover:border-[#ff65ad]/45 hover:bg-[#211830] cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-display text-base font-bold text-white">
                        {room.name}
                      </span>
                      {room.hasPassword && (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[#ff9acb]" aria-label="Password protected" />
                      )}
                    </div>
                    <div className="mt-1 text-xs text-[#a99fb3]">
                      Host: {room.hostName} · Code:{' '}
                      <span className="font-mono text-[#d8cbe5]">{room.code}</span>
                      {room.activeGameName ? ` · Playing ${room.activeGameName}` : ' · In Lobby'}
                      {room.hasPassword ? ' · Password required' : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="flex items-center gap-1.5 font-mono text-xs text-[#d6c9e2] tabular-nums">
                      <Users className="h-3.5 w-3.5 text-[#a77aff]" />
                      {room.playerCount}/{room.maxPlayers}
                    </div>
                    <span className="rounded-lg bg-[#ff65ad]/15 px-3 py-1.5 text-xs font-bold text-[#ff9acb]">
                      Select
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>
      )}
    </main>
  );
}
