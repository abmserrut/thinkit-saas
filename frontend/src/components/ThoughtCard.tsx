import React, { useState } from 'react';
import { ThoughtPost, ThinkerUser } from '../types';
import { Avatar } from './Avatar';
import { DemoBadge, DemoAvatarWrap } from './DemoBadge';
import { getRoleTagLabel } from '../data/roleTags';
import { EmojiPickerButton } from './EmojiPickerButton';
import { ImageCropModal } from './ImageCropModal';
import { ImageLightboxModal } from './ImageLightboxModal';
import {
  Sparkles,
  MessageCircle,
  Repeat2,
  Heart,
  Share2,
  Send,
  Copy,
  Check,
  MoreHorizontal,
  Edit3,
  Archive,
  Trash2,
  X,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Flag,
  VolumeX,
  Ban,
} from 'lucide-react';
import { fireConfetti } from '../utils/confetti';
import { ThinkItService } from '../services/thinkItService';
import { Translations, useI18n } from '../i18n/I18nContext';
import { formatRelativeOrLocalDate, pluralize, stripLeadingAiLensTitle } from '../utils/formatters';
import { formatVideoDuration } from '../utils/video';

interface Props {
  post: ThoughtPost;
  onSpark: (postId: string) => void;
  onBounce: (postId: string) => void;
  onAddNeuron: (postId: string, text: string) => void | Promise<void>;
  onOpenProfile: (user: ThinkerUser) => void;
  onOpenThought?: (post: ThoughtPost) => void;
  onShareThought?: (post: ThoughtPost) => void;
  onEditThought?: (postId: string, text: string, imageUrl?: string, removeVideo?: boolean) => Promise<void>;
  onArchiveThought?: (postId: string, archive: boolean) => Promise<void>;
  onDeleteThought?: (postId: string) => Promise<void>;
  onSparkNeuron?: (thoughtId: string, neuronId: string) => Promise<void>;
  onEditNeuron?: (thoughtId: string, neuronId: string, text: string) => Promise<void>;
  onDeleteNeuron?: (thoughtId: string, neuronId: string) => Promise<void>;
  onReportThought?: (post: ThoughtPost) => void;
  onMuteUser?: (user: ThinkerUser) => void;
  onBlockUser?: (user: ThinkerUser) => void;
}

function getMoodLabel(moodTag: string, t: Translations): string {
  const map: Record<string, string> = {
    '💡 Eureka': t.composer.moods.eureka,
    '🤔 Duda': t.composer.moods.duda,
    '🌱 Crecimiento': t.composer.moods.crecimiento,
    '🧘 Calma': t.composer.moods.calma,
    '🔥 Chispa': t.composer.moods.chispa,
    '💭 Divagación': t.composer.moods.divagacion,
  };
  return map[moodTag] || moodTag;
}

export const ThoughtCard: React.FC<Props> = ({
  post,
  onSpark,
  onBounce,
  onAddNeuron,
  onOpenProfile,
  onOpenThought,
  onShareThought,
  onEditThought,
  onArchiveThought,
  onDeleteThought,
  onSparkNeuron,
  onEditNeuron,
  onDeleteNeuron,
  onReportThought,
  onMuteUser,
  onBlockUser,
}) => {
  const { t, lang } = useI18n();
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [copiedAi, setCopiedAi] = useState(false);
  const [playingVideoUrl, setPlayingVideoUrl] = useState<string | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const canManageOwn = Boolean(post.isMine && (onEditThought || onArchiveThought || onDeleteThought));
  const isAnonymousPost = Boolean(post.isAnonymous || post.author.id === 'anon');
  const displayAuthorName = isAnonymousPost ? t.card.anonymousName : post.author.name;
  const displayAuthorHandle = isAnonymousPost ? t.card.anonymousHandle : post.author.handle;
  const displayAiOutput = post.aiSynthesizedOutput ? stripLeadingAiLensTitle(post.aiSynthesizedOutput) : '';
  const videoDurationLabel = formatVideoDuration(post.videoDurationSec);
  const isVideoPlaying = Boolean(post.videoUrl && playingVideoUrl === post.videoUrl);
  const canTargetAuthor = Boolean(!post.isMine && !isAnonymousPost);
  const canModerateOther = Boolean(!post.isMine && (onReportThought || (canTargetAuthor && (onMuteUser || onBlockUser))));
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(post.originalThought);
  const [editImageUrl, setEditImageUrl] = useState(post.imageUrl || '');
  const [removeVideo, setRemoveVideo] = useState(false);
  const [uploadingEditImg, setUploadingEditImg] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editCropFile, setEditCropFile] = useState<File | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [showSparkersPopover, setShowSparkersPopover] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [editingNeuronId, setEditingNeuronId] = useState<string | null>(null);
  const [editingNeuronText, setEditingNeuronText] = useState('');
  const [submittingNeuron, setSubmittingNeuron] = useState(false);

  const handleSparkClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!post.hasSparked) {
      try {
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const x = (rect.left + rect.width / 2) / window.innerWidth;
        const y = (rect.top + rect.height / 2) / window.innerHeight;
        fireConfetti({
          particleCount: 20,
          spread: 45,
          origin: { x, y },
          colors: ['#4F46E5', '#10B981', '#F59E0B'],
          ticks: 120,
          disableForReducedMotion: true,
        });
      } catch {
        // safe
      }
    }
    onSpark(post.id);
  };

  const handleNeuronSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || submittingNeuron) return;
    setSubmittingNeuron(true);
    try {
      await onAddNeuron(post.id, commentText.trim());
      setCommentText('');
      setShowComments(true);
    } finally {
      setSubmittingNeuron(false);
    }
  };

  const handleEditImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setEditError(null);
    setEditCropFile(file);
  };

  const handleConfirmEditCrop = async (croppedFile: File) => {
    setEditCropFile(null);
    setUploadingEditImg(true);
    setEditError(null);
    try {
      const uploaded = await ThinkItService.uploadImage(croppedFile, false);
      setEditImageUrl(uploaded.image_url);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : t.card.errUploadImg);
    } finally {
      setUploadingEditImg(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editText.trim() || !onEditThought || uploadingEditImg) return;
    const prevImg = post.imageUrl || '';
    const changedImg = editImageUrl !== prevImg ? editImageUrl : undefined;
    await onEditThought(post.id, editText.trim(), changedImg, removeVideo || undefined);
    setRemoveVideo(false);
    setIsEditing(false);
  };

  const handleSaveNeuronEdit = async (neuronId: string) => {
    if (!editingNeuronText.trim() || !onEditNeuron) return;
    await onEditNeuron(post.id, neuronId, editingNeuronText.trim());
    setEditingNeuronId(null);
    setEditingNeuronText('');
  };

  const copyAiOutput = () => {
    if (post.aiSynthesizedOutput) {
      navigator.clipboard.writeText(displayAiOutput || post.aiSynthesizedOutput);
      setCopiedAi(true);
      setTimeout(() => setCopiedAi(false), 2000);
    }
  };

  const isDemoAuthor = !post.isAnonymous && post.author.isDemo;
  const authorAvatar = (
    <DemoAvatarWrap isDemo={isDemoAuthor}>
      <Avatar
        src={post.author.avatar}
        name={displayAuthorName}
        className={`w-11 h-11 rounded-2xl shrink-0 ring-2 ring-indigo-500/10 ${post.isAnonymous ? '' : 'group-hover:ring-indigo-500/40 transition'}`}
      />
    </DemoAvatarWrap>
  );
  const authorIdentity = (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span
          className={`font-heading font-extrabold text-[15px] md:text-[14.5px] text-slate-900 dark:text-white truncate ${
            post.isAnonymous ? '' : 'group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition'
          }`}
        >
          {displayAuthorName}
        </span>
        <span className="text-[13px] md:text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
          {displayAuthorHandle}
        </span>
        {post.author.roleTag && !post.isAnonymous && (
          <span className="text-[11px] md:text-[10px] bg-slate-100 dark:bg-slate-900/90 dark:border dark:border-slate-800/90 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full font-semibold">
            {getRoleTagLabel(post.author.roleTag, lang)}
          </span>
        )}
      </div>
    </div>
  );
  const timestampLabel = `${formatRelativeOrLocalDate(post.createdAt, lang, t.card)} ${post.isArchived ? t.card.archivedBadge : ''}`;
  const sparkWord = pluralize(post.sparksCount, t.card.sparkSingular, t.card.sparksWord);
  const neuronWord = pluralize(post.comments.length, t.card.neuronSingular, t.card.neuronsWord);
  const bounceWord = pluralize(post.bouncesCount, t.card.bounceSingular, t.card.bouncePlural);

  return (
    <article className="min-w-0 bg-white dark:bg-slate-950/85 dark:bg-gradient-to-br dark:from-slate-900/75 dark:via-slate-950/90 dark:to-slate-950/95 border border-slate-300/75 dark:border-slate-800/85 dark:ring-1 dark:ring-inset dark:ring-white/[0.05] hover:border-slate-400/80 dark:hover:border-indigo-500/35 rounded-3xl p-4 sm:p-5 md:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_12px_rgba(15,23,42,0.04)] dark:shadow-xl dark:shadow-black/45 hover:shadow-md transition-all duration-200 space-y-3.5 md:space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            {!post.isAnonymous ? (
              <button
                type="button"
                onClick={() => onOpenProfile(post.author)}
                title={post.author.isDemo ? t.demo.tooltip : undefined}
                className="flex items-center gap-3 min-w-0 select-none group text-left cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
              >
                {authorAvatar}
                {authorIdentity}
              </button>
            ) : (
              <div className="flex items-center gap-3 min-w-0 select-none">
                {authorAvatar}
                {authorIdentity}
              </div>
            )}
            <DemoBadge isDemo={isDemoAuthor} compact />
          </div>
          <div className="pl-14 mt-0.5">
            {onOpenThought ? (
              <button
                type="button"
                onClick={() => onOpenThought(post)}
                className="text-[12px] md:text-[11px] text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline block text-left cursor-pointer"
              >
                {timestampLabel}
              </button>
            ) : (
              <span className="text-[12px] md:text-[11px] text-slate-500 dark:text-slate-400 block">
                {timestampLabel}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 relative">
          {post.moodTag && (
            <span className="px-2.5 py-1 rounded-full text-[12px] md:text-xs font-bold bg-slate-100/90 dark:bg-slate-900/90 dark:border dark:border-slate-800/90 text-slate-700 dark:text-slate-300">
              {getMoodLabel(post.moodTag, t)}
            </span>
          )}

          {(canManageOwn || canModerateOther) && (
            <div
              className="relative"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setMenuOpen(false);
                  setConfirmBlock(false);
                }
              }}
            >
              <button
                type="button"
                aria-label={t.card.postOptionsTitle}
                aria-expanded={menuOpen}
                onClick={() => {
                  setMenuOpen((v) => !v);
                  setConfirmBlock(false);
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center p-1.5 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title={t.card.postOptionsTitle}
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-1 w-52 bg-white dark:bg-slate-950/95 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl py-1.5 z-30 text-xs">
                  {post.isMine && onEditThought && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditing(true);
                        setEditText(post.originalThought);
                        setEditImageUrl(post.imageUrl || '');
                        setRemoveVideo(false);
                        setEditError(null);
                        setMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{t.card.editThought}</span>
                    </button>
                  )}
                  {post.isMine && onArchiveThought && (
                    <button
                      type="button"
                      onClick={() => {
                        onArchiveThought(post.id, !post.isArchived);
                        setMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>{post.isArchived ? t.card.unarchive : t.card.archive}</span>
                    </button>
                  )}
                  {post.isMine && onDeleteThought && (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(true);
                        setMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left flex items-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.card.delete}</span>
                    </button>
                  )}
                  {canTargetAuthor && onMuteUser && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmBlock(false);
                        onMuteUser(post.author);
                      }}
                      className="w-full min-h-[40px] px-3.5 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                    >
                      <VolumeX className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === 'en' ? 'Mute account' : 'Silenciar cuenta'}</span>
                    </button>
                  )}
                  {canTargetAuthor && onBlockUser && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!confirmBlock) {
                          setConfirmBlock(true);
                          return;
                        }
                        setMenuOpen(false);
                        setConfirmBlock(false);
                        onBlockUser(post.author);
                      }}
                      className="w-full min-h-[40px] px-3.5 py-2 text-left flex items-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {confirmBlock
                          ? lang === 'en' ? 'Confirm block?' : '¿Confirmar bloqueo?'
                          : lang === 'en' ? 'Block account' : 'Bloquear cuenta'}
                      </span>
                    </button>
                  )}
                  {!post.isMine && onReportThought && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmBlock(false);
                        onReportThought(post);
                      }}
                      className="w-full min-h-[40px] px-3.5 py-2 text-left flex items-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5 shrink-0" />
                      <span>{lang === 'en' ? 'Report' : 'Reportar'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {confirmDelete && onDeleteThought && (
        <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-rose-700 dark:text-rose-300">
            {t.card.deleteConfirmQ}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold cursor-pointer"
            >
              {t.card.cancel}
            </button>
            <button
              onClick={() => onDeleteThought(post.id)}
              className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
            >
              {t.card.delete}
            </button>
          </div>
        </div>
      )}

      {isEditing ? (
        <div className="space-y-3">
          <textarea
            rows={3}
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-3 text-base md:text-sm text-slate-800 dark:text-slate-100 focus:outline-none"
          />

          {post.videoUrl && !removeVideo && (
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950">
              <video
                src={post.videoUrl}
                poster={post.videoPosterUrl || undefined}
                controls
                playsInline
                preload={post.videoPosterUrl ? 'none' : 'metadata'}
                controlsList="nodownload"
                className="w-full max-h-56 block bg-slate-950"
              />
              <div className="flex items-center justify-end gap-2 p-2 bg-slate-900/80">
                <button
                  type="button"
                  onClick={() => setRemoveVideo(true)}
                  className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.card.removeVideo}</span>
                </button>
              </div>
            </div>
          )}

          {(!post.videoUrl || removeVideo) && (editImageUrl ? (
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950">
              <div className="max-h-72 overflow-y-auto">
                <img src={editImageUrl} alt={t.card.previewAlt} className="w-full h-auto object-contain block" />
              </div>
              <div className="flex items-center justify-end gap-2 p-2 bg-slate-900/80">
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer transition">
                  {uploadingEditImg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                  <span>{uploadingEditImg ? t.card.uploading : t.card.changeImg}</span>
                  <input type="file" accept="image/*" onChange={handleEditImageChange} className="hidden" disabled={uploadingEditImg} />
                </label>
                <button
                  type="button"
                  onClick={() => setEditImageUrl('')}
                  disabled={uploadingEditImg}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.card.removeImg}</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer transition">
                {uploadingEditImg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                <span>{uploadingEditImg ? t.card.uploadingImg : t.card.addImg}</span>
                <input type="file" accept="image/*" onChange={handleEditImageChange} className="hidden" disabled={uploadingEditImg} />
              </label>
            </div>
          ))}

          {editError && <p className="text-xs font-semibold text-rose-500">{editError}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setRemoveVideo(false);
                setIsEditing(false);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {t.card.cancel}
            </button>
            <button
              type="button"
              onClick={handleSaveEdit}
              disabled={uploadingEditImg}
              className="px-4 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white cursor-pointer disabled:opacity-50"
            >
              {t.card.saveChanges}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-slate-900 dark:text-slate-50 text-[16px] md:text-[16.5px] font-medium leading-[1.6] tracking-[-0.008em] break-words">
            {post.originalThought}
          </p>

          {post.imageUrl && (
            <div
              onClick={() => setLightboxSrc(post.imageUrl!)}
              className="relative group cursor-zoom-in rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-950"
            >
              <img
                src={post.imageUrl}
                alt={t.card.attachedAlt}
                className="w-full h-auto max-h-[65dvh] object-contain block mx-auto"
                loading="lazy"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxSrc(post.imageUrl!);
                }}
                title={t.card.viewFullImg}
                aria-label={t.card.viewFullImg}
                className="absolute top-2.5 right-2.5 p-2 rounded-xl bg-slate-950/65 hover:bg-slate-950/85 text-white backdrop-blur-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {post.videoUrl && (
            <div className="rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-950 ring-1 ring-inset ring-white/5 relative flex justify-center">
              <video
                src={post.videoUrl}
                poster={post.videoPosterUrl || undefined}
                controls
                playsInline
                preload={post.videoPosterUrl ? 'none' : 'metadata'}
                controlsList="nodownload"
                onPlay={() => setPlayingVideoUrl(post.videoUrl ?? null)}
                onEnded={() => setPlayingVideoUrl(null)}
                className="block w-fit max-w-full max-h-[520px] mx-auto bg-slate-950 object-contain"
              />
              {videoDurationLabel && !isVideoPlaying && (
                <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-slate-950/70 px-2.5 py-0.5 backdrop-blur-xs text-[10px] font-bold text-white">
                  {videoDurationLabel}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {post.crossedWith && (
        <div className="relative rounded-2xl p-4 bg-gradient-to-r from-indigo-100/75 via-slate-100/85 to-emerald-100/55 dark:from-indigo-950/40 dark:via-slate-800/50 dark:to-emerald-950/30 border border-indigo-200/90 dark:border-indigo-900/50 space-y-2">
          <div className="flex items-center justify-between text-[13px] md:text-xs font-bold text-indigo-700 dark:text-indigo-300">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
              <span>{t.card.crossedWith} {post.crossedWith.sourceName}</span>
            </span>
          </div>
          <p className="text-[13.5px] md:text-[13px] text-slate-700 dark:text-slate-300 italic leading-relaxed pl-2 border-l-2 border-indigo-300 dark:border-indigo-500 break-words">
            "{post.crossedWith.thoughtText}"
          </p>
        </div>
      )}

      {post.aiSynthesizedOutput && (
        <div
          className={`rounded-2xl p-4 md:p-5 relative shadow-xs dark:shadow-inner space-y-2 ${
            post.outputFormat === 'contrast'
              ? 'thinkit-gradient-border-contrast bg-gradient-to-br from-rose-100/85 via-rose-50/70 to-indigo-100/70 dark:from-slate-900 dark:via-rose-950/70 dark:to-slate-950 text-slate-900 dark:text-slate-100'
              : 'thinkit-gradient-border bg-gradient-to-br from-indigo-100/80 via-indigo-50/65 to-emerald-100/70 dark:from-slate-950 dark:via-slate-950 dark:to-slate-950 text-slate-900 dark:text-slate-100'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                post.outputFormat === 'contrast'
                  ? 'text-white bg-rose-700 border-rose-700 shadow-xs dark:shadow-none dark:text-rose-300 dark:bg-rose-950/80 dark:border-rose-800/70'
                  : 'text-white bg-emerald-700 border-emerald-700 shadow-xs dark:shadow-none dark:text-emerald-400 dark:bg-emerald-950/70 dark:border-emerald-800/60'
              }`}
            >
              <Sparkles
                aria-hidden="true"
                className={`w-3 h-3 ${
                  post.outputFormat === 'contrast' ? 'text-rose-100 dark:text-rose-400' : 'text-emerald-100 dark:text-emerald-400'
                }`}
              />
              <span>
                {t.card.formats[post.outputFormat || 'insight']}
              </span>
            </span>
            <button
              onClick={copyAiOutput}
              title={t.card.copyAiTitle}
              className="text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white transition p-1 cursor-pointer"
            >
              {copiedAi ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <p className="text-[14.5px] text-slate-800 dark:text-slate-200 whitespace-pre-line leading-[1.65] font-normal break-words">
            {displayAiOutput}
          </p>
        </div>
      )}

      <div className="flex items-center justify-between gap-1 sm:gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-slate-500 dark:text-slate-400 text-[12.5px] sm:text-[13px] md:text-xs">
        <div
          className="relative flex items-center gap-1 sm:gap-1.5 min-w-0"
          onMouseLeave={() => setShowSparkersPopover(false)}
        >
          <button
            onClick={handleSparkClick}
            aria-label={`${post.sparksCount} ${sparkWord}`}
            className={`flex items-center gap-1 sm:gap-1.5 py-1.5 px-1.5 sm:px-2.5 rounded-xl transition font-bold cursor-pointer whitespace-nowrap ${
              post.hasSparked
                ? 'text-rose-500 bg-rose-50 dark:bg-rose-950/50'
                : 'hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title={t.card.sparkTitle}
          >
            <Heart className={`w-[18px] h-[18px] md:w-4 md:h-4 transition-transform active:scale-125 ${post.hasSparked ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span>{post.sparksCount}<span className="hidden sm:inline"> {sparkWord}</span></span>
          </button>

          {post.sparkers && post.sparkers.length > 0 && (
            <button
              type="button"
              onMouseEnter={() => setShowSparkersPopover(true)}
              onClick={(e) => {
                e.stopPropagation();
                setShowSparkersPopover((v) => !v);
              }}
              title={t.card.sparkersHint}
              aria-label={t.card.sparkersHint}
              className="flex items-center -space-x-1.5 py-1 px-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              {post.sparkers.slice(0, 4).map((sp) => (
                <Avatar
                  key={sp.id}
                  src={sp.avatar}
                  name={sp.name}
                  className="w-5 h-5 rounded-full ring-2 ring-white dark:ring-slate-950 shrink-0"
                />
              ))}
            </button>
          )}

          {showSparkersPopover && post.sparkers && post.sparkers.length > 0 && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-0 bottom-full mb-2 w-60 bg-white dark:bg-slate-950/95 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-2.5 z-30 space-y-2"
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t.card.sparkersTitle} ({post.sparksCount})
                </span>
                <button
                  type="button"
                  onClick={() => setShowSparkersPopover(false)}
                  className="p-0.5 text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1">
                {post.sparkers.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      setShowSparkersPopover(false);
                      onOpenProfile(sp);
                    }}
                    className="w-full flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition cursor-pointer"
                  >
                    <Avatar src={sp.avatar} name={sp.name} className="w-6 h-6 rounded-lg shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{sp.name}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{sp.handle}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <button
          onClick={() => setShowComments(!showComments)}
          aria-label={`${post.comments.length} ${neuronWord}`}
          className={`flex items-center gap-1 sm:gap-1.5 py-1.5 px-1.5 sm:px-2.5 rounded-xl transition font-bold cursor-pointer whitespace-nowrap ${
            showComments || post.comments.length > 0
              ? 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
              : 'hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <MessageCircle className="w-[18px] h-[18px] md:w-4 md:h-4" />
          <span>{post.comments.length}<span className="hidden sm:inline"> {neuronWord}</span></span>
        </button>

        <button
          onClick={() => onBounce(post.id)}
          aria-label={`${post.bouncesCount} ${bounceWord}`}
          className={`flex items-center gap-1 sm:gap-1.5 py-1.5 px-1.5 sm:px-2.5 rounded-xl transition font-bold cursor-pointer whitespace-nowrap ${
            post.hasBounced
              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50'
              : 'hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
          title={t.card.bounceTitle}
        >
          <Repeat2 className="w-[18px] h-[18px] md:w-4 md:h-4" />
          <span>
            {post.bouncesCount}<span className="hidden sm:inline"> {bounceWord}</span>
          </span>
        </button>

        <button
          onClick={() => (onShareThought ? onShareThought(post) : navigator.clipboard.writeText(post.originalThought))}
          aria-label={t.card.shareTitle}
          className="p-1.5 rounded-xl hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
          title={t.card.shareTitle}
        >
          <Share2 className="w-[18px] h-[18px] md:w-4 md:h-4" />
        </button>
      </div>

      <ImageCropModal
        file={editCropFile}
        aspect="post"
        title={t.card.editImageCrop}
        onCancel={() => setEditCropFile(null)}
        onConfirm={handleConfirmEditCrop}
      />

      <ImageLightboxModal
        src={lightboxSrc}
        alt={t.card.attachedAlt}
        onClose={() => setLightboxSrc(null)}
      />

      {showComments && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3 bg-slate-50/80 dark:bg-slate-950/60 -mx-4 -mb-4 p-4 sm:-mx-5 sm:-mb-5 sm:p-5 md:-mx-6 md:-mb-6 md:p-6 rounded-b-3xl">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-400">
            <span>{t.card.connectedNeurons} ({post.comments.length})</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
              {t.card.constructiveHint}
            </span>
          </div>

          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {post.comments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 italic py-2 text-center">
                {t.card.emptyNeurons}
              </p>
            ) : (
              post.comments.map((neuron) => {
                const isEditingThis = editingNeuronId === neuron.id;
                return (
                  <div key={neuron.id} className="flex gap-2.5 items-start text-[13.5px] md:text-xs">
                    <Avatar
                      src={neuron.author.avatar}
                      name={neuron.author.name}
                      onClick={() => onOpenProfile(neuron.author)}
                      className="w-7 h-7 rounded-xl cursor-pointer hover:opacity-80 transition shrink-0 mt-0.5"
                    />
                    <div className="bg-slate-50/90 dark:bg-slate-900/70 p-3 rounded-2xl border border-slate-300/75 dark:border-slate-800/80 flex-1 min-w-0 shadow-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            onClick={() => onOpenProfile(neuron.author)}
                            className="font-bold text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer truncate"
                          >
                            {neuron.author.name}
                          </span>
                          <DemoBadge isDemo={neuron.author.isDemo} compact />
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                            {formatRelativeOrLocalDate(neuron.createdAt, lang, t.card)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {onSparkNeuron && (
                            <button
                              type="button"
                              onClick={() => onSparkNeuron(post.id, neuron.id)}
                              title={t.card.sparkNeuronTitle}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                neuron.hasSparked
                                  ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-500'
                                  : 'text-slate-500 dark:text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <Heart className={`w-3 h-3 ${neuron.hasSparked ? 'fill-rose-500 text-rose-500' : ''}`} />
                              <span>{neuron.sparksCount || 0}</span>
                            </button>
                          )}
                          {neuron.isMine && onEditNeuron && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNeuronId(neuron.id);
                                setEditingNeuronText(neuron.text);
                              }}
                              title={t.card.editNeuronTitle}
                              className="p-1 text-slate-400 hover:text-indigo-600 rounded-lg cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                          )}
                          {(neuron.isMine || post.isMine) && onDeleteNeuron && (
                            <button
                              type="button"
                              onClick={() => onDeleteNeuron(post.id, neuron.id)}
                              title={t.card.deleteNeuronTitle}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditingThis ? (
                        <div className="flex gap-1.5 pt-1">
                          <input
                            type="text"
                            value={editingNeuronText}
                            onChange={(e) => setEditingNeuronText(e.target.value)}
                            className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-800 border border-indigo-300 dark:border-indigo-700 rounded-lg px-2.5 py-1 text-base md:text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveNeuronEdit(neuron.id)}
                            className="px-2.5 py-1 bg-indigo-600 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            {t.card.saveNeuron}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNeuronId(null)}
                            className="p-1 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed break-words">
                          {neuron.text}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleNeuronSubmit} className="flex items-center gap-2 pt-1">
            <EmojiPickerButton
              direction="up"
              align="left"
              title={t.card.neuronEmojiTitle}
              onSelect={(em) => setCommentText((prev) => `${prev}${em}`)}
            />
            <input
              type="text"
              placeholder={t.card.neuronPlaceholder}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="flex-1 min-w-0 bg-white dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2 text-base md:text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={!commentText.trim() || submittingNeuron}
              className="px-4 py-2.5 md:py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[13px] md:text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-40 shadow-sm shadow-indigo-600/20 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.card.addNeuronBtn}</span>
            </button>
          </form>
        </div>
      )}
    </article>
  );
};