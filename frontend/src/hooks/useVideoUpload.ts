import { useEffect, useRef, useState } from 'react';
import type { MediaCapabilities, VideoUploadInitResponse } from '../types';
import { ThinkItService } from '../services/thinkItService';
import {
  captureVideoPoster,
  formatBytes,
  readVideoMetadata,
  validateVideoDuration,
  validateVideoSelection,
} from '../utils/video';

export type VideoUploadStatus = 'idle' | 'preparing' | 'uploading' | 'verifying' | 'ready' | 'error';

export interface VideoUploadState {
  status: VideoUploadStatus;
  progress: number;
  previewUrl: string | null;
  assetId: string | null;
  durationSec: number | null;
  fileSize: number | null;
  error: string | null;
}

export interface VideoUploadMessages {
  unsupportedType: string;
  emptyFile: string;
  tooLarge: (sizeLabel: string, limitLabel: string) => string;
  tooLong: (maxDurationSec: number) => string;
  unreadable: string;
  uploadFailed: string;
  networkError: string;
  aborted: string;
}

interface UseVideoUploadOptions {
  capabilities: MediaCapabilities;
  messages: VideoUploadMessages;
}

const INITIAL_STATE: VideoUploadState = {
  status: 'idle',
  progress: 0,
  previewUrl: null,
  assetId: null,
  durationSec: null,
  fileSize: null,
  error: null,
};

const SKIPPED_UPLOAD_HEADERS = new Set(['content-length', 'host', 'origin']);

function extractXhrError(xhr: XMLHttpRequest): string | null {
  try {
    const text = xhr.responseText;
    if (!text) return null;
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === 'object') {
      const record = parsed as { message?: unknown; error?: unknown };
      if (typeof record.message === 'string' && record.message.trim()) return record.message;
      if (typeof record.error === 'string' && record.error.trim()) return record.error;
    }
  } catch {
    // Signed storage errors may be XML or plain text; fall back to a friendly message.
  }
  return null;
}

export function useVideoUpload({ capabilities, messages }: UseVideoUploadOptions) {
  const [state, setState] = useState<VideoUploadState>(INITIAL_STATE);

  const mountedRef = useRef(true);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const assetIdRef = useRef<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const runIdRef = useRef(0);

  const revokePreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  };

  const abortActiveXhr = () => {
    if (xhrRef.current) {
      try {
        xhrRef.current.abort();
      } catch {
        // ignore abort errors
      }
      xhrRef.current = null;
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      runIdRef.current += 1;
      abortActiveXhr();
      revokePreview();
      // An asset that was already attached to a thought must survive unmount.
    };
  }, []);

  const failUpload = (runId: number, error: unknown) => {
    if (!mountedRef.current || runId !== runIdRef.current) return;
    const createdAssetId = assetIdRef.current;
    assetIdRef.current = null;
    if (createdAssetId) {
      void ThinkItService.deleteVideoAsset(createdAssetId).catch(() => {});
    }
    const message = error instanceof Error && error.message ? error.message : messages.uploadFailed;
    setState((prev) => ({
      ...prev,
      status: 'error',
      assetId: null,
      error: message,
    }));
  };

  const selectVideo = async (file: File) => {
    runIdRef.current += 1;
    const runId = runIdRef.current;

    abortActiveXhr();
    revokePreview();
    const previousAssetId = assetIdRef.current;
    assetIdRef.current = null;
    if (previousAssetId) {
      void ThinkItService.deleteVideoAsset(previousAssetId).catch(() => {});
    }
    if (mountedRef.current) {
      setState({
        ...INITIAL_STATE,
        status: 'preparing',
        fileSize: Number.isFinite(file.size) ? file.size : null,
      });
    }

    const selection = validateVideoSelection(file, capabilities);
    if (!selection.ok) {
      const message =
        selection.code === 'unsupported_type'
          ? messages.unsupportedType
          : selection.code === 'empty'
            ? messages.emptyFile
            : messages.tooLarge(formatBytes(file.size), formatBytes(capabilities.max_video_bytes));
      setState({
        ...INITIAL_STATE,
        status: 'error',
        fileSize: Number.isFinite(file.size) ? file.size : null,
        error: message,
      });
      return;
    }

    let metadata: { durationSec: number; width: number; height: number };
    try {
      metadata = await readVideoMetadata(file);
    } catch {
      if (!mountedRef.current || runId !== runIdRef.current) return;
      setState({
        ...INITIAL_STATE,
        status: 'error',
        fileSize: file.size,
        error: messages.unreadable,
      });
      return;
    }
    if (!mountedRef.current || runId !== runIdRef.current) return;

    const duration = validateVideoDuration(metadata.durationSec, capabilities.max_video_duration_sec);
    if (!duration.ok) {
      setState({
        ...INITIAL_STATE,
        status: 'error',
        fileSize: file.size,
        error:
          duration.code === 'too_long'
            ? messages.tooLong(capabilities.max_video_duration_sec)
            : messages.unreadable,
      });
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    previewUrlRef.current = previewUrl;
    setState({
      status: 'preparing',
      progress: 0,
      previewUrl,
      assetId: null,
      durationSec: duration.roundedSec,
      fileSize: file.size,
      error: null,
    });

    let signed: VideoUploadInitResponse;
    try {
      signed = await ThinkItService.createVideoUploadUrl({
        mime_type: selection.mimeType,
        size_bytes: file.size,
        duration_sec: duration.roundedSec,
      });
    } catch (error) {
      failUpload(runId, error);
      return;
    }

    if (!mountedRef.current || runId !== runIdRef.current) {
      void ThinkItService.deleteVideoAsset(signed.asset_id).catch(() => {});
      return;
    }

    assetIdRef.current = signed.asset_id;
    setState((prev) => ({
      ...prev,
      status: 'uploading',
      assetId: signed.asset_id,
      error: null,
    }));

    try {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhrRef.current = xhr;
        xhr.open(signed.method || 'PUT', signed.upload_url, true);
        xhr.withCredentials = false;
        for (const [header, value] of Object.entries(signed.headers || {})) {
          if (!SKIPPED_UPLOAD_HEADERS.has(header.toLowerCase())) {
            xhr.setRequestHeader(header, value);
          }
        }
        xhr.timeout = 180_000;
        xhr.upload.onprogress = (event) => {
          if (!mountedRef.current || runId !== runIdRef.current) return;
          if (!event.lengthComputable || !event.total) return;
          const progress = Math.max(0, Math.min(100, Math.round((event.loaded / event.total) * 100)));
          setState((prev) => (prev.status === 'uploading' ? { ...prev, progress } : prev));
        };
        xhr.onload = () => {
          xhrRef.current = null;
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
            return;
          }
          reject(new Error(extractXhrError(xhr) || messages.uploadFailed));
        };
        xhr.onerror = () => {
          xhrRef.current = null;
          reject(new Error(messages.networkError));
        };
        xhr.onabort = () => {
          xhrRef.current = null;
          const error = new Error(messages.aborted);
          error.name = 'AbortError';
          reject(error);
        };
        xhr.ontimeout = () => {
          xhrRef.current = null;
          reject(new Error(messages.networkError));
        };
        xhr.send(file);
      });
    } catch (error) {
      failUpload(runId, error);
      return;
    }

    if (!mountedRef.current || runId !== runIdRef.current) return;

    setState((prev) => ({ ...prev, status: 'verifying', progress: 100, error: null }));

    try {
      const posterBlob = await captureVideoPoster(file);
      if (mountedRef.current && runId === runIdRef.current && posterBlob) {
        await ThinkItService.uploadVideoPoster(signed.asset_id, posterBlob).catch(() => {});
      }
    } catch {
      // Poster capture is best effort and must never block the upload.
    }

    if (!mountedRef.current || runId !== runIdRef.current) return;

    try {
      const completed = await ThinkItService.completeVideoUpload(signed.asset_id);
      if (!mountedRef.current || runId !== runIdRef.current) return;
      const completedDuration =
        typeof completed.duration_sec === 'number' && completed.duration_sec > 0
          ? completed.duration_sec
          : duration.roundedSec;
      setState((prev) => ({
        ...prev,
        status: 'ready',
        progress: 100,
        assetId: signed.asset_id,
        durationSec: completedDuration,
        error: null,
      }));
    } catch (error) {
      failUpload(runId, error);
    }
  };

  const cancelOrRemove = () => {
    runIdRef.current += 1;
    abortActiveXhr();
    const createdAssetId = assetIdRef.current;
    assetIdRef.current = null;
    if (createdAssetId) {
      void ThinkItService.deleteVideoAsset(createdAssetId).catch(() => {});
    }
    revokePreview();
    if (mountedRef.current) setState(INITIAL_STATE);
  };

  const resetAfterPublish = () => {
    runIdRef.current += 1;
    abortActiveXhr();
    revokePreview();
    assetIdRef.current = null;
    if (mountedRef.current) setState(INITIAL_STATE);
  };

  return {
    ...state,
    selectVideo,
    cancelOrRemove,
    resetAfterPublish,
  };
}
