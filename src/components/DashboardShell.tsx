import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  Code2,
  Compass,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import type { AvatarState, StudioConfig } from '../types/interview';
import type { AuthUser } from '../context/AuthContext';
import { getInitials } from '../utils/authValidation';
import { InterviewerAvatar } from './InterviewerAvatar';

export type ActiveTab = 'overview' | 'interview' | 'questions' | 'analytics';

interface DashboardShellProps {
  user: AuthUser;
  activeTab: ActiveTab;
  studioConfig: StudioConfig;
  liveAvatarState: AvatarState;
  liveStatusNote: string;
  onNavigate: (tab: ActiveTab) => void;
  onQuickStart: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  breadcrumb: string;
  icon: typeof Compass;
}> = [
  { id: 'overview', label: 'Command Center', breadcrumb: 'Command Center', icon: Compass },
  { id: 'interview', label: 'Interview Studio', breadcrumb: 'Mock Interview Studio', icon: Code2 },
  { id: 'questions', label: 'Question Bank', breadcrumb: 'Question Bank', icon: BookOpen },
  { id: 'analytics', label: 'Analytics', breadcrumb: 'Performance Analytics', icon: BarChart3 },
];

export function DashboardShell({
  user,
  activeTab,
  studioConfig,
  liveAvatarState,
  liveStatusNote,
  onNavigate,
  onQuickStart,
  onSignOut,
  children,
}: DashboardShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activeMeta = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const providerLabel = user.authProvider === 'google' ? 'Google OAuth' : 'Local Account';

  const handleSelect = (tab: ActiveTab) => {
    onNavigate(tab);
    setMobileNavOpen(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="flex min-h-screen bg-[#F3F6FA] text-slate-950"
    >
      {/* Desktop Obsidian Architectural Sidebar Rail */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-800 bg-[#080F1E] px-4 py-5 text-slate-200 lg:flex lg:sticky lg:top-0 lg:h-screen">
        <div className="space-y-6">
          {/* Brand Wordmark */}
          <div className="flex items-center justify-between px-2">
            <button
              type="button"
              onClick={() => handleSelect('overview')}
              className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
            >
              PrepPilot AI
            </button>
          </div>

          {/* Always-Live Compact Sidebar Interviewer Avatar */}
          <InterviewerAvatar
            variant="compact"
            state={liveAvatarState}
            name={studioConfig.interviewerName}
            title={studioConfig.interviewerTitle}
            speechText={liveStatusNote}
          />

          {/* Primary Navigation with Smooth Spring Active Indicator */}
          <nav aria-label="Primary navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 ${
                    isActive ? 'text-white' : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebarActiveIndicator"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="absolute inset-0 rounded-lg border border-blue-500/35 bg-blue-600/20"
                    />
                  )}
                  <Icon
                    aria-hidden="true"
                    className={`relative z-10 h-4 w-4 shrink-0 ${
                      isActive ? 'text-blue-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Authenticated User Footer */}
        <div className="border-t border-slate-800 pt-4">
          <div className="flex items-center gap-3 px-1">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="h-9 w-9 shrink-0 rounded-lg border border-slate-700 object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 font-mono text-xs font-semibold text-blue-300">
                {getInitials(user.displayName)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{user.displayName}</p>
              <p className="truncate text-[11px] text-slate-400">{providerLabel}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="mt-3 flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Contextual Top Bar (Desktop Breadcrumb + Action, Mobile Drawer Trigger) */}
        <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen((prev) => !prev)}
                aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileNavOpen}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden hover:bg-slate-50"
              >
                {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>

              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="font-display font-bold text-slate-950 lg:hidden whitespace-nowrap">
                  PrepPilot AI
                </span>
                <span className="hidden text-slate-400 lg:inline whitespace-nowrap">
                  PrepPilot AI
                </span>
                <span className="hidden text-slate-300 lg:inline" aria-hidden="true">
                  /
                </span>
                <span className="hidden font-semibold text-slate-900 lg:inline truncate">
                  {activeMeta.breadcrumb}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden text-xs text-slate-500 xl:inline whitespace-nowrap">
                {studioConfig.strictness} · {studioConfig.thinkingDepth}
              </span>

              {activeTab !== 'interview' && (
                <button
                  type="button"
                  onClick={onQuickStart}
                  className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  Open Studio
                </button>
              )}
            </div>
          </div>

          {/* Mobile Drawer */}
          <AnimatePresence>
            {mobileNavOpen && (
              <motion.nav
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                aria-label="Mobile navigation"
                className="overflow-hidden border-t border-slate-200 bg-[#080F1E] px-4 py-3 text-slate-200 lg:hidden"
              >
                <div className="space-y-1">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium ${
                          isActive
                            ? 'bg-blue-600/20 text-white'
                            : 'text-slate-300 hover:bg-slate-800/70'
                        }`}
                      >
                        <Icon className="h-4 w-4 text-blue-400" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">{user.displayName}</p>
                    <p className="truncate text-[11px] text-slate-400">{providerLabel}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-700 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </header>

        {/* Smooth View Transition Viewport */}
        <main className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </motion.div>
  );
}
