import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lightbulb,
  Loader2,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  TerminalSquare,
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
import { DifficultyBadge, ModeBadge, VerdictBadge } from './uiBadges';
import { useVoiceDictation } from '../hooks/useVoiceDictation';

interface MockInterviewStudioProps {
  question: InterviewQuestion;
  allQuestions: InterviewQuestion[];
  completedQuestionIds: Set<string>;
  studioConfig: StudioConfig;
  aiConnected: boolean;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onSelectQuestion: (q: InterviewQuestion) => void;
  onSessionCompleted: (record: InterviewSessionRecord) => void;
  onOpenAiConfig: () => void;
  onRequestNextQuestion: () => void;
  onActivityChange?: (state: AvatarState, note: string) => void;
  isGeneratingNext: boolean;
}

type LeftPanelTab = 'prompt' | 'chat' | 'hints' | 'evaluation';
type BottomPanelTab = 'notes' | 'tests';
type SplitPreset = 'balanced' | 'code' | 'prompt';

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

const QUICK_PROMPTS = [
  'Clarify edge cases',
  'Check my approach',
  'Hint on optimal complexity',
  'Walk through brute force',
];

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MockInterviewStudio({
  question,
  allQuestions,
  completedQuestionIds,
  studioConfig,
  aiConnected,
  authFetch,
  onSelectQuestion,
  onSessionCompleted,
  onOpenAiConfig,
  onRequestNextQuestion,
  onActivityChange,
  isGeneratingNext,
}: MockInterviewStudioProps) {
  const [language, setLanguage] = useState<ProgrammingLanguage>('javascript');
  const [code, setCode] = useState<string>(question.starterCode.javascript);
  const [explanation, setExplanation] = useState<string>('');
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('prompt');
  const [bottomTab, setBottomTab] = useState<BottomPanelTab>('notes');
  const [splitPreset, setSplitPreset] = useState<SplitPreset>('balanced');
  const [editorFontSize, setEditorFontSize] = useState<number>(13.5);
  const [avatarExpanded, setAvatarExpanded] = useState<boolean>(false);
  const [showComplexitySpoiler, setShowComplexitySpoiler] = useState<boolean>(false);
  const [roundMenuOpen, setRoundMenuOpen] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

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

  const [avatarState, setAvatarState] = useState<AvatarState>('idle');
  const [avatarSpeech, setAvatarSpeech] = useState<string>(question.interviewerIntro);

  const typingTimeoutRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const roundMenuRef = useRef<HTMLDivElement | null>(null);

  const notesDictation = useVoiceDictation({
    onFinalTranscript: (spoken) => {
      setExplanation((prev) => {
        const trimmed = prev.trimEnd();
        return trimmed ? `${trimmed} ${spoken}` : spoken;
      });
    },
  });

  const chatDictation = useVoiceDictation({
    onFinalTranscript: (spoken) => {
      setChatInput((prev) => {
        const trimmed = prev.trimEnd();
        return trimmed ? `${trimmed} ${spoken}` : spoken;
      });
    },
  });

  const handleToggleNotesMic = () => {
    if (chatDictation.isListening) chatDictation.stop();
    notesDictation.toggle();
  };

  const handleToggleChatMic = () => {
    if (notesDictation.isListening) notesDictation.stop();
    chatDictation.toggle();
  };

  const currentIdx = useMemo(
    () => allQuestions.findIndex((q) => q.id === question.id),
    [allQuestions, question.id],
  );
  const prevQuestion = currentIdx > 0 ? allQuestions[currentIdx - 1] : null;
  const nextQuestion =
    currentIdx >= 0 && currentIdx < allQuestions.length - 1
      ? allQuestions[currentIdx + 1]
      : null;

  // Close round switcher dropdown on outside click
  useEffect(() => {
    if (!roundMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (roundMenuRef.current && !roundMenuRef.current.contains(e.target as Node)) {
        setRoundMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClick);
    return () => window.removeEventListener('mousedown', handleClick);
  }, [roundMenuOpen]);

  // Reset studio state cleanly when question changes
  useEffect(() => {
    const defaultLang: ProgrammingLanguage = question.localTestRunner ? 'javascript' : 'typescript';
    setLanguage(defaultLang);
    setCode(question.starterCode[defaultLang] || question.starterCode.javascript || '');
    setExplanation('');
    setLeftTab('prompt');
    setBottomTab('notes');
    setShowComplexitySpoiler(false);
    setRoundMenuOpen(false);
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
    setAvatarState('idle');
    notesDictation.stop();
    chatDictation.stop();
  }, [question]);

  // Auto-scroll chat to latest message
  useEffect(() => {
    if (leftTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [chatHistory, sendingChat, leftTab]);

  // Session stopwatch
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const showTutorMessage = useCallback(
    (text: string, targetState: AvatarState = 'idle') => {
      setAvatarSpeech(text);
      setAvatarState(targetState);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    };
  }, []);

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

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Ignore clipboard failures
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const handleRunLocalTests = () => {
    if (!question.localTestRunner || language !== 'javascript') return;
    setLocalRunError(null);
    setBottomTab('tests');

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
        showTutorMessage(
          `All ${passedCount} local sanity checks passed. Add your time and space complexity notes, then submit for full rubric evaluation.`,
          'impressed',
        );
      } else {
        onActivityChange?.(
          'encouraging',
          `${passedCount}/${results.length} local checks passed — refining solution`,
        );
        showTutorMessage(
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
    showTutorMessage(nextHint, 'encouraging');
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
      showTutorMessage(data.hint, 'encouraging');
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
      showTutorMessage(data.reply, nextMood);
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
      setEvaluationError('Write your solution code or approach explanation before submitting.');
      setBottomTab('notes');
      return;
    }

    setIsEvaluating(true);
    setEvaluationError(null);
    setAvatarState('thinking');
    setAvatarSpeech(
      `Evaluating your ${language} solution against correctness, complexity, edge cases, and communication criteria...`,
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
      showTutorMessage(result.interviewerFeedback, result.avatarMood);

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
  const passedTestsCount = localTestResults?.filter((r) => r.passed).length ?? 0;

  const leftColClass =
    splitPreset === 'code'
      ? 'lg:col-span-4'
      : splitPreset === 'prompt'
        ? 'lg:col-span-6'
        : 'lg:col-span-5';
  const rightColClass =
    splitPreset === 'code'
      ? 'lg:col-span-8'
      : splitPreset === 'prompt'
        ? 'lg:col-span-6'
        : 'lg:col-span-7';

  return (
    <div className="flex flex-col lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden">
      {/* Compact Studio Context & Round Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {/* Round Selector Dropdown */}
          <div ref={roundMenuRef} className="relative min-w-0">
            <button
              type="button"
              onClick={() => setRoundMenuOpen((o) => !o)}
              className="flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-100"
            >
              <span className="font-mono text-[11px] font-bold text-slate-500 whitespace-nowrap">
                R{currentIdx >= 0 ? currentIdx + 1 : 1}/{allQuestions.length}
              </span>
              <span className="truncate font-display text-sm font-bold text-slate-950 max-w-[180px] sm:max-w-[280px] xl:max-w-[380px]">
                {question.title}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            {roundMenuOpen && (
              <div className="scroll-subtle absolute left-0 top-full z-40 mt-1.5 max-h-80 w-80 sm:w-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10">
                <p className="px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Switch Interview Round
                </p>
                {allQuestions.map((q, idx) => {
                  const isCurrent = q.id === question.id;
                  const isSolved = completedQuestionIds.has(q.id);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        onSelectQuestion(q);
                        setRoundMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        isCurrent ? 'bg-blue-50 text-blue-900' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                          <span className="font-mono text-[10px] text-slate-400">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="truncate">{q.title}</span>
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {q.role} · {q.estimatedMinutes} min
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isSolved && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                        <DifficultyBadge difficulty={q.difficulty} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Prev / Next Round Arrows */}
          <div className="hidden items-center rounded-lg border border-slate-200 bg-white sm:flex">
            <button
              type="button"
              disabled={!prevQuestion}
              onClick={() => prevQuestion && onSelectQuestion(prevQuestion)}
              aria-label="Previous round"
              title="Previous round"
              className="flex h-8 w-8 items-center justify-center rounded-l-lg text-slate-600 hover:bg-slate-50 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="h-4 w-px bg-slate-200" />
            <button
              type="button"
              disabled={!nextQuestion}
              onClick={() => nextQuestion && onSelectQuestion(nextQuestion)}
              aria-label="Next round"
              title="Next round"
              className="flex h-8 w-8 items-center justify-center rounded-r-lg text-slate-600 hover:bg-slate-50 disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="hidden items-center gap-1.5 xl:flex">
            <DifficultyBadge difficulty={question.difficulty} />
            <ModeBadge mode={question.mode} />
          </div>
        </div>

        {/* Right Controls: Split Presets + Timer + New AI Question */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Split Width Presets (Desktop) */}
          <div className="hidden items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5 lg:flex">
            {(
              [
                { id: 'prompt', label: 'Prompt', icon: Minimize2 },
                { id: 'balanced', label: 'Split', icon: Columns2 },
                { id: 'code', label: 'Code', icon: Maximize2 },
              ] as const
            ).map((preset) => {
              const Icon = preset.icon;
              const active = splitPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSplitPreset(preset.id)}
                  title={`${preset.label} layout`}
                  className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden xl:inline">{preset.label}</span>
                </button>
              );
            })}
          </div>

          {/* Stopwatch */}
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
            <Clock className="h-3.5 w-3.5 text-slate-500" />
            <span className="font-mono text-xs font-bold tabular-nums text-slate-900">
              {formatTimer(elapsedSeconds)}
            </span>
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              aria-label={timerRunning ? 'Pause timer' : 'Resume timer'}
              className="rounded p-0.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
            >
              {timerRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={() => setElapsedSeconds(0)}
              aria-label="Reset timer"
              title="Reset timer"
              className="rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>

          <button
            type="button"
            disabled={isGeneratingNext}
            onClick={onRequestNextQuestion}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
          >
            {isGeneratingNext ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            )}
            <span className="hidden sm:inline">
              {isGeneratingNext ? 'Generating...' : 'New AI Round'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Split-Pane IDE Grid */}
      <div className="grid flex-1 grid-cols-1 gap-4 p-4 lg:min-h-0 lg:grid-cols-12 lg:overflow-hidden sm:px-6">
        {/* LEFT PANE: Compact Collapsible Tutor + Prompt / Chat / Hints / Evaluation */}
        <section className={`flex min-h-0 flex-col gap-3 ${leftColClass}`}>
          {/* Collapsible Tutor Strip */}
          {avatarExpanded ? (
            <div className="relative shrink-0">
              <InterviewerAvatar
                variant="studio"
                state={avatarState}
                name={studioConfig.interviewerName}
                title={studioConfig.interviewerTitle}
                speechText={avatarSpeech}
              />
              <button
                type="button"
                onClick={() => setAvatarExpanded(false)}
                className="absolute bottom-2.5 right-3 rounded-md border border-slate-700 bg-slate-800/90 px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:text-white"
              >
                Compact view
              </button>
            </div>
          ) : (
            <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0B1222] px-3.5 py-2.5 text-slate-100">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span
                    className={`absolute inline-flex h-full w-full rounded-full opacity-60 ${
                      avatarState === 'thinking'
                        ? 'animate-ping bg-amber-400'
                        : avatarState === 'speaking'
                          ? 'animate-ping bg-blue-400'
                          : 'bg-emerald-400'
                    }`}
                  />
                  <span
                    className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                      avatarState === 'thinking'
                        ? 'bg-amber-400'
                        : avatarState === 'speaking'
                          ? 'bg-blue-500'
                          : 'bg-emerald-500'
                    }`}
                  />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">
                    {studioConfig.interviewerName}{' '}
                    <span className="font-normal text-slate-400">· AI Tutor</span>
                  </p>
                  <p className="truncate text-[11px] text-slate-300">{avatarSpeech}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAvatarExpanded(true)}
                  className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[10px] font-semibold text-slate-300 hover:text-white"
                >
                  Avatar
                </button>
              </div>
            </div>
          )}

          {/* Left Workspace Card */}
          <div className="surface-card flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl">
            {/* Segmented Tab Bar */}
            <div
              role="tablist"
              aria-label="Interview workspace panels"
              className="flex shrink-0 items-center gap-1 border-b border-slate-200 bg-slate-50/80 p-1.5"
            >
              {(
                [
                  { id: 'prompt', label: 'Prompt' },
                  { id: 'chat', label: 'Tutor Chat' },
                  { id: 'hints', label: `Hints (${totalHintsUsed})` },
                  ...(evaluation
                    ? [{ id: 'evaluation', label: `Score ${evaluation.overallScore}` }]
                    : []),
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
                    className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap truncate ${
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

            {/* Scrollable Panel Body */}
            <div className="scroll-subtle flex-1 overflow-y-auto p-4 sm:p-5">
              {leftTab === 'prompt' && (
                <div className="space-y-5 text-sm leading-relaxed text-slate-700">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 xl:hidden mb-2">
                      <DifficultyBadge difficulty={question.difficulty} />
                      <ModeBadge mode={question.mode} />
                    </div>
                    <p className="text-xs font-medium text-slate-500">
                      {question.role} · {question.category} · Est. {question.estimatedMinutes} min
                    </p>
                    <h2 className="mt-1 font-display text-lg font-bold text-slate-950">
                      {question.title}
                    </h2>
                    <p className="mt-2.5 whitespace-pre-line text-[13.5px] leading-relaxed text-slate-700">
                      {question.prompt}
                    </p>
                  </div>

                  {question.examples.length > 0 && (
                    <div className="space-y-2.5 border-t border-slate-100 pt-4">
                      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                        Examples
                      </h3>
                      {question.examples.map((ex, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-slate-200 bg-slate-50/90 p-3 font-mono text-xs text-slate-800"
                        >
                          <p>
                            <span className="font-semibold text-slate-500">Input: </span>
                            {ex.input}
                          </p>
                          <p className="mt-1">
                            <span className="font-semibold text-slate-500">Output: </span>
                            {ex.output}
                          </p>
                          {ex.explanation && (
                            <p className="mt-2 border-t border-slate-200/70 pt-2 font-sans text-xs text-slate-600">
                              {ex.explanation}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-slate-100 pt-4">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                      Constraints
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                      {question.constraints.map((c, idx) => (
                        <li
                          key={idx}
                          className="rounded-md bg-slate-50 px-2.5 py-1.5 font-mono text-[11.5px]"
                        >
                          {c}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Spoiler-guarded Optimal Complexity */}
                  <div className="border-t border-slate-100 pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                        Target Complexity
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowComplexitySpoiler((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
                      >
                        {showComplexitySpoiler ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            Hide
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            Reveal
                          </>
                        )}
                      </button>
                    </div>
                    {showComplexitySpoiler ? (
                      <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg border border-blue-200 bg-blue-50/50 px-3 py-2">
                          <p className="text-[11px] text-slate-500">Time</p>
                          <p className="font-mono font-bold text-slate-950">
                            {question.optimalComplexity.time}
                          </p>
                        </div>
                        <div className="rounded-lg border border-blue-200 bg-blue-50/50 px-3 py-2">
                          <p className="text-[11px] text-slate-500">Space</p>
                          <p className="font-mono font-bold text-slate-950">
                            {question.optimalComplexity.space}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-xs text-slate-500">
                        Hidden so you can deduce it first — reveal anytime.
                      </p>
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-4">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                      Evaluation Criteria
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                      {question.evaluationRubric.map((item, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="font-mono font-semibold text-blue-600">{idx + 1}.</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {leftTab === 'chat' && (
                <div className="flex h-full min-h-[380px] flex-col justify-between gap-3">
                  {!aiConnected && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      <span className="inline-flex items-center gap-1.5">
                        <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                        Add your Gemini API key to chat with the AI tutor.
                      </span>
                      <button
                        type="button"
                        onClick={onOpenAiConfig}
                        className="font-semibold underline whitespace-nowrap"
                      >
                        Setup
                      </button>
                    </div>
                  )}

                  <div className="scroll-subtle flex-1 space-y-3 overflow-y-auto pr-1">
                    {chatHistory.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-xl p-3 text-sm ${
                          msg.sender === 'candidate'
                            ? 'ml-8 bg-blue-600 text-white'
                            : 'mr-5 border border-slate-200 bg-slate-50 text-slate-800'
                        }`}
                      >
                        <p
                          className={`text-[10.5px] font-semibold ${
                            msg.sender === 'candidate' ? 'text-blue-100' : 'text-slate-500'
                          }`}
                        >
                          {msg.sender === 'candidate' ? 'You' : studioConfig.interviewerName} ·{' '}
                          <span className="font-mono tabular-nums">{msg.timestamp}</span>
                        </p>
                        <p className="mt-1 text-[13px] leading-relaxed whitespace-pre-wrap">
                          {msg.text}
                        </p>
                      </div>
                    ))}
                    {sendingChat && (
                      <div className="mr-5 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                        {studioConfig.interviewerName} is thinking...
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {chatError && (
                    <div
                      role="alert"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                    >
                      <span>{chatError}</span>
                      <button
                        type="button"
                        onClick={onOpenAiConfig}
                        className="font-semibold underline whitespace-nowrap"
                      >
                        AI Settings
                      </button>
                    </div>
                  )}

                  {/* Quick Prompt Chips */}
                  <div className="space-y-2 border-t border-slate-100 pt-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_PROMPTS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={sendingChat}
                          onClick={() => void handleSendChat(chip)}
                          className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>

                    {chatDictation.isListening && (
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-rose-600">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
                        Listening... {chatDictation.interimText || 'speak your question'}
                      </p>
                    )}

                    {chatDictation.error && (
                      <p className="text-[11px] font-medium text-rose-600">{chatDictation.error}</p>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (chatDictation.isListening) chatDictation.stop();
                        void handleSendChat();
                      }}
                      className="flex items-center gap-2"
                    >
                      <label htmlFor="interviewer-chat-input" className="sr-only">
                        Ask clarifying question to AI tutor
                      </label>
                      <input
                        id="interviewer-chat-input"
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Type or click the mic to ask..."
                        className="min-h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      />
                      {chatDictation.isSupported && (
                        <button
                          type="button"
                          onClick={handleToggleChatMic}
                          aria-label={chatDictation.isListening ? 'Stop microphone' : 'Speak your question'}
                          title={chatDictation.isListening ? 'Stop microphone' : 'Speak your question'}
                          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                            chatDictation.isListening
                              ? 'border-rose-300 bg-rose-50 text-rose-600 ring-2 ring-rose-200'
                              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          {chatDictation.isListening ? (
                            <MicOff className="h-4 w-4" />
                          ) : (
                            <Mic className="h-4 w-4" />
                          )}
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={sendingChat || !chatInput.trim()}
                        aria-label="Send message to AI tutor"
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {leftTab === 'hints' && (
                <div className="space-y-4">
                  <p className="text-xs leading-relaxed text-slate-600">
                    Progressive Socratic hints nudge your intuition without giving away the full
                    solution. Use built-in hints offline anytime, or ask Gemini to review your
                    current draft.
                  </p>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={revealedHintsCount >= question.socraticHints.length}
                      onClick={handleRevealCuratedHint}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                      {revealedHintsCount >= question.socraticHints.length
                        ? 'All Built-In Hints Shown'
                        : `Reveal Hint ${revealedHintsCount + 1}/${question.socraticHints.length}`}
                    </button>

                    <button
                      type="button"
                      disabled={loadingHint}
                      onClick={() => void handleRequestAiHint()}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-950 px-3 text-xs font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
                    >
                      {loadingHint ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {loadingHint ? 'Analyzing...' : 'Ask Gemini for Code Hint'}
                    </button>
                  </div>

                  {hintError && (
                    <div
                      role="alert"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                    >
                      <span>{hintError}</span>
                      <button
                        type="button"
                        onClick={onOpenAiConfig}
                        className="font-semibold underline whitespace-nowrap"
                      >
                        AI Settings
                      </button>
                    </div>
                  )}

                  {revealedHintsCount === 0 && aiHints.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                      No hints revealed yet. Sketch your approach first, then unlock a nudge if
                      you&apos;re stuck.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {question.socraticHints.slice(0, revealedHintsCount).map((hint, idx) => (
                        <div
                          key={`curated-${idx}`}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-800"
                        >
                          <p className="font-mono text-[11px] font-semibold text-slate-500">
                            Guided Hint {idx + 1}
                          </p>
                          <p className="mt-1 text-[13px] leading-relaxed">{hint}</p>
                        </div>
                      ))}

                      {aiHints.map((item, idx) => (
                        <div
                          key={`ai-${idx}`}
                          className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 text-sm text-slate-900"
                        >
                          <p className="text-[11px] font-semibold text-blue-700">
                            Gemini Context Hint · {item.focusArea}
                          </p>
                          <p className="mt-1 text-[13px] leading-relaxed">{item.hint}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {leftTab === 'evaluation' && evaluation && (
                <div className="space-y-5 text-sm">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
                        Gemini Rubric Verdict
                      </p>
                      <div className="mt-1.5">
                        <VerdictBadge verdict={evaluation.verdict} />
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Overall Score</p>
                      <p className="font-mono text-3xl font-bold tabular-nums text-slate-950">
                        {evaluation.overallScore}
                        <span className="text-sm font-normal text-slate-400">/100</span>
                      </p>
                    </div>
                  </div>

                  {/* Complexity Comparison */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-slate-500">Time (Detected / Optimal)</p>
                      <p className="mt-1 font-mono font-semibold text-slate-900">
                        {evaluation.timeComplexityDetected}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-emerald-700">
                        Target: {question.optimalComplexity.time}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-slate-500">Space (Detected / Optimal)</p>
                      <p className="mt-1 font-mono font-semibold text-slate-900">
                        {evaluation.spaceComplexityDetected}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-emerald-700">
                        Target: {question.optimalComplexity.space}
                      </p>
                    </div>
                  </div>

                  {/* Weighted Rubric Bars */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                      Dimension Breakdown
                    </h3>
                    {(
                      [
                        ['Correctness', '30%', evaluation.rubricBreakdown.correctness],
                        ['Time & Space Complexity', '25%', evaluation.rubricBreakdown.timeSpaceComplexity],
                        ['Code Quality', '20%', evaluation.rubricBreakdown.codeQuality],
                        ['Edge Cases', '15%', evaluation.rubricBreakdown.edgeCases],
                        ['Communication', '10%', evaluation.rubricBreakdown.communication],
                      ] as Array<[string, string, number]>
                    ).map(([label, weight, val]) => (
                      <div key={label}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-700">
                            {label}{' '}
                            <span className="font-mono text-[10px] text-slate-400">({weight})</span>
                          </span>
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

                  <div className="space-y-3 border-t border-slate-100 pt-4 text-xs">
                    <div>
                      <h3 className="font-bold text-emerald-800">Strengths</h3>
                      <ul className="mt-1.5 space-y-1 text-slate-700">
                        {evaluation.strengths.map((s, idx) => (
                          <li key={idx}>+ {s}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="font-bold text-amber-800">Actionable Improvements</h3>
                      <ul className="mt-1.5 space-y-1 text-slate-700">
                        {evaluation.improvements.map((imp, idx) => (
                          <li key={idx}>· {imp}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="font-bold text-slate-900">Optimal Reference Strategy</h3>
                      <p className="mt-1 leading-relaxed text-slate-600">
                        {evaluation.optimalApproach}
                      </p>
                    </div>
                  </div>

                  {/* Follow-up Question Card */}
                  <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 text-xs">
                    <p className="font-bold text-slate-900">Follow-Up Probe</p>
                    <p className="mt-1 leading-relaxed text-slate-700">
                      {evaluation.followUpQuestion}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLeftTab('chat');
                          setChatInput('Regarding your follow-up: ');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Answer in Tutor Chat
                      </button>
                      {nextQuestion && (
                        <button
                          type="button"
                          onClick={() => onSelectQuestion(nextQuestion)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50"
                        >
                          Next Round
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* RIGHT PANE: Full-Height Monaco Code Editor + Bottom Notes/Tests Drawer */}
        <section className={`flex min-h-0 flex-col gap-3 ${rightColClass}`}>
          {/* Monaco Editor Shell */}
          <div className="flex min-h-[340px] flex-1 flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A] shadow-sm">
            {/* Editor Toolbar */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 py-2">
              <div className="flex items-center gap-2">
                <label htmlFor="language-select" className="sr-only">
                  Programming Language
                </label>
                <select
                  id="language-select"
                  value={language}
                  onChange={(e) => handleLanguageChange(e.target.value as ProgrammingLanguage)}
                  className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-100 focus:border-blue-500 focus:outline-none"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.label}
                    </option>
                  ))}
                </select>

                {/* Font Size Controls */}
                <div className="hidden items-center rounded-md border border-slate-700 bg-slate-800/80 sm:flex">
                  <button
                    type="button"
                    onClick={() => setEditorFontSize((s) => Math.max(11, s - 1))}
                    aria-label="Decrease editor font size"
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="px-1.5 font-mono text-[10px] tabular-nums text-slate-300">
                    {Math.round(editorFontSize)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditorFontSize((s) => Math.min(20, s + 1))}
                    aria-label="Increase editor font size"
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setCode(question.starterCode[language] || '')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white whitespace-nowrap"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>

              {question.localTestRunner && language === 'javascript' && (
                <button
                  type="button"
                  onClick={handleRunLocalTests}
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25 whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Run JS Checks
                </button>
              )}
            </div>

            {/* Editor Surface */}
            <div data-testid="monaco-editor-container" className="min-h-[280px] flex-1 w-full">
              <Editor
                height="100%"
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
                  fontSize: editorFontSize,
                  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                  lineHeight: Math.round(editorFontSize * 1.6),
                  padding: { top: 14, bottom: 14 },
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  tabSize: 2,
                  wordWrap: 'on',
                }}
              />
            </div>
          </div>

          {/* Bottom Tabbed Drawer: Approach Notes / Test Console + Submit Bar */}
          <div className="surface-card flex shrink-0 flex-col overflow-hidden rounded-xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-3 py-1.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setBottomTab('notes')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    bottomTab === 'notes'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Approach &amp; Complexity Notes
                </button>
                <button
                  type="button"
                  onClick={() => setBottomTab('tests')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    bottomTab === 'tests'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  <TerminalSquare className="h-3.5 w-3.5" />
                  Test Results
                  {localTestResults && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold ${
                        passedTestsCount === localTestResults.length
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {passedTestsCount}/{localTestResults.length}
                    </span>
                  )}
                </button>
              </div>
              <span className="hidden font-mono text-[11px] text-slate-400 sm:inline">
                {studioConfig.strictness} · {studioConfig.thinkingDepth}
              </span>
            </div>

            <div className="p-3.5">
              {bottomTab === 'notes' ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="complexity-explanation"
                      className="text-[11px] font-medium text-slate-500"
                    >
                      Type or dictate your algorithm, time/space complexity &amp; edge cases
                    </label>
                    {notesDictation.isSupported && (
                      <button
                        type="button"
                        onClick={handleToggleNotesMic}
                        aria-pressed={notesDictation.isListening}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          notesDictation.isListening
                            ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700'
                        }`}
                      >
                        {notesDictation.isListening ? (
                          <>
                            <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
                            <MicOff className="h-3.5 w-3.5" />
                            Stop Mic
                          </>
                        ) : (
                          <>
                            <Mic className="h-3.5 w-3.5 text-blue-600" />
                            Dictate with Mic
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <textarea
                    id="complexity-explanation"
                    rows={3}
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    placeholder="Explain your approach, time/space complexity (e.g., O(N) time, O(1) space), trade-offs, and edge cases..."
                    className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />

                  {notesDictation.isListening && notesDictation.interimText && (
                    <p className="rounded-md bg-blue-50/70 px-2.5 py-1 text-xs italic text-blue-800">
                      Hearing: &ldquo;{notesDictation.interimText}&rdquo;
                    </p>
                  )}

                  {notesDictation.error && (
                    <p role="alert" className="text-xs font-medium text-rose-600">
                      {notesDictation.error}
                    </p>
                  )}
                </div>
              ) : (
                <div className="min-h-[84px] rounded-lg bg-[#0B1222] p-3 font-mono text-xs text-slate-200">
                  {localRunError ? (
                    <p className="text-rose-400">{localRunError}</p>
                  ) : localTestResults ? (
                    <div className="space-y-1.5">
                      {localTestResults.map((res, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            {res.passed ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 text-rose-400" />
                            )}
                            {res.label}
                          </span>
                          <span className={res.passed ? 'text-emerald-400' : 'text-rose-300'}>
                            {res.passed ? 'PASS' : `Got ${res.actual}, expected ${res.expected}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-slate-400">
                      {question.localTestRunner && language === 'javascript'
                        ? 'Click "Run JS Checks" in the editor toolbar to execute local sanity tests.'
                        : 'Local test runner is available for JavaScript on supported curated rounds. Submit anytime for full Gemini rubric evaluation.'}
                    </p>
                  )}
                </div>
              )}

              {evaluationError && (
                <div
                  role="alert"
                  className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
                  <span>{evaluationError}</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={onOpenAiConfig}
                      className="font-semibold underline whitespace-nowrap"
                    >
                      AI Key Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSubmitEvaluation()}
                      className="font-semibold underline whitespace-nowrap"
                    >
                      Retry
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                {!aiConnected ? (
                  <button
                    type="button"
                    onClick={onOpenAiConfig}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 hover:underline"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-amber-600" />
                    Add Gemini API key to enable AI grading
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">
                    Graded on correctness, complexity, quality, edge cases &amp; communication
                  </span>
                )}

                <button
                  type="button"
                  disabled={isEvaluating}
                  onClick={() => void handleSubmitEvaluation()}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-blue-600 px-5 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {isEvaluating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Evaluating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      Submit for AI Evaluation
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
