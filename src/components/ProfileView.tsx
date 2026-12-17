import { useEffect, useState } from 'react';
import {
  Blocks,
  Check,
  Code2,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import type { CustomGameDefinition } from '../shared/customGameTypes';

interface ProfileViewProps {
  onOpenSandbox: (editGame?: CustomGameDefinition | null) => void;
}

export function ProfileView({ onOpenSandbox }: ProfileViewProps) {
  const {
    authReady,
    user,
    profile,
    myGames,
    authError,
    busy,
    clearAuthError,
    signInWithGoogle,
    signOutAccount,
    updateProfileDetails,
    deleteCommunityGame,
  } = useAuth();

  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [bioDraft, setBioDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayNameDraft(profile.displayName || '');
      setBioDraft(profile.bio || '');
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayNameDraft.trim()) return;
    await updateProfileDetails({
      displayName: displayNameDraft,
      bio: bioDraft,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  if (!authReady) {
    return (
      <main className="mx-auto flex min-h-[60dvh] w-full max-w-[920px] items-center justify-center px-5 py-12">
        <div className="text-sm text-[#a99fb3]">Loading account…</div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto flex min-h-[75dvh] w-full max-w-[680px] items-center justify-center px-5 py-12">
        <section className="w-full rounded-2xl border border-white/12 bg-[#1b1525]/95 p-7 sm:p-9 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#ff65ad]/35 bg-[#ff65ad]/15 text-[#ff9acb]">
            <User className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-white">
            Your DompicPARTY Account
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#b5a9c2]">
            Sign in with Google to unlock the Gamemode Sandbox, publish your own Block Code & JavaScript games to the Community browser, and sync your creator profile.
          </p>

          {authError && (
            <div className="mt-4 rounded-xl border border-[#ff65ad]/35 bg-[#ff65ad]/12 px-4 py-2.5 text-xs text-[#ffd2e7]">
              {authError}
              <button
                type="button"
                onClick={clearAuthError}
                className="ml-2 underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => void signInWithGoogle()}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-6 py-3 text-sm font-extrabold text-[#28101d] transition-transform duration-150 ease-settle hover:-translate-y-0.5 disabled:opacity-50 cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            {busy ? 'Signing in…' : 'Sign In with Google'}
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[980px] px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div className="flex items-center gap-4">
          {profile?.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-2xl border border-white/15 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff65ad] to-[#a77aff] font-display text-2xl font-extrabold text-[#160e1f]">
              {(profile?.displayName || user.displayName || 'P').charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
              {profile?.displayName || user.displayName || 'Creator'}
            </h1>
            <p className="mt-0.5 text-xs text-[#a99fb3]">{user.email}</p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void signOutAccount()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-bold text-[#ffc0d9] hover:bg-white/[0.09] cursor-pointer whitespace-nowrap shrink-0"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      {/* Stats + Edit Profile */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <section className="rounded-2xl border border-white/10 bg-[#1b1525]/92 p-5">
          <h2 className="font-display text-base font-bold text-white">Account Stats</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/8 bg-[#120e1b] p-3.5">
              <div className="text-[11px] text-[#9b8fa8]">Published Games</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#ff9acb] tabular-nums">
                {myGames.length}
              </div>
            </div>
            <div className="rounded-xl border border-white/8 bg-[#120e1b] p-3.5">
              <div className="text-[11px] text-[#9b8fa8]">Total Created</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#c5a8ff] tabular-nums">
                {profile?.gamesCreated ?? myGames.length}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenSandbox(null)}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#a77aff] to-[#ff65ad] px-4 py-2.5 text-xs font-extrabold text-[#160e1f] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Create New in Sandbox
          </button>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#1b1525]/92 p-5">
          <h2 className="font-display text-base font-bold text-white">Creator Profile</h2>
          <form onSubmit={(e) => void handleSaveProfile(e)} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#cfc2db]">
                Display Name
              </label>
              <input
                type="text"
                maxLength={48}
                required
                value={displayNameDraft}
                onChange={(e) => setDisplayNameDraft(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#100d18] px-3.5 py-2.5 text-sm text-white focus:border-[#ff65ad] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#cfc2db]">
                Creator Bio
              </label>
              <textarea
                rows={2}
                maxLength={200}
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                placeholder="Tell players what kind of party modes you build…"
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#100d18] px-3.5 py-2 text-xs text-white placeholder:text-[#7c7189] focus:border-[#ff65ad] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={busy || !displayNameDraft.trim()}
                className="rounded-xl bg-[#ff65ad] px-4 py-2 text-xs font-extrabold text-[#28101d] hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                Save Profile
              </button>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#34d399]">
                  <Check className="h-3.5 w-3.5" />
                  Saved
                </span>
              )}
            </div>
          </form>
        </section>
      </div>

      {/* My Community Gamemodes */}
      <section className="mt-8 rounded-2xl border border-white/10 bg-[#1b1525]/92 p-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              My Community Gamemodes
            </h2>
            <p className="text-xs text-[#9b8fa8]">
              Edit or manage custom modes you published to DompicPARTY
            </p>
          </div>
          <span className="font-mono text-xs text-[#c5a8ff] tabular-nums">
            {myGames.length} published
          </span>
        </div>

        {myGames.length === 0 ? (
          <div className="mt-4 rounded-xl border border-white/8 bg-[#120e1b] px-5 py-10 text-center">
            <p className="text-sm font-semibold text-white">No saved Sandbox games yet</p>
            <p className="mt-1 text-xs text-[#a99fb3]">
              Open the Sandbox and hit “Publish to Lobbies” to store your creations here.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {myGames.map((cg) => (
              <div
                key={cg.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#140f1e] p-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#a77aff]/35 bg-[#a77aff]/15 text-[#dfd0ff]">
                    {cg.editorMode === 'blocks' ? (
                      <Blocks className="h-5 w-5" />
                    ) : (
                      <Code2 className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-white">{cg.name}</div>
                    <div className="truncate text-[11px] text-[#9b8fa8]">
                      {cg.category} · {cg.editorMode === 'blocks' ? 'Block Codes' : 'JavaScript'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenSandbox(cg)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.1] cursor-pointer"
                  >
                    <Pencil className="h-3 w-3 text-[#a77aff]" />
                    Edit
                  </button>
                  {confirmDeleteId === cg.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        void deleteCommunityGame(cg.id);
                        setConfirmDeleteId(null);
                      }}
                      className="rounded-lg bg-red-500/85 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Confirm
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(cg.id)}
                      aria-label={`Delete ${cg.name}`}
                      className="rounded-lg border border-white/10 p-1.5 text-[#a99fb3] hover:border-red-400/40 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
