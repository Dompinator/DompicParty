import { useState } from 'react';
import { Compass, Lock, Plus, RefreshCw, Users } from 'lucide-react';
import type { PublicRoomSummary } from '../shared/types';

interface DiscoverViewProps {
  publicRooms: PublicRoomSummary[];
  staticMode: boolean;
  connected: boolean;
  onOpenHost: () => void;
  onSelectPublicRoom: (room: PublicRoomSummary) => void;
  onOpenCodeJoin: (code?: string) => void;
  onRefreshRooms: () => void;
}

export function DiscoverView({
  publicRooms,
  staticMode,
  connected,
  onOpenHost,
  onSelectPublicRoom,
  onOpenCodeJoin,
  onRefreshRooms,
}: DiscoverViewProps) {
  const [codeInput, setCodeInput] = useState('');

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    onOpenCodeJoin(clean);
  };

  return (
    <main className="mx-auto w-full max-w-[1040px] px-5 py-8 sm:px-8">
      <section className="flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-7">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-[#e6b5d0]">
            <Compass className="h-3.5 w-3.5 text-[#ff65ad]" />
            Discover Lobbies
          </div>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Join a live party or <span className="text-[#ff65ad]">host your own.</span>
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#a99fb3]">
            Pick any public room below to enter your name and join, use a private invite code, or host a brand-new lobby with optional password lock.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenHost}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] transition-transform duration-150 ease-settle hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          HOST
        </button>
      </section>

      {(staticMode || !connected) && (
        <div className="mt-5 rounded-xl border border-[#ffd184]/35 bg-[#ffd184]/10 px-4 py-3 text-xs leading-relaxed text-[#ffe4b5]">
          {staticMode
            ? 'You are viewing the static GitHub Pages edition. Account Sign-In, Profile, Game Browser, and full Sandbox authoring + playtesting work right here—while live multiplayer WebSocket rooms require running the Node server.'
            : 'Connecting to live multiplayer lobby server…'}
        </div>
      )}

      {/* Join by Code & Public Rooms */}
      <section aria-label="Public rooms" className="mt-6 rounded-2xl border border-white/12 bg-[#1b1525]/92 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Public Rooms</h2>
            <p className="mt-0.5 text-xs text-[#a99fb3]">
              Open multiplayer lobbies waiting for players right now.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshRooms}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-[#e6dceb] hover:bg-white/[0.09] cursor-pointer whitespace-nowrap shrink-0"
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
            <div className="rounded-xl border border-white/8 bg-[#120e1b] px-5 py-12 text-center">
              <p className="text-sm font-semibold text-white">No public rooms open right now</p>
              <p className="mt-1 text-xs text-[#a99fb3]">
                Click HOST above to create a room, or browse DompicORIGINALS & Community games in the Game Browser.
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
    </main>
  );
}
