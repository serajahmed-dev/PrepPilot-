import { useMemo, useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import type {
  InterviewerStrictness,
  StudioConfig,
  ThinkingDepth,
} from '../types/interview';
import {
  buildSystemInstruction,
  DEFAULT_STUDIO_CONFIG,
  EVALUATION_JSON_SCHEMA_PREVIEW,
  QUESTION_JSON_SCHEMA_PREVIEW,
} from '../utils/studioPrompt';

import type { Dispatch, SetStateAction } from 'react';

interface AiStudioConfigPageProps {
  config: StudioConfig;
  onUpdateConfig: Dispatch<SetStateAction<StudioConfig>>;
}

const STRICTNESS_LEVELS: InterviewerStrictness[] = [
  'Encouraging Mentor',
  'Balanced Tech Loop',
  'Bar Raiser',
];

const THINKING_DEPTHS: ThinkingDepth[] = ['LOW', 'MEDIUM', 'HIGH'];

export function AiStudioConfigPage({ config, onUpdateConfig }: AiStudioConfigPageProps) {
  const [activeSchemaTab, setActiveSchemaTab] = useState<'evaluation' | 'question'>('evaluation');
  const [copiedTarget, setCopiedTarget] = useState<'prompt' | 'schema' | null>(null);

  const generatedSystemPrompt = useMemo(() => buildSystemInstruction(config), [config]);

  const activeSchemaJson = useMemo(
    () =>
      JSON.stringify(
        activeSchemaTab === 'evaluation'
          ? EVALUATION_JSON_SCHEMA_PREVIEW
          : QUESTION_JSON_SCHEMA_PREVIEW,
        null,
        2,
      ),
    [activeSchemaTab],
  );

  const handleCopy = async (target: 'prompt' | 'schema', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 1800);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950">
            Google AI Studio Configuration
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Tune PrepPilot AI&apos;s live system instructions, reasoning depth, and interviewer
            persona. Changes immediately govern all mock interview evaluations and question
            synthesis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onUpdateConfig(DEFAULT_STUDIO_CONFIG)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Defaults
        </button>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Live Model & Persona Controls */}
        <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-950">
              Run Settings &amp; Persona
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Active model: <span className="font-mono text-slate-800">{config.model}</span> ·
              Output format: <span className="font-mono text-slate-800">application/json</span>
            </p>
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-5">
            <div>
              <span className="block text-xs font-semibold text-slate-800">
                Interviewer Strictness
              </span>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {STRICTNESS_LEVELS.map((level) => {
                  const active = config.strictness === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => onUpdateConfig((prev) => ({ ...prev, strictness: level }))}
                      aria-pressed={active}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-800">
                Gemini Reasoning Depth (ThinkingLevel)
              </span>
              <p className="mt-0.5 text-xs text-slate-500">
                Higher reasoning depth improves edge-case detection on hard algorithmic proofs.
              </p>
              <div className="mt-2 flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {THINKING_DEPTHS.map((depth) => {
                  const active = config.thinkingDepth === depth;
                  return (
                    <button
                      key={depth}
                      type="button"
                      onClick={() => onUpdateConfig((prev) => ({ ...prev, thinkingDepth: depth }))}
                      aria-pressed={active}
                      className={`flex-1 rounded-md py-1.5 font-mono text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {depth}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="persona-name"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Avatar Interviewer Name
                </label>
                <input
                  id="persona-name"
                  type="text"
                  value={config.interviewerName}
                  onChange={(e) => {
                    const value = e.target.value;
                    onUpdateConfig((prev) => ({ ...prev, interviewerName: value }));
                  }}
                  className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="persona-title"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Interviewer Role Title
                </label>
                <input
                  id="persona-title"
                  type="text"
                  value={config.interviewerTitle}
                  onChange={(e) => {
                    const value = e.target.value;
                    onUpdateConfig((prev) => ({ ...prev, interviewerTitle: value }));
                  }}
                  className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="custom-addendum"
                className="block text-xs font-semibold text-slate-800"
              >
                Custom System Instruction Addendum
              </label>
              <textarea
                id="custom-addendum"
                rows={4}
                value={config.customAddendum}
                onChange={(e) => {
                  const value = e.target.value;
                  onUpdateConfig((prev) => ({ ...prev, customAddendum: value }));
                }}
                placeholder="e.g., Emphasize memory-safe C++ RAII idioms, or focus follow-up probes on distributed SQL consistency."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Right: Live Production System Instructions + Structured JSON Schemas */}
        <section className="space-y-6 lg:col-span-7">
          {/* System Instructions Viewer */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-950">
                  Compiled System Instructions
                </h2>
                <p className="text-xs text-slate-500">
                  Injected server-side into every Gemini API evaluation and question prompt
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('prompt', generatedSystemPrompt)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedTarget === 'prompt' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied Prompt
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Prompt
                  </>
                )}
              </button>
            </div>

            <pre className="mt-4 max-h-72 overflow-auto rounded-lg bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
              <code>{generatedSystemPrompt}</code>
            </pre>
          </div>

          {/* Structured JSON Output Schema Viewer */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setActiveSchemaTab('evaluation')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeSchemaTab === 'evaluation'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Evaluation Rubric Schema
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSchemaTab('question')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeSchemaTab === 'question'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Question Generation Schema
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleCopy('schema', activeSchemaJson)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedTarget === 'schema' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied Schema
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy JSON Schema
                  </>
                )}
              </button>
            </div>

            <pre className="mt-4 max-h-64 overflow-auto rounded-lg bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-slate-200">
              <code>{activeSchemaJson}</code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
