import { useCallback, useEffect, useState } from 'react';

export type AppleInstallMode = 'ios' | 'mac-safari' | null;

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export function detectAppleInstallMode(
  userAgent: string,
  maxTouchPoints: number,
  isStandalone: boolean,
): AppleInstallMode {
  if (isStandalone) return null;
  const isIOS = /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
  if (isIOS) return 'ios';
  const isMacSafari =
    /Macintosh/i.test(userAgent) && /Safari/i.test(userAgent) && !/Chrome|Chromium|Edg|Brave|OPR|CriOS|FxiOS/i.test(userAgent);
  if (isMacSafari) return 'mac-safari';
  return null;
}

export function useInstallPrompt() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [appleInstallMode, setAppleInstallMode] = useState<AppleInstallMode>(null);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setAppleInstallMode(
      detectAppleInstallMode(window.navigator.userAgent, window.navigator.maxTouchPoints, isStandalone),
    );

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
      setAppleInstallMode(null);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setAppleInstallMode(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
  }, [installPrompt]);

  const canInstall = Boolean(installPrompt);

  return { installPrompt, canInstall, appleInstallMode, promptInstall };
}
