import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  KeyRound,
  Lightbulb,
  Loader2,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  InterviewerStrictness,
  StudioConfig,
  ThinkingDepth,
} from '../types/interview';
import { DEFAULT_STUDIO_CONFIG } from '../utils/studioPrompt';
import {
  clearGeminiApiKey,
  getStoredGeminiKey,
  maskApiKey,
  saveGeminiApiKey,
} from '../utils/geminiKeyStore';
import { InterviewerAvatar } from './InterviewerAvatar';
import type { AiConnectionStatus } from './DashboardShell';

interface AiStudioConfigPageProps {
  config: StudioConfig;
  aiStatus: AiConnectionStatus;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onUpdateConfig: Dispatch<SetStateAction<StudioConfig>>;
  onOpenStudio: () => void;
}

const STRICTNESS_LEVELS: Array<{
  id: InterviewerStrictness;
  summary: string;
  sampleReply: string;
}> = [
  {
    id: 'Encouraging Mentor',
    summary: 'Supportive coaching & gentle nudges',
    sampleReply:
      "You're on the right track with the hash map! Before jumping ahead, what happens if we need to update a key that's already at the front?",
  },
  {
    id: 'Balanced Tech Loop',
    summary: 'Realistic SWE/IT interview bar',
    sampleReply:
      'Clean approach. Can you verify the time complexity of eviction here and walk me through an empty-input edge case?',
  },
  {
    id: 'Bar Raiser',
    summary: 'Strict senior edge-case & scale probes',
    sampleReply:
      'This works for single-threaded inputs. How would you redesign the data structure to avoid lock contention at 100K writes/sec?',
  },
];

const THINKING_DEPTHS: Array<{ id: ThinkingDepth; hint: string }> = [
  { id: 'LOW', hint: 'Fast responses' },
  { id: 'MEDIUM', hint: 'Balanced rigor' },
  { id: 'HIGH', hint: 'Deep analysis' },
];

const MODEL_PRESETS = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Recommended)' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (AI Studio default)' },
  { id: 'gemini-3.5-pro', label: 'Gemini 3.5 Pro (Deep reasoning)' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Legacy)' },
];

export function AiStudioConfigPage({
  config,
  aiStatus,
  authFetch,
  onUpdateConfig,
  onOpenStudio,
}: AiStudioConfigPageProps) {
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [rememberKey, setRememberKey] = useState(false);
  const [savedMask, setSavedMask] = useState('');
  const [keySavedFlash, setKeySavedFlash] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    const stored = getStoredGeminiKey();
    setSavedMask(maskApiKey(stored.key));
    setRememberKey(stored.remember);
  }, [aiStatus.hasBrowserApiKey]);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = apiKeyDraft.trim();
    if (!trimmed) return;
    saveGeminiApiKey(trimmed, rememberKey);
    setSavedMask(maskApiKey(trimmed));
    setApiKeyDraft('');
    setTestResult(null);
    setKeySavedFlash(true);
    window.setTimeout(() => setKeySavedFlash(false), 2000);
  };

  const handleClearKey = () => {
    clearGeminiApiKey();
    setSavedMask('');
    setApiKeyDraft('');
    setTestResult(null);
  };

  const handleTestConnection = async () => {
    const draftedKey = apiKeyDraft.trim();
    if (!draftedKey && !aiStatus.hasBrowserApiKey && !aiStatus.hasServerApiKey) {
      setTestResult({
        ok: false,
        message: 'Paste your Gemini API key above first, then click Test Connection.',
      });
      return;
    }

    setTestingKey(true);
    setTestResult(null);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 16000);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (draftedKey) {
        headers['x-gemini-api-key'] = draftedKey;
      }

      const res = await authFetch('/api/interview/test-key', {
        method: 'POST',
        headers,
        body: JSON.stringify({ model: config.model }),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json')
        ? ((await res.json()) as {
            ok?: boolean;
            model?: string;
            latencyMs?: number;
            error?: string;
          })
        : { ok: false, error: `Server returned an unexpected response (${res.status}).` };

      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Gemini connection test failed.');
      }

      // Auto-save newly typed key once verified so the tutor works right away
      if (draftedKey) {
        saveGeminiApiKey(draftedKey, rememberKey);
        setSavedMask(maskApiKey(draftedKey));
        setApiKeyDraft('');
      }

      // Auto-switch to the working model if fallback kicked in
      if (data.model && data.model !== config.model) {
        onUpdateConfig((prev) => ({ ...prev, model: data.model! }));
      }

      const speedText = data.latencyMs ? ` (${(data.latencyMs / 1000).toFixed(1)}s)` : '';
      setTestResult({
        ok: true,
        message: `Connected cleanly using ${data.model || config.model}${speedText}. Your AI tutor is ready!`,
      });
    } catch (err) {
      const isAbort = (err as { name?: string })?.name === 'AbortError';
      setTestResult({
        ok: false,
        message: isAbort
          ? 'Connection timed out after 16s. Check your internet connection or verify your Gemini API key.'
          : (err as Error).message || 'Could not reach Gemini with this key.',
      });
    } finally {
      window.clearTimeout(timeoutId);
      setTestingKey(false);
    }
  };

  const isConnected = aiStatus.hasBrowserApiKey || aiStatus.hasServerApiKey;
  const activeStrictness =
    STRICTNESS_LEVELS.find((s) => s.id === config.strictness) || STRICTNESS_LEVELS[1];
  const isPresetModel = MODEL_PRESETS.some((p) => p.id === config.model);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-7 sm:px-6 lg:px-8">
      {/* Clean Student-Friendly Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
            <Sparkles className="h-3 w-3" />
            AI Tutor Setup
          </div>
          <h1 className="mt-2.5 font-display text-3xl font-bold tracking-tight text-slate-950">
            Connect Your Gemini AI Tutor
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Add your Gemini API key to activate real-time Socratic hints, clarifying chat, custom
            DSA practice questions, and detailed feedback on your solutions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onUpdateConfig(DEFAULT_STUDIO_CONFIG)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Defaults
        </button>
      </div>

      {/* Gemini API Key Connection Card */}
      <section className="surface-card mt-6 overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                isConnected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                Gemini API Key
              </h2>
              <p className="text-xs text-slate-500">
                {aiStatus.hasBrowserApiKey
                  ? `Active browser key (${savedMask}) · ${rememberKey ? 'Saved on this device' : 'This session only'}`
                  : aiStatus.hasServerApiKey
                    ? 'Using server-configured Gemini API key from your environment.'
                    : 'Paste a free key from Google AI Studio to turn on live tutoring.'}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap ${
              testResult?.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : isConnected
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                testResult?.ok
                  ? 'bg-emerald-500'
                  : isConnected
                    ? 'bg-blue-500'
                    : 'bg-amber-500'
              }`}
            />
            {testResult?.ok ? 'Verified & Ready' : isConnected ? 'Key Added' : 'Not Connected'}
          </span>
        </div>

        <div className="p-6">
          <form onSubmit={handleSaveKey} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-7">
                <label
                  htmlFor="gemini-api-key-input"
                  className="block text-xs font-semibold text-slate-800"
                >
                  {savedMask ? 'Update Gemini API Key' : 'Paste Your Gemini API Key'}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="gemini-api-key-input"
                    type={showKey ? 'text' : 'password'}
                    value={apiKeyDraft}
                    onChange={(e) => {
                      setApiKeyDraft(e.target.value);
                      if (testResult) setTestResult(null);
                    }}
                    placeholder={savedMask ? `Saved key: ${savedMask}` : 'AIzaSy...'}
                    autoComplete="off"
                    spellCheck={false}
                    className="min-h-11 w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 font-mono text-sm text-slate-950 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-end gap-2 md:col-span-5">
                <button
                  type="submit"
                  disabled={!apiKeyDraft.trim() || testingKey}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                >
                  {keySavedFlash ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      Saved
                    </>
                  ) : (
                    'Save Key'
                  )}
                </button>

                <button
                  type="button"
                  disabled={testingKey}
                  onClick={() => void handleTestConnection()}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
                >
                  {testingKey ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Testing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Test Connection
                    </>
                  )}
                </button>

                {aiStatus.hasBrowserApiKey && (
                  <button
                    type="button"
                    onClick={handleClearKey}
                    aria-label="Remove saved browser API key"
                    title="Remove saved browser API key"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={rememberKey}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setRememberKey(checked);
                    const stored = getStoredGeminiKey();
                    if (stored.key) {
                      saveGeminiApiKey(stored.key, checked);
                    }
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Remember key in this browser</span>
              </label>

              <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Stored privately in your browser and sent only to your local app.
              </p>
            </div>
          </form>

          {testResult && (
            <div
              role="status"
              className={`mt-4 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
                testResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}
        </div>
      </section>

      {/* Main 2-Column Tutor Preferences + Clean Live Preview */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Tutor Customization */}
        <section className="surface-card space-y-5 rounded-2xl p-6 lg:col-span-6">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950">
              Tutor Personality &amp; Model
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Adjust how strict, fast, and supportive your AI interviewer feels.
            </p>
          </div>

          <div className="space-y-5 border-t border-slate-100 pt-5">
            {/* Model Picker */}
            <div>
              <label
                htmlFor="gemini-model-select"
                className="block text-xs font-semibold text-slate-800"
              >
                Gemini Model
              </label>
              <select
                id="gemini-model-select"
                value={config.model}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({ ...prev, model: e.target.value }))
                }
                className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {MODEL_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
                {!isPresetModel && (
                  <option value={config.model}>{config.model} (Auto-detected)</option>
                )}
              </select>
            </div>

            {/* Coaching Strictness */}
            <div>
              <span className="block text-xs font-semibold text-slate-800">Coaching Style</span>
              <div className="mt-2 space-y-2">
                {STRICTNESS_LEVELS.map((level) => {
                  const active = config.strictness === level.id;
                  return (
                    <button
                      key={level.id}
                      type="button"
                      onClick={() => onUpdateConfig((prev) => ({ ...prev, strictness: level.id }))}
                      aria-pressed={active}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-50/70 text-blue-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold">{level.id}</p>
                        <p
                          className={`mt-0.5 text-[11px] ${
                            active ? 'text-blue-700/80' : 'text-slate-500'
                          }`}
                        >
                          {level.summary}
                        </p>
                      </div>
                      <span
                        className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                          active
                            ? 'border-blue-600 bg-blue-600 ring-2 ring-blue-100'
                            : 'border-slate-300'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Response Depth */}
            <div>
              <span className="block text-xs font-semibold text-slate-800">Response Depth</span>
              <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
                {THINKING_DEPTHS.map((depth) => {
                  const active = config.thinkingDepth === depth.id;
                  return (
                    <button
                      key={depth.id}
                      type="button"
                      onClick={() =>
                        onUpdateConfig((prev) => ({ ...prev, thinkingDepth: depth.id }))
                      }
                      aria-pressed={active}
                      className={`rounded-lg py-2 text-center transition-colors ${
                        active
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      <span className="block text-xs font-bold">{depth.id}</span>
                      <span className="block text-[10px] text-slate-500">{depth.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Name & Title */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="persona-name"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Tutor Name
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
                  Tutor Title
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

            {/* Optional Focus Note */}
            <div>
              <label
                htmlFor="custom-addendum"
                className="block text-xs font-semibold text-slate-800"
              >
                Personal Study Goal (optional)
              </label>
              <textarea
                id="custom-addendum"
                rows={2}
                value={config.customAddendum}
                onChange={(e) => {
                  const value = e.target.value;
                  onUpdateConfig((prev) => ({ ...prev, customAddendum: value }));
                }}
                placeholder="e.g., Preparing for Java backend internships, explain time complexity clearly."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Right: Student-Friendly Live Tutor Preview */}
        <section className="flex flex-col gap-5 lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1222] p-5 text-slate-100 shadow-md">
            <p className="mb-3 font-mono text-[11px] font-semibold tracking-wider text-blue-300 uppercase">
              Tutor Preview
            </p>
            <InterviewerAvatar
              variant="hero"
              state={testingKey ? 'thinking' : testResult?.ok ? 'impressed' : 'idle'}
              name={config.interviewerName || 'Maya Chen'}
              title={config.interviewerTitle || 'Principal Software Engineer'}
              speechText={activeStrictness.sampleReply}
              showFooter={false}
            />
          </div>

          <div className="surface-card rounded-2xl p-6">
            <h2 className="font-display text-base font-bold text-slate-950">
              What your Gemini AI Tutor powers
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  icon: Lightbulb,
                  title: 'Socratic Code Hints',
                  desc: 'Reads your current code draft and nudges you without spoiling the answer.',
                },
                {
                  icon: MessageSquare,
                  title: 'Interactive Q&A Chat',
                  desc: 'Ask about constraints, edge cases, brute force, or Big-O trade-offs anytime.',
                },
                {
                  icon: Sparkles,
                  title: 'Custom DSA Rounds',
                  desc: 'Generate fresh interview questions on any topic in 5 languages.',
                },
                {
                  icon: Code2,
                  title: 'Solution Grading',
                  desc: 'Get detailed feedback across correctness, complexity, quality, and edge cases.',
                },
              ].map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
                  >
                    <Icon className="h-4 w-4 text-blue-600" />
                    <p className="mt-2 text-xs font-bold text-slate-950">{feature.title}</p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-slate-600">
                      {feature.desc}
                    </p>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenStudio}
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-600"
            >
              Open Interview Studio
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
