import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  Code2,
  Compass,
  KeyRound,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  X,
} from 'lucide-react';
import type { AvatarState, StudioConfig } from '../types/interview';
import type { AuthUser } from '../context/AuthContext';
import { getInitials } from '../utils/authValidation';
import { InterviewerAvatar } from './InterviewerAvatar';

export type ActiveTab = 'overview' | 'interview' | 'questions' | 'analytics' | 'ai-config';

export interface AiConnectionStatus {
  hasServerApiKey: boolean;
  hasBrowserApiKey: boolean;
  serverOnline: boolean | null;
}

interface DashboardShellProps {
  user: AuthUser;
  activeTab: ActiveTab;
  studioConfig: StudioConfig;
  liveAvatarState: AvatarState;
  liveStatusNote: string;
  aiStatus: AiConnectionStatus;
  activeQuestionTitle?: string;
  onNavigate: (tab: ActiveTab) => void;
  onQuickStart: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  shortLabel: string;
  breadcrumb: string;
  icon: typeof Compass;
}> = [
  { id: 'overview', label: 'Command Center', shortLabel: 'Home', breadcrumb: 'Command Center', icon: Compass },
  { id: 'interview', label: 'Interview Studio', shortLabel: 'Studio', breadcrumb: 'Mock Interview Studio', icon: Code2 },
  { id: 'questions', label: 'Question Bank', shortLabel: 'Questions', breadcrumb: 'Question Bank', icon: BookOpen },
  { id: 'analytics', label: 'Analytics', shortLabel: 'Progress', breadcrumb: 'Performance Analytics', icon: BarChart3 },
  { id: 'ai-config', label: 'AI Tutor Settings', shortLabel: 'AI Key', breadcrumb: 'AI Tutor & API Key', icon: Sparkles },
];

export function DashboardShell({
  user,
  activeTab,
  studioConfig,
  liveAvatarState,
  liveStatusNote,
  aiStatus,
  activeQuestionTitle,
  onNavigate,
  onQuickStart,
  onSignOut,
  children,
}: DashboardShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const activeMeta = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const providerLabel = user.authProvider === 'google' ? 'Google OAuth' : 'Local Account';
  const aiConnected = aiStatus.hasBrowserApiKey || aiStatus.hasServerApiKey;

  const handleSelect = (tab: ActiveTab) => {
    onNavigate(tab);
    setMobileNavOpen(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="flex min-h-screen bg-[#F4F6FA] text-slate-950"
    >
      {/* Desktop Obsidian Architectural Sidebar Rail (Collapsible) */}
      <aside
        className={`hidden shrink-0 flex-col justify-between border-r border-slate-800/90 bg-[#080F1E] text-slate-200 transition-[width] duration-200 ease-out lg:flex lg:sticky lg:top-0 lg:h-screen ${
          sidebarCollapsed ? 'w-[74px] px-2.5 py-4' : 'w-[260px] px-4 py-5'
        }`}
      >
        <div className="flex min-h-0 flex-col space-y-5">
          {/* Brand Wordmark + Collapse Button */}
          <div
            className={`flex items-center ${
              sidebarCollapsed ? 'flex-col gap-3' : 'justify-between px-1.5'
            }`}
          >
            <button
              type="button"
              onClick={() => handleSelect('overview')}
              className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400"
              title="PrepPilot AI Command Center"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 font-display text-sm font-bold text-white shadow-sm shadow-blue-500/30">
                P
              </span>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <span className="block font-display text-[17px] font-bold leading-none tracking-tight text-white whitespace-nowrap">
                    PrepPilot AI
                  </span>
                  <span className="mt-1 block font-mono text-[10px] tracking-wide text-slate-400 uppercase">
                    DSA &amp; CS Studio
                  </span>
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-800/80 text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-800/70 hover:text-white"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Live Compact Sidebar Interviewer Avatar */}
          {!sidebarCollapsed ? (
            <InterviewerAvatar
              variant="compact"
              state={liveAvatarState}
              name={studioConfig.interviewerName}
              title={studioConfig.interviewerTitle}
              speechText={liveStatusNote}
            />
          ) : (
            <button
              type="button"
              onClick={() => handleSelect('ai-config')}
              title={`${studioConfig.interviewerName} — ${liveStatusNote}`}
              className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/90 text-blue-400 transition-colors hover:border-blue-500/50 hover:text-blue-300"
            >
              <span className="relative flex h-3 w-3">
                <span
                  className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${
                    aiConnected ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span
                  className={`relative inline-flex h-3 w-3 rounded-full ${
                    aiConnected ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
              </span>
            </button>
          )}

          {/* Primary Navigation */}
          <nav aria-label="Primary navigation" className="space-y-1">
            {!sidebarCollapsed && (
              <p className="px-3 pb-1.5 font-mono text-[10px] font-semibold tracking-widest text-slate-500 uppercase">
                Workspace
              </p>
            )}
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const showKeyBadge = item.id === 'ai-config' && !aiConnected;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`relative flex min-h-10 w-full items-center rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 ${
                    sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3'
                  } ${
                    isActive
                      ? 'text-white'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebarActiveIndicator"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded-lg border border-blue-500/40 bg-blue-600/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                    />
                  )}
                  <Icon
                    aria-hidden="true"
                    className={`relative z-10 h-4 w-4 shrink-0 ${
                      isActive ? 'text-blue-400' : 'text-slate-400'
                    }`}
                  />
                  {!sidebarCollapsed && (
                    <>
                      <span className="relative z-10 flex-1 text-left">{item.label}</span>
                      {showKeyBadge && (
                        <span className="relative z-10 rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                          Setup
                        </span>
                      )}
                    </>
                  )}
                  {sidebarCollapsed && showKeyBadge && (
                    <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-amber-400" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Authenticated User Footer */}
        <div className="border-t border-slate-800/90 pt-4">
          <div
            className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-3 px-1'}`}
            title={sidebarCollapsed ? `${user.displayName} (${providerLabel})` : undefined}
          >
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
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{user.displayName}</p>
                <p className="truncate text-[11px] text-slate-400">{providerLabel}</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onSignOut}
            title="Sign Out"
            className={`mt-3 flex min-h-9 w-full items-center justify-center rounded-lg border border-slate-800 bg-slate-900/80 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:bg-slate-800 hover:text-white ${
              sidebarCollapsed ? 'px-0' : 'gap-2 px-3'
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-16 lg:pb-0">
        {/* Contextual Top Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-md">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen((prev) => !prev)}
                aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileNavOpen}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden hover:bg-slate-50"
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
                <span className="hidden font-semibold text-slate-900 lg:inline whitespace-nowrap">
                  {activeMeta.breadcrumb}
                </span>
                {activeTab === 'interview' && activeQuestionTitle && (
                  <>
                    <span className="hidden text-slate-300 md:inline" aria-hidden="true">
                      /
                    </span>
                    <span className="hidden truncate font-medium text-slate-500 md:inline max-w-[280px] xl:max-w-[420px]">
                      {activeQuestionTitle}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {/* Live Gemini Connection Status Pill */}
              <button
                type="button"
                onClick={() => handleSelect('ai-config')}
                title="Configure Gemini API key & AI tutor persona"
                className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  aiConnected
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                {aiConnected ? (
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                ) : (
                  <KeyRound className="h-3 w-3 text-amber-600" />
                )}
                <span className="hidden sm:inline">
                  {aiConnected ? 'Gemini Connected' : 'Add Gemini Key'}
                </span>
                <span className="sm:hidden">{aiConnected ? 'AI On' : 'API Key'}</span>
              </button>

              <span className="hidden rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-600 xl:inline whitespace-nowrap">
                {studioConfig.strictness} · {studioConfig.thinkingDepth}
              </span>

              {activeTab !== 'interview' && (
                <button
                  type="button"
                  onClick={onQuickStart}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  Open Studio
                </button>
              )}
            </div>
          </div>

          {/* Mobile Slide-Down Drawer */}
          <AnimatePresence>
            {mobileNavOpen && (
              <motion.nav
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                aria-label="Mobile navigation"
                className="overflow-hidden border-t border-slate-800 bg-[#080F1E] px-4 py-3 text-slate-200 lg:hidden"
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
                        className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-sm font-medium ${
                          isActive
                            ? 'bg-blue-600/20 text-white'
                            : 'text-slate-300 hover:bg-slate-800/70'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="h-4 w-4 text-blue-400" />
                          {item.label}
                        </span>
                        {item.id === 'ai-config' && !aiConnected && (
                          <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                            Setup
                          </span>
                        )}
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
        <main className="flex-1 min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="h-full"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Quick mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white/95 px-1 py-1 backdrop-blur-md lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-semibold transition-colors ${
                isActive ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{item.shortLabel}</span>
              {item.id === 'ai-config' && !aiConnected && (
                <span className="absolute right-3 top-1 h-1.5 w-1.5 rounded-full bg-amber-500" />
              )}
            </button>
          );
        })}
      </nav>
    </motion.div>
  );
}
