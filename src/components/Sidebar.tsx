import {
  Blocks,
  Compass,
  Gamepad2,
  Lock,
  Menu,
  User,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';

export type MainMenuTab = 'discover' | 'sandbox' | 'browser' | 'profile';

interface SidebarProps {
  activeTab: MainMenuTab;
  onSelectTab: (tab: MainMenuTab) => void;
}

const NAV_ITEMS: Array<{
  id: MainMenuTab;
  label: string;
  subtitle: string;
  icon: typeof Compass;
}> = [
  {
    id: 'discover',
    label: 'Discover',
    subtitle: 'Public rooms & Host',
    icon: Compass,
  },
  {
    id: 'sandbox',
    label: 'Sandbox',
    subtitle: 'Blocks & Code studio',
    icon: Blocks,
  },
  {
    id: 'browser',
    label: 'Game Browser',
    subtitle: 'Originals & Community',
    icon: Gamepad2,
  },
  {
    id: 'profile',
    label: 'Profile',
    subtitle: 'Account & saved games',
    icon: User,
  },
];

export function Sidebar({ activeTab, onSelectTab }: SidebarProps) {
  const { user, profile, authReady } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (tab: MainMenuTab) => {
    onSelectTab(tab);
    setMobileOpen(false);
  };

  const renderNavContent = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <button
          type="button"
          onClick={() => handleSelect('discover')}
          className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left cursor-pointer"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff65ad] to-[#a77aff] font-display text-sm font-black text-[#180c1c]">
            DP
          </div>
          <div className="min-w-0">
            <div className="font-display text-lg font-extrabold tracking-tight text-white">
              DOMPIC <span className="text-[#ff65ad]">PARTY</span>
            </div>
            <div className="text-[11px] text-[#9b8fa8]">Party Lobby & Studio</div>
          </div>
        </button>

        <nav aria-label="Main navigation" className="mt-6 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const locked = item.id === 'sandbox' && authReady && !user;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-150 cursor-pointer ${
                  active
                    ? 'border-[#ff65ad]/55 bg-[#ff65ad]/14 text-white'
                    : 'border-transparent bg-white/[0.02] text-[#cfc2db] hover:border-white/10 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-[#ff9acb]' : 'text-[#9b8fa8]'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-sm font-bold">
                    <span className="truncate">{item.label}</span>
                    {locked && (
                      <Lock
                        className="h-3.5 w-3.5 shrink-0 text-[#ffd184]"
                        aria-label="Sign in required"
                      />
                    )}
                  </div>
                  <div className="truncate text-[11px] text-[#9b8fa8]">{item.subtitle}</div>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Account Footer */}
      <div className="border-t border-white/10 pt-4">
        <button
          type="button"
          onClick={() => handleSelect('profile')}
          className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-[#140f1e] p-3 text-left transition-colors hover:border-[#ff65ad]/45 hover:bg-[#1e162c] cursor-pointer"
        >
          {user && profile?.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="h-9 w-9 shrink-0 rounded-full border border-white/15 object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8b5dc6] to-[#d65b9a] text-xs font-extrabold text-white">
              {user
                ? (profile?.displayName || user.displayName || 'P').charAt(0).toUpperCase()
                : '?'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold text-white">
              {user ? profile?.displayName || user.displayName || 'Player' : 'Not Signed In'}
            </div>
            <div className="truncate text-[11px] text-[#a99fb3]">
              {user ? 'View Profile & Games' : 'Sign in for Sandbox'}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="flex h-[64px] items-center justify-between border-b border-white/10 bg-[#100d18]/92 px-4 md:hidden sticky top-0 z-30 backdrop-blur-md">
        <button
          type="button"
          onClick={() => handleSelect('discover')}
          className="font-display text-lg font-extrabold tracking-tight text-white cursor-pointer"
        >
          DOMPIC <span className="text-[#ff65ad]">PARTY</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#1b1525] px-3 py-2 text-xs font-bold text-white cursor-pointer"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          Menu
        </button>
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[264px] border-r border-white/12 bg-[#140f1e]">
            {renderNavContent()}
          </aside>
        </div>
      )}

      {/* Desktop Persistent Sidebar */}
      <aside className="hidden md:flex md:w-[252px] md:shrink-0 md:flex-col border-r border-white/10 bg-[#140f1e]/95 sticky top-0 h-dvh">
        {renderNavContent()}
      </aside>
    </>
  );
}
