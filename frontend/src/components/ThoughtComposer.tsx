import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ThinkerUser, ThoughtPost, CrossType, AIOutputFormat, IdeaDatasetItem, MediaCapabilities } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { Avatar } from './Avatar';
import { ImageCropModal } from './ImageCropModal';
import { EmojiPickerButton } from './EmojiPickerButton';
import { useI18n } from '../i18n/I18nContext';
import {
  Sparkles,
  Mic,
  Square,
  Image as ImageIcon,
  Video,
  ArrowRight,
  RefreshCw,
  Lock,
  Globe,
  X,
  FileText,
  AlertCircle,
  ChevronDown,
  Maximize2,
  Copy,
  Check,
} from 'lucide-react';
import { fireConfetti } from '../utils/confetti';
import { shouldShowSupportNotice } from '../utils/supportHints';
import { appendTranscription, useVoiceRecorder } from '../hooks/useVoiceRecorder';
import { useSynthesize } from '../hooks/useSynthesize';
import { useDialog } from '../hooks/useDialog';
import { useVideoUpload } from '../hooks/useVideoUpload';
import { DEFAULT_MEDIA_CAPABILITIES, formatBytes, formatVideoDuration } from '../utils/video';

const SupportNotice = lazy(() =>
  import('./SupportNotice').then((module) => ({ default: module.SupportNotice })),
);

interface Props {
  currentUser: ThinkerUser | null;
  thinkers: ThinkerUser[];
  datasetItems: IdeaDatasetItem[];
  posts?: ThoughtPost[];
  defaultExpandAi?: boolean;
  mediaCapabilities?: MediaCapabilities;
  onPublish: (payload: {
    original_thought: string;
    mood_tag: string;
    cross_type: CrossType;
    cross_source?: string;
    cross_quote?: string;
    transformed_output: string;
    output_format: AIOutputFormat;
    is_private: boolean;
    image_url?: string;
    video_asset_id?: string;
  }) => Promise<void>;
  onRequireAuth: () => void;
}

const MOOD_KEYS = [
  { key: 'eureka' as const, value: '💡 Eureka' },
  { key: 'duda' as const, value: '🤔 Duda' },
  { key: 'crecimiento' as const, value: '🌱 Crecimiento' },
  { key: 'calma' as const, value: '🧘 Calma' },
  { key: 'chispa' as const, value: '🔥 Chispa' },
  { key: 'divagacion' as const, value: '💭 Divagación' },
];

export const ThoughtComposer: React.FC<Props> = ({
  currentUser,
  thinkers,
  datasetItems,
  posts = [],
  defaultExpandAi = false,
  mediaCapabilities = DEFAULT_MEDIA_CAPABILITIES,
  onPublish,
  onRequireAuth,
}) => {
  const { t, lang } = useI18n();
  const [thoughtText, setThoughtText] = useState('');
  const [moodKey, setMoodKey] = useState<(typeof MOOD_KEYS)[number]['key']>('duda');
  const [crossType, setCrossType] = useState<CrossType>('none');
  const [datasetIndex, setDatasetIndex] = useState(0);
  const [selectedThinkerId, setSelectedThinkerId] = useState<string>('');
  const [thinkerPosts, setThinkerPosts] = useState<ThoughtPost[]>([]);
  const [selectedThinkerPostIdx, setSelectedThinkerPostIdx] = useState(0);
  const [customCrossQuote, setCustomCrossQuote] = useState('');
  const [focusOpen, setFocusOpen] = useState(false);
  const [focusDraft, setFocusDraft] = useState('');
  const [copiedFocus, setCopiedFocus] = useState(false);
  const [aiFormat, setAiFormat] = useState<AIOutputFormat>('insight');
  const [synthesizedResult, setSynthesizedResult] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);

  const [showMoodMenu, setShowMoodMenu] = useState(false);
  const [showImageMenu, setShowImageMenu] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(defaultExpandAi);

  const [imageUrl, setImageUrl] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const [readTextOnUpload, setReadTextOnUpload] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const thoughtInputRef = useRef<HTMLTextAreaElement>(null);
  const moodMenuRef = useRef<HTMLDivElement>(null);
  const imageMenuRef = useRef<HTMLDivElement>(null);
  const focusDialogRef = useRef<HTMLDivElement>(null);

  useDialog({ isOpen: focusOpen, onClose: () => setFocusOpen(false), dialogRef: focusDialogRef });

  const { isSynthesizing, synthSeconds, synthesize, stopSynthesize } = useSynthesize({
    lang,
    isAuthenticated: Boolean(currentUser),
    onRequireAuth,
    onError: setErrorMsg,
    onResult: setSynthesizedResult,
    errWriteFirst: t.composer.errWriteFirst,
    errAiCancelled: t.composer.errAiCancelled,
    errAiConnect: t.composer.errAiConnect,
  });

  const { isRecording, isTranscribing, startRecording, stopRecording } = useVoiceRecorder({
    isAuthenticated: Boolean(currentUser),
    onRequireAuth,
    onError: setErrorMsg,
    onTranscription: (text) => setThoughtText((prev) => appendTranscription(prev, text)),
    errMicDenied: t.composer.errMicDenied,
    errAudioClear: t.composer.errAudioClear,
    errAudioTrans: t.composer.errAudioTrans,
  });

  const videoMessages = {
    unsupportedType: t.composer.errVideoType,
    emptyFile: t.composer.errVideoEmpty,
    tooLarge: (size: string, limit: string) =>
      t.composer.errVideoTooLarge.replace('{size}', size).replace('{limit}', limit),
    tooLong: (maxDurationSec: number) =>
      t.composer.errVideoTooLong.replace('{seconds}', String(maxDurationSec)),
    unreadable: t.composer.errVideoUnreadable,
    uploadFailed: t.composer.errVideoUpload,
    networkError: t.composer.errVideoNetwork,
    aborted: t.composer.errVideoAborted,
  };
  const video = useVideoUpload({ capabilities: mediaCapabilities, messages: videoMessages });
  const hasVideo = video.status !== 'idle' && video.status !== 'error';
  const videoBusy =
    video.status === 'preparing' || video.status === 'uploading' || video.status === 'verifying';

  useEffect(() => {
    if (hasVideo) setIsPrivate(false);
  }, [hasVideo]);

  useEffect(() => {
    const closeMenus = (e: MouseEvent) => {
      if (moodMenuRef.current && !moodMenuRef.current.contains(e.target as Node)) setShowMoodMenu(false);
      if (imageMenuRef.current && !imageMenuRef.current.contains(e.target as Node)) setShowImageMenu(false);
    };
    document.addEventListener('mousedown', closeMenus);
    return () => document.removeEventListener('mousedown', closeMenus);
  }, []);

  const insertEmojiAtCursor = (emoji: string) => {
    const el = thoughtInputRef.current;
    if (!el) {
      setThoughtText((prev) => prev + emoji);
      return;
    }
    const start = el.selectionStart ?? thoughtText.length;
    const end = el.selectionEnd ?? thoughtText.length;
    const next = thoughtText.slice(0, start) + emoji + thoughtText.slice(end);
    setThoughtText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  const otherThinkers = thinkers.filter((th) => th.id !== currentUser?.id);
  const activeThinkerId = selectedThinkerId || otherThinkers[0]?.id || '';
  const activeThinker = otherThinkers.find((th) => th.id === activeThinkerId) || null;
  const selectedDatasetItem = datasetItems.length > 0 ? datasetItems[datasetIndex % datasetItems.length] : null;
  const activeMoodObj = MOOD_KEYS.find((m) => m.key === moodKey) || MOOD_KEYS[1];

  useEffect(() => {
    if (crossType !== 'thinker' || !activeThinkerId) {
      setThinkerPosts([]);
      return;
    }
    const localPosts = posts.filter((pt) => !pt.isAnonymous && !pt.isPrivate && !pt.isArchived && pt.author.id === activeThinkerId);
    setThinkerPosts(localPosts);
    setSelectedThinkerPostIdx(0);
    setCustomCrossQuote('');
    let active = true;
    ThinkItService.getUserThoughts(activeThinkerId)
      .then((remote) => {
        if (active && remote.length > 0) setThinkerPosts(remote);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [crossType, activeThinkerId, posts]);

  const activeThinkerPost = thinkerPosts.length > 0 ? thinkerPosts[selectedThinkerPostIdx % thinkerPosts.length] : null;
  const showSupportNotice = shouldShowSupportNotice(thoughtText);
  const videoPickerDisabled = isPrivate || Boolean(imageUrl) || videoBusy;
  const videoPickerTitle = isPrivate
    ? t.composer.videoPublicHint
    : imageUrl
      ? t.composer.imageOrVideoHint
      : videoBusy
        ? t.composer.videoUploading
        : t.composer.videoTitle;
  const videoStatusLabel =
    video.status === 'preparing'
      ? t.composer.videoPreparing
      : video.status === 'uploading'
        ? `${t.composer.videoUploading} ${video.progress}%`
        : video.status === 'verifying'
          ? t.composer.videoVerifying
          : video.status === 'ready'
            ? [
                t.composer.videoReady,
                formatVideoDuration(video.durationSec),
                video.fileSize ? formatBytes(video.fileSize) : null,
              ]
                .filter(Boolean)
                .join(' · ')
            : null;

  const triggerImageUpload = (withOcr: boolean) => {
    setShowImageMenu(false);
    setErrorMsg('');
    if (hasVideo) return;
    if (!currentUser) return onRequireAuth();
    setReadTextOnUpload(withOcr);
    imageInputRef.current?.click();
  };

  const handleImagePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setPendingCropFile(file);
  };

  const triggerVideoUpload = () => {
    setErrorMsg('');
    if (!mediaCapabilities.video_enabled) return;
    if (!currentUser) return onRequireAuth();
    videoInputRef.current?.click();
  };

  const handleVideoPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isPrivate || imageUrl) return;
    if (!currentUser) return onRequireAuth();
    setErrorMsg('');
    void video.selectVideo(file);
  };

  const handleCropConfirmed = async (croppedFile: File) => {
    setPendingCropFile(null);
    setIsUploadingImage(true);
    try {
      const res = await ThinkItService.uploadImage(croppedFile, readTextOnUpload);
      setImageUrl(res.image_url);
      setImagePreview(res.image_url);
      if (res.extracted_text) {
        setThoughtText((prev) => (prev ? `${prev.trim()}\n\n${res.extracted_text}` : res.extracted_text!));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.composer.errImgUpload);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleRunOcrOnCurrentImage = async () => {
    if (!imageUrl) return;
    setErrorMsg('');
    setIsUploadingImage(true);
    try {
      const { extracted_text: text } = await ThinkItService.extractImageText(imageUrl);
      if (text) setThoughtText((prev) => (prev ? `${prev.trim()}\n\n${text}` : text));
      else setErrorMsg(t.composer.errOcrNone);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.composer.errOcrFail);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const getCrossMetadata = (): { source?: string; quote?: string } => {
    if (crossType === 'dataset' && selectedDatasetItem) {
      return { source: selectedDatasetItem.title, quote: customCrossQuote.trim() || selectedDatasetItem.concept };
    }
    if (crossType === 'thinker' && activeThinker) {
      const baseQuote = activeThinkerPost?.originalThought || activeThinker.bio;
      return { source: `${activeThinker.name} (${activeThinker.handle})`, quote: customCrossQuote.trim() || baseQuote };
    }
    return { source: undefined, quote: undefined };
  };

  const openCrossFocus = () => {
    const meta = getCrossMetadata();
    setFocusDraft(meta.quote || '');
    setCopiedFocus(false);
    setFocusOpen(true);
  };

  const handleSynthesize = () => {
    const meta = getCrossMetadata();
    void synthesize({
      thought: thoughtText,
      crossSource: meta.source,
      crossQuote: meta.quote,
      format: aiFormat,
    });
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!currentUser) return onRequireAuth();
    if (videoBusy) return;
    if (!thoughtText.trim()) return setErrorMsg(t.composer.errWriteBefore);
    setIsPublishing(true);
    try {
      const meta = getCrossMetadata();
      await onPublish({
        original_thought: thoughtText.trim(),
        mood_tag: activeMoodObj.value,
        cross_type: crossType,
        cross_source: meta.source,
        cross_quote: meta.quote,
        transformed_output: synthesizedResult.trim(),
        output_format: aiFormat,
        is_private: isPrivate,
        image_url: imageUrl || undefined,
        video_asset_id: video.status === 'ready' && video.assetId ? video.assetId : undefined,
      });
      video.resetAfterPublish();
      setThoughtText('');
      setSynthesizedResult('');
      setImageUrl('');
      setImagePreview('');
      if (!defaultExpandAi) setShowAiPanel(false);
      fireConfetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.composer.errPublish);
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="bg-white thinkit-card-surface rounded-3xl thinkit-gradient-border shadow-[0_1px_2px_rgba(15,23,42,0.06),0_6px_16px_rgba(15,23,42,0.05)] transition-colors">
      <form onSubmit={handlePublish} className="p-3.5 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar src={currentUser?.avatar} name={currentUser?.name || 'T'} className="w-9 h-9 rounded-xl shrink-0 ring-2 ring-indigo-50 dark:ring-indigo-900/50" />
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  if (!hasVideo) setIsPrivate(!isPrivate);
                }}
                disabled={hasVideo}
                title={hasVideo ? t.composer.videoPublicHint : isPrivate ? t.composer.privateTitle : t.composer.publicTitle}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 md:py-1 rounded-xl text-xs md:text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isPrivate
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                    : 'bg-slate-100 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700/70 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {isPrivate ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                <span>{isPrivate ? t.composer.privateLabel : t.composer.publicLabel}</span>
              </button>

              <div ref={moodMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowMoodMenu((v) => !v)}
                  title={t.composer.moodTitle}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 md:py-1 rounded-xl text-xs md:text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition cursor-pointer"
                >
                  <span>{t.composer.moods[moodKey]}</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${showMoodMenu ? 'rotate-180' : ''}`} />
                </button>
                {showMoodMenu && (
                  <div className="absolute left-0 top-full mt-1.5 z-30 w-44 rounded-2xl bg-white dark:bg-slate-950/95 border border-slate-200 dark:border-slate-800 shadow-xl p-1.5 space-y-0.5">
                    {MOOD_KEYS.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => { setMoodKey(m.key); setShowMoodMenu(false); }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                          moodKey === m.key ? 'bg-indigo-600 text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {t.composer.moods[m.key]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">
            {thoughtText.length} {t.composer.chars}
          </span>
        </div>

        <textarea
          ref={thoughtInputRef}
          rows={3}
          value={thoughtText}
          onChange={(e) => setThoughtText(e.target.value)}
          placeholder={t.composer.placeholder}
          className="w-full bg-slate-50/70 dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 dark:hover:border-slate-600/80 rounded-2xl p-3.5 text-base md:text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition leading-relaxed resize-none"
        />

        {showSupportNotice && (
          <Suspense fallback={null}>
            <SupportNotice compact />
          </Suspense>
        )}

        {imagePreview && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="max-h-64 overflow-y-auto bg-slate-950/5 dark:bg-slate-950/40">
              <img src={imagePreview} alt="Preview" className="w-full h-auto object-contain block" />
            </div>
            <div className="p-2 flex items-center justify-between bg-white/95 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-700 text-xs">
              <button
                type="button"
                disabled={isUploadingImage}
                onClick={handleRunOcrOnCurrentImage}
                className="min-h-[44px] px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold flex items-center gap-1.5 hover:bg-indigo-100 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isUploadingImage ? t.composer.imgOcrBusy : t.composer.imgOcrBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => { setImageUrl(''); setImagePreview(''); }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg cursor-pointer"
                title={t.composer.imgRemoveTitle}
                aria-label={t.composer.imgRemoveTitle}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {(video.previewUrl || video.status === 'error') && (
          <div className="my-1 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {video.previewUrl && (
              <div className="bg-slate-950 flex justify-center overflow-hidden">
                <video
                  src={video.previewUrl}
                  controls
                  playsInline
                  muted
                  preload="metadata"
                  className="block w-fit max-w-full max-h-[420px] mx-auto bg-slate-950 object-contain"
                />
              </div>
            )}
            <div className="px-3.5 py-2.5 bg-white/95 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-1">
                  {videoStatusLabel && (
                    <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      {videoStatusLabel}
                    </p>
                  )}
                  {videoBusy && (
                    <div
                      role="progressbar"
                      aria-label={t.composer.videoUploading}
                      aria-valuenow={video.progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"
                    >
                      <div
                        className="h-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-200"
                        style={{ width: `${video.progress}%` }}
                      />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={video.cancelOrRemove}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg cursor-pointer"
                  title={t.composer.videoCancelTitle}
                  aria-label={t.composer.videoCancelTitle}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {video.error && (
                <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{video.error}</span>
                </p>
              )}
            </div>
          </div>
        )}

        {hasVideo && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Globe className="w-3 h-3 shrink-0" />
            <span>{t.composer.videoPublicHint}</span>
          </p>
        )}

        {(showAiPanel || isSynthesizing || synthesizedResult) && (
          <div className="bg-gradient-to-r from-indigo-50/70 via-slate-50 to-emerald-50/40 dark:from-indigo-950/40 dark:via-slate-800/50 dark:to-emerald-950/30 rounded-2xl p-3.5 thinkit-gradient-border-strong space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  {t.composer.crossWith}
                </label>
                <div className="relative">
                  <select
                    value={crossType}
                    onChange={(e) => setCrossType(e.target.value as CrossType)}
                    className="w-full appearance-none pr-9 cursor-pointer bg-white dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
                  >
                    <option value="none">{t.composer.crossAuto}</option>
                    <option value="dataset">{t.composer.crossDataset}</option>
                    <option value="thinker">{t.composer.crossThinker}</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  {t.composer.aiLens}
                </label>
                <div className="relative">
                  <select
                    value={aiFormat}
                    onChange={(e) => setAiFormat(e.target.value as AIOutputFormat)}
                    className="w-full appearance-none pr-9 cursor-pointer bg-white dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
                  >
                    {(['insight', 'contrast', 'action', 'quote', 'question'] as const).map((fmt) => (
                      <option key={fmt} value={fmt}>{t.composer.formats[fmt]}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                </div>
              </div>
            </div>

            {crossType === 'none' && <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.composer.crossAutoDesc}</p>}

            {crossType === 'dataset' && selectedDatasetItem && (
              <div className="bg-white/90 dark:bg-slate-800/80 rounded-xl p-3 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300">{selectedDatasetItem.title}</p>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 font-semibold">
                        {selectedDatasetItem.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 italic leading-relaxed">
                      "{customCrossQuote.trim() || selectedDatasetItem.concept}"
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={openCrossFocus}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 flex items-center gap-1 cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>{t.composer.openFocusBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDatasetIndex((i) => i + 1); setCustomCrossQuote(''); }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{t.composer.otherIdea}</span>
                  </button>
                </div>
              </div>
            )}

            {crossType === 'thinker' && (
              otherThinkers.length === 0 ? (
                <p className="text-xs text-slate-500">{t.composer.noThinkers}</p>
              ) : (
                <div className="space-y-2">
                  <div className="relative">
                    <select
                      value={activeThinkerId}
                      onChange={(e) => { setSelectedThinkerId(e.target.value); setCustomCrossQuote(''); }}
                      className="w-full appearance-none pr-9 cursor-pointer bg-white dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
                    >
                      {otherThinkers.map((th) => (
                        <option key={th.id} value={th.id}>{th.name} ({th.handle})</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  </div>

                  {activeThinker && (
                    <div className="bg-white/90 dark:bg-slate-800/80 rounded-xl p-3 border border-slate-200 dark:border-slate-700 space-y-2">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                        {activeThinkerPost ? t.composer.focusTitleThinker : t.composer.focusBioFallback}
                      </p>
                      <p className="text-xs text-slate-700 dark:text-slate-200 italic leading-relaxed">
                        "{customCrossQuote.trim() || activeThinkerPost?.originalThought || activeThinker.bio}"
                      </p>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={openCrossFocus}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 flex items-center gap-1 cursor-pointer"
                        >
                          <Maximize2 className="w-3 h-3" />
                          <span>{t.composer.openFocusBtn}</span>
                        </button>
                        {thinkerPosts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => { setSelectedThinkerPostIdx((i) => i + 1); setCustomCrossQuote(''); }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>{t.composer.otherIdea}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {isSynthesizing ? (
                <div className="w-full flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{t.composer.aiThinking} ({synthSeconds}s)...</span>
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{t.composer.aiPatience}</p>
                  </div>
                  <button type="button" onClick={stopSynthesize} className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer">
                    <Square className="w-3 h-3 fill-current" />
                    <span>{t.composer.stopBtn}</span>
                  </button>
                </div>
              ) : (
                <div className="relative group inline-block">
                  <button
                    type="button"
                    onClick={handleSynthesize}
                    disabled={!thoughtText.trim()}
                    className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/20 transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                    <span>{synthesizedResult ? t.composer.aiReBtn : t.composer.aiBtn}</span>
                  </button>
                  <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-0 bottom-full mb-2 w-64 max-w-[calc(100vw-3rem)] sm:w-72 p-2.5 rounded-xl bg-slate-900 dark:bg-slate-950 text-slate-100 text-[11px] leading-snug shadow-xl border border-slate-700 z-30">
                    {t.composer.aiTooltip}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {synthesizedResult && (
          <div className="bg-gradient-to-br from-indigo-100/80 via-indigo-50/65 to-emerald-100/70 dark:from-slate-950 dark:via-slate-950 dark:to-slate-950 text-slate-900 dark:text-slate-100 p-3.5 rounded-2xl space-y-2 border border-indigo-300/75 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.composer.aiResultTitle}</span>
              </span>
              <span className="text-[10px] text-slate-600 dark:text-slate-400">{t.composer.aiEditableHint}</span>
            </div>
            <textarea
              rows={4}
              value={synthesizedResult}
              onChange={(e) => setSynthesizedResult(e.target.value)}
              className="w-full bg-white dark:bg-slate-950/65 border border-slate-300/80 dark:border-slate-700/75 rounded-xl p-3 text-base md:text-xs text-slate-800 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-1 focus:ring-indigo-400 dark:focus:ring-emerald-400 resize-none"
            />
          </div>
        )}

        {focusOpen && (
          <div
            ref={focusDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="composer-focus-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setFocusOpen(false);
            }}
          >
            <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full max-h-[88dvh] overflow-y-auto border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 id="composer-focus-title" className="font-heading font-black text-sm text-slate-900 dark:text-white">
                    {crossType === 'dataset' ? t.composer.focusTitleBank : t.composer.focusTitleThinker}
                  </h3>
                  <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {crossType === 'dataset' ? selectedDatasetItem?.title : activeThinker ? `${activeThinker.name} (${activeThinker.handle})` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFocusOpen(false)}
                  aria-label={lang === 'en' ? 'Close' : 'Cerrar'}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {crossType === 'thinker' && thinkerPosts.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                    {t.composer.focusPostSelect}
                  </label>
                  <div className="relative">
                    <select
                      value={selectedThinkerPostIdx % thinkerPosts.length}
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        setSelectedThinkerPostIdx(idx);
                        setFocusDraft(thinkerPosts[idx]?.originalThought || '');
                      }}
                      className="w-full appearance-none pr-9 cursor-pointer bg-slate-50 dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
                    >
                      {thinkerPosts.map((tp, idx) => (
                        <option key={tp.id} value={idx}>
                          {tp.originalThought.slice(0, 72)}{tp.originalThought.length > 72 ? '...' : ''}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    {t.composer.focusEditLabel}
                  </label>
                  <EmojiPickerButton
                    direction="down"
                    align="right"
                    onSelect={(em) => setFocusDraft((prev) => `${prev}${em}`)}
                  />
                </div>
                <textarea
                  rows={5}
                  value={focusDraft}
                  onChange={(e) => setFocusDraft(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-3 text-base sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(focusDraft);
                    setCopiedFocus(true);
                    setTimeout(() => setCopiedFocus(false), 1800);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedFocus ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedFocus ? t.composer.focusCopied : t.composer.focusCopyBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomCrossQuote(focusDraft);
                    setFocusOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20 cursor-pointer"
                >
                  {t.composer.focusUseBtn}
                </button>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={isRecording ? stopRecording : startRecording}
              disabled={isTranscribing}
              title={t.composer.audioTitle}
              className={`min-h-[44px] min-w-[44px] justify-center px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                isRecording ? 'bg-rose-600 text-white motion-safe:animate-pulse' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {isRecording ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-4 h-4 text-indigo-500" />}
              <span className="hidden sm:inline">{isRecording ? t.composer.audioRec : isTranscribing ? t.composer.audioBusy : t.composer.audioIdle}</span>
            </button>

            <div ref={imageMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowImageMenu((v) => !v)}
                disabled={isUploadingImage || hasVideo}
                title={hasVideo ? t.composer.imageOrVideoHint : t.composer.imgTitle}
                aria-label={hasVideo ? t.composer.imageOrVideoHint : t.composer.imgTitle}
                className="min-h-[44px] min-w-[44px] justify-center px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ImageIcon className="w-4 h-4 text-emerald-500" />
                <span className="hidden sm:inline">{isUploadingImage ? t.composer.imgBusy : t.composer.imgIdle}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {showImageMenu && (
                <div className="absolute left-0 bottom-full mb-1.5 z-30 w-52 rounded-2xl bg-white dark:bg-slate-950/95 border border-slate-200 dark:border-slate-800 shadow-xl p-1.5 space-y-0.5">
                  <button type="button" onClick={() => triggerImageUpload(false)} className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{t.composer.imgUploadOnly}</span>
                  </button>
                  <button type="button" onClick={() => triggerImageUpload(true)} className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                    <FileText className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{t.composer.imgUploadOcr}</span>
                  </button>
                </div>
              )}
            </div>

            <input ref={imageInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImagePicked} className="hidden" />

            {mediaCapabilities.video_enabled && (
              <>
                <button
                  type="button"
                  onClick={triggerVideoUpload}
                  disabled={videoPickerDisabled}
                  title={videoPickerTitle}
                  aria-label={videoPickerTitle}
                  className="min-h-[44px] min-w-[44px] justify-center px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Video className="w-4 h-4 text-indigo-500" />
                  <span className="hidden sm:inline">{t.composer.videoIdle}</span>
                </button>
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={handleVideoPicked}
                  className="hidden"
                />
              </>
            )}

            <EmojiPickerButton onSelect={insertEmojiAtCursor} align="left" direction="up" />

            <button
              type="button"
              onClick={() => setShowAiPanel((v) => !v)}
              title={t.composer.aiToggleTitle}
              className={`min-h-[44px] min-w-[44px] justify-center px-2.5 py-1.5 rounded-xl text-[13px] md:text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                showAiPanel ? 'thinkit-gradient-border bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Sparkles className="w-4 h-4 text-indigo-500" />
              <span>{t.composer.aiToggle}</span>
              <ChevronDown className={`w-3 h-3 transition-transform ${showAiPanel ? 'rotate-180' : ''}`} />
            </button>
          </div>

          <button
            type="submit"
            disabled={!thoughtText.trim() || isPublishing || videoBusy}
            className="px-4 sm:px-5 py-2 bg-gradient-to-r from-indigo-600 to-emerald-700 dark:to-emerald-500 hover:opacity-95 text-white font-extrabold text-[13.5px] sm:text-sm rounded-2xl shadow-md shadow-indigo-600/20 transition flex items-center gap-1.5 disabled:opacity-55 cursor-pointer shrink-0"
          >
            <span>{isPublishing ? t.composer.publishingBtn : t.composer.publishBtn}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
      <ImageCropModal file={pendingCropFile} aspect="post" onCancel={() => setPendingCropFile(null)} onConfirm={handleCropConfirmed} />
    </div>
  );
};
