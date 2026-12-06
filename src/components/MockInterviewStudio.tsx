import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  CheckCircle2,
  Clock,
  Lightbulb,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  AvatarState,
  ChatMessage,
  EvaluationResult,
  InterviewQuestion,
  InterviewSessionRecord,
  ProgrammingLanguage,
  StudioConfig,
} from '../types/interview';
import { InterviewerAvatar } from './InterviewerAvatar';

interface MockInterviewStudioProps {
  question: InterviewQuestion;
  studioConfig: StudioConfig;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onSessionCompleted: (record: InterviewSessionRecord) => void;
  onRequestNextQuestion: () => void;
  onActivityChange?: (state: AvatarState, note: string) => void;
  isGeneratingNext: boolean;
}

type LeftPanelTab = 'prompt' | 'hints' | 'chat' | 'evaluation';

interface LocalTestResult {
  label: string;
  passed: boolean;
  expected: string;
  actual: string;
}

const LANGUAGES: Array<{ id: ProgrammingLanguage; label: string; monacoId: string }> = [
  { id: 'javascript', label: 'JavaScript', monacoId: 'javascript' },
  { id: 'typescript', label: 'TypeScript', monacoId: 'typescript' },
  { id: 'python', label: 'Python', monacoId: 'python' },
  { id: 'java', label: 'Java', monacoId: 'java' },
  { id: 'cpp', label: 'C++', monacoId: 'cpp' },
];

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MockInterviewStudio({
  question,
  studioConfig,
  authFetch,
  onSessionCompleted,
  onRequestNextQuestion,
  onActivityChange,
  isGeneratingNext,
}: MockInterviewStudioProps) {
  const [language, setLanguage] = useState<ProgrammingLanguage>('javascript');
  const [code, setCode] = useState<string>(question.starterCode.javascript);
  const [explanation, setExplanation] = useState<string>('');
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('prompt');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState<boolean>(true);
  const [revealedHintsCount, setRevealedHintsCount] = useState<number>(0);
  const [aiHints, setAiHints] = useState<Array<{ focusArea: string; hint: string }>>([]);
  const [loadingHint, setLoadingHint] = useState<boolean>(false);
  const [hintError, setHintError] = useState<string | null>(null);

  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [sendingChat, setSendingChat] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);

  const [localTestResults, setLocalTestResults] = useState<LocalTestResult[] | null>(null);
  const [localRunError, setLocalRunError] = useState<string | null>(null);

  const [avatarState, setAvatarState] = useState<AvatarState>('speaking');
  const [avatarSpeech, setAvatarSpeech] = useState<string>(question.interviewerIntro);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);

  const typingTimeoutRef = useRef<number | null>(null);
  const speakTimeoutRef = useRef<number | null>(null);

  // Reset studio state cleanly when question changes
  useEffect(() => {
    const defaultLang: ProgrammingLanguage = question.localTestRunner ? 'javascript' : 'typescript';
    setLanguage(defaultLang);
    setCode(question.starterCode[defaultLang] || question.starterCode.javascript || '');
    setExplanation('');
    setLeftTab('prompt');
    setElapsedSeconds(0);
    setTimerRunning(true);
    setRevealedHintsCount(0);
    setAiHints([]);
    setHintError(null);
    setEvaluation(null);
    setEvaluationError(null);
    setLocalTestResults(null);
    setLocalRunError(null);
    setChatError(null);
    setChatHistory([
      {
        id: `intro-${question.id}`,
        sender: 'interviewer',
        text: question.interviewerIntro,
        timestamp: '00:00',
      },
    ]);
    setAvatarSpeech(question.interviewerIntro);
    setAvatarState('speaking');

    const settle = window.setTimeout(() => {
      setAvatarState('idle');
    }, 3200);
    return () => window.clearTimeout(settle);
  }, [question]);

  // Session stopwatch
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Optional browser speech synthesis when voice is toggled on
  const speakText = useCallback(
    (text: string, targetState: AvatarState = 'speaking') => {
      setAvatarSpeech(text);
      setAvatarState(targetState);

      if (speakTimeoutRef.current) {
        window.clearTimeout(speakTimeoutRef.current);
      }

      if (voiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.rate = 1.02;
          utterance.onend = () => {
            setAvatarState((prev) => (prev === 'speaking' ? 'idle' : prev));
          };
          window.speechSynthesis.speak(utterance);
          return;
        } catch {
          // Fall back to visual speaking cadence if speech synthesis is unavailable
        }
      }

      if (targetState === 'speaking') {
        speakTimeoutRef.current = window.setTimeout(() => {
          setAvatarState('idle');
        }, 3600);
      }
    },
    [voiceEnabled],
  );

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      if (speakTimeoutRef.current) window.clearTimeout(speakTimeoutRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const handleLanguageChange = (nextLang: ProgrammingLanguage) => {
    setLanguage(nextLang);
    setCode(question.starterCode[nextLang] || '');
    setLocalTestResults(null);
    setLocalRunError(null);
  };

  const handleCodeChange = (nextVal: string | undefined) => {
    setCode(nextVal ?? '');
    if (!isEvaluating) {
      setAvatarState('listening');
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = window.setTimeout(() => {
        setAvatarState((prev) => (prev === 'listening' ? 'idle' : prev));
      }, 1500);
    }
  };

  const handleRunLocalTests = () => {
    if (!question.localTestRunner || language !== 'javascript') return;
    setLocalRunError(null);

    try {
      const fnName = question.localTestRunner.functionName;
      const factory = new Function(`${code}\nreturn typeof ${fnName} === "function" ? ${fnName} : null;`);
      const candidateFn = factory();
      if (typeof candidateFn !== 'function') {
        setLocalRunError(`Could not find function "${fnName}" in your JavaScript code.`);
        setLocalTestResults(null);
        return;
      }

      const results: LocalTestResult[] = question.localTestRunner.cases.map((tc) => {
        try {
          const args = JSON.parse(tc.argsExpr);
          const actualVal = candidateFn(...args);
          const actualJson = JSON.stringify(actualVal);
          return {
            label: tc.label,
            passed: actualJson === tc.expectedJson,
            expected: tc.expectedJson,
            actual: actualJson ?? 'undefined',
          };
        } catch (err) {
          return {
            label: tc.label,
            passed: false,
            expected: tc.expectedJson,
            actual: `Error: ${(err as Error).message}`,
          };
        }
      });

      setLocalTestResults(results);
      const passedCount = results.filter((r) => r.passed).length;
      if (passedCount === results.length) {
        onActivityChange?.('impressed', `All ${passedCount} local JS checks passed`);
        speakText(
          `All ${passedCount} local sanity checks passed. Add your time and space complexity notes, then submit for full rubric evaluation.`,
          'impressed',
        );
      } else {
        onActivityChange?.(
          'encouraging',
          `${passedCount}/${results.length} local checks passed — refining solution`,
        );
        speakText(
          `${passedCount} of ${results.length} local checks passed. Inspect the failing edge case and trace your loop invariants.`,
          'encouraging',
        );
      }
    } catch (err) {
      setLocalRunError(`Syntax or runtime error: ${(err as Error).message}`);
      setLocalTestResults(null);
    }
  };

  const handleRevealCuratedHint = () => {
    if (revealedHintsCount >= question.socraticHints.length) return;
    const nextHint = question.socraticHints[revealedHintsCount];
    setRevealedHintsCount((prev) => prev + 1);
    onActivityChange?.('encouraging', `Shared guided hint ${revealedHintsCount + 1}`);
    speakText(nextHint, 'encouraging');
  };

  const handleRequestAiHint = async () => {
    setLoadingHint(true);
    setHintError(null);
    setAvatarState('thinking');
    setAvatarSpeech('Reviewing your current draft to give a targeted Socratic nudge...');
    onActivityChange?.('thinking', 'Analyzing code draft for a Socratic hint...');

    try {
      const response = await authFetch('/api/interview/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          code,
          language,
          hintLevel: Math.min(3, revealedHintsCount + aiHints.length + 1),
          studioConfig,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not fetch AI hint.');
      }
      setAiHints((prev) => [...prev, { focusArea: data.focusArea, hint: data.hint }]);
      onActivityChange?.('encouraging', `Hint ready: ${data.focusArea}`);
      speakText(data.hint, 'encouraging');
    } catch (err) {
      setHintError((err as Error).message);
      setAvatarState('idle');
      onActivityChange?.('idle', 'Ready in studio.');
    } finally {
      setLoadingHint(false);
    }
  };

  const handleSendChat = async (customMessage?: string) => {
    const trimmed = (customMessage ?? chatInput).trim();
    if (!trimmed || sendingChat) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'candidate',
      text: trimmed,
      timestamp: formatTimer(elapsedSeconds),
    };

    const updatedHistory = [...chatHistory, userMsg];
    setChatHistory(updatedHistory);
    if (!customMessage) setChatInput('');
    setSendingChat(true);
    setChatError(null);
    setAvatarState('thinking');
    setAvatarSpeech('Thinking through your question...');
    onActivityChange?.('thinking', 'Responding to clarifying question...');

    try {
      const response = await authFetch('/api/interview/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          code,
          language,
          history: updatedHistory,
          message: trimmed,
          studioConfig,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Interviewer response failed.');
      }
      const replyMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'interviewer',
        text: data.reply,
        timestamp: formatTimer(elapsedSeconds),
      };
      setChatHistory((prev) => [...prev, replyMsg]);
      const nextMood = (data.mood as AvatarState) || 'speaking';
      onActivityChange?.(nextMood, 'Answered clarifying question in studio.');
      speakText(data.reply, nextMood);
    } catch (err) {
      setChatError((err as Error).message);
      setAvatarState('idle');
      onActivityChange?.('idle', 'Ready in studio.');
    } finally {
      setSendingChat(false);
    }
  };

  const handleSubmitEvaluation = async () => {
    if (!code.trim() && !explanation.trim()) {
      setEvaluationError('Write your solution code or architectural explanation before submitting.');
      return;
    }

    setIsEvaluating(true);
    setEvaluationError(null);
    setAvatarState('thinking');
    setAvatarSpeech(
      `Evaluating your ${language} solution against correctness, complexity, edge cases, and code quality criteria...`,
    );
    onActivityChange?.('thinking', `Grading ${question.title} with Gemini rubric...`);

    try {
      const durationMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
      const totalHints = revealedHintsCount + aiHints.length;

      const response = await authFetch('/api/interview/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          code,
          language,
          explanation,
          hintsUsed: totalHints,
          durationMinutes,
          studioConfig,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gemini evaluation failed.');
      }

      const result = data.evaluation as EvaluationResult;
      setEvaluation(result);
      setLeftTab('evaluation');
      setTimerRunning(false);
      speakText(result.interviewerFeedback, result.avatarMood);

      const sessionRecord: InterviewSessionRecord = {
        id: `sess-${Date.now()}`,
        questionId: question.id,
        questionTitle: question.title,
        role: question.role,
        difficulty: question.difficulty,
        language,
        completedAt: new Date().toISOString(),
        durationMinutes,
        hintsUsed: totalHints,
        codeSnapshot: code,
        explanationSnapshot: explanation,
        evaluation: result,
      };
      onSessionCompleted(sessionRecord);
    } catch (err) {
      setEvaluationError((err as Error).message);
      setAvatarState('idle');
    } finally {
      setIsEvaluating(false);
    }
  };

  const activeMonacoLang = useMemo(
    () => LANGUAGES.find((l) => l.id === language)?.monacoId || 'javascript',
    [language],
  );

  const totalHintsUsed = revealedHintsCount + aiHints.length;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Studio Context Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <p className="text-xs text-slate-500">
            {question.role} · {question.category} · {question.difficulty} · {question.mode}
          </p>
          <h1 className="mt-1 truncate font-display text-2xl font-bold tracking-tight text-slate-950">
            {question.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Stopwatch */}
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
            <Clock className="h-4 w-4 text-slate-500" />
            <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
              {formatTimer(elapsedSeconds)}
            </span>
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              aria-label={timerRunning ? 'Pause interview timer' : 'Resume interview timer'}
              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
          </div>

          <button
            type="button"
            disabled={isGeneratingNext}
            onClick={onRequestNextQuestion}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            {isGeneratingNext ? 'Generating...' : 'New AI Question'}
          </button>
        </div>
      </div>

      {/* Main 2-Zone Interview Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Zone: Live Avatar + Problem / Hints / Chat / Evaluation */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          <InterviewerAvatar
            variant="studio"
            state={avatarState}
            name={studioConfig.interviewerName}
            title={studioConfig.interviewerTitle}
            speechText={avatarSpeech}
            voiceEnabled={voiceEnabled}
            onToggleVoice={handleToggleVoice}
          />

          <div className="flex flex-1 flex-col rounded-xl border border-slate-200 bg-white">
            {/* Segmented Left Pane Tabs */}
            <div
              role="tablist"
              aria-label="Interview workspace panels"
              className="flex items-center gap-1 border-b border-slate-200 bg-slate-50/70 p-2"
            >
              {(
                [
                  { id: 'prompt', label: 'Prompt' },
                  { id: 'hints', label: `Hints (${totalHintsUsed})` },
                  { id: 'chat', label: 'Ask Interviewer' },
                  ...(evaluation ? [{ id: 'evaluation', label: `Score ${evaluation.overallScore}` }] : []),
                ] as Array<{ id: LeftPanelTab; label: string }>
              ).map((tab) => {
                const active = leftTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLeftTab(tab.id)}
                    className={`flex-1 rounded-md px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                      active
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab Panel Content */}
            <div className="max-h-[580px] overflow-y-auto p-5">
              {leftTab === 'prompt' && (
                <div className="space-y-5 text-sm leading-relaxed text-slate-700">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-950">
                      Problem Statement
                    </h2>
                    <p className="mt-2 whitespace-pre-line">{question.prompt}</p>
                  </div>

                  {question.examples.length > 0 && (
                    <div className="space-y-3 border-t border-slate-100 pt-4">
                      <h3 className="text-xs font-semibold text-slate-900">Examples</h3>
                      {question.examples.map((ex, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800"
                        >
                          <p>
                            <span className="font-semibold text-slate-500">Input:</span> {ex.input}
                          </p>
                          <p className="mt-1">
                            <span className="font-semibold text-slate-500">Output:</span>{' '}
                            {ex.output}
                          </p>
                          {ex.explanation && (
                            <p className="mt-1.5 font-sans text-slate-600">{ex.explanation}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-slate-100 pt-4">
                    <h3 className="text-xs font-semibold text-slate-900">Constraints</h3>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                      {question.constraints.map((c, idx) => (
                        <li key={idx} className="font-mono">
                          · {c}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="border-t border-slate-100 pt-4">
                    <h3 className="text-xs font-semibold text-slate-900">
                      What {studioConfig.interviewerName} evaluates
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                      {question.evaluationRubric.map((item, idx) => (
                        <li key={idx}>
                          {idx + 1}. {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {leftTab === 'hints' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-600">
                      Progressive Socratic hints nudge your thinking without giving away the code.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={revealedHintsCount >= question.socraticHints.length}
                      onClick={handleRevealCuratedHint}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                      {revealedHintsCount >= question.socraticHints.length
                        ? 'All Built-In Hints Shown'
                        : `Reveal Hint ${revealedHintsCount + 1} of ${question.socraticHints.length}`}
                    </button>

                    <button
                      type="button"
                      disabled={loadingHint}
                      onClick={handleRequestAiHint}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {loadingHint ? 'Analyzing code...' : 'Ask Gemini for Code Hint'}
                    </button>
                  </div>

                  {hintError && (
                    <p role="alert" className="text-xs font-medium text-red-700">
                      {hintError}
                    </p>
                  )}

                  {revealedHintsCount === 0 && aiHints.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                      No hints requested yet. Try sketching your approach first, or unlock a guided
                      hint when you get stuck.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {question.socraticHints.slice(0, revealedHintsCount).map((hint, idx) => (
                        <div
                          key={`curated-${idx}`}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-800"
                        >
                          <p className="text-xs font-semibold text-slate-500">
                            Guided Hint {idx + 1}
                          </p>
                          <p className="mt-1 leading-relaxed">{hint}</p>
                        </div>
                      ))}

                      {aiHints.map((item, idx) => (
                        <div
                          key={`ai-${idx}`}
                          className="rounded-lg border border-blue-200 bg-blue-50/50 p-3.5 text-sm text-slate-900"
                        >
                          <p className="text-xs font-semibold text-blue-700">
                            Gemini Context Hint · {item.focusArea}
                          </p>
                          <p className="mt-1 leading-relaxed">{item.hint}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {leftTab === 'chat' && (
                <div className="flex h-[440px] flex-col justify-between gap-3">
                  <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                    {chatHistory.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-lg p-3 text-sm ${
                          msg.sender === 'candidate'
                            ? 'ml-6 bg-blue-600 text-white'
                            : 'mr-4 border border-slate-200 bg-slate-50 text-slate-800'
                        }`}
                      >
                        <p
                          className={`text-[11px] font-medium ${
                            msg.sender === 'candidate' ? 'text-blue-100' : 'text-slate-500'
                          }`}
                        >
                          {msg.sender === 'candidate' ? 'You' : studioConfig.interviewerName} ·{' '}
                          <span className="font-mono tabular-nums">{msg.timestamp}</span>
                        </p>
                        <p className="mt-1 leading-relaxed">{msg.text}</p>
                      </div>
                    ))}
                  </div>

                  {chatError && (
                    <p role="alert" className="text-xs font-medium text-red-700">
                      {chatError}
                    </p>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendChat();
                    }}
                    className="flex items-center gap-2 border-t border-slate-200 pt-3"
                  >
                    <label htmlFor="interviewer-chat-input" className="sr-only">
                      Ask clarifying question to interviewer
                    </label>
                    <input
                      id="interviewer-chat-input"
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask about edge cases, scale, or trade-offs..."
                      className="min-h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={sendingChat || !chatInput.trim()}
                      aria-label="Send message to interviewer"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              )}

              {leftTab === 'evaluation' && evaluation && (
                <div className="space-y-5 text-sm">
                  {/* Overall Verdict Header */}
                  <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500">Gemini Rubric Verdict</p>
                      <p
                        className={`mt-1 font-display text-xl font-bold ${
                          evaluation.verdict === 'Strong Hire' || evaluation.verdict === 'Hire'
                            ? 'text-emerald-700'
                            : evaluation.verdict === 'Borderline'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {evaluation.verdict}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Overall Score</p>
                      <p className="font-mono text-3xl font-bold tabular-nums text-slate-950">
                        {evaluation.overallScore}
                        <span className="text-sm font-normal text-slate-400">/100</span>
                      </p>
                    </div>
                  </div>

                  {/* Complexity Detection */}
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div>
                      <p className="text-slate-500">Detected Time</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-900">
                        {evaluation.timeComplexityDetected}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Detected Space</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-900">
                        {evaluation.spaceComplexityDetected}
                      </p>
                    </div>
                  </div>

                  {/* 5 Rubric Bars */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold text-slate-900">Dimension Breakdown</h3>
                    {(
                      [
                        ['Correctness', evaluation.rubricBreakdown.correctness],
                        ['Time & Space Complexity', evaluation.rubricBreakdown.timeSpaceComplexity],
                        ['Code Quality', evaluation.rubricBreakdown.codeQuality],
                        ['Edge Cases', evaluation.rubricBreakdown.edgeCases],
                        ['Communication', evaluation.rubricBreakdown.communication],
                      ] as Array<[string, number]>
                    ).map(([label, val]) => (
                      <div key={label}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-700">{label}</span>
                          <span className="font-mono font-semibold tabular-nums text-slate-900">
                            {val}/100
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              val >= 80
                                ? 'bg-emerald-600'
                                : val >= 60
                                  ? 'bg-blue-600'
                                  : 'bg-amber-600'
                            }`}
                            style={{ width: `${Math.max(4, Math.min(100, val))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Strengths & Improvements */}
                  <div className="space-y-3 border-t border-slate-100 pt-4 text-xs">
                    <div>
                      <h3 className="font-semibold text-emerald-800">Strengths</h3>
                      <ul className="mt-1.5 space-y-1 text-slate-700">
                        {evaluation.strengths.map((s, idx) => (
                          <li key={idx}>+ {s}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="font-semibold text-amber-800">Actionable Improvements</h3>
                      <ul className="mt-1.5 space-y-1 text-slate-700">
                        {evaluation.improvements.map((imp, idx) => (
                          <li key={idx}>· {imp}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="font-semibold text-slate-900">Optimal Reference Strategy</h3>
                      <p className="mt-1 leading-relaxed text-slate-600">
                        {evaluation.optimalApproach}
                      </p>
                    </div>
                  </div>

                  {/* Follow-up Question Prompt */}
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <p className="font-semibold text-slate-900">Follow-Up Probe</p>
                    <p className="mt-1 leading-relaxed text-slate-700">
                      {evaluation.followUpQuestion}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setLeftTab('chat');
                        setChatInput(`Regarding your follow-up: `);
                      }}
                      className="mt-2.5 inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:text-blue-800"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Respond in Interviewer Chat
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Zone: Monaco Code Editor + Local Runner + Explanation + Submit */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#0F172A]">
            {/* Editor Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <label htmlFor="language-select" className="sr-only">
                  Programming Language
                </label>
                <select
                  id="language-select"
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value as ProgrammingLanguage)}
                  className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setCode(question.starterCode[language] || '')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>

              <div className="flex items-center gap-2">
                {question.localTestRunner && language === 'javascript' && (
                  <button
                    type="button"
                    onClick={handleRunLocalTests}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5 text-emerald-400" />
                    Run JS Checks
                  </button>
                )}
              </div>
            </div>

            {/* Monaco Editor Container */}
            <div data-testid="monaco-editor-container" className="h-[360px] w-full">
              <Editor
                height="360px"
                language={activeMonacoLang}
                value={code}
                theme="vs-dark"
                onChange={handleCodeChange}
                loading={
                  <div className="flex h-full items-center justify-center bg-[#0F172A] font-mono text-xs text-slate-400">
                    Loading Monaco code editor...
                  </div>
                }
                options={{
                  minimap: { enabled: false },
                  fontSize: 13.5,
                  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                  lineHeight: 22,
                  padding: { top: 14, bottom: 14 },
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  tabSize: 2,
                  wordWrap: 'on',
                }}
              />
            </div>

            {/* Local JS Sanity Check Output */}
            {(localTestResults || localRunError) && (
              <div className="border-t border-slate-800 bg-slate-950 px-4 py-3 text-xs">
                {localRunError ? (
                  <p className="font-mono text-red-400">{localRunError}</p>
                ) : (
                  <div className="space-y-1.5">
                    {localTestResults?.map((res, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 font-mono"
                      >
                        <span className="inline-flex items-center gap-1.5 text-slate-200">
                          {res.passed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-red-400" />
                          )}
                          {res.label}
                        </span>
                        <span className={res.passed ? 'text-emerald-400' : 'text-red-300'}>
                          {res.passed ? 'PASS' : `Got ${res.actual}, expected ${res.expected}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Written Technical Explanation & Complexity Justification */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <label
              htmlFor="complexity-explanation"
              className="block text-xs font-semibold text-slate-900"
            >
              Approach &amp; Complexity Explanation (graded for Technical Communication)
            </label>
            <textarea
              id="complexity-explanation"
              rows={3}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Explain your algorithm, time/space complexity (e.g., O(N) time, O(1) space), key trade-offs, and edge cases..."
              className="mt-2 w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />

            {evaluationError && (
              <div
                role="alert"
                className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                <span>{evaluationError}</span>
                <button
                  type="button"
                  onClick={handleSubmitEvaluation}
                  className="font-semibold underline whitespace-nowrap"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Strictness: <span className="font-medium text-slate-800">{studioConfig.strictness}</span> ·
                Reasoning: <span className="font-mono text-slate-800">{studioConfig.thinkingDepth}</span>
              </p>

              <button
                type="button"
                disabled={isEvaluating}
                onClick={handleSubmitEvaluation}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                {isEvaluating ? 'Evaluating with Gemini...' : 'Submit for AI Evaluation'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
