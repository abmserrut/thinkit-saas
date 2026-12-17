export interface ThinkerUser {
  id: string;
  email?: string;
  emailVerified?: boolean;
  name: string;
  handle: string;
  avatar: string;
  coverUrl?: string;
  bio: string;
  roleTag?: string;
  followingCount: number;
  followersCount: number;
  sparksReceived: number;
  isFollowing?: boolean;
  isDemo?: boolean;
  joinedAt?: string;
}

export interface NeuronComment {
  id: string;
  author: ThinkerUser;
  text: string;
  createdAt: string;
  sparksCount?: number;
  hasSparked?: boolean;
  isMine?: boolean;
}

export type CrossType = 'none' | 'dataset' | 'thinker' | 'my-past';

export interface CrossedReference {
  type: CrossType;
  sourceName: string;
  thoughtText: string;
  category?: string;
}

export type AIOutputFormat = 'action' | 'insight' | 'quote' | 'question' | 'contrast';

export interface ThoughtPost {
  id: string;
  author: ThinkerUser;
  isMine?: boolean;
  originalThought: string;
  moodTag?: '💡 Eureka' | '🤔 Duda' | '🌱 Crecimiento' | '🧘 Calma' | '🔥 Chispa' | '💭 Divagación';
  crossedWith?: CrossedReference;
  aiSynthesizedOutput?: string;
  outputFormat?: AIOutputFormat;
  imageUrl?: string;
  videoUrl?: string | null;
  videoPosterUrl?: string | null;
  videoDurationSec?: number | null;
  sparksCount: number;
  sparkers?: ThinkerUser[];
  bouncesCount: number;
  hasSparked: boolean;
  hasBounced?: boolean;
  comments: NeuronComment[];
  createdAt: string;
  isPrivate?: boolean;
  isArchived?: boolean;
  isZeroRollo?: boolean;
  isAnonymous?: boolean;
}

export interface DailyReflection {
  id: string;
  date: string;
  mood: string;
  thoughtNote: string;
  closingReflection?: string;
  energyLevel: number;
}

export interface IdeaDatasetItem {
  id: string;
  title: string;
  source: string;
  concept: string;
  category: string;
}

export interface TrendItem {
  tag: string;
  query: string;
  subtitle: string;
  count?: number;
  isFallback?: boolean;
}

export interface SharedThoughtPreview {
  id: string;
  originalThought: string;
  aiSynthesizedOutput?: string;
  imageUrl?: string;
  videoUrl?: string | null;
  videoPosterUrl?: string | null;
  authorName: string;
  authorHandle: string;
  isAnonymous?: boolean;
}

export interface DirectMessageItem {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  sharedThought?: SharedThoughtPreview | null;
  isRead: boolean;
  createdAt: string;
}

export interface InboxThread {
  user: ThinkerUser;
  lastMessage: string;
  lastAt: string | null;
  unreadCount: number;
}
export interface UserNetwork {
  followers: ThinkerUser[];
  following: ThinkerUser[];
}

export type ReportTargetType = 'thought' | 'neuron' | 'user';
export type ReportReason = 'harassment' | 'spam' | 'hate' | 'self_harm' | 'impersonation' | 'other';
export type FeedbackCategory = 'bug' | 'idea' | 'ux' | 'privacy' | 'contact' | 'other';

export interface SafetyRelations {
  blocked: ThinkerUser[];
  muted: ThinkerUser[];
}

export interface AuthCapabilities {
  email_enabled: boolean;
}

export interface MediaCapabilities {
  video_enabled: boolean;
  provider: 'supabase' | 'none' | string;
  max_video_bytes: number;
  max_video_duration_sec: number;
  allowed_mime_types: string[];
  public_only: boolean;
}

export interface VideoUploadInitResponse {
  asset_id: string;
  upload_url: string;
  method: string;
  headers: Record<string, string>;
  public_url: string;
  max_bytes: number;
  expires_in_sec: number;
}

export interface VideoUploadCompleteResponse {
  asset_id: string;
  video_url: string;
  poster_url?: string | null;
  duration_sec?: number | null;
  status: string;
}

export type RegisterResult =
  | { requiresVerification: true; message: string }
  | { requiresVerification: false; user: ThinkerUser };
