import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { partyAudio } from '../utils/audio';

interface HeaderProps {
  inLobby: boolean;
  roomCode?: string;
  onLogoClick: () => void;
  onLeaveLobby: () => void;
}

export function Header({
  inLobby,
  roomCode,
  onLogoClick,
  onLeaveLobby,
}: HeaderProps) {
  const [muted, setMuted] = useState(() => partyAudio.isMuted());

  useEffect(() => partyAudio.subscribeMute(setMuted), []);

  return (
    <header className="sticky top-0 z-30 h-[72px] border-b border-white/10 bg-[#100d18]/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onLogoClick();
          }}
          className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ff9acb]"
        >
          DOMPIC <span className="text-[#ff65ad]">PARTY</span>
        </a>

        {inLobby ? (
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#b5a9c2]">
            <span className="font-mono text-xs text-[#ffd2e7] whitespace-nowrap shrink-0">
              Room {roomCode}
            </span>
            <a
              href="#stage"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Stage
            </a>
            <a
              href="#leaderboard"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Leaderboard
            </a>
          </nav>
        ) : (
          <span className="hidden sm:inline text-xs font-medium text-[#9f93ac] whitespace-nowrap shrink-0">
            Dompic Entertainment
          </span>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => partyAudio.toggleMute()}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Unmute sound' : 'Mute sound'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              muted
                ? 'border-[#ff65ad]/40 bg-[#ff65ad]/15 text-[#ffc0d9]'
                : 'border-white/15 bg-white/[0.04] text-[#cfc2db] hover:text-white'
            }`}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound'}</span>
          </button>

          {inLobby && (
            <button
              type="button"
              onClick={onLeaveLobby}
              className="rounded-lg border border-white/15 bg-[#231b30] px-4 py-2 text-xs font-bold text-[#ffc0d9] transition-colors hover:bg-[#312542] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Leave Lobby
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
