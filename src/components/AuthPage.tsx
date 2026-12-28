import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import type { AvatarState } from '../types/interview';
import { useAuth } from '../context/AuthContext';
import { evaluatePasswordStrength, validateAuthForm } from '../utils/authValidation';
import { InterviewerAvatar } from './InterviewerAvatar';
import { handlePointerFieldMove } from '../hooks/usePointerField';

type AuthMode = 'login' | 'register';

export function AuthPage() {
  const {
    signInWithGoogle,
    signInLocal,
    registerLocal,
    authError,
    isAuthenticating,
    clearError,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'none' | 'name' | 'email' | 'password' | 'google'>('none');
  const [validationError, setValidationError] = useState<string | null>(null);

  const strength = evaluatePasswordStrength(password);

  const avatarState: AvatarState = isAuthenticating
    ? 'thinking'
    : focusedField === 'google'
      ? 'impressed'
      : focusedField === 'email' || focusedField === 'name'
        ? 'listening'
        : 'idle';

  const privacyShield = focusedField === 'password' && !showPassword;

  const avatarSpeech = isAuthenticating
    ? 'Verifying your credentials and preparing your personalized interview command center...'
    : privacyShield
      ? 'Privacy gaze enabled while you enter your password. Local passwords are salted and scrypt-hashed on the server.'
      : focusedField === 'google'
        ? 'Google OAuth connects your verified profile and syncs your evaluated mock sessions to Firestore.'
        : mode === 'register'
          ? 'Create a local account or continue with Google to launch role-specific Gemini mock interviews and readiness analytics.'
          : 'Welcome back to PrepPilot AI. Sign in with Google OAuth or your local studio credentials to resume practice.';

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setValidationError(null);
    clearError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    const errorMsg = validateAuthForm({
      mode,
      displayName,
      email,
      password,
    });
    if (errorMsg) {
      setValidationError(errorMsg);
      return;
    }
    setValidationError(null);

    if (mode === 'register') {
      await registerLocal(displayName, email, password);
    } else {
      await signInLocal(email, password);
    }
  };

  const activeError = validationError || authError;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="grid min-h-screen grid-cols-1 lg:grid-cols-12"
    >
      {/* Left Stage: Kinetic Dark Studio Showcase & Live Reactive Avatar */}
      <section
        onMouseMove={handlePointerFieldMove}
        className="pointer-field-dark relative flex flex-col justify-between px-6 py-8 text-slate-100 sm:px-10 lg:col-span-6 lg:px-12 lg:py-10"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 font-display text-sm font-bold text-white shadow-sm shadow-blue-500/30">
              P
            </span>
            <span className="font-display text-xl font-bold tracking-tight text-white">
              PrepPilot AI
            </span>
          </div>
          <span className="rounded-full border border-slate-700/80 bg-slate-900/70 px-2.5 py-1 font-mono text-[11px] text-slate-300">
            DSA &amp; CS Studio
          </span>
        </div>

        <div className="my-6 max-w-lg lg:my-auto">
          <h1
            className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Your live AI coding tutor is waiting in the studio
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Practice real DSA &amp; system design interview rounds in Monaco with progressive
            Socratic hints, instant JS test checks, and Gemini rubric feedback.
          </p>

          <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-medium text-slate-300">
            {['Multi-Round DSA Bank', 'Live Monaco IDE', 'Bring Your Gemini Key', 'Score Analytics'].map(
              (tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-slate-700/80 bg-slate-900/70 px-2.5 py-1"
                >
                  {tag}
                </span>
              ),
            )}
          </div>

          <div className="mt-6">
            <InterviewerAvatar
              variant="hero"
              state={avatarState}
              privacyShield={privacyShield}
              showFooter={false}
              name="Maya Chen"
              title="Principal Software Engineer"
              speechText={avatarSpeech}
            />
          </div>
        </div>
      </section>

      {/* Right Stage: Crisp Architectural Authentication Panel */}
      <section className="flex flex-col justify-center bg-white px-6 py-10 sm:px-12 lg:col-span-6 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <ShieldCheck className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <span>Encrypted authentication gateway</span>
          </div>

          <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            {mode === 'login' ? 'Sign in to PrepPilot AI' : 'Create your candidate account'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {mode === 'login'
              ? 'Continue with Google OAuth or sign in with your local credentials.'
              : 'Register a local studio account or sign in instantly with Google.'}
          </p>

          {/* Segmented Mode Switcher */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mt-6 flex items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`flex-1 rounded-md py-2 text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Google OAuth Button */}
          <button
            type="button"
            disabled={isAuthenticating}
            onMouseEnter={() => setFocusedField('google')}
            onMouseLeave={() => setFocusedField('none')}
            onClick={() => void signInWithGoogle()}
            className="mt-5 flex min-h-11 w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3c-1.07.72-2.45 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.1A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.25 14.27A7.2 7.2 0 0 1 4.87 12c0-.79.14-1.56.38-2.27v-3.1H1.25A12 12 0 0 0 0 12c0 1.94.46 3.77 1.25 5.37l4-3.1Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.25 6.63l4 3.1C6.2 6.88 8.86 4.76 12 4.76Z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-400">or use local sign-in</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {/* Local Sign-In / Registration Form */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-800">
                  Full Name
                </label>
                <div className="relative mt-1.5">
                  <User
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={displayName}
                    onFocus={() => setFocusedField('name')}
                    onBlur={() => setFocusedField('none')}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="min-h-11 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm text-slate-950 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-800">
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField('none')}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="candidate@university.edu"
                  className="min-h-11 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm text-slate-950 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Password
                </label>
                {mode === 'register' && password.length > 0 && (
                  <span
                    className={`font-mono text-[11px] font-medium ${
                      strength.score >= 3
                        ? 'text-emerald-700'
                        : strength.score === 2
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    Strength: {strength.label}
                  </span>
                )}
              </div>
              <div className="relative mt-1.5">
                <Lock
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  required
                  value={password}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField('none')}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="min-h-11 w-full rounded-lg border border-slate-300 pl-9 pr-11 text-sm text-slate-950 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {/* Reactive Password Strength Bar during registration */}
              {mode === 'register' && (
                <div className="mt-2 grid grid-cols-4 gap-1.5" aria-hidden="true">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`h-1 rounded-full transition-colors duration-200 ${
                        strength.score >= step
                          ? strength.score >= 3
                            ? 'bg-emerald-600'
                            : strength.score === 2
                              ? 'bg-amber-500'
                              : 'bg-red-500'
                          : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {activeError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                {activeError}
              </div>
            )}

            <button
              type="submit"
              disabled={isAuthenticating}
              className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              {isAuthenticating
                ? 'Authenticating...'
                : mode === 'login'
                  ? 'Sign In to Studio'
                  : 'Create Account & Enter Studio'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            {mode === 'login' ? (
              <>
                New to PrepPilot AI?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-semibold text-blue-600 hover:text-blue-800"
                >
                  Create a local account
                </button>
              </>
            ) : (
              <>
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-blue-600 hover:text-blue-800"
                >
                  Sign in here
                </button>
              </>
            )}
          </p>
        </div>
      </section>
    </motion.div>
  );
}
