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
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  ensureFirestoreUserProfile,
  fetchFirestoreSessions,
  saveFirestoreSession,
  updateFirestoreStudioConfig,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthPage } from './components/AuthPage';
import { DashboardShell, type ActiveTab } from './components/DashboardShell';
import { OverviewPage } from './components/OverviewPage';
import { MockInterviewStudio } from './components/MockInterviewStudio';
import { QuestionBankPage } from './components/QuestionBankPage';
import { AnalyticsPage } from './components/AnalyticsPage';

function loadUserJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function PrepPilotApp() {
  const { user, authReady, signOut, authFetch } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [sessions, setSessions] = useState<InterviewSessionRecord[]>(SEED_SESSIONS);
  const [customQuestions, setCustomQuestions] = useState<InterviewQuestion[]>([]);
  const [studioConfig, setStudioConfig] = useState<StudioConfig>(DEFAULT_STUDIO_CONFIG);
  const [activeQuestion, setActiveQuestion] = useState<InterviewQuestion>(CURATED_QUESTIONS[0]);
  const [isGeneratingQuestion, setIsGeneratingQuestion] = useState<boolean>(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [liveAvatarState, setLiveAvatarState] = useState<AvatarState>('idle');
  const [liveStatusNote, setLiveStatusNote] = useState<string>(
    'Tracking your interview readiness and active track.',
  );

  // Hydrate user-scoped profile & sessions upon authentication
  useEffect(() => {
    if (!user) {
      setActiveTab('overview');
      setLiveAvatarState('idle');
      return;
    }

    let cancelled = false;
    const storagePrefix = `preppilot_${user.uid}`;
    const localSessions = loadUserJson<InterviewSessionRecord[]>(
      `${storagePrefix}_sessions`,
      SEED_SESSIONS,
    );
    const localQuestions = loadUserJson<InterviewQuestion[]>(`${storagePrefix}_questions`, []);
    const localConfig = loadUserJson<StudioConfig>(
      `${storagePrefix}_config`,
      DEFAULT_STUDIO_CONFIG,
    );

    setSessions(localSessions);
    setCustomQuestions(localQuestions);
    setStudioConfig(localConfig);
    setLiveStatusNote(`Signed in as ${user.displayName}. Ready for your next loop.`);

    // Sync with Firestore for verified Google OAuth users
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
          if (!cancelled && remoteSessions.length > 0) {
            setSessions(remoteSessions);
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

  // Persist user-scoped workspace state locally
  useEffect(() => {
    if (!user) return;
    try {
      const storagePrefix = `preppilot_${user.uid}`;
      window.localStorage.setItem(`${storagePrefix}_sessions`, JSON.stringify(sessions));
      window.localStorage.setItem(`${storagePrefix}_questions`, JSON.stringify(customQuestions));
      window.localStorage.setItem(`${storagePrefix}_config`, JSON.stringify(studioConfig));
    } catch {
      // Ignore storage quota issues
    }
  }, [user, sessions, customQuestions, studioConfig]);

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
      handleSignalActivity('encouraging', 'Unable to synthesize question right now.');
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
        <p className="font-mono text-xs">Initializing PrepPilot AI authentication...</p>
      </div>
    );
  }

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
              isGenerating={isGeneratingQuestion}
              generationError={generationError}
              onStartCuratedInterview={handleStartCuratedInterview}
              onGenerateAiInterview={handleGenerateAiQuestion}
              onOpenQuestion={handleOpenQuestion}
              onOpenAnalytics={() => setActiveTab('analytics')}
              onSignalActivity={handleSignalActivity}
            />
          )}

          {activeTab === 'interview' && (
            <MockInterviewStudio
              question={activeQuestion}
              studioConfig={studioConfig}
              authFetch={authFetch}
              onSessionCompleted={handleSessionCompleted}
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
              isGenerating={isGeneratingQuestion}
              generationError={generationError}
              onSelectQuestion={handleOpenQuestion}
              onGenerateCustomQuestion={handleGenerateAiQuestion}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsPage
              sessions={sessions}
              onStartPractice={() => setActiveTab('interview')}
              onResetSampleData={() => setSessions(SEED_SESSIONS)}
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
