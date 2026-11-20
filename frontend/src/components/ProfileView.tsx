import React, { useState, useRef, useEffect } from 'react';
import { ThinkerUser, ThoughtPost } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { BRAND_CARTOON_AVATARS } from '../data/brandAvatars';
import { Avatar } from './Avatar';
import { ImageCropModal } from './ImageCropModal';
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
} from 'lucide-react';
import { ThoughtCard } from './ThoughtCard';

interface Props {
  user: ThinkerUser;
  currentUser: ThinkerUser | null;
  posts: ThoughtPost[];
  onBack: () => void;
  onToggleFollow: (userId: string) => void;
  onUpdateCurrentUser?: (updated: ThinkerUser) => void;
  onAccountDeleted?: () => void;
  onSpark: (postId: string) => void;
  onBounce: (postId: string) => void;
  onAddNeuron: (postId: string, text: string) => void;
  onOpenProfile: (user: ThinkerUser) => void;
  onShareThought?: (post: ThoughtPost) => void;
  onEditThought?: (postId: string, text: string) => Promise<void>;
  onArchiveThought?: (postId: string, archive: boolean) => Promise<void>;
  onDeleteThought?: (postId: string) => Promise<void>;
  onSparkNeuron?: (thoughtId: string, neuronId: string) => Promise<void>;
  onEditNeuron?: (thoughtId: string, neuronId: string, text: string) => Promise<void>;
  onDeleteNeuron?: (thoughtId: string, neuronId: string) => Promise<void>;
}

export const ProfileView: React.FC<Props> = ({
  user,
  currentUser,
  posts,
  onBack,
  onToggleFollow,
  onUpdateCurrentUser,
  onAccountDeleted,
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
}) => {
  const isMe = !!currentUser && user.id === currentUser.id;
  const displayUser = isMe ? currentUser : user;

  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(displayUser.name);
  const [editedBio, setEditedBio] = useState(displayUser.bio);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [filter, setFilter] = useState<'all' | 'crossed' | 'pure' | 'bounced' | 'archived'>('all');
  const [bouncedPosts, setBouncedPosts] = useState<ThoughtPost[]>([]);
  const [loadingBounced, setLoadingBounced] = useState(false);

  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropTarget, setCropTarget] = useState<'avatar' | 'cover'>('avatar');
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isMe && filter === 'bounced') {
      setLoadingBounced(true);
      ThinkItService.getBouncedThoughts()
        .then(setBouncedPosts)
        .catch(() => setBouncedPosts([]))
        .finally(() => setLoadingBounced(false));
    }
  }, [isMe, filter, posts]);

  const handleCropConfirm = async (croppedFile: File) => {
    setCropFile(null);
    if (!onUpdateCurrentUser) return;
    try {
      const { image_url } = await ThinkItService.uploadImage(croppedFile, false);
      const updated = await ThinkItService.updateMe(
        cropTarget === 'avatar' ? { avatar_url: image_url } : { cover_url: image_url },
      );
      onUpdateCurrentUser(updated);
    } catch {
      // handled
    }
  };

  const handleRemoveCover = async () => {
    if (!onUpdateCurrentUser) return;
    const updated = await ThinkItService.updateMe({ cover_url: '' });
    onUpdateCurrentUser(updated);
  };

  const handlePresetAvatar = async (avUrl: string) => {
    if (!onUpdateCurrentUser) return;
    const updated = await ThinkItService.updateMe({ avatar_url: avUrl });
    onUpdateCurrentUser(updated);
  };

  const handleSaveProfile = async () => {
    if (!onUpdateCurrentUser) return;
    setSaving(true);
    try {
      const updated = await ThinkItService.updateMe({
        full_name: editedName.trim() || displayUser.name,
        bio: editedBio.trim(),
      });
      onUpdateCurrentUser(updated);
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await ThinkItService.deleteAccount();
      onAccountDeleted?.();
    } catch {
      setConfirmDelete(false);
    }
  };

  const userPosts = posts.filter((p) => p.author.id === user.id);
  const filteredPosts =
    filter === 'bounced'
      ? bouncedPosts
      : userPosts.filter((p) => {
          if (filter === 'archived') return !!p.isArchived;
          if (p.isArchived) return false;
          if (filter === 'crossed') return !!p.crossedWith;
          if (filter === 'pure') return !p.crossedWith;
          return true;
        });

  return (
    <div className="min-h-screen">
      <div className="sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-6 py-4 z-10 flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition group cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          <span>Volver al Feed</span>
        </button>
        <span className="text-xs font-bold text-slate-400 dark:text-slate-500">Perfil de Thinker</span>
      </div>

      <div className="p-6 md:p-8 max-w-2xl mx-auto space-y-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 md:p-8 shadow-sm relative overflow-hidden">
          <div className="h-32 sm:h-36 bg-gradient-to-r from-indigo-500 via-indigo-600 to-emerald-400 -m-6 md:-m-8 mb-6 relative overflow-hidden group">
            {displayUser.coverUrl && (
              <img src={displayUser.coverUrl} alt="Portada" className="w-full h-full object-cover" />
            )}
            {isMe && (
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                {displayUser.coverUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveCover}
                    title="Volver al fondo degradado por defecto"
                    className="px-2.5 py-1.5 rounded-xl bg-black/50 hover:bg-rose-600/90 backdrop-blur-md text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Quitar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md text-white text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Cambiar portada</span>
                </button>
              </div>
            )}
            <span className="absolute bottom-3 right-4 bg-black/35 backdrop-blur-md text-white/90 text-[11px] font-semibold px-3 py-1 rounded-full">
              {displayUser.roleTag || 'Thinker'}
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
              <div className="w-24 h-24 rounded-2xl overflow-hidden ring-4 ring-white dark:ring-slate-900 shadow-xl bg-slate-100 dark:bg-slate-800">
                <Avatar
                  src={displayUser.avatar}
                  name={displayUser.name}
                  className="w-full h-full text-2xl"
                />
              </div>
              {isMe && (
                <button
                  onClick={() => avatarInputRef.current?.click()}
                  title="Cambiar foto de perfil"
                  className="absolute inset-0 bg-black/45 rounded-2xl flex flex-col items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <Camera className="w-6 h-6 mb-1" />
                  <span className="text-[10px] font-bold">Ajustar</span>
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

            <div className="flex items-center gap-3">
              {isMe ? (
                <button
                  onClick={() => {
                    setEditedName(displayUser.name);
                    setEditedBio(displayUser.bio);
                    setIsEditing(!isEditing);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isEditing ? 'Cancelar edición' : 'Editar perfil'}</span>
                </button>
              ) : (
                <button
                  onClick={() => onToggleFollow(user.id)}
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer ${
                    user.isFollowing
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-600/20'
                  }`}
                >
                  {user.isFollowing ? (
                    <>
                      <UserCheck className="w-4 h-4" />
                      <span>Siguiendo</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Conectar Thinker</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {isEditing ? (
            <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  Tu Nombre
                </label>
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                  Bio / Qué ronda en tu mente
                </label>
                <textarea
                  rows={3}
                  value={editedBio}
                  onChange={(e) => setEditedBio(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Avatares Cartoon Think it
                  </label>
                  <button
                    type="button"
                    onClick={() => handlePresetAvatar('')}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    Usar mis iniciales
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
                    <span>Restaurar portada degradada por defecto</span>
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
                    <span>Eliminar cuenta</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-rose-600 font-bold">¿Confirmar borrado?</span>
                    <button type="button" onClick={handleDeleteAccount} className="px-2.5 py-1 bg-rose-600 text-white rounded-lg font-bold cursor-pointer">
                      Sí, borrar
                    </button>
                    <button type="button" onClick={() => setConfirmDelete(false)} className="px-2.5 py-1 bg-slate-200 dark:bg-slate-700 rounded-lg font-bold cursor-pointer">
                      No
                    </button>
                  </div>
                )}

                <button
                  onClick={handleSaveProfile}
                  disabled={saving}
                  className="ml-auto px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? 'Guardando...' : 'Guardar Cambios'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-black text-slate-900 dark:text-white font-heading">{displayUser.name}</h2>
                <span className="text-xs text-indigo-600 dark:text-indigo-300 font-semibold bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md">
                  {displayUser.handle}
                </span>
              </div>
              <p className="mt-2 text-xs md:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {displayUser.bio || 'Pensador curioso explorando Think it.'}
              </p>

              <div className="flex items-center gap-4 mt-3 text-xs text-slate-400 dark:text-slate-500">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Se unió en {displayUser.joinedAt || '2026'}</span>
                </span>
              </div>

              <div className="mt-5 flex items-center gap-6 text-xs font-semibold text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-4">
                <div>
                  <strong className="text-slate-900 dark:text-white font-bold">{displayUser.followingCount}</strong>{' '}
                  <span className="text-slate-500 dark:text-slate-400">Siguiendo</span>
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white font-bold">{displayUser.followersCount}</strong>{' '}
                  <span className="text-slate-500 dark:text-slate-400">Thinkers</span>
                </div>
                <div className="flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <strong className="text-slate-900 dark:text-white font-bold">{displayUser.sparksReceived}</strong>{' '}
                  <span className="text-slate-500 dark:text-slate-400">Chispas</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3">
          <h3 className="font-heading font-black text-sm text-slate-800 dark:text-slate-200">
            Pensamientos ({filteredPosts.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'crossed', 'pure', ...(isMe ? (['bounced', 'archived'] as const) : [])] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  filter === f
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {f === 'all'
                  ? 'Todos'
                  : f === 'crossed'
                    ? 'Cruzados con IA'
                    : f === 'pure'
                      ? 'Originales'
                      : f === 'bounced'
                        ? 'Rebotadas'
                        : 'Archivados'}
              </button>
            ))}
          </div>
        </div>

        {loadingBounced && filter === 'bounced' ? (
          <div className="text-center py-10 text-xs text-slate-400">Cargando ideas rebotadas...</div>
        ) : filteredPosts.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6">
            <Lightbulb className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No hay pensamientos en esta categoría</p>
            <p className="text-xs text-slate-400 mt-1">
              {filter === 'bounced'
                ? 'Cuando pulses "Rebotar" en la idea de otro Thinker, aparecerá guardada aquí.'
                : 'Las reflexiones publicadas o archivadas aparecerán aquí.'}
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
              />
            ))}
          </div>
        )}
      </div>

      <ImageCropModal
        file={cropFile}
        aspect={cropTarget}
        title={cropTarget === 'avatar' ? 'Ajustar foto de perfil' : 'Ajustar imagen de portada'}
        onCancel={() => setCropFile(null)}
        onConfirm={handleCropConfirm}
      />
    </div>
  );
};