interface BrandLogoProps {
  size?: 'sm' | 'lg';
  className?: string;
}

/**
 * Geometric pilot-wing / paper-jet emblem for PrepPilot AI.
 */
export function BrandLogo({ size = 'sm', className = '' }: BrandLogoProps) {
  const isLarge = size === 'lg';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/30 ring-1 ring-white/20 ${
        isLarge ? 'h-12 w-12 rounded-2xl' : 'h-8 w-8 rounded-lg'
      } ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className={isLarge ? 'h-7 w-7' : 'h-5 w-5'}
      >
        {/* Crisp stylized pilot jet / forward arrow */}
        <path
          d="M5 17.5L26.5 6.5L19.5 26.5L14.5 19.2L5 17.5Z"
          fill="currentColor"
          fillOpacity="0.96"
        />
        <path
          d="M14.5 19.2L26.5 6.5L17.4 20.6L14.5 19.2Z"
          fill="#93C5FD"
          fillOpacity="0.9"
        />
      </svg>
    </span>
  );
}
