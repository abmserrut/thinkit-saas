import { useCallback, useEffect, useRef, useState } from 'react';
import type { AIOutputFormat } from '../types';
import { ThinkItService } from '../services/thinkItService';

export interface SynthesizePayload {
  thought: string;
  crossSource?: string;
  crossQuote?: string;
  format: AIOutputFormat;
}

export interface UseSynthesizeOptions {
  lang: 'es' | 'en';
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onError: (message: string) => void;
  onResult: (output: string) => void;
  errWriteFirst: string;
  errAiCancelled: string;
  errAiConnect: string;
}

export function useSynthesize({
  lang,
  isAuthenticated,
  onRequireAuth,
  onError,
  onResult,
  errWriteFirst,
  errAiCancelled,
  errAiConnect,
}: UseSynthesizeOptions) {
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthSeconds, setSynthSeconds] = useState(0);
  const synthAbortRef = useRef<AbortController | null>(null);
  const synthTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      synthAbortRef.current?.abort();
      synthAbortRef.current = null;
      if (synthTimerRef.current) {
        window.clearInterval(synthTimerRef.current);
        synthTimerRef.current = null;
      }
    };
  }, []);

  const stopSynthesize = useCallback(() => {
    synthAbortRef.current?.abort();
    if (synthTimerRef.current) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    setIsSynthesizing(false);
  }, []);

  const synthesize = useCallback(
    async (payload: SynthesizePayload) => {
      onError('');
      if (!isAuthenticated) {
        onRequireAuth();
        return;
      }
      if (!payload.thought.trim()) {
        onError(errWriteFirst);
        return;
      }
      const controller = new AbortController();
      synthAbortRef.current = controller;
      setIsSynthesizing(true);
      setSynthSeconds(0);
      if (synthTimerRef.current) window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = window.setInterval(() => {
        if (mountedRef.current) setSynthSeconds((s) => s + 1);
      }, 1000);

      try {
        const res = await ThinkItService.synthesizeThought(
          {
            thought: payload.thought.trim(),
            cross_source: payload.crossSource,
            cross_quote: payload.crossQuote,
            format: payload.format,
            lang,
          },
          controller.signal,
        );
        if (!mountedRef.current) return;
        onResult(res.synthesized_output);
      } catch (err) {
        if (!mountedRef.current) return;
        onError(
          (err as Error)?.name === 'AbortError'
            ? errAiCancelled
            : err instanceof Error
              ? err.message
              : errAiConnect,
        );
      } finally {
        if (synthTimerRef.current) window.clearInterval(synthTimerRef.current);
        synthTimerRef.current = null;
        synthAbortRef.current = null;
        if (mountedRef.current) setIsSynthesizing(false);
      }
    },
    [isAuthenticated, onRequireAuth, onError, onResult, errWriteFirst, errAiCancelled, errAiConnect, lang],
  );

  return { isSynthesizing, synthSeconds, synthesize, stopSynthesize };
}
