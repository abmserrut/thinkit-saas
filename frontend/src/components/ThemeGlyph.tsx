interface ThemeGlyphProps {
  isDark: boolean;
}

export function ThemeGlyph({ isDark }: ThemeGlyphProps) {
  return (
    <span aria-hidden="true" className="relative inline-flex w-[15px] h-[15px] shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        focusable="false"
        className={`absolute inset-0 w-[15px] h-[15px] text-emerald-300/90 motion-safe:transition-[opacity,transform] motion-safe:duration-300 motion-safe:ease-out ${
          isDark ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-75 -rotate-45'
        }`}
      >
        <circle cx="10" cy="10" r="3.4" strokeWidth="1.45" />
        <path
          d="M10 2.6v1.5M10 15.9v1.5M2.6 10h1.5M15.9 10h1.5M4.8 4.8l1.1 1.1M14.1 14.1l1.1 1.1M4.8 15.2l1.1-1.1M14.1 5.9l1.1-1.1"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        focusable="false"
        className={`absolute inset-0 w-[15px] h-[15px] text-indigo-600/85 motion-safe:transition-[opacity,transform] motion-safe:duration-300 motion-safe:ease-out ${
          isDark ? 'opacity-0 scale-75 rotate-45' : 'opacity-100 scale-100 rotate-0'
        }`}
      >
        <path
          d="M12.9 3.6a6.4 6.4 0 1 0 3.5 11.4 5.2 5.2 0 1 1-3.5-11.4Z"
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <circle cx="14.6" cy="5.6" r="1.05" fill="currentColor" stroke="none" className="text-emerald-500/80" />
      </svg>
    </span>
  );
}
