import { Blocks, Code2, Lock, LogIn } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function SandboxGate() {
  const { signInWithGoogle, busy, authError, clearAuthError } = useAuth();

  return (
    <main className="mx-auto flex min-h-[78dvh] w-full max-w-[720px] items-center justify-center px-5 py-12">
      <section className="w-full rounded-2xl border border-[#a77aff]/35 bg-[#1b1525]/95 p-7 sm:p-10 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#ffd184]/40 bg-[#ffd184]/12 text-[#ffd184]">
          <Lock className="h-7 w-7" />
        </div>

        <h1 className="mt-4 font-display text-3xl font-extrabold text-white">
          Sign in to enter the Sandbox
        </h1>
        <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-[#b5a9c2]">
          To build custom games and publish them to the <span className="font-semibold text-white">Community</span> catalog, you need to be signed in with a DompicPARTY account.
        </p>

        <div className="mx-auto mt-6 grid max-w-md gap-3 sm:grid-cols-2 text-left">
          <div className="rounded-xl border border-white/10 bg-[#120e1b] p-3.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#fbbf24]">
              <Blocks className="h-4 w-4" />
              No-Code Sandbox
            </div>
            <p className="mt-1 text-[11px] text-[#9b8fa8]">
              Scratch-style Block Codes, multi-section flows, loops, timers, and sound FX.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#120e1b] p-3.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#a77aff]">
              <Code2 className="h-4 w-4" />
              Code Creator
            </div>
            <p className="mt-1 text-[11px] text-[#9b8fa8]">
              Switch anytime in top-right Settings to script full JavaScript gamemodes.
            </p>
          </div>
        </div>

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
          {busy ? 'Signing in…' : 'Sign In with Google to Unlock Sandbox'}
        </button>
      </section>
    </main>
  );
}
