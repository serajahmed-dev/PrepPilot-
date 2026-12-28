import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { getActiveGeminiApiKey } from '../utils/geminiKeyStore';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  authProvider: 'google' | 'local';
}

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  authError: string | null;
  isAuthenticating: boolean;
  clearError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signInLocal: (email: string, password: string) => Promise<boolean>;
  registerLocal: (displayName: string, email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);

  // Store local Bearer token strictly in memory (never localStorage or sessionStorage)
  const localTokenRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        localTokenRef.current = null;
        setUser({
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Candidate',
          photoURL: fbUser.photoURL || undefined,
          authProvider: 'google',
        });
      } else if (!localTokenRef.current) {
        setUser(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const clearError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const fbUser = result.user;
      localTokenRef.current = null;
      setUser({
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Candidate',
        photoURL: fbUser.photoURL || undefined,
        authProvider: 'google',
      });
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup was blocked by your browser. Allow popups or use local sign-in below.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `This domain (${window.location.hostname}) is not authorized for Google Sign-In in Firebase yet. Add it under Firebase Console → Authentication → Settings → Authorized domains, or create a local account below.`,
        );
      } else {
        setAuthError((err as Error).message || 'Google sign-in failed. Please try again.');
      }
      return false;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const signInLocal = useCallback(async (email: string, password: string): Promise<boolean> => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Local sign-in failed.');
      }
      localTokenRef.current = data.token;
      setUser(data.user as AuthUser);
      return true;
    } catch (err) {
      setAuthError((err as Error).message || 'Unable to sign in.');
      return false;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const registerLocal = useCallback(
    async (displayName: string, email: string, password: string): Promise<boolean> => {
      setIsAuthenticating(true);
      setAuthError(null);
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ displayName, email, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not create local account.');
        }
        localTokenRef.current = data.token;
        setUser(data.user as AuthUser);
        return true;
      } catch (err) {
        setAuthError((err as Error).message || 'Unable to create account.');
        return false;
      } finally {
        setIsAuthenticating(false);
      }
    },
    [],
  );

  const signOut = useCallback(async () => {
    const localToken = localTokenRef.current;
    localTokenRef.current = null;
    if (localToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${localToken}` },
        });
      } catch {
        // Ignore network errors on logout
      }
    }
    if (auth.currentUser) {
      await firebaseSignOut(auth);
    }
    setUser(null);
  }, []);

  const authFetch = useCallback(async (url: string, init: RequestInit = {}): Promise<Response> => {
    const headers = new Headers(init.headers);
    if (auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      headers.set('Authorization', `Bearer ${idToken}`);
    } else if (localTokenRef.current) {
      headers.set('Authorization', `Bearer ${localTokenRef.current}`);
    }
    const browserGeminiKey = getActiveGeminiApiKey();
    if (browserGeminiKey && !headers.has('x-gemini-api-key')) {
      headers.set('x-gemini-api-key', browserGeminiKey);
    }
    return fetch(url, { ...init, headers });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      authError,
      isAuthenticating,
      clearError,
      signInWithGoogle,
      signInLocal,
      registerLocal,
      signOut,
      authFetch,
    }),
    [
      user,
      authReady,
      authError,
      isAuthenticating,
      clearError,
      signInWithGoogle,
      signInLocal,
      registerLocal,
      signOut,
      authFetch,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
