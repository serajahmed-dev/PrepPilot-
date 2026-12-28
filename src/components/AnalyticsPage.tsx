import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { X } from 'lucide-react';
import type { InterviewSessionRecord, RoleTrack } from '../types/interview';
import { computeAnalyticsSummary } from '../utils/analytics';
import { ROLE_TRACKS } from '../data/seedData';
import { DifficultyBadge, VerdictBadge } from './uiBadges';

interface AnalyticsPageProps {
  sessions: InterviewSessionRecord[];
  onStartPractice: () => void;
}

export function AnalyticsPage({
  sessions,
  onStartPractice,
}: AnalyticsPageProps) {
  const [roleFilter, setRoleFilter] = useState<RoleTrack | 'All'>('All');
  const [selectedSession, setSelectedSession] = useState<InterviewSessionRecord | null>(null);

  useEffect(() => {
    if (!selectedSession) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedSession(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedSession]);

  const summary = useMemo(
    () => computeAnalyticsSummary(sessions, roleFilter),
    [sessions, roleFilter],
  );

  const filteredSessions = useMemo(() => {
    const base = roleFilter === 'All' ? sessions : sessions.filter((s) => s.role === roleFilter);
    return [...base].sort(
      (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
    );
  }, [sessions, roleFilter]);

  const rubricChartData = [
    { dimension: 'Correctness', score: summary.rubricAverages.correctness },
    { dimension: 'Complexity', score: summary.rubricAverages.timeSpaceComplexity },
    { dimension: 'Code Quality', score: summary.rubricAverages.codeQuality },
    { dimension: 'Edge Cases', score: summary.rubricAverages.edgeCases },
    { dimension: 'Communication', score: summary.rubricAverages.communication },
  ];

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-7 sm:px-6 lg:px-8">
      {/* Header & Role Filter */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950">
            Performance Analytics
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Track readiness growth across DSA patterns, complexity mastery, and interview verdicts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="analytics-role-filter" className="sr-only">
            Filter analytics by role track
          </label>
          <select
            id="analytics-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as RoleTrack | 'All')}
            className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="All">All Role Tracks</option>
            {ROLE_TRACKS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id}
              </option>
            ))}
          </select>
        </div>
      </div>

      {summary.totalSessions === 0 ? (
        <>
          {/* Clean Zeroed KPI Strip for New Accounts */}
          <section className="surface-card mt-6 grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-2xl sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Weighted Readiness</p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-950">
                0/100
              </p>
              <p className="mt-1 text-xs text-slate-500">0 loops completed</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Hire / Strong Hire Rate</p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-950">
                0%
              </p>
              <p className="mt-1 text-xs text-slate-500">0 evaluated rounds</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Strongest Competency</p>
              <p className="mt-1.5 font-display text-lg font-bold text-slate-400">
                Not yet measured
              </p>
              <p className="mt-1 text-xs text-slate-500">Submit a round to measure</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Total Interview Time</p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-950">
                0 min
              </p>
              <p className="mt-1 text-xs text-slate-500">Mean score: 0</p>
            </div>
          </section>

          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <h2 className="font-display text-lg font-semibold text-slate-950">
              {roleFilter === 'All'
                ? 'No completed sessions yet'
                : `No completed sessions for ${roleFilter} yet`}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Complete a mock interview in the studio to start tracking your score progression and
              competency breakdown.
            </p>
            <button
              type="button"
              onClick={onStartPractice}
              className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Start First Interview
            </button>
          </div>
        </>
      ) : (
        <>
          {/* 4-Column KPI Strip */}
          <section className="surface-card mt-6 grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-2xl sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Weighted Readiness</p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-950">
                {summary.readinessScore}/100
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Trend:{' '}
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    summary.scoreDelta >= 0 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {summary.scoreDelta >= 0 ? `+${summary.scoreDelta}` : summary.scoreDelta} pts
                </span>
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Hire / Strong Hire Rate</p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-950">
                {summary.hireRatePercent}%
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Across {summary.totalSessions} evaluated loops
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Strongest Competency</p>
              <p className="mt-1.5 font-display text-lg font-bold text-slate-950">
                {summary.strongestDimension}
              </p>
              <p className="mt-1 text-xs text-slate-500">Focus next: {summary.focusDimension}</p>
            </div>

            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Total Interview Time</p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-950">
                {summary.totalMinutesPracticed} min
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Mean score: <span className="font-mono tabular-nums">{summary.averageScore}</span>
              </p>
            </div>
          </section>

          {/* Charts Grid */}
          <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="surface-card rounded-2xl p-5 lg:col-span-7">
              <div className="mb-4">
                <h2 className="font-display text-base font-bold text-slate-950">
                  Score Progression
                </h2>
                <p className="text-xs text-slate-500">
                  Chronological Gemini evaluation scores across sessions
                </p>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={summary.trendPoints}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: 'none',
                        borderRadius: '10px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#scoreFill)"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-card rounded-2xl p-5 lg:col-span-5">
              <div className="mb-4">
                <h2 className="font-display text-base font-bold text-slate-950">
                  Rubric Competency Profile
                </h2>
                <p className="text-xs text-slate-500">Average performance across five criteria</p>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={rubricChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                    />
                    <YAxis
                      dataKey="dimension"
                      type="category"
                      width={112}
                      tick={{ fontSize: 12, fill: '#334155' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        border: 'none',
                        borderRadius: '10px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="score"
                      fill="#0F172A"
                      radius={[0, 6, 6, 0]}
                      barSize={18}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Role Track Readiness Breakdown */}
          {summary.rolePerformance.length > 0 && (
            <section className="surface-card mt-6 rounded-2xl p-5">
              <div className="mb-4">
                <h2 className="font-display text-base font-bold text-slate-950">
                  Performance by Engineering Track
                </h2>
                <p className="text-xs text-slate-500">
                  Compare your average score across Algorithms, Backend, Frontend, and System Design
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {summary.rolePerformance.map((track) => (
                  <div
                    key={track.role}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-slate-900">{track.role}</p>
                      <span className="font-mono text-sm font-bold tabular-nums text-slate-950">
                        {track.avgScore}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className={`h-full rounded-full ${
                          track.avgScore >= 85
                            ? 'bg-emerald-600'
                            : track.avgScore >= 72
                              ? 'bg-blue-600'
                              : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.max(4, Math.min(100, track.avgScore))}%` }}
                      />
                    </div>
                    <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                      {track.sessions} {track.sessions === 1 ? 'session' : 'sessions'}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* High-Density Session History Table */}
          <section className="surface-card mt-6 overflow-hidden rounded-2xl">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="font-display text-base font-bold text-slate-950">
                Evaluated Session History
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-5 py-3">Question</th>
                    <th className="px-4 py-3">Track</th>
                    <th className="px-4 py-3">Difficulty</th>
                    <th className="px-4 py-3">Language</th>
                    <th className="px-4 py-3 text-right">Duration</th>
                    <th className="px-4 py-3 text-right">Score</th>
                    <th className="px-4 py-3">Verdict</th>
                    <th className="px-5 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSessions.map((session) => (
                    <tr key={session.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3 font-medium text-slate-950">
                        {session.questionTitle}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{session.role}</td>
                      <td className="px-4 py-3">
                        <DifficultyBadge difficulty={session.difficulty} />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {session.language}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                        {session.durationMinutes} min
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-bold tabular-nums text-slate-950">
                        {session.evaluation.overallScore}
                      </td>
                      <td className="px-4 py-3">
                        <VerdictBadge verdict={session.evaluation.verdict} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedSession(session)}
                          aria-label={`Inspect feedback for ${session.questionTitle}`}
                          className="text-xs font-semibold text-blue-600 hover:text-blue-800 whitespace-nowrap"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Session Detail Modal */}
      {selectedSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedSession(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
        >
          <div className="scroll-subtle max-h-[86vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <DifficultyBadge difficulty={selectedSession.difficulty} />
                  <span className="text-xs text-slate-500">
                    {selectedSession.role} · {selectedSession.language} ·{' '}
                    {selectedSession.durationMinutes} min
                  </span>
                </div>
                <h2
                  id="session-detail-title"
                  className="mt-1.5 font-display text-xl font-bold text-slate-950"
                >
                  {selectedSession.questionTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                aria-label="Close session details"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-5 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4">
                <div>
                  <p className="text-xs text-slate-500 mb-1">Verdict</p>
                  <VerdictBadge verdict={selectedSession.evaluation.verdict} />
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Score &amp; Complexity</p>
                  <p className="font-mono text-sm font-bold tabular-nums text-slate-950">
                    {selectedSession.evaluation.overallScore}/100 ·{' '}
                    {selectedSession.evaluation.timeComplexityDetected}
                  </p>
                </div>
              </div>

              {/* Rubric Breakdown Mini-bars */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {(
                  [
                    ['Correctness', selectedSession.evaluation.rubricBreakdown.correctness],
                    ['Complexity', selectedSession.evaluation.rubricBreakdown.timeSpaceComplexity],
                    ['Code Quality', selectedSession.evaluation.rubricBreakdown.codeQuality],
                    ['Edge Cases', selectedSession.evaluation.rubricBreakdown.edgeCases],
                    ['Communication', selectedSession.evaluation.rubricBreakdown.communication],
                  ] as Array<[string, number]>
                ).map(([label, val]) => (
                  <div key={label} className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{label}</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-950">
                        {val}/100
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full ${
                          val >= 80 ? 'bg-emerald-600' : val >= 60 ? 'bg-blue-600' : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.max(4, Math.min(100, val))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Interviewer Summary
                </h3>
                <p className="mt-1.5 leading-relaxed text-slate-700">
                  {selectedSession.evaluation.interviewerFeedback}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5">
                  <h3 className="text-xs font-bold text-emerald-800">Strengths</h3>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                    {selectedSession.evaluation.strengths.map((item, i) => (
                      <li key={i}>+ {item}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-3.5">
                  <h3 className="text-xs font-bold text-amber-800">Improvements</h3>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                    {selectedSession.evaluation.improvements.map((item, i) => (
                      <li key={i}>· {item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Submitted Code Snapshot
                </h3>
                <pre className="scroll-dark mt-1.5 max-h-56 overflow-auto rounded-xl bg-[#0B1222] p-3.5 font-mono text-xs text-slate-100">
                  <code>{selectedSession.codeSnapshot}</code>
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
