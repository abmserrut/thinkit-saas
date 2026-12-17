import {
  DailyReflection,
  DirectMessageItem,
  IdeaDatasetItem,
  InboxThread,
  NeuronComment,
  ThinkerUser,
  ThoughtPost,
  TrendItem,
  UserNetwork,
  ReportTargetType,
  ReportReason,
  FeedbackCategory,
  SafetyRelations,
  AuthCapabilities,
  RegisterResult,
  MediaCapabilities,
  VideoUploadInitResponse,
  VideoUploadCompleteResponse,
} from '../types';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');
const TOKEN_KEY = 'thinkit_token';
const DEFAULT_TIMEOUT_MS = 20_000;
const UPLOAD_TIMEOUT_MS = 60_000;
const SYNTHESIZE_TIMEOUT_MS = 90_000;

function normalizeUser(raw: Partial<ThinkerUser> & { id: string; name: string; handle: string }): ThinkerUser {
  return {
    id: raw.id,
    email: raw.email,
    emailVerified: raw.emailVerified,
    name: raw.name,
    handle: raw.handle,
    avatar: raw.avatar || '',
    coverUrl: raw.coverUrl || '',
    bio: raw.bio || 'Un thinker curioso explorando ideas.',
    roleTag: raw.roleTag || 'Thinker',
    followingCount: raw.followingCount ?? 0,
    followersCount: raw.followersCount ?? 0,
    sparksReceived: raw.sparksReceived ?? 0,
    isFollowing: raw.isFollowing ?? false,
    isDemo: Boolean(raw.isDemo),
    joinedAt: raw.joinedAt || '2026',
  };
}

function getAuthHeaders(includeJson = true): HeadersInit {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const { signal: externalSignal, ...restInit } = init;

  if (externalSignal?.aborted) {
    if (externalSignal.reason instanceof Error) {
      throw externalSignal.reason;
    }
    throw new DOMException('Request aborted', 'AbortError');
  }

  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(url, { ...restInit, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      const timeoutError = new Error(
        'La solicitud tardó demasiado. El servidor podría estar despertando; intenta de nuevo.',
      );
      timeoutError.name = 'TimeoutError';
      throw timeoutError;
    }
    throw err;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export function extractErrorMessage(data: unknown): string {
  if (!data || typeof data !== 'object') {
    return 'Error al conectar con el servidor.';
  }

  const detail = (data as { detail?: unknown }).detail;

  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }

  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const { msg, loc } = item as { msg?: unknown; loc?: unknown };
        if (typeof msg !== 'string' || !msg.trim()) return null;
        const cleanMsg = msg.replace(/^Value error,\s*/i, '').trim();
        const field = Array.isArray(loc)
          ? [...loc].reverse().find((part): part is string => typeof part === 'string' && part !== 'body')
          : undefined;
        return field ? `${field}: ${cleanMsg}` : cleanMsg;
      })
      .filter((message): message is string => Boolean(message));

    const uniqueMessages = Array.from(new Set(messages));
    if (uniqueMessages.length > 0) {
      return uniqueMessages.join(' · ');
    }
  }

  return 'Error al conectar con el servidor.';
}

async function parseResponse<T>(res: Response, notifyUnauthorized = true): Promise<T> {
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && notifyUnauthorized && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('thinkit:unauthorized'));
    }
    const msg = extractErrorMessage(data);
    throw new Error(msg);
  }
  return data as T;
}

function normalizePosts(rows: ThoughtPost[]): ThoughtPost[] {
  return rows.map((p) => ({
    ...p,
    author: normalizeUser(p.author),
    sparkers: (p.sparkers || []).map(normalizeUser),
    comments: (p.comments || []).map((c) => ({ ...c, author: normalizeUser(c.author) })),
  }));
}

export const ThinkItService = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
  },

  async getAuthCapabilities(): Promise<AuthCapabilities> {
    const res = await fetchWithTimeout(`${API_URL}/api/auth/capabilities`, {}, 10_000);
    return parseResponse<AuthCapabilities>(res, false);
  },

  async getMediaCapabilities(): Promise<MediaCapabilities> {
    const res = await fetchWithTimeout(`${API_URL}/api/media/capabilities`, {}, 10_000);
    return parseResponse<MediaCapabilities>(res, false);
  },

  async register(payload: {
    email: string;
    password: string;
    username: string;
    full_name: string;
    lang?: 'es' | 'en';
  }): Promise<RegisterResult> {
    const res = await fetchWithTimeout(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await parseResponse<{
      access_token?: string;
      user?: ThinkerUser;
      requires_verification?: boolean;
      message?: string;
    }>(res, false);
    if (data.requires_verification || !data.access_token || !data.user) {
      return {
        requiresVerification: true,
        message:
          data.message ||
          (payload.lang === 'en'
            ? 'Check your inbox to confirm your account.'
            : 'Revisa tu bandeja de entrada para confirmar tu cuenta.'),
      };
    }
    localStorage.setItem(TOKEN_KEY, data.access_token);
    return { requiresVerification: false, user: normalizeUser(data.user) };
  },

  async login(payload: { email: string; password: string }): Promise<ThinkerUser> {
    const res = await fetchWithTimeout(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await parseResponse<{ access_token: string; user: ThinkerUser }>(res, false);
    localStorage.setItem(TOKEN_KEY, data.access_token);
    return normalizeUser(data.user);
  },

  async getMe(): Promise<ThinkerUser | null> {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    const res = await fetchWithTimeout(`${API_URL}/api/auth/me`, { headers: getAuthHeaders(false) });
    if (res.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      return null;
    }
    const data = await parseResponse<ThinkerUser>(res, false);
    return normalizeUser(data);
  },

  async updateMe(payload: {
    full_name?: string;
    bio?: string;
    avatar_url?: string;
    cover_url?: string;
    role_tag?: string;
  }): Promise<ThinkerUser> {
    const res = await fetchWithTimeout(`${API_URL}/api/auth/me`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await parseResponse<ThinkerUser>(res);
    return normalizeUser(data);
  },

  async deleteAccount(): Promise<void> {
    const res = await fetchWithTimeout(`${API_URL}/api/auth/me`, {
      method: 'DELETE',
      headers: getAuthHeaders(false),
    });
    await parseResponse<void>(res);
    localStorage.removeItem(TOKEN_KEY);
  },

  async getDataset(): Promise<IdeaDatasetItem[]> {
    const res = await fetchWithTimeout(`${API_URL}/api/dataset`);
    return parseResponse<IdeaDatasetItem[]>(res);
  },

  async getTrends(): Promise<TrendItem[]> {
    const res = await fetchWithTimeout(`${API_URL}/api/trends`);
    return parseResponse<TrendItem[]>(res);
  },

  async getThinkers(
    q?: string,
    limit = 50,
    opts?: { demoOnly?: boolean; offset?: number },
  ): Promise<ThinkerUser[]> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (q?.trim()) params.set('q', q.trim());
    if (opts?.demoOnly) params.set('demo_only', 'true');
    if (opts?.offset !== undefined) params.set('offset', String(opts.offset));
    const res = await fetchWithTimeout(`${API_URL}/api/thinkers?${params.toString()}`, { headers: getAuthHeaders(false) });
    const rows = await parseResponse<ThinkerUser[]>(res);
    return rows.map(normalizeUser);
  },

  async getUserProfile(userId: string): Promise<ThinkerUser> {
    const res = await fetchWithTimeout(`${API_URL}/api/users/${userId}`, { headers: getAuthHeaders(false) });
    return normalizeUser(await parseResponse<ThinkerUser>(res));
  },

  async getUserByHandle(handle: string): Promise<ThinkerUser> {
    const clean = handle.trim().replace(/^@+/, '');
    const res = await fetchWithTimeout(`${API_URL}/api/users/by-handle/${encodeURIComponent(clean)}`, {
      headers: getAuthHeaders(false),
    });
    return normalizeUser(await parseResponse<ThinkerUser>(res));
  },

  async getUserNetwork(userId: string): Promise<UserNetwork> {
    const res = await fetchWithTimeout(`${API_URL}/api/users/${userId}/network`, { headers: getAuthHeaders(false) });
    const data = await parseResponse<UserNetwork>(res);
    return {
      followers: (data.followers || []).map(normalizeUser),
      following: (data.following || []).map(normalizeUser),
    };
  },

  async getUserThoughts(userId: string): Promise<ThoughtPost[]> {
    const res = await fetchWithTimeout(`${API_URL}/api/users/${userId}/thoughts`, { headers: getAuthHeaders(false) });
    return normalizePosts(await parseResponse<ThoughtPost[]>(res));
  },

  async getThoughts(
    zeroRollo = false,
    opts?: { followingOnly?: boolean; demoOnly?: boolean; q?: string; limit?: number; offset?: number },
  ): Promise<ThoughtPost[]> {
    const params = new URLSearchParams({
      zero_rollo: String(zeroRollo),
      limit: String(opts?.limit ?? 60),
      offset: String(opts?.offset ?? 0),
    });
    if (opts?.followingOnly) params.set('following_only', 'true');
    if (opts?.demoOnly) params.set('demo_only', 'true');
    if (opts?.q?.trim()) params.set('q', opts.q.trim());
    const res = await fetchWithTimeout(`${API_URL}/api/thoughts?${params.toString()}`, {
      headers: getAuthHeaders(false),
    });
    return normalizePosts(await parseResponse<ThoughtPost[]>(res));
  },

  async getMyThoughts(): Promise<ThoughtPost[]> {
    const res = await fetchWithTimeout(`${API_URL}/api/thoughts/me`, { headers: getAuthHeaders(false) });
    return normalizePosts(await parseResponse<ThoughtPost[]>(res));
  },

  async getBouncedThoughts(): Promise<ThoughtPost[]> {
    const res = await fetchWithTimeout(`${API_URL}/api/thoughts/bounced`, { headers: getAuthHeaders(false) });
    return normalizePosts(await parseResponse<ThoughtPost[]>(res));
  },

  async getThoughtById(thoughtId: string): Promise<ThoughtPost> {
    const res = await fetchWithTimeout(`${API_URL}/api/thoughts/${encodeURIComponent(thoughtId.trim())}`, {
      headers: getAuthHeaders(false),
    });
    return normalizePosts([await parseResponse<ThoughtPost>(res)])[0];
  },

  async synthesizeThought(
    payload: {
      thought: string;
      cross_source?: string;
      cross_quote?: string;
      format: string;
      lang?: 'es' | 'en';
    },
    signal?: AbortSignal,
  ): Promise<{ synthesized_output: string; rag_cross_source?: string; rag_cross_quote?: string }> {
    const res = await fetchWithTimeout(
      `${API_URL}/api/thoughts/synthesize`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
        signal,
      },
      SYNTHESIZE_TIMEOUT_MS,
    );
    return parseResponse(res);
  },

  async createThought(payload: {
    original_thought: string;
    mood_tag: string;
    cross_type: string;
    cross_source?: string;
    cross_quote?: string;
    transformed_output?: string;
    output_format: string;
    image_url?: string;
    video_asset_id?: string;
    is_zero_rollo?: boolean;
    is_anonymous?: boolean;
    is_private?: boolean;
  }): Promise<{ id: string; status: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/thoughts`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async updateThought(
    thoughtId: string,
    payload: {
      original_thought?: string;
      mood_tag?: string;
      transformed_output?: string;
      is_private?: boolean;
      is_archived?: boolean;
      image_url?: string;
      remove_video?: boolean;
    },
  ): Promise<ThoughtPost> {
    const res = await fetchWithTimeout(`${API_URL}/api/thoughts/${thoughtId}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const p = await parseResponse<ThoughtPost>(res);
    return {
      ...p,
      author: normalizeUser(p.author),
      comments: (p.comments || []).map((c) => ({ ...c, author: normalizeUser(c.author) })),
    };
  },

  async deleteThought(thoughtId: string): Promise<void> {
    const res = await fetchWithTimeout(`${API_URL}/api/thoughts/${thoughtId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(false),
    });
    await parseResponse<void>(res);
  },

  async toggleSpark(thoughtId: string): Promise<{ sparked: boolean }> {
    const res = await fetchWithTimeout(`${API_URL}/api/thoughts/${thoughtId}/spark`, {
      method: 'POST',
      headers: getAuthHeaders(false),
    });
    return parseResponse(res);
  },

  async toggleBounce(thoughtId: string): Promise<{ bounced: boolean }> {
    const res = await fetchWithTimeout(`${API_URL}/api/thoughts/${thoughtId}/bounce`, {
      method: 'POST',
      headers: getAuthHeaders(false),
    });
    return parseResponse(res);
  },

  async addNeuron(thoughtId: string, content: string): Promise<NeuronComment> {
    const res = await fetchWithTimeout(`${API_URL}/api/thoughts/${thoughtId}/neurons`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ content }),
    });
    const data = await parseResponse<NeuronComment>(res);
    return { ...data, author: normalizeUser(data.author) };
  },

  async updateNeuron(neuronId: string, content: string): Promise<{ id: string; text: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/neurons/${neuronId}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ content }),
    });
    return parseResponse(res);
  },

  async deleteNeuron(neuronId: string): Promise<void> {
    const res = await fetchWithTimeout(`${API_URL}/api/neurons/${neuronId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(false),
    });
    await parseResponse<void>(res);
  },

  async toggleNeuronSpark(neuronId: string): Promise<{ sparked: boolean; sparksCount: number }> {
    const res = await fetchWithTimeout(`${API_URL}/api/neurons/${neuronId}/spark`, {
      method: 'POST',
      headers: getAuthHeaders(false),
    });
    return parseResponse(res);
  },

  async toggleFollow(targetId: string): Promise<{ following: boolean; followersCount?: number }> {
    const res = await fetchWithTimeout(`${API_URL}/api/users/${targetId}/follow`, {
      method: 'POST',
      headers: getAuthHeaders(false),
    });
    return parseResponse(res);
  },

  async uploadAudio(blob: Blob): Promise<{ transcription: string }> {
    const form = new FormData();
    form.append('file', blob, 'recording.webm');
    const res = await fetchWithTimeout(
      `${API_URL}/api/media/upload-audio`,
      {
        method: 'POST',
        headers: getAuthHeaders(false),
        body: form,
      },
      UPLOAD_TIMEOUT_MS,
    );
    return parseResponse(res);
  },

  async uploadImage(file: File, ocr = false): Promise<{ image_url: string; extracted_text: string }> {
    const form = new FormData();
    form.append('file', file);
    const res = await fetchWithTimeout(
      `${API_URL}/api/media/upload-image?ocr=${ocr}`,
      {
        method: 'POST',
        headers: getAuthHeaders(false),
        body: form,
      },
      UPLOAD_TIMEOUT_MS,
    );
    return parseResponse(res);
  },

  async createVideoUploadUrl(payload: {
    mime_type: 'video/mp4' | 'video/webm';
    size_bytes: number;
    duration_sec?: number;
  }): Promise<VideoUploadInitResponse> {
    const res = await fetchWithTimeout(`${API_URL}/api/media/video/upload-url`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse<VideoUploadInitResponse>(res);
  },

  async uploadVideoPoster(assetId: string, blob: Blob): Promise<{ poster_url: string }> {
    const form = new FormData();
    const filename = blob.type === 'image/webp' ? 'poster.webp' : 'poster.jpg';
    form.append('file', blob, filename);
    const res = await fetchWithTimeout(
      `${API_URL}/api/media/video/${encodeURIComponent(assetId)}/poster`,
      {
        method: 'POST',
        headers: getAuthHeaders(false),
        body: form,
      },
      UPLOAD_TIMEOUT_MS,
    );
    return parseResponse(res);
  },

  async completeVideoUpload(assetId: string): Promise<VideoUploadCompleteResponse> {
    const res = await fetchWithTimeout(
      `${API_URL}/api/media/video/${encodeURIComponent(assetId)}/complete`,
      {
        method: 'POST',
        headers: getAuthHeaders(false),
      },
      30_000,
    );
    return parseResponse<VideoUploadCompleteResponse>(res);
  },

  async deleteVideoAsset(assetId: string): Promise<void> {
    const res = await fetchWithTimeout(`${API_URL}/api/media/video/${encodeURIComponent(assetId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(false),
    });
    await parseResponse<void>(res);
  },

  async extractImageText(imageUrl: string): Promise<{ extracted_text: string }> {
    const res = await fetchWithTimeout(
      `${API_URL}/api/media/ocr`,
      {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ image_url: imageUrl }),
      },
      UPLOAD_TIMEOUT_MS,
    );
    return parseResponse(res);
  },

  async getDaily(): Promise<DailyReflection[]> {
    const res = await fetchWithTimeout(`${API_URL}/api/daily`, { headers: getAuthHeaders(false) });
    return parseResponse(res);
  },

  async createDaily(payload: {
    mood: string;
    energy_level: number;
    thought_note: string;
    closing_reflection?: string;
  }): Promise<DailyReflection> {
    const res = await fetchWithTimeout(`${API_URL}/api/daily`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async getInboxThreads(): Promise<InboxThread[]> {
    const res = await fetchWithTimeout(`${API_URL}/api/messages/threads`, { headers: getAuthHeaders(false) });
    const rows = await parseResponse<InboxThread[]>(res);
    return rows.map((t) => ({ ...t, user: normalizeUser(t.user) }));
  },

  async getConversation(
    otherId: string,
    opts?: { limit?: number; before?: string },
  ): Promise<DirectMessageItem[]> {
    const params = new URLSearchParams();
    if (opts?.limit !== undefined) params.set('limit', String(opts.limit));
    if (opts?.before) params.set('before', opts.before);
    const qs = params.toString();
    const url = qs ? `${API_URL}/api/messages/${otherId}?${qs}` : `${API_URL}/api/messages/${otherId}`;
    const res = await fetchWithTimeout(url, { headers: getAuthHeaders(false) });
    return parseResponse(res);
  },

  async sendMessage(payload: {
    receiver_id: string;
    content?: string;
    shared_thought_id?: string;
  }): Promise<DirectMessageItem> {
    const res = await fetchWithTimeout(`${API_URL}/api/messages`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async getSafetyRelations(): Promise<SafetyRelations> {
    const res = await fetchWithTimeout(`${API_URL}/api/safety/relations`, {
      headers: getAuthHeaders(false),
    });
    const data = await parseResponse<SafetyRelations>(res);
    return {
      blocked: (data.blocked || []).map(normalizeUser),
      muted: (data.muted || []).map(normalizeUser),
    };
  },

  async blockUser(targetId: string): Promise<{ blocked: boolean; targetId: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/safety/users/${targetId}/block`, {
      method: 'POST',
      headers: getAuthHeaders(false),
    });
    return parseResponse(res);
  },

  async unblockUser(targetId: string): Promise<{ blocked: boolean; targetId: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/safety/users/${targetId}/block`, {
      method: 'DELETE',
      headers: getAuthHeaders(false),
    });
    return parseResponse(res);
  },

  async muteUser(targetId: string): Promise<{ muted: boolean; targetId: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/safety/users/${targetId}/mute`, {
      method: 'POST',
      headers: getAuthHeaders(false),
    });
    return parseResponse(res);
  },

  async unmuteUser(targetId: string): Promise<{ muted: boolean; targetId: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/safety/users/${targetId}/mute`, {
      method: 'DELETE',
      headers: getAuthHeaders(false),
    });
    return parseResponse(res);
  },

  async createReport(payload: {
    target_type: ReportTargetType;
    target_id: string;
    reason: ReportReason;
    details?: string;
  }): Promise<{ id: string; status: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/reports`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async createFeedback(payload: {
    category: FeedbackCategory;
    subject?: string;
    message: string;
    contact_email?: string | null;
    page_path?: string;
    lang: 'es' | 'en';
  }): Promise<{ id: string; status: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/feedback`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return parseResponse(res);
  },

  async forgotPassword(email: string, lang: 'es' | 'en'): Promise<{ message: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, lang }),
    });
    return parseResponse(res, false);
  },

  async resetPassword(token: string, new_password: string): Promise<{ message: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, new_password }),
    });
    return parseResponse(res, false);
  },

  async verifyEmail(token: string): Promise<{ message: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    return parseResponse(res, false);
  },

  async resendVerification(email: string, lang: 'es' | 'en'): Promise<{ message: string }> {
    const res = await fetchWithTimeout(`${API_URL}/api/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, lang }),
    });
    return parseResponse(res, false);
  },
};