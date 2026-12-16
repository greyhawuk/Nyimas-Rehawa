interface MelioremaSymbolProps {
  className?: string;
  variant?: 'light' | 'dark';
}

export function MelioremaSymbol({
  className = 'w-10 h-10',
  variant = 'light',
}: MelioremaSymbolProps) {
  const isDark = variant === 'dark';
  const leftCover = isDark ? '#B99BCB' : '#48246A';
  const rightCover = isDark ? '#A8B8A0' : '#285442';
  const leftPage = isDark ? '#FFFFFF' : '#FFFFFF';
  const rightPage = isDark ? '#EEF3EB' : '#F6F3EA';
  const arcColor = '#D9A441';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Radiant knowledge arc */}
      <path
        d="M12 24C20.5 14 43.5 14 52 24"
        stroke={arcColor}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Open book covers: Plum & Forest Green */}
      <path
        d="M7 28.5C15 23.8 24.8 25 31 30.2V52.5C24.5 47.8 15.2 47.2 7 50.8V28.5Z"
        fill={leftCover}
      />
      <path
        d="M57 28.5C49 23.8 39.2 25 33 30.2V52.5C39.5 47.8 48.8 47.2 57 50.8V28.5Z"
        fill={rightCover}
      />
      {/* Open pages */}
      <path
        d="M11 31.2C17.6 27.6 25 28.5 30 32.8V48.6C24.5 45.2 17.4 45 11 47.8V31.2Z"
        fill={leftPage}
      />
      <path
        d="M53 31.2C46.4 27.6 39 28.5 34 32.8V48.6C39.5 45.2 46.6 45 53 47.8V31.2Z"
        fill={rightPage}
      />
      {/* Center spine */}
      <rect x="30.6" y="30" width="2.8" height="22.5" rx="1.4" fill={arcColor} />
      {/* Guiding 4-point star */}
      <path
        d="M32 7L34.9 14.9L42.8 17.8L34.9 20.7L32 28.6L29.1 20.7L21.2 17.8L29.1 14.9L32 7Z"
        fill={arcColor}
      />
    </svg>
  );
}

interface MelioremaLogoProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
  className?: string;
}

export function MelioremaLogo({
  variant = 'light',
  compact = false,
  className = '',
}: MelioremaLogoProps) {
  const isDark = variant === 'dark';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <MelioremaSymbol
        variant={variant}
        className={compact ? 'w-9 h-9 shrink-0' : 'w-10 h-10 sm:w-11 sm:h-11 shrink-0'}
      />
      <span className="flex flex-col leading-none text-left">
        <span
          className={`text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase ${
            isDark ? 'text-[#A8B8A0]' : 'text-[#285442]'
          }`}
        >
          Perpustakaan
        </span>
        <span
          className={`font-display text-lg sm:text-xl font-bold tracking-tight ${
            isDark ? 'text-white' : 'text-[#48246A]'
          }`}
        >
          Meliorema
        </span>
      </span>
    </span>
  );
}
