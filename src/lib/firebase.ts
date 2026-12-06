import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { InterviewSessionRecord, StudioConfig } from '../types/interview';
import { DEFAULT_STUDIO_CONFIG } from '../utils/studioPrompt';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity verification
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function clampStr(val: string | undefined | null, maxLen: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

export async function ensureFirestoreUserProfile(params: {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}): Promise<StudioConfig> {
  const userPath = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        model: DEFAULT_STUDIO_CONFIG.model,
        strictness: data.strictness || DEFAULT_STUDIO_CONFIG.strictness,
        thinkingDepth: data.thinkingDepth || DEFAULT_STUDIO_CONFIG.thinkingDepth,
        interviewerName: data.interviewerName || DEFAULT_STUDIO_CONFIG.interviewerName,
        interviewerTitle: data.interviewerTitle || DEFAULT_STUDIO_CONFIG.interviewerTitle,
        customAddendum: data.customAddendum || '',
      };
    }

    const payload: Record<string, unknown> = {
      uid: sanitizeId(params.uid),
      displayName: clampStr(params.displayName, 80, 'Candidate'),
      email: clampStr(params.email, 160, 'user@example.com'),
      authProvider: 'google',
      strictness: DEFAULT_STUDIO_CONFIG.strictness,
      thinkingDepth: DEFAULT_STUDIO_CONFIG.thinkingDepth,
      interviewerName: DEFAULT_STUDIO_CONFIG.interviewerName,
      interviewerTitle: DEFAULT_STUDIO_CONFIG.interviewerTitle,
      customAddendum: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (params.photoURL) {
      payload.photoURL = clampStr(params.photoURL, 500);
    }

    await setDoc(ref, payload);
    return DEFAULT_STUDIO_CONFIG;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateFirestoreStudioConfig(
  uid: string,
  config: StudioConfig,
): Promise<void> {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      strictness: config.strictness,
      thinkingDepth: config.thinkingDepth,
      interviewerName: clampStr(config.interviewerName, 80, DEFAULT_STUDIO_CONFIG.interviewerName),
      interviewerTitle: clampStr(config.interviewerTitle, 100, DEFAULT_STUDIO_CONFIG.interviewerTitle),
      customAddendum: clampStr(config.customAddendum, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function fetchFirestoreSessions(uid: string): Promise<InterviewSessionRecord[]> {
  const path = `users/${uid}/sessions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'sessions'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(40),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        questionId: data.questionId,
        questionTitle: data.questionTitle,
        role: data.role,
        difficulty: data.difficulty,
        language: data.language,
        completedAt: data.completedAt,
        durationMinutes: data.durationMinutes,
        hintsUsed: data.hintsUsed,
        codeSnapshot: data.codeSnapshot,
        explanationSnapshot: data.explanationSnapshot,
        evaluation: {
          overallScore: data.overallScore,
          verdict: data.verdict,
          avatarMood: data.avatarMood,
          rubricBreakdown: {
            correctness: data.correctness,
            timeSpaceComplexity: data.timeSpaceComplexity,
            codeQuality: data.codeQuality,
            communication: data.communication,
            edgeCases: data.edgeCases,
          },
          timeComplexityDetected: data.timeComplexityDetected,
          spaceComplexityDetected: data.spaceComplexityDetected,
          strengths: Array.isArray(data.strengths) ? data.strengths : [],
          improvements: Array.isArray(data.improvements) ? data.improvements : [],
          optimalApproach: data.optimalApproach,
          followUpQuestion: data.followUpQuestion,
          interviewerFeedback: data.interviewerFeedback,
        },
      } as InterviewSessionRecord;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveFirestoreSession(
  uid: string,
  record: InterviewSessionRecord,
): Promise<void> {
  const sessionId = sanitizeId(record.id);
  const path = `users/${uid}/sessions/${sessionId}`;

  const clampList = (items: string[]) =>
    items
      .slice(0, 8)
      .map((s) => clampStr(s, 400))
      .filter(Boolean);

  try {
    await setDoc(doc(db, 'users', uid, 'sessions', sessionId), {
      ownerId: sanitizeId(uid),
      questionId: sanitizeId(record.questionId),
      questionTitle: clampStr(record.questionTitle, 160, 'Interview Session'),
      role: clampStr(record.role, 64, 'Algorithms & Data Structures'),
      difficulty: record.difficulty,
      language: record.language,
      durationMinutes: Math.max(0, Math.min(240, Math.round(record.durationMinutes))),
      hintsUsed: Math.max(0, Math.min(20, Math.round(record.hintsUsed))),
      overallScore: Math.max(0, Math.min(100, Math.round(record.evaluation.overallScore))),
      verdict: record.evaluation.verdict,
      avatarMood: record.evaluation.avatarMood,
      correctness: Math.max(0, Math.min(100, Math.round(record.evaluation.rubricBreakdown.correctness))),
      timeSpaceComplexity: Math.max(
        0,
        Math.min(100, Math.round(record.evaluation.rubricBreakdown.timeSpaceComplexity)),
      ),
      codeQuality: Math.max(0, Math.min(100, Math.round(record.evaluation.rubricBreakdown.codeQuality))),
      communication: Math.max(
        0,
        Math.min(100, Math.round(record.evaluation.rubricBreakdown.communication)),
      ),
      edgeCases: Math.max(0, Math.min(100, Math.round(record.evaluation.rubricBreakdown.edgeCases))),
      timeComplexityDetected: clampStr(record.evaluation.timeComplexityDetected, 80, 'O(N)'),
      spaceComplexityDetected: clampStr(record.evaluation.spaceComplexityDetected, 80, 'O(N)'),
      strengths: clampList(record.evaluation.strengths),
      improvements: clampList(record.evaluation.improvements),
      optimalApproach: clampStr(record.evaluation.optimalApproach, 1000, 'Optimal approach'),
      followUpQuestion: clampStr(record.evaluation.followUpQuestion, 500, 'Follow-up discussion'),
      interviewerFeedback: clampStr(record.evaluation.interviewerFeedback, 1000, 'Session evaluated.'),
      codeSnapshot: clampStr(record.codeSnapshot, 12000),
      explanationSnapshot: clampStr(record.explanationSnapshot, 3000),
      completedAt: clampStr(record.completedAt, 64, new Date().toISOString()),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
