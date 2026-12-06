import { useEffect, useId, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { AvatarState } from '../types/interview';
import { useGlobalPointerGaze } from '../hooks/usePointerField';

interface InterviewerAvatarProps {
  state: AvatarState;
  name: string;
  title: string;
  speechText?: string;
  variant?: 'hero' | 'studio' | 'compact';
  privacyShield?: boolean;
  voiceEnabled?: boolean;
  onToggleVoice?: () => void;
  showFooter?: boolean;
}

const STATE_LABEL: Record<AvatarState, string> = {
  idle: 'Ready for interview',
  listening: 'Observing your input',
  thinking: 'Analyzing with Gemini',
  speaking: 'Delivering feedback',
  impressed: 'Strong technical signal',
  encouraging: 'Coaching mode',
};

export function InterviewerAvatar({
  state,
  name,
  title,
  speechText,
  variant = 'hero',
  privacyShield = false,
  voiceEnabled = false,
  onToggleVoice,
  showFooter = true,
}: InterviewerAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const stageRef = useRef<HTMLDivElement>(null);
  const gaze = useGlobalPointerGaze(stageRef);
  const [isBlinking, setIsBlinking] = useState(false);
  const [mouthFrame, setMouthFrame] = useState(0);

  // Periodic natural blink
  useEffect(() => {
    let blinkTimeout: number | undefined;
    const interval = window.setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = window.setTimeout(() => setIsBlinking(false), 140);
    }, 4200);
    return () => {
      window.clearInterval(interval);
      if (blinkTimeout) window.clearTimeout(blinkTimeout);
    };
  }, []);

  // Articulated mouth cadence when speaking
  useEffect(() => {
    if (state !== 'speaking') {
      setMouthFrame(0);
      return;
    }
    const timer = window.setInterval(() => {
      setMouthFrame((prev) => (prev + 1) % 4);
    }, 150);
    return () => window.clearInterval(timer);
  }, [state]);

  // Compute eye offsets and subtle head tilt from pointer gaze
  const pupilX = privacyShield ? -2.8 : state === 'thinking' ? 2.4 : gaze.x * 3.4;
  const pupilY = privacyShield ? -2.6 : state === 'thinking' ? -2.2 : gaze.y * 2.4;
  const headShiftX = privacyShield ? -3.0 : gaze.x * 4.5;
  const headShiftY = privacyShield ? -1.5 : gaze.y * 3.0;
  const tiltDegY = privacyShield ? -4.5 : gaze.x * 5.5;
  const tiltDegX = privacyShield ? 3.5 : -gaze.y * 4.5;

  const isHero = variant === 'hero';
  const isCompact = variant === 'compact';

  // Mouth path based on emotional / speaking state
  let mouthPath = 'M 89 116 Q 100 121 111 116';
  if (state === 'impressed') {
    mouthPath = 'M 86 114 Q 100 126 114 114';
  } else if (state === 'thinking' || privacyShield) {
    mouthPath = 'M 92 118 Q 100 116 108 118';
  } else if (state === 'encouraging') {
    mouthPath = 'M 88 115 Q 100 123 112 115';
  } else if (state === 'speaking') {
    if (mouthFrame === 1) mouthPath = 'M 91 115 Q 100 125 109 115 Q 100 119 91 115';
    else if (mouthFrame === 2) mouthPath = 'M 92 114 Q 100 128 108 114 Q 100 118 92 114';
    else if (mouthFrame === 3) mouthPath = 'M 90 116 Q 100 122 110 116';
  }

  const accentStroke = privacyShield
    ? '#38BDF8'
    : state === 'impressed'
      ? '#16A34A'
      : state === 'thinking'
        ? '#D97706'
        : '#3B82F6';

  const statusText = privacyShield ? 'Privacy gaze active' : STATE_LABEL[state];

  const bgGradId = `avatarBg_${uid}`;
  const blazerGradId = `blazer_${uid}`;
  const skinGradId = `skin_${uid}`;
  const clipId = `clip_${uid}`;

  if (isCompact) {
    return (
      <div
        ref={stageRef}
        data-testid="sidebar-live-avatar"
        data-avatar-state={privacyShield ? 'privacy' : state}
        className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-slate-100"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: `radial-gradient(180px circle at ${50 + gaze.x * 26}% ${40 + gaze.y * 20}%, rgba(59, 130, 246, 0.2), transparent 70%)`,
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <div className="relative h-12 w-12 shrink-0">
            <svg
              viewBox="0 0 200 200"
              className="h-full w-full"
              role="img"
              aria-label={`Live sidebar avatar ${name}, ${statusText}`}
            >
              <defs>
                <linearGradient id={bgGradId} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#1E293B" />
                  <stop offset="100%" stopColor="#0F172A" />
                </linearGradient>
                <linearGradient id={blazerGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1E3A8A" />
                  <stop offset="100%" stopColor="#172554" />
                </linearGradient>
                <linearGradient id={skinGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F8D9C4" />
                  <stop offset="100%" stopColor="#EBC0A4" />
                </linearGradient>
                <clipPath id={clipId}>
                  <circle cx="100" cy="100" r="82" />
                </clipPath>
              </defs>
              <g className={state === 'thinking' ? 'origin-center animate-avatar-orbit' : ''}>
                <circle
                  cx="100"
                  cy="100"
                  r="93"
                  fill="none"
                  stroke={accentStroke}
                  strokeWidth="3"
                  strokeOpacity={state === 'thinking' ? '0.95' : '0.5'}
                  strokeDasharray={state === 'thinking' ? '22 12' : '8 6'}
                />
              </g>
              <circle cx="100" cy="100" r="83" fill={`url(#${bgGradId})`} />
              <g clipPath={`url(#${clipId})`}>
                <path
                  d="M 55 88 C 52 50 72 34 100 34 C 128 34 148 50 145 88 L 149 132 L 51 132 Z"
                  fill="#18181B"
                />
                <path
                  d="M 38 192 C 42 152 64 139 100 139 C 136 139 158 152 162 192 Z"
                  fill={`url(#${blazerGradId})`}
                />
                <path d="M 84 140 L 100 166 L 116 140 Z" fill="#F8FAFC" />
                <g
                  style={{
                    transform: `translate3d(${headShiftX.toFixed(2)}px, ${headShiftY.toFixed(2)}px, 0)`,
                  }}
                >
                  <path
                    d="M 65 86 C 65 56 80 46 100 46 C 120 46 135 56 135 86 C 135 113 120 133 100 133 C 80 133 65 113 65 86 Z"
                    fill={`url(#${skinGradId})`}
                  />
                  {isBlinking ? (
                    <>
                      <path d="M 76 90 Q 84 93 92 90" fill="none" stroke="#18181B" strokeWidth="3" />
                      <path d="M 108 90 Q 116 93 124 90" fill="none" stroke="#18181B" strokeWidth="3" />
                    </>
                  ) : (
                    <>
                      <ellipse cx="84" cy="90" rx="8.5" ry="6.2" fill="#FFFFFF" />
                      <ellipse cx="116" cy="90" rx="8.5" ry="6.2" fill="#FFFFFF" />
                      <g
                        style={{
                          transform: `translate3d(${pupilX.toFixed(2)}px, ${pupilY.toFixed(2)}px, 0)`,
                        }}
                      >
                        <circle cx="84" cy="90" r="4.3" fill="#1E293B" />
                        <circle cx="116" cy="90" r="4.3" fill="#1E293B" />
                      </g>
                    </>
                  )}
                  <g stroke="#334155" strokeWidth="2.4" fill="none">
                    <rect x="71.5" y="81.5" width="25" height="17" rx="5.5" />
                    <rect x="103.5" y="81.5" width="25" height="17" rx="5.5" />
                    <path d="M 96.5 89 H 103.5" />
                  </g>
                  <path d={mouthPath} fill="none" stroke="#7C2D12" strokeWidth="2.8" strokeLinecap="round" />
                  <path
                    d="M 63 82 C 62 52 80 41 103 42 C 124 43 137 56 137 82 C 132 66 121 57 107 55 C 94 53 77 61 63 82 Z"
                    fill="#18181B"
                  />
                </g>
              </g>
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-xs font-semibold text-white">{name}</p>
            <p className="truncate text-[11px] text-slate-400">{statusText}</p>
          </div>
        </div>
        {speechText && (
          <p className="relative z-10 mt-2.5 line-clamp-2 border-t border-slate-800 pt-2 text-[11px] leading-relaxed text-slate-300">
            {speechText}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      data-testid="interviewer-avatar"
      data-avatar-state={privacyShield ? 'privacy' : state}
      className={
        isHero
          ? 'relative flex h-full flex-col justify-between overflow-hidden rounded-xl border border-slate-800 bg-[#0B1222] p-6 text-slate-100'
          : 'relative overflow-hidden rounded-xl border border-slate-800 bg-[#0B1222] p-4 text-slate-100'
      }
    >
      {/* Subtle reactive directional light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-transform duration-200 ease-out"
        style={{
          background: `radial-gradient(380px circle at ${50 + gaze.x * 22}% ${36 + gaze.y * 18}%, rgba(59, 130, 246, 0.24), transparent 65%)`,
        }}
      />

      {/* Top row: identity & optional audio control */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold text-white">{name}</p>
          <p className="truncate text-xs text-slate-400">
            {title} · {statusText}
          </p>
        </div>

        {onToggleVoice && (
          <button
            type="button"
            onClick={onToggleVoice}
            aria-label={voiceEnabled ? 'Mute interviewer voice' : 'Enable interviewer voice'}
            aria-pressed={voiceEnabled}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-slate-200 transition-colors hover:border-slate-500 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
          >
            {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Interactive SVG Portrait Stage */}
      <div
        className={`relative z-10 flex items-center ${isHero ? 'my-5 flex-col justify-center' : 'mt-3 flex-row gap-4'}`}
      >
        <div
          className={`relative shrink-0 transition-transform duration-150 ease-out ${isHero ? 'h-52 w-52 sm:h-56 sm:w-56' : 'h-24 w-24'}`}
          style={{
            transform: `perspective(680px) rotateY(${tiltDegY.toFixed(2)}deg) rotateX(${tiltDegX.toFixed(2)}deg)`,
          }}
        >
          <svg
            viewBox="0 0 200 200"
            className="h-full w-full"
            role="img"
            aria-label={`Animated interviewer avatar ${name}, currently ${statusText}`}
          >
            <defs>
              <linearGradient id={bgGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
              <linearGradient id={blazerGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1E3A8A" />
                <stop offset="100%" stopColor="#172554" />
              </linearGradient>
              <linearGradient id={skinGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F8D9C4" />
                <stop offset="100%" stopColor="#EBC0A4" />
              </linearGradient>
              <clipPath id={clipId}>
                <circle cx="100" cy="100" r="82" />
              </clipPath>
            </defs>

            {/* Outer analytical ring */}
            <g className={state === 'thinking' ? 'origin-center animate-avatar-orbit' : ''}>
              <circle
                cx="100"
                cy="100"
                r="92"
                fill="none"
                stroke={accentStroke}
                strokeWidth="1.75"
                strokeOpacity={state === 'thinking' || privacyShield ? '0.9' : '0.4'}
                strokeDasharray={state === 'thinking' ? '18 10' : '6 6'}
              />
            </g>

            {/* Circular studio frame */}
            <circle
              cx="100"
              cy="100"
              r="83"
              fill={`url(#${bgGradId})`}
              stroke="#334155"
              strokeWidth="1.5"
            />

            {/* Character inside circular clip */}
            <g clipPath={`url(#${clipId})`}>
              <path
                d="M 20 70 H 180 M 20 120 H 180 M 70 20 V 180 M 130 20 V 180"
                stroke="#334155"
                strokeOpacity="0.35"
                strokeWidth="0.75"
              />

              <g className="animate-avatar-breathe">
                <path
                  d="M 55 88 C 52 50 72 34 100 34 C 128 34 148 50 145 88 L 149 132 C 149 138 134 142 126 140 L 74 140 C 66 142 51 138 51 132 Z"
                  fill="#18181B"
                  style={{
                    transform: `translate3d(${(headShiftX * 0.45).toFixed(2)}px, ${(headShiftY * 0.45).toFixed(2)}px, 0)`,
                  }}
                />

                <path
                  d="M 38 192 C 42 152 64 139 100 139 C 136 139 158 152 162 192 Z"
                  fill={`url(#${blazerGradId})`}
                />
                <path d="M 84 140 L 100 166 L 116 140 Z" fill="#F8FAFC" />
                <path
                  d="M 84 140 L 74 162 L 94 172 L 100 166 Z"
                  fill="#1D4ED8"
                  fillOpacity="0.65"
                />
                <path
                  d="M 116 140 L 126 162 L 106 172 L 100 166 Z"
                  fill="#1D4ED8"
                  fillOpacity="0.65"
                />

                <rect x="89" y="122" width="22" height="24" rx="8" fill="#E3B396" />

                <g
                  style={{
                    transform: `translate3d(${headShiftX.toFixed(2)}px, ${headShiftY.toFixed(2)}px, 0)`,
                    transition: 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                >
                  <ellipse cx="64" cy="95" rx="5.5" ry="9" fill="#E6B698" />
                  <ellipse cx="136" cy="95" rx="5.5" ry="9" fill="#E6B698" />

                  <path
                    d="M 65 86 C 65 56 80 46 100 46 C 120 46 135 56 135 86 C 135 113 120 133 100 133 C 80 133 65 113 65 86 Z"
                    fill={`url(#${skinGradId})`}
                  />

                  <ellipse cx="77" cy="105" rx="7" ry="3.8" fill="#F43F5E" fillOpacity="0.14" />
                  <ellipse cx="123" cy="105" rx="7" ry="3.8" fill="#F43F5E" fillOpacity="0.14" />

                  <path
                    d="M 100 90 L 97.5 103 Q 100 105.5 103 103"
                    fill="none"
                    stroke="#C99677"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />

                  <path
                    d={
                      state === 'thinking'
                        ? 'M 75 78 Q 84 74 92 77'
                        : state === 'impressed'
                          ? 'M 75 76 Q 84 72 92 76'
                          : 'M 75 79 Q 84 76 92 78'
                    }
                    fill="none"
                    stroke="#27272A"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d={
                      state === 'thinking'
                        ? 'M 108 75 Q 116 71 125 76'
                        : state === 'impressed'
                          ? 'M 108 76 Q 116 72 125 76'
                          : 'M 108 78 Q 116 76 125 79'
                    }
                    fill="none"
                    stroke="#27272A"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />

                  {isBlinking ? (
                    <>
                      <path
                        d="M 76 90 Q 84 93 92 90"
                        fill="none"
                        stroke="#18181B"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 108 90 Q 116 93 124 90"
                        fill="none"
                        stroke="#18181B"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </>
                  ) : (
                    <>
                      <ellipse cx="84" cy="90" rx="8.5" ry="6.2" fill="#FFFFFF" />
                      <ellipse cx="116" cy="90" rx="8.5" ry="6.2" fill="#FFFFFF" />

                      <g
                        style={{
                          transform: `translate3d(${pupilX.toFixed(2)}px, ${pupilY.toFixed(2)}px, 0)`,
                          transition: 'transform 90ms linear',
                        }}
                      >
                        <circle cx="84" cy="90" r="4.1" fill="#1E293B" />
                        <circle cx="85.4" cy="88.5" r="1.4" fill="#FFFFFF" />

                        <circle cx="116" cy="90" r="4.1" fill="#1E293B" />
                        <circle cx="117.4" cy="88.5" r="1.4" fill="#FFFFFF" />
                      </g>
                    </>
                  )}

                  <g
                    stroke={privacyShield ? '#38BDF8' : '#334155'}
                    strokeWidth="1.9"
                    fill={privacyShield ? 'rgba(56,189,248,0.12)' : 'rgba(255,255,255,0.06)'}
                  >
                    <rect x="71.5" y="81.5" width="25" height="17" rx="5.5" />
                    <rect x="103.5" y="81.5" width="25" height="17" rx="5.5" />
                    <path d="M 96.5 89 H 103.5" fill="none" />
                    <path d="M 65 88 L 71.5 88.5 M 128.5 88.5 L 135 88" fill="none" />
                  </g>

                  <path
                    d={mouthPath}
                    fill={state === 'speaking' && (mouthFrame === 1 || mouthFrame === 2) ? '#9F1239' : 'none'}
                    stroke="#7C2D12"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  <path
                    d="M 63 82 C 62 52 80 41 103 42 C 124 43 137 56 137 82 C 132 66 121 57 107 55 C 94 53 77 61 63 82 Z"
                    fill="#18181B"
                  />
                  <path
                    d="M 78 52 Q 98 46 119 54"
                    fill="none"
                    stroke="#3F3F46"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </g>
              </g>
            </g>
          </svg>

          {(state === 'speaking' || state === 'listening') && !privacyShield && (
            <div
              aria-hidden="true"
              className="absolute bottom-1 left-1/2 flex -translate-x-1/2 items-end gap-1 rounded-md border border-slate-700 bg-slate-950/90 px-2 py-1"
            >
              {[0, 120, 240, 90, 180].map((delay, idx) => (
                <span
                  key={idx}
                  className="block h-3 w-0.5 rounded-full bg-blue-400 animate-voice-bar"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </div>
          )}
        </div>

        {speechText && (
          <div
            className={
              isHero
                ? 'mt-5 w-full rounded-lg border border-slate-800 bg-slate-900/90 px-4 py-3.5 text-sm leading-relaxed text-slate-200'
                : 'min-w-0 flex-1 rounded-lg border border-slate-800 bg-slate-900/90 px-3.5 py-2.5 text-xs leading-relaxed text-slate-200'
            }
          >
            <p className={isHero ? 'line-clamp-3' : 'line-clamp-4'}>{speechText}</p>
          </div>
        )}
      </div>

      {isHero && showFooter && (
        <div className="relative z-10 mt-3 flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
          <span>Interactive cursor-tracking interviewer</span>
          <span className="font-mono tabular-nums text-slate-300">Gemini Structured Rubric</span>
        </div>
      )}
    </div>
  );
}
