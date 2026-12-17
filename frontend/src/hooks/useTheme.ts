import { useCallback, useEffect, useState } from 'react';

const THEME_STORAGE_KEY = 'thinkit_theme';

export function resolveInitialTheme(saved: string | null, prefersDark: boolean): boolean {
  if (saved) return saved === 'dark';
  return prefersDark;
}

export function useTheme() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved) return resolveInitialTheme(saved, false);
      return resolveInitialTheme(null, window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      try {
        localStorage.setItem(THEME_STORAGE_KEY, 'dark');
      } catch {
        // ignore storage errors
      }
    } else {
      document.documentElement.classList.remove('dark');
      try {
        localStorage.setItem(THEME_STORAGE_KEY, 'light');
      } catch {
        // ignore storage errors
      }
    }
  }, [isDark]);

  const toggleTheme = useCallback(() => setIsDark((prev) => !prev), []);

  return { isDark, toggleTheme };
}
