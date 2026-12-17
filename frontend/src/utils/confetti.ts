import type { Options as ConfettiOptions } from 'canvas-confetti';

export function fireConfetti(options: ConfettiOptions): void {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  void import('canvas-confetti')
    .then((mod) => {
      const launch = mod.default;
      launch({ disableForReducedMotion: true, ...options });
    })
    .catch(() => {
      // Decorative effect; ignore dynamic chunk load failures.
    });
}
