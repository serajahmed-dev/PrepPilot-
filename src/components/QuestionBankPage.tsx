import { useMemo, useState } from 'react';
import { Code2, Search, Sparkles } from 'lucide-react';
import type {
  Difficulty,
  InterviewMode,
  InterviewQuestion,
  RoleTrack,
} from '../types/interview';
import { ROLE_TRACKS } from '../data/seedData';
import { filterQuestions } from '../utils/analytics';
import { handlePointerCardMove } from '../hooks/usePointerField';

interface QuestionBankPageProps {
  questions: InterviewQuestion[];
  isGenerating: boolean;
  generationError: string | null;
  onSelectQuestion: (q: InterviewQuestion) => void;
  onGenerateCustomQuestion: (
    role: RoleTrack,
    difficulty: Difficulty,
    mode: InterviewMode,
    topicFocus: string,
  ) => void;
}

const DIFFICULTIES: Array<Difficulty | 'All'> = ['All', 'Easy', 'Medium', 'Hard'];

export function QuestionBankPage({
  questions,
  isGenerating,
  generationError,
  onSelectQuestion,
  onGenerateCustomQuestion,
}: QuestionBankPageProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleTrack | 'All'>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | 'All'>('All');

  const [genRole, setGenRole] = useState<RoleTrack>('Algorithms & Data Structures');
  const [genDifficulty, setGenDifficulty] = useState<Difficulty>('Medium');
  const [genMode, setGenMode] = useState<InterviewMode>('Live Coding');
  const [topicFocus, setTopicFocus] = useState('');

  const filtered = useMemo(
    () =>
      filterQuestions(questions, {
        search,
        role: roleFilter,
        difficulty: difficultyFilter,
      }),
    [questions, search, roleFilter, difficultyFilter],
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950">
            Technical Question Bank
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Browse curated CS &amp; IT interview problems or synthesize a fresh question on any
            topic with Google Gemini.
          </p>
        </div>
        <p className="font-mono text-xs tabular-nums text-slate-500">
          Showing {filtered.length} of {questions.length} prompts
        </p>
      </div>

      {/* Custom Gemini Question Generator Bar */}
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-950">
            Generate a tailored Gemini interview question
          </h2>
          <span className="text-xs text-slate-500">Structured JSON output</span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onGenerateCustomQuestion(genRole, genDifficulty, genMode, topicFocus);
          }}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12"
        >
          <div className="lg:col-span-3">
            <label htmlFor="gen-role" className="block text-xs font-medium text-slate-600">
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
            <label htmlFor="gen-difficulty" className="block text-xs font-medium text-slate-600">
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
            <label htmlFor="gen-mode" className="block text-xs font-medium text-slate-600">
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
            <label htmlFor="gen-topic" className="block text-xs font-medium text-slate-600">
              Optional Topic Focus
            </label>
            <input
              id="gen-topic"
              type="text"
              value={topicFocus}
              onChange={(e) => setTopicFocus(e.target.value)}
              placeholder="e.g., Tries, SQL indexes, React hooks"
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
          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
            {generationError}
          </p>
        )}
      </section>

      {/* Filter Bar */}
      <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
        <div className="relative min-w-[240px] flex-1 max-w-md">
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
            placeholder="Search by title, algorithm, or keyword..."
            className="min-h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="bank-role-filter" className="sr-only">
            Filter by role track
          </label>
          <select
            id="bank-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as RoleTrack | 'All')}
            className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="All">All Engineering Roles</option>
            {ROLE_TRACKS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {DIFFICULTIES.map((diff) => {
              const active = difficultyFilter === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficultyFilter(diff)}
                  aria-pressed={active}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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
        </div>
      </div>

      {/* Question List */}
      {filtered.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            No matching questions found
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Clear your search filters or generate a brand-new question above with Gemini.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setRoleFilter('All');
              setDifficultyFilter('All');
            }}
            className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((q) => (
            <div
              key={q.id}
              onMouseMove={handlePointerCardMove}
              className="pointer-card flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300"
            >
              <div>
                <p className="text-xs text-slate-500">
                  {q.role} · {q.difficulty} · {q.mode} · {q.estimatedMinutes} min
                  {q.isAiGenerated ? ' · AI Generated' : ''}
                </p>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-950">
                  {q.title}
                </h3>
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">
                  {q.prompt}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                <span className="font-mono text-xs text-slate-500">
                  Optimal {q.optimalComplexity.time}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectQuestion(q)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-600 whitespace-nowrap"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  Launch Loop
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
