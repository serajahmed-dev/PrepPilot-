import type { Difficulty, EvaluationResult, InterviewMode } from '../types/interview';

export function getDifficultyBadgeClasses(difficulty: Difficulty): string {
  switch (difficulty) {
    case 'Easy':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'Medium':
      return 'border-amber-200 bg-amber-50 text-amber-700';
    case 'Hard':
      return 'border-rose-200 bg-rose-50 text-rose-700';
  }
}

export function getDifficultyDarkClasses(difficulty: Difficulty): string {
  switch (difficulty) {
    case 'Easy':
      return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300';
    case 'Medium':
      return 'border-amber-500/30 bg-amber-500/15 text-amber-300';
    case 'Hard':
      return 'border-rose-500/30 bg-rose-500/15 text-rose-300';
  }
}

export function getVerdictBadgeClasses(verdict: EvaluationResult['verdict']): string {
  switch (verdict) {
    case 'Strong Hire':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'Hire':
      return 'border-blue-200 bg-blue-50 text-blue-800';
    case 'Borderline':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case 'Needs Improvement':
      return 'border-rose-200 bg-rose-50 text-rose-800';
  }
}

export function getModeShortLabel(mode: InterviewMode): string {
  switch (mode) {
    case 'Live Coding':
      return 'Coding';
    case 'Debugging & Review':
      return 'Debugging';
    case 'System Design':
      return 'System Design';
  }
}

export function DifficultyBadge({
  difficulty,
  dark = false,
}: {
  difficulty: Difficulty;
  dark?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap ${
        dark ? getDifficultyDarkClasses(difficulty) : getDifficultyBadgeClasses(difficulty)
      }`}
    >
      {difficulty}
    </span>
  );
}

export function ModeBadge({ mode }: { mode: InterviewMode }) {
  return (
    <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 whitespace-nowrap">
      {getModeShortLabel(mode)}
    </span>
  );
}

export function VerdictBadge({ verdict }: { verdict: EvaluationResult['verdict'] }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${getVerdictBadgeClasses(
        verdict,
      )}`}
    >
      {verdict}
    </span>
  );
}
