import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  KeyRound,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type {
  AvatarState,
  Difficulty,
  InterviewMode,
  InterviewQuestion,
  RoleTrack,
  StudioConfig,
} from '../types/interview';
import type { AnalyticsSummary } from '../utils/analytics';
import { ROLE_TRACKS } from '../data/seedData';
import { InterviewerAvatar } from './InterviewerAvatar';
import { handlePointerFieldMove } from '../hooks/usePointerField';

interface OverviewPageProps {
  candidateName: string;
  analytics: AnalyticsSummary;
  studioConfig: StudioConfig;
  curatedQuestions: InterviewQuestion[];
  completedQuestionIds: Set<string>;
  aiConnected: boolean;
  isGenerating: boolean;
  generationError: string | null;
  onStartCuratedInterview: (role: RoleTrack, difficulty: Difficulty, mode: InterviewMode) => void;
  onGenerateAiInterview: (
    role: RoleTrack,
    difficulty: Difficulty,
    mode: InterviewMode,
    topicFocus?: string,
  ) => void;
  onOpenQuestion: (question: InterviewQuestion) => void;
  onOpenQuestionBank: () => void;
  onOpenAnalytics: () => void;
  onOpenAiConfig: () => void;
  onSignalActivity?: (state: AvatarState, note: string) => void;
}

const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard'];
const MODES: InterviewMode[] = ['Live Coding', 'System Design', 'Debugging & Review'];

export function OverviewPage({
  candidateName,
  analytics,
  studioConfig,
  curatedQuestions,
  completedQuestionIds,
  aiConnected,
  isGenerating,
  generationError,
  onStartCuratedInterview,
  onGenerateAiInterview,
  onOpenQuestionBank,
  onOpenAnalytics,
  onOpenAiConfig,
  onSignalActivity,
}: OverviewPageProps) {
  const [selectedRole, setSelectedRole] = useState<RoleTrack>('Algorithms & Data Structures');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('Medium');
  const [selectedMode, setSelectedMode] = useState<InterviewMode>('Live Coding');
  const [quickTopic, setQuickTopic] = useState('');
  const [hoveredTrackId, setHoveredTrackId] = useState<RoleTrack | null>(null);

  const firstName = candidateName.trim().split(/\s+/)[0] || 'Candidate';
  const activeRoleMeta = ROLE_TRACKS.find((r) => r.id === (hoveredTrackId || selectedRole));

  const avatarState: AvatarState = isGenerating
    ? 'thinking'
    : hoveredTrackId
      ? 'listening'
      : analytics.readinessScore >= 85
        ? 'impressed'
        : 'idle';

  const liveGreeting = isGenerating
    ? `Synthesizing a ${selectedDifficulty.toLowerCase()} ${selectedRole} ${selectedMode.toLowerCase()} challenge with Gemini...`
    : `Welcome back, ${firstName}. Let us sharpen ${activeRoleMeta?.focus.toLowerCase() || 'core DSA fundamentals'} in your next ${selectedDifficulty.toLowerCase()} round.`;

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const readinessOffset =
    circumference - (Math.max(0, Math.min(100, analytics.readinessScore)) / 100) * circumference;

  const rubricBars = [
    { label: 'Correctness', value: analytics.rubricAverages.correctness },
    { label: 'Complexity Analysis', value: analytics.rubricAverages.timeSpaceComplexity },
    { label: 'Code Quality', value: analytics.rubricAverages.codeQuality },
    { label: 'Edge Cases', value: analytics.rubricAverages.edgeCases },
    { label: 'Communication', value: analytics.rubricAverages.communication },
  ];

  const solvedCount = curatedQuestions.filter((q) => completedQuestionIds.has(q.id)).length;

  const handleSelectRole = (role: RoleTrack) => {
    setSelectedRole(role);
    onSignalActivity?.('listening', `Calibrating studio for ${role} (${selectedDifficulty})`);
  };

  return (
    <div
      onMouseMove={handlePointerFieldMove}
      className="pointer-field min-h-[calc(100vh-3.5rem)] pb-14"
    >
      <div className="mx-auto max-w-[1320px] px-4 pt-5 sm:px-6 lg:px-8">
        {/* Gemini API Key Banner when not configured */}
        {!aiConnected && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-950">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <KeyRound className="h-4 w-4" />
              </span>
              <p>
                <span className="font-semibold">Activate your Gemini AI Tutor:</span> Add your
                Gemini API key to unlock live Socratic hints, clarifying chat, dynamic DSA question
                generation, and rubric grading.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAiConfig}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-amber-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-amber-800 whitespace-nowrap"
            >
              Add Gemini Key
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Kinetic Dark Command Stage */}
        <section
          onMouseMove={handlePointerFieldMove}
          className="pointer-field-dark relative overflow-hidden rounded-2xl border border-slate-800 p-6 text-slate-100 shadow-lg shadow-slate-950/10 sm:p-8"
        >
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            {/* Left: Quick Session Launcher */}
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/25 bg-blue-500/10 px-3 py-1 text-[11px] font-medium text-blue-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                  {studioConfig.strictness} · {studioConfig.thinkingDepth} depth
                </div>
                <h1
                  className="mt-3 max-w-2xl font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:leading-[1.12]"
                  style={{ textWrap: 'balance' }}
                >
                  Practice smarter for your next coding interview
                </h1>
                <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-300">
                  Choose a target CS track, difficulty, and format to jump straight into a mock
                  interview round in the Studio.
                </p>

                {/* Track Selector */}
                <div className="mt-6 space-y-4 border-t border-slate-800/80 pt-5">
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-200">
                        Target Engineering Track
                      </span>
                      {activeRoleMeta && (
                        <span className="truncate text-[11px] text-blue-300/90 max-w-sm">
                          Focus: {activeRoleMeta.focus}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {ROLE_TRACKS.map((track) => {
                        const active = selectedRole === track.id;
                        return (
                          <button
                            key={track.id}
                            type="button"
                            onMouseEnter={() => setHoveredTrackId(track.id)}
                            onMouseLeave={() => setHoveredTrackId(null)}
                            onClick={() => handleSelectRole(track.id)}
                            aria-pressed={active}
                            className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-all duration-150 whitespace-nowrap truncate ${
                              active
                                ? 'border-blue-400 bg-blue-500/20 text-white'
                                : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600 hover:text-white'
                            }`}
                          >
                            {track.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Difficulty & Format */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <span className="block text-xs font-semibold text-slate-200">
                        Difficulty Level
                      </span>
                      <div className="mt-2 flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/90 p-1">
                        {DIFFICULTIES.map((diff) => {
                          const active = selectedDifficulty === diff;
                          return (
                            <button
                              key={diff}
                              type="button"
                              onClick={() => {
                                setSelectedDifficulty(diff);
                                onSignalActivity?.('idle', `Difficulty set to ${diff}`);
                              }}
                              aria-pressed={active}
                              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-blue-600 text-white'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {diff}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-slate-200">
                        Interview Format
                      </span>
                      <div className="mt-2 flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/90 p-1">
                        {MODES.map((mode) => {
                          const active = selectedMode === mode;
                          const label =
                            mode === 'Live Coding'
                              ? 'Coding'
                              : mode === 'Debugging & Review'
                                ? 'Debug'
                                : 'Design';
                          return (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setSelectedMode(mode)}
                              aria-pressed={active}
                              className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                                active
                                  ? 'bg-blue-600 text-white'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-6 flex flex-wrap items-center gap-3 pt-2">
                <motion.button
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  type="button"
                  onClick={() =>
                    onStartCuratedInterview(selectedRole, selectedDifficulty, selectedMode)
                  }
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0"
                >
                  Start Coding Round
                  <ArrowRight className="h-4 w-4" />
                </motion.button>

                <button
                  type="button"
                  onClick={onOpenQuestionBank}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:border-slate-500 hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <BookOpen className="h-4 w-4 text-blue-400" />
                  Browse Question Bank
                </button>
              </div>

              {generationError && (
                <div
                  role="alert"
                  className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium text-rose-300"
                >
                  <span>{generationError}</span>
                  <button
                    type="button"
                    onClick={onOpenAiConfig}
                    className="underline hover:text-rose-200 whitespace-nowrap"
                  >
                    Open AI Tutor Settings
                  </button>
                </div>
              )}
            </div>

            {/* Right: Live Avatar + Readiness Ring */}
            <div className="flex flex-col gap-4 lg:col-span-5">
              <div className="flex-1">
                <InterviewerAvatar
                  variant="hero"
                  state={avatarState}
                  name={studioConfig.interviewerName}
                  title={studioConfig.interviewerTitle}
                  speechText={liveGreeting}
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="relative h-14 w-14 shrink-0">
                    <svg className="h-full w-full -rotate-90" viewBox="0 0 92 92" aria-hidden="true">
                      <circle
                        cx="46"
                        cy="46"
                        r={radius}
                        fill="none"
                        stroke="#1E293B"
                        strokeWidth="7"
                      />
                      <motion.circle
                        cx="46"
                        cy="46"
                        r={radius}
                        fill="none"
                        stroke="#3B82F6"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        initial={{ strokeDashoffset: circumference }}
                        animate={{ strokeDashoffset: readinessOffset }}
                        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center font-mono text-xs font-bold tabular-nums text-white">
                      {analytics.readinessScore}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white">Readiness Index</p>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-400">
                      {solvedCount}/{curatedQuestions.length} solved · {analytics.hireRatePercent}% hire
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenAnalytics}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1.5 text-xs font-semibold text-blue-300 transition-colors hover:border-blue-500/40 hover:text-blue-200 whitespace-nowrap"
                >
                  <TrendingUp className="h-3.5 w-3.5" />
                  Analytics
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Metrics Strip */}
        <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              label: 'Completed Loops',
              value: `${analytics.totalSessions}`,
              sub: `${analytics.totalMinutesPracticed} min total`,
            },
            {
              label: 'Questions Solved',
              value: `${solvedCount}/${curatedQuestions.length}`,
              sub: 'Track your coverage',
            },
            {
              label: 'Average Score',
              value: `${analytics.averageScore}/100`,
              sub:
                analytics.totalSessions >= 2
                  ? `${analytics.scoreDelta >= 0 ? '+' : ''}${analytics.scoreDelta} pt trend`
                  : 'Complete 2+ for trend',
            },
            {
              label: 'Focus Area Next',
              value: analytics.totalSessions > 0 ? analytics.focusDimension : 'Start first round',
              sub:
                analytics.totalSessions > 0
                  ? `Strength: ${analytics.strongestDimension}`
                  : 'No data yet',
              isText: true,
            },
          ].map((stat) => (
            <div key={stat.label} className="surface-card rounded-xl px-4 py-3.5">
              <p className="text-[11px] font-medium text-slate-500">{stat.label}</p>
              <p
                className={`mt-1 truncate font-bold text-slate-950 ${
                  stat.isText ? 'font-display text-base' : 'font-mono text-xl tabular-nums'
                }`}
              >
                {stat.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">{stat.sub}</p>
            </div>
          ))}
        </section>

        {/* Clean 2-Column Dashboard Row (No Duplicated Question Bank List) */}
        <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Competency Profile */}
          <div className="surface-card rounded-2xl p-6 lg:col-span-7">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-950">
                  Live competency pulse
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Top strength:{' '}
                  <span className="font-medium text-slate-700">{analytics.strongestDimension}</span>{' '}
                  · Next focus:{' '}
                  <span className="font-medium text-slate-700">{analytics.focusDimension}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAnalytics}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 whitespace-nowrap"
              >
                Full Report →
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {rubricBars.map((item) => (
                <div key={item.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-950">
                      {item.value}/100
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(0, Math.min(100, item.value))}%` }}
                      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                      className={`h-full rounded-full ${
                        item.value >= 85
                          ? 'bg-emerald-600'
                          : item.value >= 72
                            ? 'bg-blue-600'
                            : 'bg-amber-500'
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Custom AI Topic Synthesizer */}
          <div className="surface-card flex flex-col justify-between rounded-2xl p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-slate-950">
                  Create a custom AI drill
                </h2>
                <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                  Gemini AI
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Type any DSA topic or CS concept and Gemini will build a brand-new coding round
                tailored to your selected track and difficulty.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onGenerateAiInterview(
                    selectedRole,
                    selectedDifficulty,
                    selectedMode,
                    quickTopic,
                  );
                }}
                className="mt-5 space-y-3"
              >
                <label htmlFor="quick-topic-input" className="sr-only">
                  Custom interview topic
                </label>
                <input
                  id="quick-topic-input"
                  type="text"
                  value={quickTopic}
                  onChange={(e) => setQuickTopic(e.target.value)}
                  placeholder="e.g., Sliding Window, Binary Search, Tries, Graphs"
                  className="min-h-11 w-full rounded-lg border border-slate-300 px-3.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-600 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {isGenerating ? 'Generating Round...' : 'Generate & Enter Studio'}
                </button>
              </form>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500">
              Want to browse all {curatedQuestions.length} ready-made rounds?{' '}
              <button
                type="button"
                onClick={onOpenQuestionBank}
                className="font-semibold text-blue-600 hover:underline"
              >
                Open Question Bank
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
