import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  Difficulty,
  InterviewMode,
  InterviewQuestion,
  RoleTrack,
} from '../types/interview';
import { ROLE_TRACKS } from '../data/seedData';
import { filterQuestions } from '../utils/analytics';
import { handlePointerCardMove } from '../hooks/usePointerField';
import { DifficultyBadge, ModeBadge } from './uiBadges';

interface QuestionBankPageProps {
  questions: InterviewQuestion[];
  completedQuestionIds: Set<string>;
  aiConnected: boolean;
  isGenerating: boolean;
  generationError: string | null;
  onSelectQuestion: (q: InterviewQuestion) => void;
  onGenerateCustomQuestion: (
    role: RoleTrack,
    difficulty: Difficulty,
    mode: InterviewMode,
    topicFocus: string,
  ) => void;
  onOpenAiConfig: () => void;
}

const DIFFICULTIES: Array<Difficulty | 'All'> = ['All', 'Easy', 'Medium', 'Hard'];
const MODES: Array<InterviewMode | 'All'> = [
  'All',
  'Live Coding',
  'System Design',
  'Debugging & Review',
];
const DIFFICULTY_RANK: Record<Difficulty, number> = { Easy: 1, Medium: 2, Hard: 3 };

export function QuestionBankPage({
  questions,
  completedQuestionIds,
  aiConnected,
  isGenerating,
  generationError,
  onSelectQuestion,
  onGenerateCustomQuestion,
  onOpenAiConfig,
}: QuestionBankPageProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleTrack | 'All'>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | 'All'>('All');
  const [modeFilter, setModeFilter] = useState<InterviewMode | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Solved' | 'Unsolved'>('All');
  const [sortBy, setSortBy] = useState<'default' | 'difficulty' | 'duration'>('default');
  const [generatorOpen, setGeneratorOpen] = useState(false);

  const [genRole, setGenRole] = useState<RoleTrack>('Algorithms & Data Structures');
  const [genDifficulty, setGenDifficulty] = useState<Difficulty>('Medium');
  const [genMode, setGenMode] = useState<InterviewMode>('Live Coding');
  const [topicFocus, setTopicFocus] = useState('');

  const filtered = useMemo(() => {
    let list = filterQuestions(questions, {
      search,
      role: roleFilter,
      difficulty: difficultyFilter,
    });

    if (modeFilter !== 'All') {
      list = list.filter((q) => q.mode === modeFilter);
    }
    if (statusFilter === 'Solved') {
      list = list.filter((q) => completedQuestionIds.has(q.id));
    } else if (statusFilter === 'Unsolved') {
      list = list.filter((q) => !completedQuestionIds.has(q.id));
    }

    if (sortBy === 'difficulty') {
      return [...list].sort(
        (a, b) => DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty],
      );
    }
    if (sortBy === 'duration') {
      return [...list].sort((a, b) => a.estimatedMinutes - b.estimatedMinutes);
    }
    return list;
  }, [questions, search, roleFilter, difficultyFilter, modeFilter, statusFilter, sortBy, completedQuestionIds]);

  const solvedCount = useMemo(
    () => questions.filter((q) => completedQuestionIds.has(q.id)).length,
    [questions, completedQuestionIds],
  );

  const hasActiveFilters =
    Boolean(search) ||
    roleFilter !== 'All' ||
    difficultyFilter !== 'All' ||
    modeFilter !== 'All' ||
    statusFilter !== 'All';

  const resetFilters = () => {
    setSearch('');
    setRoleFilter('All');
    setDifficultyFilter('All');
    setModeFilter('All');
    setStatusFilter('All');
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-7 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950">
            Interview Question Bank
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Curated DSA, frontend, backend, and system design rounds — plus on-demand Gemini
            synthesis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs tabular-nums text-slate-600">
            <span className="font-bold text-emerald-700">{solvedCount}</span>/{questions.length}{' '}
            solved
          </div>

          <button
            type="button"
            onClick={() => setGeneratorOpen((prev) => !prev)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-950 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-600 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Generate AI Question
            {generatorOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Gemini Question Generator */}
      {generatorOpen && (
        <section className="surface-card mt-5 rounded-2xl border-blue-200/80 bg-gradient-to-br from-blue-50/50 via-white to-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                Synthesize a tailored Gemini interview round
              </h2>
              <p className="text-xs text-slate-500">
                Creates problem statement, constraints, starter code in 5 languages, and 3 Socratic
                hints.
              </p>
            </div>
            {!aiConnected && (
              <button
                type="button"
                onClick={onOpenAiConfig}
                className="text-xs font-semibold text-amber-800 underline hover:text-amber-950"
              >
                Add Gemini API Key first
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onGenerateCustomQuestion(genRole, genDifficulty, genMode, topicFocus);
            }}
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12"
          >
            <div className="lg:col-span-3">
              <label htmlFor="gen-role" className="block text-xs font-semibold text-slate-700">
                Role Track
              </label>
              <select
                id="gen-role"
                value={genRole}
                onChange={(e) => setGenRole(e.target.value as RoleTrack)}
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {ROLE_TRACKS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="gen-difficulty" className="block text-xs font-semibold text-slate-700">
                Difficulty
              </label>
              <select
                id="gen-difficulty"
                value={genDifficulty}
                onChange={(e) => setGenDifficulty(e.target.value as Difficulty)}
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="gen-mode" className="block text-xs font-semibold text-slate-700">
                Format
              </label>
              <select
                id="gen-mode"
                value={genMode}
                onChange={(e) => setGenMode(e.target.value as InterviewMode)}
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="Live Coding">Live Coding</option>
                <option value="System Design">System Design</option>
                <option value="Debugging & Review">Debugging &amp; Review</option>
              </select>
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="gen-topic" className="block text-xs font-semibold text-slate-700">
                Topic Focus (optional)
              </label>
              <input
                id="gen-topic"
                type="text"
                value={topicFocus}
                onChange={(e) => setTopicFocus(e.target.value)}
                placeholder="e.g., Tries, DP, SQL indexes"
                className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex items-end lg:col-span-2">
              <button
                type="submit"
                disabled={isGenerating}
                className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4" />
                {isGenerating ? 'Generating...' : 'Generate'}
              </button>
            </div>
          </form>

          {generationError && (
            <p role="alert" className="mt-3 text-xs font-medium text-rose-700">
              {generationError}
            </p>
          )}
        </section>
      )}

      {/* Search & Filter Toolbar */}
      <div className="surface-card mt-6 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <label htmlFor="question-search" className="sr-only">
              Search interview questions
            </label>
            <input
              id="question-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, DSA pattern, or keyword..."
              className="min-h-10 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by role track"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as RoleTrack | 'All')}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="All">All Tracks</option>
            {ROLE_TRACKS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.shortLabel}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by format"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as InterviewMode | 'All')}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            {MODES.map((m) => (
              <option key={m} value={m}>
                {m === 'All' ? 'All Formats' : m}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by completion status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Solved' | 'Unsolved')}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="All">Any Status</option>
            <option value="Solved">Solved</option>
            <option value="Unsolved">Unsolved</option>
          </select>

          <select
            aria-label="Sort questions"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'default' | 'difficulty' | 'duration')}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="default">Sort: Recommended</option>
            <option value="difficulty">Sort: Difficulty</option>
            <option value="duration">Sort: Shortest first</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {DIFFICULTIES.map((diff) => {
              const active = difficultyFilter === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficultyFilter(diff)}
                  aria-pressed={active}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {diff}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="font-mono tabular-nums">
              {filtered.length} of {questions.length} shown
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-blue-600 hover:text-blue-800"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Question Cards Grid */}
      {filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            No matching questions found
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Reset your filters or synthesize a brand-new question with Gemini above.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((q) => {
            const isSolved = completedQuestionIds.has(q.id);
            return (
              <article
                key={q.id}
                onMouseMove={handlePointerCardMove}
                className="pointer-card surface-card surface-card-hover flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DifficultyBadge difficulty={q.difficulty} />
                      <ModeBadge mode={q.mode} />
                      {q.isAiGenerated && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                          <Sparkles className="h-3 w-3" />
                          AI
                        </span>
                      )}
                    </div>

                    {isSolved && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Solved
                      </span>
                    )}
                  </div>

                  <p className="mt-3 text-xs font-medium text-slate-500">
                    {q.role} · {q.category}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-slate-950">
                    {q.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">
                    {q.prompt}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                  <div className="flex items-center gap-3 font-mono text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {q.estimatedMinutes} min
                    </span>
                    <span>{q.optimalComplexity.time}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectQuestion(q)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-950 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-600 whitespace-nowrap"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    {isSolved ? 'Practice Again' : 'Launch Round'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
