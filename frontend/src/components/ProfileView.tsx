import React, { useState, useRef, useEffect } from 'react';
import { ThinkerUser, ThoughtPost, UserNetwork } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { BRAND_CARTOON_AVATARS } from '../data/brandAvatars';
import { ROLE_TAG_PRESETS, getRoleTagLabel } from '../data/roleTags';
import { Avatar } from './Avatar';
import { formatJoinedDate, pluralize } from '../utils/formatters';
import { DemoBadge, DemoAvatarWrap } from './DemoBadge';
import { ImageCropModal } from './ImageCropModal';
import { ImageLightboxModal } from './ImageLightboxModal';
import {
  ArrowLeft,
  UserPlus,
  UserCheck,
  Sparkles,
  Edit3,
  Camera,
  Check,
  Calendar,
  Lightbulb,
  Trash2,
  RotateCcw,
  Users,
  X,
  MessageSquare,
  MoreHorizontal,
  Flag,
  VolumeX,
  Ban,
  ChevronDown,
} from 'lucide-react';
import { ThoughtCard } from './ThoughtCard';
import { useI18n } from '../i18n/I18nContext';

interface Props {
  user: ThinkerUser;
  currentUser: ThinkerUser | null;
  posts: ThoughtPost[];
  onBack: () => void;
  onToggleFollow: (userId: string) => void;
  onUpdateCurrentUser?: (updated: ThinkerUser) => void;
  onAccountDeleted?: () => void;
  onMessageUser?: (user: ThinkerUser) => void;
  onSpark: (postId: string) => void;
  onBounce: (postId: string) => void;
  onAddNeuron: (postId: string, text: string) => void;
  onOpenProfile: (user: ThinkerUser) => void;
  onShareThought?: (post: ThoughtPost) => void;
  onEditThought?: (postId: string, text: string, imageUrl?: string, removeVideo?: boolean) => Promise<void>;
  onArchiveThought?: (postId: string, archive: boolean) => Promise<void>;
  onDeleteThought?: (postId: string) => Promise<void>;
  onSparkNeuron?: (thoughtId: string, neuronId: string) => Promise<void>;
  onEditNeuron?: (thoughtId: string, neuronId: string, text: string) => Promise<void>;
  onDeleteNeuron?: (thoughtId: string, neuronId: string) => Promise<void>;
  onReportUser?: (user: ThinkerUser) => void;
  onReportThought?: (post: ThoughtPost) => void;
  onMuteUser?: (user: ThinkerUser) => void;
  onBlockUser?: (user: ThinkerUser) => void;
}

export const ProfileView: React.FC<Props> = ({
  user,
  currentUser,
  posts,
  onBack,
  onToggleFollow,
  onUpdateCurrentUser,
  onAccountDeleted,
  onMessageUser,
  onSpark,
  onBounce,
  onAddNeuron,
  onOpenProfile,
  onShareThought,
  onEditThought,
  onArchiveThought,
  onDeleteThought,
  onSparkNeuron,
  onEditNeuron,
  onDeleteNeuron,
  onReportUser,
  onReportThought,
  onMuteUser,
  onBlockUser,
}) => {
  const { t, lang } = useI18n();
  const isMe = !!currentUser && user.id === currentUser.id;
  const [freshProfile, setFreshProfile] = useState<ThinkerUser>(user);
  const [remoteUserPosts, setRemoteUserPosts] = useState<ThoughtPost[] | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(user.name);
  const [editedBio, setEditedBio] = useState(user.bio);
  const [editedRoleTag, setEditedRoleTag] = useState(user.roleTag || 'Thinker');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [safetyMenuOpen, setSafetyMenuOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);

  useEffect(() => {
    setSafetyMenuOpen(false);
    setConfirmBlock(false);
  }, [user.id]);
  const [filter, setFilter] = useState<'all' | 'crossed' | 'pure' | 'bounced' | 'archived'>('all');
  const [bouncedPosts, setBouncedPosts] = useState<ThoughtPost[]>([]);
  const [loadingBounced, setLoadingBounced] = useState(false);

  const [networkTab, setNetworkTab] = useState<'followers' | 'following' | null>(null);
  const [networkData, setNetworkData] = useState<UserNetwork | null>(null);
  const [loadingNetwork, setLoadingNetwork] = useState(false);

  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropTarget, setCropTarget] = useState<'avatar' | 'cover'>('avatar');
  const [lightboxMedia, setLightboxMedia] = useState<{ src: string; alt: string } | null>(null);
  const [isUpdatingMedia, setIsUpdatingMedia] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFreshProfile(user);
  }, [user]);

  useEffect(() => {
    let active = true;
    setNetworkTab(null);
    setNetworkData(null);
    ThinkItService.getUserProfile(user.id)
      .then((p) => { if (active) setFreshProfile(p); })
      .catch(() => undefined);
    if (!isMe) {
      ThinkItService.getUserThoughts(user.id)
        .then((list) => { if (active) setRemoteUserPosts(list); })
        .catch(() => { if (active) setRemoteUserPosts(null); });
    } else {
      setRemoteUserPosts(null);
    }
    return () => { active = false; };
  }, [user.id, isMe]);

  const displayUser = isMe ? currentUser : freshProfile;

  useEffect(() => {
    if (isMe && filter === 'bounced') {
      setLoadingBounced(true);
      ThinkItService.getBouncedThoughts()
        .then(setBouncedPosts)
        .catch(() => setBouncedPosts([]))
        .finally(() => setLoadingBounced(false));
    }
  }, [isMe, filter, posts]);

  const openNetworkTab = async (tab: 'followers' | 'following') => {
    if (networkTab === tab) {
      setNetworkTab(null);
      return;
    }
    setNetworkTab(tab);
    setLoadingNetwork(true);
    try {
      const res = await ThinkItService.getUserNetwork(displayUser.id);
      setNetworkData(res);
    } catch {
      setNetworkData({ followers: [], following: [] });
    } finally {
      setLoadingNetwork(false);
    }
  };

  const handleCropConfirm = async (croppedFile: File) => {
    setCropFile(null);
    if (!onUpdateCurrentUser || isUpdatingMedia) return;
    setIsUpdatingMedia(true);
    try {
      const { image_url } = await ThinkItService.uploadImage(croppedFile, false);
      const updated = await ThinkItService.updateMe(
        cropTarget === 'avatar' ? { avatar_url: image_url } : { cover_url: image_url },
      );
      onUpdateCurrentUser(updated);
    } catch {
      // handled
    } finally {
      setIsUpdatingMedia(false);
    }
  };

  const handleRemoveCover = async () => {
    if (!onUpdateCurrentUser || isUpdatingMedia) return;
    setIsUpdatingMedia(true);
    try {
      const updated = await ThinkItService.updateMe({ cover_url: '' });
      onUpdateCurrentUser(updated);
    } finally {
      setIsUpdatingMedia(false);
    }
  };

  const handlePresetAvatar = async (avUrl: string) => {
    if (!onUpdateCurrentUser || isUpdatingMedia) return;
    setIsUpdatingMedia(true);
    try {
      const updated = await ThinkItService.updateMe({ avatar_url: avUrl });
      onUpdateCurrentUser(updated);
    } finally {
      setIsUpdatingMedia(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!onUpdateCurrentUser) return;
    setSaving(true);
    try {
      const updated = await ThinkItService.updateMe({
        full_name: editedName.trim() || displayUser.name,
        bio: editedBio.trim(),
        role_tag: editedRoleTag,
      });
      onUpdateCurrentUser(updated);
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (isDeletingAccount) return;
    setIsDeletingAccount(true);
    try {
      await ThinkItService.deleteAccount();
      onAccountDeleted?.();
    } catch {
      setConfirmDelete(false);
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const baseSourcePosts = !isMe && remoteUserPosts !== null ? remoteUserPosts : posts.filter((p) => p.author.id === user.id);
  const filteredPosts =
    filter === 'bounced'
      ? bouncedPosts
      : baseSourcePosts.filter((p) => {
          if (filter === 'archived') return !!p.isArchived;
          if (p.isArchived) return false;
          if (filter === 'crossed') return !!p.crossedWith;
          if (filter === 'pure') return !p.crossedWith;
          return true;
        });

  const activeNetworkList =
    networkTab === 'followers'
      ? networkData?.followers || []
      : networkTab === 'following'
        ? networkData?.following || []
        : [];

  return (
    <div className="min-h-screen">
      <div className="sticky top-0 bg-white/95 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/90 px-4 md:px-6 py-3.5 md:py-4 z-10 flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-[13px] md:text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition group cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          <span>{t.profile.backToFeed}</span>
        </button>
        <span className="text-[13px] md:text-xs font-bold text-slate-400 dark:text-slate-500">{t.profile.headerTitle}</span>
      </div>

      <div className="px-2.5 py-3.5 sm:p-6 md:p-8 max-w-2xl mx-auto space-y-5 md:space-y-6">
        <div className="bg-white thinkit-card-surface border border-slate-200 dark:border-slate-700/75 rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm relative overflow-hidden">
          <div className="h-32 sm:h-36 bg-gradient-to-r from-indigo-500 via-indigo-600 to-emerald-400 -m-4 sm:-m-6 md:-m-8 mb-6 relative overflow-hidden group">
            {displayUser.coverUrl && (
              <img
                src={displayUser.coverUrl}
                alt={t.profile.coverAlt}
                onClick={() => displayUser.coverUrl && setLightboxMedia({ src: displayUser.coverUrl, alt: t.profile.coverAlt })}
                className="w-full h-full object-cover cursor-zoom-in"
              />
            )}
            {isMe && (
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                {displayUser.coverUrl && (
                  <button
                    type="button"
                    disabled={isUpdatingMedia}
                    onClick={(e) => { e.stopPropagation(); handleRemoveCover(); }}
                    title={t.profile.removeCoverTitle}
                    className="px-2.5 py-1.5 rounded-xl bg-black/50 hover:bg-rose-600/90 backdrop-blur-md text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t.profile.removeCoverBtn}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isUpdatingMedia}
                  onClick={(e) => { e.stopPropagation(); coverInputRef.current?.click(); }}
                  className="px-3 py-1.5 rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md text-white text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{t.profile.changeCoverBtn}</span>
                </button>
              </div>
            )}
            <span className="absolute bottom-3 right-4 bg-black/35 backdrop-blur-md text-white/90 text-[11px] font-semibold px-3 py-1 rounded-full">
              {getRoleTagLabel(displayUser.roleTag, lang)}
            </span>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) {
                  setCropTarget('cover');
                  setCropFile(f);
                }
              }}
              className="hidden"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 -mt-14 mb-4 relative z-10">
            <div className="relative group">
              <DemoAvatarWrap isDemo={displayUser.isDemo}><div
                onClick={() => displayUser.avatar && setLightboxMedia({ src: displayUser.avatar, alt: displayUser.name })}
                title={displayUser.isDemo ? t.demo.tooltip : displayUser.avatar ? t.card.viewFullImg : undefined}
                className={`w-24 h-24 rounded-2xl overflow-hidden ring-4 ring-white dark:ring-slate-950 shadow-xl bg-slate-100 dark:bg-slate-900 ${
                  displayUser.avatar ? 'cursor-zoom-in' : ''
                }`}
              >
                <Avatar src={displayUser.avatar} name={displayUser.name} className="w-full h-full text-2xl" />
              </div></DemoAvatarWrap>
              {isMe && (
                <button
                  type="button"
                  disabled={isUpdatingMedia}
                  onClick={(e) => {
                    e.stopPropagation();
                    avatarInputRef.current?.click();
                  }}
                  title={t.profile.changeAvatarTitle}
                  aria-label={t.profile.changeAvatarTitle}
                  className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg ring-2 ring-white dark:ring-slate-900 flex items-center justify-center transition cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-4 h-4" />
                </button>
              )}
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) {
                    setCropTarget('avatar');
                    setCropFile(f);
                  }
                }}
                className="hidden"
              />
            </div>

            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              {isMe ? (
                <button
                  onClick={() => {
                    setEditedName(displayUser.name);
                    setEditedBio(displayUser.bio);
                    setEditedRoleTag(displayUser.roleTag || 'Thinker');
                    setIsEditing(!isEditing);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isEditing ? t.profile.cancelEdit : t.profile.editProfile}</span>
                </button>
              ) : (
                <button
                  onClick={() => onToggleFollow(displayUser.id)}
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer ${
                    displayUser.isFollowing
                      ? 'bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/75 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-600/20'
                  }`}
                >
                  {displayUser.isFollowing ? (
                    <>
                      <UserCheck className="w-4 h-4" />
                      <span>{t.profile.followingBtn}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>{t.profile.connectBtn}</span>
                    </>
                  )}
                </button>
              )}
              {!isMe && !displayUser.isDemo && onMessageUser && (
                <button type="button" onClick={() => onMessageUser(displayUser)} className="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700/75 bg-white dark:bg-slate-900/85 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition flex items-center gap-1.5 shadow-xs cursor-pointer">
                  <MessageSquare className="w-4 h-4 text-indigo-500" /><span>{t.profile.messageBtn}</span>
                </button>
              )}
              {!isMe && (onReportUser || onMuteUser || onBlockUser) && (
                <div
                  className="relative"
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSafetyMenuOpen(false);
                      setConfirmBlock(false);
                    }
                  }}
                >
                  <button
                    type="button"
                    aria-label={lang === 'en' ? 'Safety options' : 'Opciones de seguridad'}
                    aria-expanded={safetyMenuOpen}
                    onClick={() => {
                      setSafetyMenuOpen((v) => !v);
                      setConfirmBlock(false);
                    }}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700/75 bg-white dark:bg-slate-900/85 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition shadow-xs cursor-pointer"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                  {safetyMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-52 bg-white dark:bg-slate-950/95 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl py-1.5 z-30 text-xs">
                      {onMuteUser && (
                        <button
                          type="button"
                          onClick={() => {
                            setSafetyMenuOpen(false);
                            setConfirmBlock(false);
                            onMuteUser(displayUser);
                          }}
                          className="w-full min-h-[40px] px-3.5 py-2 text-left flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                        >
                          <VolumeX className="w-3.5 h-3.5 shrink-0" />
                          <span>{lang === 'en' ? 'Mute account' : 'Silenciar cuenta'}</span>
                        </button>
                      )}
                      {onBlockUser && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirmBlock) {
                              setConfirmBlock(true);
                              return;
                            }
                            setSafetyMenuOpen(false);
                            setConfirmBlock(false);
                            onBlockUser(displayUser);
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
                      {onReportUser && (
                        <button
                          type="button"
                          onClick={() => {
                            setSafetyMenuOpen(false);
                            setConfirmBlock(false);
                            onReportUser(displayUser);
                          }}
                          className="w-full min-h-[40px] px-3.5 py-2 text-left flex items-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5 shrink-0" />
                          <span>{lang === 'en' ? 'Report account' : 'Reportar cuenta'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {isEditing ? (
            <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  {t.profile.nameLabel}
                </label>
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 rounded-xl text-base md:text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  {t.profile.roleTagLabel}
                </label>
                <div className="relative">
                  <select value={editedRoleTag} onChange={(e) => setEditedRoleTag(e.target.value)} className="w-full appearance-none pr-9 px-3.5 py-2 bg-slate-50 dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 rounded-xl text-base md:text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer">
                    {ROLE_TAG_PRESETS.map((r) => (<option key={r.value} value={r.value}>{lang === 'en' ? r.en : r.es}</option>))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  {t.profile.bioLabel}
                </label>
                <textarea
                  rows={3}
                  value={editedBio}
                  onChange={(e) => setEditedBio(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 rounded-xl text-base md:text-xs leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    {t.profile.avatarsLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => handlePresetAvatar('')}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    {t.profile.useInitials}
                  </button>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {BRAND_CARTOON_AVATARS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => handlePresetAvatar(av.url)}
                      className={`p-1.5 rounded-2xl border-2 transition flex flex-col items-center gap-1 cursor-pointer ${
                        displayUser.avatar === av.url
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50'
                          : 'border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0">
                        <img src={av.url} alt={av.name} className="w-full h-full object-cover block" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 truncate w-full text-center">
                        {av.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {displayUser.coverUrl && (
                <div>
                  <button
                    type="button"
                    onClick={handleRemoveCover}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.profile.restoreCoverBtn}</span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.profile.deleteAccount}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-rose-600 font-bold">{t.profile.confirmDeleteQ}</span>
                    <button type="button" disabled={isDeletingAccount} onClick={handleDeleteAccount} className="px-2.5 py-1 bg-rose-600 text-white rounded-lg font-bold cursor-pointer disabled:opacity-50">
                      {t.profile.confirmYes}
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(false)} className="px-2.5 py-1 bg-slate-200 dark:bg-slate-700 rounded-lg font-bold cursor-pointer">
                      {t.profile.confirmNo}
                    </button>
                  </div>
                )}

                <button
                  onClick={handleSaveProfile}
                  disabled={saving}
                  className="ml-auto px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? t.profile.saving : t.profile.saveChanges}</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[21px] md:text-xl font-black text-slate-900 dark:text-white font-heading">{displayUser.name}</h2>
                <DemoBadge isDemo={displayUser.isDemo} />
                <span className="text-[13px] md:text-xs text-indigo-600 dark:text-indigo-300 font-semibold bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md">
                  {displayUser.handle}
                </span>
              </div>
              <p className="mt-2 text-[14.5px] md:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {displayUser.bio || t.profile.defaultBio}
              </p>

              <div className="flex items-center gap-4 mt-3 text-[13px] md:text-xs text-slate-400 dark:text-slate-500">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{t.profile.joinedPrefix} {formatJoinedDate(displayUser.joinedAt, lang)}</span>
                </span>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3 sm:gap-6 text-[13.5px] md:text-xs font-semibold text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => openNetworkTab('following')}
                  className={`px-2.5 py-1.5 rounded-xl transition cursor-pointer ${
                    networkTab === 'following'
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <strong className="text-slate-900 dark:text-white font-bold">{displayUser.followingCount}</strong>{' '}
                  <span className="text-slate-500 dark:text-slate-400">{t.profile.statFollowing}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openNetworkTab('followers')}
                  className={`px-2.5 py-1.5 rounded-xl transition cursor-pointer ${
                    networkTab === 'followers'
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <strong className="text-slate-900 dark:text-white font-bold">{displayUser.followersCount}</strong>{' '}
                  <span className="text-slate-500 dark:text-slate-400">
                    {pluralize(displayUser.followersCount, t.profile.statThinkerSingular, t.profile.statThinkers)}
                  </span>
                </button>
                <div className="flex items-center gap-1 px-2 py-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <strong className="text-slate-900 dark:text-white font-bold">{displayUser.sparksReceived}</strong>{' '}
                  <span className="text-slate-500 dark:text-slate-400">
                    {pluralize(displayUser.sparksReceived, t.profile.statSparkSingular, t.profile.statSparks)}
                  </span>
                </div>
              </div>

              {networkTab && (
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-indigo-500" />
                      <span>
                        {networkTab === 'followers' ? t.profile.networkFollowersTitle : t.profile.networkFollowingTitle}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setNetworkTab(null)}
                      aria-label={t.profile.closeNetwork}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {loadingNetwork ? (
                    <p className="text-xs text-slate-400 py-2">{t.profile.networkLoading}</p>
                  ) : activeNetworkList.length === 0 ? (
                    <p className="text-xs text-slate-400 py-2">{t.profile.networkEmpty}</p>
                  ) : (
                    <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x">
                      {activeNetworkList.map((member) => (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => { setNetworkTab(null); onOpenProfile(member); }}
                          className="shrink-0 w-28 p-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/70 thinkit-card-surface hover:border-indigo-400 transition flex flex-col items-center text-center gap-1.5 snap-start cursor-pointer"
                        >
                          <Avatar src={member.avatar} name={member.name} className="w-10 h-10 rounded-xl" />
                          <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate w-full">{member.name}</p>
                          <p className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold truncate w-full">{member.handle}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3">
          <h3 className="font-heading font-black text-[15px] md:text-sm text-slate-800 dark:text-slate-200">
            {t.profile.thoughtsTitle} ({filteredPosts.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'crossed', 'pure', ...(isMe ? (['bounced', 'archived'] as const) : [])] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 md:py-1 rounded-lg text-[13px] md:text-xs font-bold transition cursor-pointer ${
                  filter === f
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t.profile.filters[f]}
              </button>
            ))}
          </div>
        </div>

        {loadingBounced && filter === 'bounced' ? (
          <div className="text-center py-10 text-xs text-slate-400">{t.profile.loadingBounced}</div>
        ) : filteredPosts.length === 0 ? (
          <div className="text-center py-12 bg-white thinkit-card-surface rounded-3xl border border-slate-200/80 dark:border-slate-700/75 p-6">
            <Lightbulb className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{t.profile.emptyTitle}</p>
            <p className="text-xs text-slate-400 mt-1">
              {filter === 'bounced' ? t.profile.emptyBounced : t.profile.emptyDefault}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPosts.map((post) => (
              <ThoughtCard
                key={post.id}
                post={post}
                onSpark={onSpark}
                onBounce={onBounce}
                onAddNeuron={onAddNeuron}
                onOpenProfile={onOpenProfile}
                onShareThought={onShareThought}
                onEditThought={onEditThought}
                onArchiveThought={onArchiveThought}
                onDeleteThought={onDeleteThought}
                onSparkNeuron={onSparkNeuron}
                onEditNeuron={onEditNeuron}
                onDeleteNeuron={onDeleteNeuron}
                onReportThought={onReportThought}
                onMuteUser={onMuteUser}
                onBlockUser={onBlockUser}
              />
            ))}
          </div>
        )}
      </div>

      <ImageCropModal
        file={cropFile}
        aspect={cropTarget}
        title={cropTarget === 'avatar' ? t.profile.cropAvatarTitle : t.profile.cropCoverTitle}
        onCancel={() => setCropFile(null)}
        onConfirm={handleCropConfirm}
      />
      <ImageLightboxModal
        src={lightboxMedia?.src || null}
        alt={lightboxMedia?.alt}
        onClose={() => setLightboxMedia(null)}
      />
    </div>
  );
};
