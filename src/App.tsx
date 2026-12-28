import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import type {
  AvatarState,
  Difficulty,
  InterviewMode,
  InterviewQuestion,
  InterviewSessionRecord,
  RoleTrack,
  StudioConfig,
} from './types/interview';
import { CURATED_QUESTIONS, SEED_SESSIONS } from './data/seedData';
import { DEFAULT_STUDIO_CONFIG } from './utils/studioPrompt';
import { computeAnalyticsSummary } from './utils/analytics';
import { getActiveGeminiApiKey, subscribeGeminiKeyChange } from './utils/geminiKeyStore';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  ensureFirestoreUserProfile,
  fetchFirestoreSessions,
  saveFirestoreSession,
  updateFirestoreStudioConfig,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthPage } from './components/AuthPage';
import {
  DashboardShell,
  type ActiveTab,
  type AiConnectionStatus,
} from './components/DashboardShell';
import { OverviewPage } from './components/OverviewPage';
import { MockInterviewStudio } from './components/MockInterviewStudio';
import { QuestionBankPage } from './components/QuestionBankPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { AiStudioConfigPage } from './components/AiStudioConfigPage';

function loadUserJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const SEED_SESSION_IDS = new Set(SEED_SESSIONS.map((s) => s.id));

function PrepPilotApp() {
  const { user, authReady, signOut, authFetch } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [hydratedUid, setHydratedUid] = useState<string | null>(null);
  const [sessions, setSessions] = useState<InterviewSessionRecord[]>([]);
  const [customQuestions, setCustomQuestions] = useState<InterviewQuestion[]>([]);
  const [studioConfig, setStudioConfig] = useState<StudioConfig>(DEFAULT_STUDIO_CONFIG);
  const [activeQuestion, setActiveQuestion] = useState<InterviewQuestion>(CURATED_QUESTIONS[0]);
  const [isGeneratingQuestion, setIsGeneratingQuestion] = useState<boolean>(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [liveAvatarState, setLiveAvatarState] = useState<AvatarState>('idle');
  const [liveStatusNote, setLiveStatusNote] = useState<string>(
    'Tracking your interview readiness and active track.',
  );
  const [aiStatus, setAiStatus] = useState<AiConnectionStatus>({
    hasServerApiKey: false,
    hasBrowserApiKey: Boolean(getActiveGeminiApiKey()),
    serverOnline: null,
  });

  // Check backend health & server API key presence on mount
  useEffect(() => {
    let cancelled = false;
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/health');
        if (!res.ok) throw new Error('Health check failed');
        const data = (await res.json()) as { hasServerApiKey?: boolean };
        if (!cancelled) {
          setAiStatus((prev) => ({
            ...prev,
            hasServerApiKey: Boolean(data.hasServerApiKey),
            serverOnline: true,
          }));
        }
      } catch {
        if (!cancelled) {
          setAiStatus((prev) => ({ ...prev, serverOnline: false }));
        }
      }
    };
    void checkHealth();
    return () => {
      cancelled = true;
    };
  }, []);

  // Track browser-saved Gemini API key changes live
  useEffect(() => {
    return subscribeGeminiKeyChange(() => {
      setAiStatus((prev) => ({
        ...prev,
        hasBrowserApiKey: Boolean(getActiveGeminiApiKey()),
      }));
    });
  }, []);

  // Hydrate user-scoped profile & sessions upon authentication
  useEffect(() => {
    if (!user) {
      setHydratedUid(null);
      setSessions([]);
      setCustomQuestions([]);
      setStudioConfig(DEFAULT_STUDIO_CONFIG);
      setActiveTab('overview');
      setLiveAvatarState('idle');
      return;
    }

    let cancelled = false;
    const storagePrefix = `preppilot_${user.uid}`;
    const rawLocalSessions = loadUserJson<InterviewSessionRecord[]>(
      `${storagePrefix}_sessions`,
      [],
    );
    // Strip any legacy pre-seeded sample rows so only real user sessions appear
    const localSessions = rawLocalSessions.filter((s) => !SEED_SESSION_IDS.has(s.id));
    const localQuestions = loadUserJson<InterviewQuestion[]>(`${storagePrefix}_questions`, []);
    const localConfig = loadUserJson<StudioConfig>(
      `${storagePrefix}_config`,
      DEFAULT_STUDIO_CONFIG,
    );
    const normalizedConfig: StudioConfig =
      !localConfig.model || localConfig.model === 'gemini-2.5-flash'
        ? { ...localConfig, model: DEFAULT_STUDIO_CONFIG.model }
        : localConfig;

    setSessions(localSessions);
    setCustomQuestions(localQuestions);
    setStudioConfig(normalizedConfig);
    setHydratedUid(user.uid);
    setLiveStatusNote(`Signed in as ${user.displayName}. Ready for your next loop.`);

    if (user.authProvider === 'google') {
      void (async () => {
        try {
          const remoteConfig = await ensureFirestoreUserProfile({
            uid: user.uid,
            displayName: user.displayName,
            email: user.email,
            photoURL: user.photoURL,
          });
          if (!cancelled) setStudioConfig(remoteConfig);

          const remoteSessions = await fetchFirestoreSessions(user.uid);
          if (!cancelled) {
            setSessions(remoteSessions.filter((s) => !SEED_SESSION_IDS.has(s.id)));
          }
        } catch (err) {
          console.error('Firestore profile sync notice:', err);
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [user]);

  // Persist user-scoped workspace state locally (only after hydrating this user)
  useEffect(() => {
    if (!user || hydratedUid !== user.uid) return;
    try {
      const storagePrefix = `preppilot_${user.uid}`;
      window.localStorage.setItem(`${storagePrefix}_sessions`, JSON.stringify(sessions));
      window.localStorage.setItem(`${storagePrefix}_questions`, JSON.stringify(customQuestions));
      window.localStorage.setItem(`${storagePrefix}_config`, JSON.stringify(studioConfig));
    } catch {
      // Ignore storage quota issues
    }
  }, [user, hydratedUid, sessions, customQuestions, studioConfig]);

  // Debounced Firestore sync when Google OAuth user tunes AI Studio settings
  useEffect(() => {
    if (!user || user.authProvider !== 'google') return;
    const timer = window.setTimeout(() => {
      void updateFirestoreStudioConfig(user.uid, studioConfig).catch((err) => {
        console.error('Firestore config update notice:', err);
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [user, studioConfig]);

  const allQuestions = useMemo(
    () => [...customQuestions, ...CURATED_QUESTIONS],
    [customQuestions],
  );

  const completedQuestionIds = useMemo(
    () => new Set(sessions.map((s) => s.questionId)),
    [sessions],
  );

  const analytics = useMemo(() => computeAnalyticsSummary(sessions), [sessions]);

  const handleSignalActivity = useCallback((state: AvatarState, note: string) => {
    setLiveAvatarState(state);
    setLiveStatusNote(note);
  }, []);

  const handleOpenQuestion = (question: InterviewQuestion) => {
    setActiveQuestion(question);
    setGenerationError(null);
    setActiveTab('interview');
    handleSignalActivity('speaking', `Active loop: ${question.title}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartCuratedInterview = (
    role: RoleTrack,
    difficulty: Difficulty,
    mode: InterviewMode,
  ) => {
    const exactMatch = allQuestions.find(
      (q) => q.role === role && q.difficulty === difficulty && q.mode === mode,
    );
    const roleDiffMatch = allQuestions.find(
      (q) => q.role === role && q.difficulty === difficulty,
    );
    const roleMatch = allQuestions.find((q) => q.role === role);
    const chosen = exactMatch || roleDiffMatch || roleMatch || allQuestions[0];
    handleOpenQuestion(chosen);
  };

  const handleGenerateAiQuestion = async (
    role: RoleTrack,
    difficulty: Difficulty,
    mode: InterviewMode,
    topicFocus = '',
  ) => {
    setIsGeneratingQuestion(true);
    setGenerationError(null);
    handleSignalActivity('thinking', `Synthesizing ${difficulty} ${role} challenge with Gemini...`);

    try {
      const response = await authFetch('/api/interview/generate-question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          difficulty,
          mode,
          topicFocus,
          studioConfig,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate a new interview question.');
      }

      const generated = data.question as InterviewQuestion;
      setCustomQuestions((prev) => [generated, ...prev]);
      setActiveQuestion(generated);
      setActiveTab('interview');
      handleSignalActivity('impressed', `Generated "${generated.title}"`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setGenerationError((err as Error).message);
      handleSignalActivity('encouraging', 'Configure Gemini API key to synthesize questions.');
    } finally {
      setIsGeneratingQuestion(false);
    }
  };

  const handleSessionCompleted = (record: InterviewSessionRecord) => {
    setSessions((prev) => [record, ...prev]);
    handleSignalActivity(
      record.evaluation.avatarMood,
      `Scored ${record.evaluation.overallScore}/100 (${record.evaluation.verdict})`,
    );

    if (user?.authProvider === 'google') {
      void saveFirestoreSession(user.uid, record).catch((err) => {
        console.error('Firestore session save notice:', err);
      });
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070D1C] text-slate-300">
        <p className="font-mono text-xs">Initializing PrepPilot AI studio...</p>
      </div>
    );
  }

  const aiConnected = aiStatus.hasBrowserApiKey || aiStatus.hasServerApiKey;

  return (
    <AnimatePresence mode="wait">
      {!user ? (
        <AuthPage key="auth-gateway" />
      ) : (
        <DashboardShell
          key="dashboard-shell"
          user={user}
          activeTab={activeTab}
          studioConfig={studioConfig}
          liveAvatarState={liveAvatarState}
          liveStatusNote={liveStatusNote}
          aiStatus={aiStatus}
          activeQuestionTitle={activeQuestion.title}
          onNavigate={(tab) => {
            setActiveTab(tab);
            setGenerationError(null);
          }}
          onQuickStart={() => handleOpenQuestion(activeQuestion)}
          onSignOut={() => void signOut()}
        >
          {activeTab === 'overview' && (
            <OverviewPage
              candidateName={user.displayName}
              analytics={analytics}
              studioConfig={studioConfig}
              curatedQuestions={allQuestions}
              completedQuestionIds={completedQuestionIds}
              aiConnected={aiConnected}
              isGenerating={isGeneratingQuestion}
              generationError={generationError}
              onStartCuratedInterview={handleStartCuratedInterview}
              onGenerateAiInterview={handleGenerateAiQuestion}
              onOpenQuestion={handleOpenQuestion}
              onOpenQuestionBank={() => setActiveTab('questions')}
              onOpenAnalytics={() => setActiveTab('analytics')}
              onOpenAiConfig={() => setActiveTab('ai-config')}
              onSignalActivity={handleSignalActivity}
            />
          )}

          {activeTab === 'interview' && (
            <MockInterviewStudio
              question={activeQuestion}
              allQuestions={allQuestions}
              completedQuestionIds={completedQuestionIds}
              studioConfig={studioConfig}
              aiConnected={aiConnected}
              authFetch={authFetch}
              onSelectQuestion={handleOpenQuestion}
              onSessionCompleted={handleSessionCompleted}
              onOpenAiConfig={() => setActiveTab('ai-config')}
              onRequestNextQuestion={() =>
                handleGenerateAiQuestion(
                  activeQuestion.role,
                  activeQuestion.difficulty,
                  activeQuestion.mode,
                )
              }
              onActivityChange={handleSignalActivity}
              isGeneratingNext={isGeneratingQuestion}
            />
          )}

          {activeTab === 'questions' && (
            <QuestionBankPage
              questions={allQuestions}
              completedQuestionIds={completedQuestionIds}
              aiConnected={aiConnected}
              isGenerating={isGeneratingQuestion}
              generationError={generationError}
              onSelectQuestion={handleOpenQuestion}
              onGenerateCustomQuestion={handleGenerateAiQuestion}
              onOpenAiConfig={() => setActiveTab('ai-config')}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsPage
              sessions={sessions}
              onStartPractice={() => setActiveTab('interview')}
            />
          )}

          {activeTab === 'ai-config' && (
            <AiStudioConfigPage
              config={studioConfig}
              aiStatus={aiStatus}
              authFetch={authFetch}
              onUpdateConfig={setStudioConfig}
              onOpenStudio={() => handleOpenQuestion(activeQuestion)}
            />
          )}
        </DashboardShell>
      )}
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <PrepPilotApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
