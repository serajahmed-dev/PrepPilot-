import type {
  Difficulty,
  InterviewQuestion,
  InterviewSessionRecord,
  RoleTrack,
  RubricBreakdown,
} from '../types/interview';

export interface AnalyticsSummary {
  totalSessions: number;
  readinessScore: number;
  averageScore: number;
  scoreDelta: number;
  hireRatePercent: number;
  totalMinutesPracticed: number;
  rubricAverages: RubricBreakdown;
  strongestDimension: string;
  focusDimension: string;
  rolePerformance: Array<{
    role: RoleTrack;
    sessions: number;
    avgScore: number;
  }>;
  trendPoints: Array<{
    label: string;
    score: number;
    role: RoleTrack;
    title: string;
  }>;
}

const DIMENSION_LABELS: Record<keyof RubricBreakdown, string> = {
  correctness: 'Correctness',
  timeSpaceComplexity: 'Complexity Analysis',
  codeQuality: 'Code Quality',
  communication: 'Communication',
  edgeCases: 'Edge Cases',
};

export function computeWeightedScore(breakdown: RubricBreakdown): number {
  const weighted =
    breakdown.correctness * 0.3 +
    breakdown.timeSpaceComplexity * 0.25 +
    breakdown.codeQuality * 0.2 +
    breakdown.edgeCases * 0.15 +
    breakdown.communication * 0.1;
  return Math.max(0, Math.min(100, Math.round(weighted)));
}

export function calibrateVerdict(
  overallScore: number,
  breakdown: RubricBreakdown,
): 'Strong Hire' | 'Hire' | 'Borderline' | 'Needs Improvement' {
  const minDim = Math.min(
    breakdown.correctness,
    breakdown.timeSpaceComplexity,
    breakdown.codeQuality,
    breakdown.communication,
    breakdown.edgeCases,
  );
  if (overallScore >= 85 && minDim >= 70) return 'Strong Hire';
  if (overallScore >= 72) return 'Hire';
  if (overallScore >= 55) return 'Borderline';
  return 'Needs Improvement';
}

export function computeAnalyticsSummary(
  sessions: InterviewSessionRecord[],
  roleFilter: RoleTrack | 'All' = 'All',
): AnalyticsSummary {
  const filtered =
    roleFilter === 'All' ? sessions : sessions.filter((s) => s.role === roleFilter);

  if (filtered.length === 0) {
    return {
      totalSessions: 0,
      readinessScore: 0,
      averageScore: 0,
      scoreDelta: 0,
      hireRatePercent: 0,
      totalMinutesPracticed: 0,
      rubricAverages: {
        correctness: 0,
        timeSpaceComplexity: 0,
        codeQuality: 0,
        communication: 0,
        edgeCases: 0,
      },
      strongestDimension: 'Not yet measured',
      focusDimension: 'Complete a mock interview',
      rolePerformance: [],
      trendPoints: [],
    };
  }

  // Sort chronologically oldest -> newest for trend analysis
  const chronological = [...filtered].sort(
    (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime(),
  );

  const totalSessions = chronological.length;
  const sumScore = chronological.reduce((acc, s) => acc + s.evaluation.overallScore, 0);
  const averageScore = Math.round(sumScore / totalSessions);

  // Recency-weighted readiness score (recent sessions carry higher weight)
  let weightedSum = 0;
  let weightTotal = 0;
  chronological.forEach((s, idx) => {
    const w = 1 + idx * 0.35;
    weightedSum += s.evaluation.overallScore * w;
    weightTotal += w;
  });
  const readinessScore = Math.round(weightedSum / weightTotal);

  const scoreDelta =
    chronological.length >= 2
      ? chronological[chronological.length - 1].evaluation.overallScore -
        chronological[0].evaluation.overallScore
      : 0;

  const hireCount = chronological.filter(
    (s) => s.evaluation.verdict === 'Hire' || s.evaluation.verdict === 'Strong Hire',
  ).length;
  const hireRatePercent = Math.round((hireCount / totalSessions) * 100);

  const totalMinutesPracticed = chronological.reduce((acc, s) => acc + s.durationMinutes, 0);

  const keys: Array<keyof RubricBreakdown> = [
    'correctness',
    'timeSpaceComplexity',
    'codeQuality',
    'communication',
    'edgeCases',
  ];

  const rubricAverages = keys.reduce((acc, key) => {
    const avg =
      chronological.reduce((sum, s) => sum + s.evaluation.rubricBreakdown[key], 0) / totalSessions;
    acc[key] = Math.round(avg);
    return acc;
  }, {} as RubricBreakdown);

  let strongestKey: keyof RubricBreakdown = keys[0];
  let weakestKey: keyof RubricBreakdown = keys[0];
  for (const k of keys) {
    if (rubricAverages[k] > rubricAverages[strongestKey]) strongestKey = k;
    if (rubricAverages[k] < rubricAverages[weakestKey]) weakestKey = k;
  }

  const roleMap = new Map<RoleTrack, { count: number; total: number }>();
  for (const s of chronological) {
    const cur = roleMap.get(s.role) ?? { count: 0, total: 0 };
    cur.count += 1;
    cur.total += s.evaluation.overallScore;
    roleMap.set(s.role, cur);
  }
  const rolePerformance = Array.from(roleMap.entries())
    .map(([role, stats]) => ({
      role,
      sessions: stats.count,
      avgScore: Math.round(stats.total / stats.count),
    }))
    .sort((a, b) => b.avgScore - a.avgScore);

  const trendPoints = chronological.map((s, idx) => ({
    label: `S${idx + 1}`,
    score: s.evaluation.overallScore,
    role: s.role,
    title: s.questionTitle,
  }));

  return {
    totalSessions,
    readinessScore,
    averageScore,
    scoreDelta,
    hireRatePercent,
    totalMinutesPracticed,
    rubricAverages,
    strongestDimension: DIMENSION_LABELS[strongestKey],
    focusDimension: DIMENSION_LABELS[weakestKey],
    rolePerformance,
    trendPoints,
  };
}

export function filterQuestions(
  questions: InterviewQuestion[],
  options: {
    search: string;
    role: RoleTrack | 'All';
    difficulty: Difficulty | 'All';
  },
): InterviewQuestion[] {
  const q = options.search.trim().toLowerCase();
  return questions.filter((item) => {
    if (options.role !== 'All' && item.role !== options.role) return false;
    if (options.difficulty !== 'All' && item.difficulty !== options.difficulty) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.role.toLowerCase().includes(q) ||
      item.prompt.toLowerCase().includes(q)
    );
  });
}
