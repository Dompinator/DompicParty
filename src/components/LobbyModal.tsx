import { useEffect, useRef, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { lookupFirestoreRoomMeta } from '../shared/firestoreLobbyEngine';
import type { PublicRoomSummary } from '../shared/types';

const PLAYER_NAME_KEY = 'dompic-party-player-name';

interface LobbyModalProps {
  mode: 'create' | 'join' | null;
  selectedRoom: PublicRoomSummary | null;
  initialRoomCode?: string;
  staticMode?: boolean;
  defaultPlayerName?: string;
  preselectedGameLabel?: string | null;
  error: string | null;
  onClose: () => void;
  onCreate: (opts: {
    playerName: string;
    roomName: string;
    isPublic: boolean;
    password: string;
    playAlone: boolean;
  }) => void;
  onJoin: (opts: { playerName: string; code: string; password: string }) => void;
}

export function LobbyModal({
  mode,
  selectedRoom,
  initialRoomCode = '',
  staticMode = false,
  defaultPlayerName = '',
  preselectedGameLabel = null,
  error,
  onClose,
  onCreate,
  onJoin,
}: LobbyModalProps) {
  const [name, setName] = useState(() => {
    try {
      return window.localStorage.getItem(PLAYER_NAME_KEY) || defaultPlayerName;
    } catch {
      return defaultPlayerName;
    }
  });
  const [roomName, setRoomName] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState(initialRoomCode);
  const [codeHasPassword, setCodeHasPassword] = useState(false);
  const [playAlone, setPlayAlone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLocalError(null);
    setSubmitting(false);
    setPassword('');
    if (mode) {
      setName((prev) => {
        if (prev.trim()) return prev;
        try {
          return window.localStorage.getItem(PLAYER_NAME_KEY) || defaultPlayerName || '';
        } catch {
          return defaultPlayerName || '';
        }
      });
    }
    if (selectedRoom) {
      setCode(selectedRoom.code);
      setCodeHasPassword(selectedRoom.hasPassword);
    } else if (initialRoomCode) {
      setCode(initialRoomCode);
    }
    if (mode) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
  }, [mode, selectedRoom, initialRoomCode, defaultPlayerName]);

  useEffect(() => {
    if (error) {
      setSubmitting(false);
    }
  }, [error]);

  useEffect(() => {
    if (mode !== 'join' || selectedRoom) return;
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) {
      setCodeHasPassword(false);
      return;
    }
    let cancelled = false;
    if (staticMode) {
      lookupFirestoreRoomMeta(clean)
        .then((data) => {
          if (!cancelled) {
            setCodeHasPassword(Boolean(data.exists && data.hasPassword));
          }
        })
        .catch(() => {
          // ignore lookup failure
        });
    } else {
      fetch(`/api/lobbies/${encodeURIComponent(clean)}`)
        .then((r) => r.json())
        .then((data: { exists?: boolean; hasPassword?: boolean }) => {
          if (!cancelled) {
            setCodeHasPassword(Boolean(data.exists && data.hasPassword));
          }
        })
        .catch(() => {
          // ignore network lookup error
        });
    }
    return () => {
      cancelled = true;
    };
  }, [mode, selectedRoom, code, staticMode]);

  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onClose]);

  if (!mode) return null;

  const isCreate = mode === 'create';
  const showPasswordJoin = Boolean(selectedRoom?.hasPassword || codeHasPassword || error?.toLowerCase().includes('password'));
  const displayError = localError || error;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().slice(0, 18);
    if (!cleanName) {
      setLocalError('Enter your player name first.');
      return;
    }
    try {
      window.localStorage.setItem(PLAYER_NAME_KEY, cleanName);
    } catch {
      // ignore storage errors
    }
    if (isCreate) {
      if (usePassword && !password.trim()) {
        setLocalError('Enter a lobby password or turn off password protection.');
        return;
      }
      setLocalError(null);
      setSubmitting(true);
      onCreate({
        playerName: cleanName,
        roomName: roomName.trim().slice(0, 28),
        isPublic,
        password: usePassword ? password.trim().slice(0, 24) : '',
        playAlone,
      });
    } else {
      const cleanCode = (selectedRoom?.code || code).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleanCode.length < 4) {
        setLocalError('Enter a valid room code.');
        return;
      }
      setLocalError(null);
      setSubmitting(true);
      onJoin({
        playerName: cleanName,
        code: cleanCode,
        password: password.trim(),
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-5 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lobby-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[440px] rounded-2xl border border-white/12 bg-[#1b1525] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="lobby-modal-title" className="font-display text-xl font-bold text-white">
            {isCreate
              ? 'Host a Lobby'
              : selectedRoom
              ? `Join ${selectedRoom.name}`
              : 'Join a Lobby'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#c7bbd2] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1.5 text-sm text-[#a99fb3]">
          {isCreate
            ? preselectedGameLabel
              ? `Starting with ${preselectedGameLabel} selected.`
              : 'Configure your room visibility, optional password, and player name.'
            : selectedRoom
            ? `Hosted by ${selectedRoom.hostName} · ${selectedRoom.playerCount}/${selectedRoom.maxPlayers} players`
            : 'Enter your name and the room code.'}
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="player-name-input" className="block text-xs font-bold text-[#e2d8eb]">
              Your player name
            </label>
            <input
              ref={inputRef}
              id="player-name-input"
              type="text"
              maxLength={18}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Dompic"
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#100d18] px-4 py-3 text-sm text-white placeholder:text-[#746982] focus:border-[#ff65ad] focus:outline-none"
            />
          </div>

          {isCreate ? (
            <>
              <div>
                <label htmlFor="room-name-input" className="block text-xs font-bold text-[#e2d8eb]">
                  Lobby name (optional)
                </label>
                <input
                  id="room-name-input"
                  type="text"
                  maxLength={28}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="e.g. Friday Party Room"
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#100d18] px-4 py-3 text-sm text-white placeholder:text-[#746982] focus:border-[#ff65ad] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsPublic(true)}
                  className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                    isPublic
                      ? 'border-[#ff65ad]/60 bg-[#ff65ad]/12 text-white'
                      : 'border-white/10 bg-white/[0.03] text-[#a99fb3]'
                  }`}
                >
                  <div className="font-bold">Public Room</div>
                  <div className="mt-0.5 text-[11px] opacity-80">Listed in Discover</div>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPublic(false)}
                  className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                    !isPublic
                      ? 'border-[#ff65ad]/60 bg-[#ff65ad]/12 text-white'
                      : 'border-white/10 bg-white/[0.03] text-[#a99fb3]'
                  }`}
                >
                  <div className="font-bold">Private Room</div>
                  <div className="mt-0.5 text-[11px] opacity-80">Invite code only</div>
                </button>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs font-bold text-white">
                    <Lock className="h-3.5 w-3.5 text-[#ff9acb]" />
                    Turn on lobby password
                  </span>
                  <input
                    type="checkbox"
                    checked={usePassword}
                    onChange={(e) => setUsePassword(e.target.checked)}
                    className="h-4 w-4 accent-[#ff65ad]"
                  />
                </label>
                {usePassword && (
                  <input
                    type="password"
                    maxLength={24}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter room password..."
                    className="mt-3 w-full rounded-lg border border-white/15 bg-[#100d18] px-3 py-2 text-xs text-white placeholder:text-[#746982] focus:border-[#ff65ad] focus:outline-none"
                  />
                )}
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:bg-white/[0.05]">
                <input
                  type="checkbox"
                  checked={playAlone}
                  onChange={(e) => setPlayAlone(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#ff65ad]"
                />
                <span className="text-xs leading-relaxed text-[#b9aec4]">
                  <strong className="block text-xs font-semibold text-white">
                    Add local pass-and-play slot
                  </strong>
                  Creates a second local player on your device for couch play.
                </span>
              </label>
            </>
          ) : (
            <>
              {!selectedRoom && (
                <div>
                  <label htmlFor="room-code-input" className="block text-xs font-bold text-[#e2d8eb]">
                    Room code
                  </label>
                  <input
                    id="room-code-input"
                    type="text"
                    maxLength={8}
                    value={code}
                    onChange={(e) =>
                      setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                    }
                    placeholder="e.g. K7M9P2"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#100d18] px-4 py-3 font-mono text-sm tracking-widest text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-[#746982] focus:border-[#ff65ad] focus:outline-none"
                  />
                </div>
              )}

              {showPasswordJoin && (
                <div>
                  <label htmlFor="join-password-input" className="flex items-center gap-1.5 text-xs font-bold text-[#e2d8eb]">
                    <Lock className="h-3.5 w-3.5 text-[#ff9acb]" />
                    Lobby password
                  </label>
                  <input
                    id="join-password-input"
                    type="password"
                    maxLength={24}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter lobby password"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#100d18] px-4 py-3 text-sm text-white placeholder:text-[#746982] focus:border-[#ff65ad] focus:outline-none"
                  />
                </div>
              )}
            </>
          )}

          {displayError && (
            <div
              role="status"
              className="rounded-xl border border-[#ff65ad]/30 bg-[#ff65ad]/10 px-3.5 py-2.5 text-xs text-[#ffd2e7]"
            >
              {displayError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-5 py-3 text-sm font-extrabold text-[#28101d] transition-transform duration-150 ease-settle hover:-translate-y-0.5 disabled:opacity-55 cursor-pointer"
          >
            {submitting
              ? isCreate
                ? 'Creating Lobby…'
                : 'Joining Lobby…'
              : isCreate
              ? 'Host & Enter Lobby'
              : 'Join Lobby'}
          </button>
        </div>
      </form>
    </div>
  );
}
