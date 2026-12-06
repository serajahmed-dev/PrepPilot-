import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Code2, Sparkles, TrendingUp } from 'lucide-react';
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
import { handlePointerCardMove, handlePointerFieldMove } from '../hooks/usePointerField';

interface OverviewPageProps {
  candidateName: string;
  analytics: AnalyticsSummary;
  studioConfig: StudioConfig;
  curatedQuestions: InterviewQuestion[];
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
  onOpenAnalytics: () => void;
  onSignalActivity?: (state: AvatarState, note: string) => void;
}

const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard'];
const MODES: InterviewMode[] = ['Live Coding', 'System Design', 'Debugging & Review'];

export function OverviewPage({
  candidateName,
  analytics,
  studioConfig,
  curatedQuestions,
  isGenerating,
  generationError,
  onStartCuratedInterview,
  onGenerateAiInterview,
  onOpenQuestion,
  onOpenAnalytics,
  onSignalActivity,
}: OverviewPageProps) {
  const [selectedRole, setSelectedRole] = useState<RoleTrack>('Backend Systems');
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
    ? `Synthesizing a ${selectedDifficulty.toLowerCase()} ${selectedRole} ${selectedMode.toLowerCase()} challenge with structured Gemini rubric...`
    : `Welcome back, ${firstName}. Let us sharpen ${activeRoleMeta?.focus.toLowerCase() || 'core engineering fundamentals'} in your next ${selectedDifficulty.toLowerCase()} loop.`;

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

  const handleSelectRole = (role: RoleTrack) => {
    setSelectedRole(role);
    onSignalActivity?.('listening', `Calibrating studio for ${role} (${selectedDifficulty})`);
  };

  return (
    <div
      onMouseMove={handlePointerFieldMove}
      className="pointer-field min-h-[calc(100vh-3.5rem)] pb-14"
    >
      <div className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-6 lg:px-8">
        {/* Kinetic Dark Command Stage */}
        <section
          onMouseMove={handlePointerFieldMove}
          className="pointer-field-dark relative overflow-hidden rounded-2xl border border-slate-800 p-6 text-slate-100 sm:p-8"
        >
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            {/* Left: Personalized Hero & Interactive Mission Configurator */}
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                <p className="text-xs font-medium text-blue-300">
                  Welcome back, {firstName} · {studioConfig.strictness}
                </p>
                <h1
                  className="mt-2.5 max-w-2xl font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:leading-[1.12]"
                  style={{ textWrap: 'balance' }}
                >
                  Command your next technical interview loop
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
                  Configure your role track and difficulty below. Your live interviewer adapts
                  Socratic hints, tracks your complexity reasoning, and scores every submission in
                  real time.
                </p>

                {/* Role Track Selector */}
                <div className="mt-6 space-y-4 border-t border-slate-800/80 pt-5">
                  <div>
                    <span className="block text-xs font-semibold text-slate-300">
                      Target Engineering Track
                    </span>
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
                            className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-all duration-150 whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 ${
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

                  {/* Difficulty & Format Controls */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <span className="block text-xs font-semibold text-slate-300">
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
                      <span className="block text-xs font-semibold text-slate-300">
                        Interview Format
                      </span>
                      <div className="mt-2 flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/90 p-1">
                        {MODES.map((mode) => {
                          const active = selectedMode === mode;
                          const label =
                            mode === 'Live Coding'
                              ? 'Coding'
                              : mode === 'Debugging & Review'
                                ? 'Debugging'
                                : 'System Design';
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

              {/* Primary & Secondary Launch Actions */}
              <div className="mt-6 flex flex-wrap items-center gap-3 pt-2">
                <motion.button
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  type="button"
                  onClick={() =>
                    onStartCuratedInterview(selectedRole, selectedDifficulty, selectedMode)
                  }
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                >
                  Start Mock Interview
                  <ArrowRight className="h-4 w-4" />
                </motion.button>

                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() =>
                    onGenerateAiInterview(selectedRole, selectedDifficulty, selectedMode)
                  }
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:border-slate-500 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-4 w-4 text-blue-400" />
                  {isGenerating ? 'Generating with Gemini...' : 'Generate Fresh AI Question'}
                </button>
              </div>

              {generationError && (
                <p role="alert" className="mt-3 text-xs font-medium text-red-300">
                  {generationError}
                </p>
              )}
            </div>

            {/* Right: Live Interactive Interviewer Avatar + Animated Readiness Ring */}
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

              {/* Kinetic Readiness Telemetry Bar */}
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
                      {analytics.totalSessions} loops · {analytics.hireRatePercent}% hire signal
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenAnalytics}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300 whitespace-nowrap"
                >
                  <TrendingUp className="h-3.5 w-3.5" />
                  Analytics
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Editorial Bento Workspace */}
        <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 7 Cols: Curated Kinetic Interview Loops */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <div className="flex items-end justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold tracking-tight text-slate-950">
                  Calibrated interview loops
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Select a prompt to open the Monaco studio with built-in test checks and Socratic
                  hints.
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                {curatedQuestions.length} prompts
              </span>
            </div>

            <div className="mt-3 divide-y divide-slate-100">
              {curatedQuestions.slice(0, 5).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onMouseMove={handlePointerCardMove}
                  onMouseEnter={() =>
                    onSignalActivity?.('listening', `Previewing ${q.title} (${q.difficulty})`)
                  }
                  onClick={() => onOpenQuestion(q)}
                  className="pointer-card group flex w-full items-center justify-between gap-4 rounded-xl px-3 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-500">
                      {q.role} · {q.difficulty} · {q.estimatedMinutes} min
                    </p>
                    <h3 className="mt-1 truncate font-display text-base font-semibold text-slate-950 group-hover:text-blue-700">
                      {q.title}
                    </h3>
                    <p className="mt-1 line-clamp-1 text-xs text-slate-600">{q.prompt}</p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className="font-mono text-[11px] text-slate-500">
                      {q.optimalComplexity.time}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 transition-transform duration-150 group-hover:translate-x-0.5">
                      <Code2 className="h-3.5 w-3.5" />
                      Launch
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right 5 Cols: Live Competency Profile + Instant AI Topic Synthesizer */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            {/* Animated Competency Profile */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-950">
                    Live competency pulse
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Top strength: {analytics.strongestDimension} · Focus next:{' '}
                    {analytics.focusDimension}
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-3.5">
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
                        animate={{ width: `${Math.max(4, Math.min(100, item.value))}%` }}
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

            {/* Instant Gemini Custom Challenge Synthesizer */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-slate-950">
                Synthesize a targeted drill
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Enter any computer science concept, data structure, or production scenario to
                generate a fresh Gemini interview prompt on demand.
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
                className="mt-4 space-y-3"
              >
                <label htmlFor="quick-topic-input" className="sr-only">
                  Custom interview topic
                </label>
                <input
                  id="quick-topic-input"
                  type="text"
                  value={quickTopic}
                  onChange={(e) => setQuickTopic(e.target.value)}
                  placeholder="e.g., Consistent Hashing, Trie Search, React Suspense"
                  className="min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-950 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-600 disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {isGenerating ? 'Synthesizing...' : 'Generate & Enter Studio'}
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
