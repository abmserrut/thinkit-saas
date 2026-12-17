import { useCallback, useEffect, useRef, useState } from 'react';
import { ThinkItService } from '../services/thinkItService';

export function appendTranscription(prev: string, incoming: string): string {
  if (!incoming.trim()) return prev;
  const trimmedPrev = prev.trim();
  return trimmedPrev ? `${trimmedPrev} ${incoming}` : incoming;
}

export interface UseVoiceRecorderOptions {
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onError: (message: string) => void;
  onTranscription: (text: string) => void;
  errMicDenied: string;
  errAudioClear: string;
  errAudioTrans: string;
}

export function useVoiceRecorder({
  isAuthenticated,
  onRequireAuth,
  onError,
  onTranscription,
  errMicDenied,
  errAudioClear,
  errAudioTrans,
}: UseVoiceRecorderOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const mr = mediaRecorderRef.current;
      if (mr) {
        mr.ondataavailable = null;
        mr.onstop = null;
        if (mr.state !== 'inactive') {
          try {
            mr.stop();
          } catch {
            // ignore recorder stop errors during cleanup
          }
        }
        mediaRecorderRef.current = null;
      }
      const stream = streamRef.current;
      if (stream) {
        stream.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const startRecording = useCallback(async () => {
    onError('');
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (streamRef.current === stream) streamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (blob.size < 500) return;
        if (!mountedRef.current) return;
        setIsTranscribing(true);
        try {
          const { transcription: text } = await ThinkItService.uploadAudio(blob);
          if (!mountedRef.current) return;
          if (text) onTranscription(text);
          else onError(errAudioClear);
        } catch (err) {
          if (!mountedRef.current) return;
          onError(err instanceof Error ? err.message : errAudioTrans);
        } finally {
          if (mountedRef.current) setIsTranscribing(false);
        }
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setIsRecording(true);
    } catch {
      const stream = streamRef.current;
      if (stream) {
        stream.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
      if (mountedRef.current) onError(errMicDenied);
    }
  }, [isAuthenticated, onRequireAuth, onError, errMicDenied, errAudioClear, errAudioTrans, onTranscription]);

  const stopRecording = useCallback(() => {
    const mr = mediaRecorderRef.current;
    if (mr && isRecording) {
      mr.stop();
      mediaRecorderRef.current = null;
      setIsRecording(false);
    }
  }, [isRecording]);

  return { isRecording, isTranscribing, startRecording, stopRecording };
}
