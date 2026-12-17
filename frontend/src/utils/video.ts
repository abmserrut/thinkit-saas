import type { MediaCapabilities } from '../types';

export const DEFAULT_MEDIA_CAPABILITIES: MediaCapabilities = {
  video_enabled: false,
  provider: 'none',
  max_video_bytes: 15 * 1024 * 1024,
  max_video_duration_sec: 60,
  allowed_mime_types: ['video/mp4', 'video/webm'],
  public_only: true,
};

const KB = 1024;
const MB = KB * 1024;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < MB) {
    return `${Math.round(bytes / KB)} KB`;
  }
  const megabytes = Math.round((bytes / MB) * 10) / 10;
  return `${megabytes} MB`;
}

export function formatVideoDuration(seconds?: number | null): string | null {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  const totalSeconds = Math.round(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainder = totalSeconds % 60;
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

export function resolveLandingDemoVideoUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeMimeType(type: string): string {
  return type.split(';')[0].trim().toLowerCase();
}

export function validateVideoSelection(
  file: { type: string; size: number },
  capabilities: MediaCapabilities,
): { ok: true; mimeType: 'video/mp4' | 'video/webm' } | { ok: false; code: 'unsupported_type' | 'empty' | 'too_large' } {
  const mimeType = normalizeMimeType(file.type);
  const allowed = capabilities.allowed_mime_types.map(normalizeMimeType);
  const isSupported =
    (mimeType === 'video/mp4' || mimeType === 'video/webm') && allowed.includes(mimeType);

  if (!isSupported) {
    return { ok: false, code: 'unsupported_type' };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, code: 'empty' };
  }
  if (file.size > capabilities.max_video_bytes) {
    return { ok: false, code: 'too_large' };
  }
  return { ok: true, mimeType };
}

export function validateVideoDuration(
  durationSec: number,
  maxDurationSec: number,
): { ok: true; roundedSec: number } | { ok: false; code: 'invalid_duration' | 'too_long'; roundedSec?: number } {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return { ok: false, code: 'invalid_duration' };
  }
  const roundedSec = Math.max(1, Math.round(durationSec));
  if (Math.ceil(durationSec) > maxDurationSec) {
    return { ok: false, code: 'too_long', roundedSec };
  }
  return { ok: true, roundedSec };
}

export function readVideoMetadata(file: File): Promise<{ durationSec: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const cleanup = () => {
      if (timer !== undefined) clearTimeout(timer);
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      try {
        video.load();
      } catch {
        // ignore cleanup errors
      }
      URL.revokeObjectURL(objectUrl);
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(message));
    };

    timer = setTimeout(() => fail('video_metadata_timeout'), 10_000);

    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    video.onloadedmetadata = () => {
      if (settled) return;
      const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const width = Number.isFinite(video.videoWidth) ? video.videoWidth : 0;
      const height = Number.isFinite(video.videoHeight) ? video.videoHeight : 0;
      if (durationSec <= 0) {
        fail('video_duration_unreadable');
        return;
      }
      settled = true;
      cleanup();
      resolve({ durationSec, width, height });
    };

    video.onerror = () => fail('video_metadata_error');
    video.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), type, quality);
    } catch {
      resolve(null);
    }
  });
}

export function captureVideoPoster(file: File, maxWidth = 1280): Promise<Blob | null> {
  return new Promise((resolve) => {
    let objectUrl: string;
    let video: HTMLVideoElement;
    try {
      objectUrl = URL.createObjectURL(file);
      video = document.createElement('video');
    } catch {
      resolve(null);
      return;
    }
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (blob: Blob | null) => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) clearTimeout(timer);
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      try {
        video.pause();
      } catch {
        // ignore pause errors
      }
      video.removeAttribute('src');
      try {
        video.load();
      } catch {
        // ignore cleanup errors
      }
      URL.revokeObjectURL(objectUrl);
      resolve(blob);
    };

    const drawFrame = () => {
      if (settled) return;
      try {
        const width = video.videoWidth || 0;
        const height = video.videoHeight || 0;
        if (!width || !height) {
          finish(null);
          return;
        }
        const scale = Math.min(1, maxWidth / width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          finish(null);
          return;
        }
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        void (async () => {
          const webpBlob = await canvasToBlob(canvas, 'image/webp', 0.8);
          if (webpBlob && webpBlob.type === 'image/webp') {
            finish(webpBlob);
            return;
          }
          const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.82);
          finish(jpegBlob || webpBlob);
        })();
      } catch {
        finish(null);
      }
    };

    timer = setTimeout(() => finish(null), 4_000);

    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;

    video.onloadeddata = () => {
      if (settled) return;
      try {
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        const seekTo = Math.min(0.25, duration / 2 || 0);
        if (seekTo > 0) {
          video.currentTime = seekTo;
        } else {
          drawFrame();
        }
      } catch {
        finish(null);
      }
    };

    video.onseeked = drawFrame;
    video.onerror = () => finish(null);
    video.src = objectUrl;
  });
}
