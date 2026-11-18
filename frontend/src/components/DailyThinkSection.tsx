import React, { useEffect, useState } from 'react';
import { DailyReflection, ThinkerUser, ThoughtPost } from '../types';
import { ThinkItService } from '../services/thinkItService';
import {
  BookOpen,
  Moon,
  Sparkles,
  Plus,
  Check,
  Lock,
  BatteryCharging,
  LogIn,
  Download,
  Send,
  X,
} from 'lucide-react';
import { ThoughtCard } from './ThoughtCard';
import { Avatar } from './Avatar';

interface Props {
  currentUser: ThinkerUser | null;
  thinkers?: ThinkerUser[];
  privatePosts: ThoughtPost[];
  onOpenAuthModal: () => void;
  onSentToInbox?: () => void;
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

const MOOD_OPTIONS = [
  { id: 'muy-bien', label: '🔥 Enérgico', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { id: 'tranquilo', label: '🧘 En Paz', color: 'bg-blue-50 text-blue-800 border-blue-200' },
  { id: 'pensativo', label: '🤔 Pensativo', color: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  { id: 'agotado', label: '😴 Con Poca Batería', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  { id: 'inspirado', label: '💡 Con Chispas', color: 'bg-purple-50 text-purple-800 border-purple-200' },
] as const;

export const DailyThinkSection: React.FC<Props> = ({
  currentUser,
  thinkers = [],
  privatePosts,
  onOpenAuthModal,
  onSentToInbox,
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
  const [reflections, setReflections] = useState<DailyReflection[]>([]);
  const [currentMood, setCurrentMood] = useState<string>('tranquilo');
  const [energyLevel, setEnergyLevel] = useState<number>(7);
  const [noteText, setNoteText] = useState('');
  const [closingReflection, setClosingReflection] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  const [shareNoteTarget, setShareNoteTarget] = useState<DailyReflection | null>(null);
  const [sendingToId, setSendingToId] = useState<string | null>(null);
  const [sentToIds, setSentToIds] = useState<string[]>([]);
  const [sendError, setSendError] = useState('');
  const [sentNotice, setSentNotice] = useState('');

  useEffect(() => {
    if (!currentUser) {
      setReflections([]);
      return;
    }
    ThinkItService.getDaily()
      .then(setReflections)
      .catch(() => setReflections([]));
  }, [currentUser]);

  const handleSaveReflection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }
    if (!noteText.trim()) return;

    setSaving(true);
    try {
      const created = await ThinkItService.createDaily({
        mood: currentMood,
        energy_level: energyLevel,
        thought_note: noteText.trim(),
        closing_reflection: closingReflection.trim() || undefined,
      });
      setReflections((prev) => [created, ...prev]);
      setNoteText('');
      setClosingReflection('');
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadTxt = () => {
    const lines: string[] = [
      `THINK IT — DAILY THINK (${currentUser?.name || 'Mi Diario'})`,
      `Exportado el: ${new Date().toLocaleString('es-ES')}`,
      '====================================================',
      '',
    ];

    if (reflections.length > 0) {
      lines.push('--- DESCARGAS DEL DÍA ---', '');
      reflections.forEach((r) => {
        lines.push(`[${r.date}] Energía: ${r.energyLevel}/10 | Ánimo: ${r.mood}`);
        lines.push(`Nota: ${r.thoughtNote}`);
        if (r.closingReflection) lines.push(`Cierre: ${r.closingReflection}`);
        lines.push('');
      });
    }

    if (privatePosts.length > 0) {
      lines.push('--- PENSAMIENTOS PRIVADOS ---', '');
      privatePosts.forEach((p) => {
        lines.push(`[${new Date(p.createdAt).toLocaleDateString('es-ES')}] ${p.moodTag || ''}`);
        lines.push(p.originalThought);
        if (p.aiSynthesizedOutput) lines.push(`Síntesis IA: ${p.aiSynthesizedOutput}`);
        lines.push('');
      });
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thinkit-daily-think-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSendNoteToThinker = async (targetUser: ThinkerUser) => {
    if (!shareNoteTarget) return;
    setSendError('');
    setSendingToId(targetUser.id);
    try {
      const message = `📓 Nota compartida desde mi Daily Think (${shareNoteTarget.date}):\n"${shareNoteTarget.thoughtNote}"${
        shareNoteTarget.closingReflection ? `\n\n✨ Cierre: ${shareNoteTarget.closingReflection}` : ''
      }`;
      await ThinkItService.sendMessage({ receiver_id: targetUser.id, content: message });
      setSentToIds((prev) => [...prev, targetUser.id]);
      onSentToInbox?.();
      setSentNotice(`Nota enviada al Inbox de ${targetUser.name}`);
      setTimeout(() => setSentNotice(''), 3000);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'No se pudo enviar la nota al Inbox.');
    } finally {
      setSendingToId(null);
    }
  };

  const otherThinkers = thinkers.filter((t) => t.id !== currentUser?.id);

  return (
    <div className="p-6 md:p-8 max-w-2xl mx-auto space-y-6">
      <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 text-white rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-indigo-500/30 text-indigo-200 border border-indigo-400/20">
            <Lock className="w-3.5 h-3.5 text-indigo-300" />
            <span>Espacio 100% Privado</span>
          </div>
          <h2 className="text-2xl font-black font-heading tracking-tight">Daily Think — Tu Descarga del Día</h2>
          <p className="text-xs md:text-sm text-slate-300 leading-relaxed max-w-lg">
            Un lugar seguro para vaciar tu cabeza sin filtros ni poses. Registra tu nivel de energía, descarga tus notas o compártelas en privado si lo deseas.
          </p>
        </div>
      </div>

      {sentNotice && (
        <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{sentNotice}</span>
        </div>
      )}

      {!currentUser ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 text-indigo-500 mx-auto" />
          <h3 className="font-heading font-black text-base text-slate-900 dark:text-white">
            Tu diario privado te espera
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Inicia sesión o crea una cuenta gratuita para guardar tus descargas diarias de forma privada en tu perfil.
          </p>
          <button
            onClick={onOpenAuthModal}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Entrar a mi Daily Think</span>
          </button>
        </div>
      ) : (
        <>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Moon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-bold text-slate-800 dark:text-white">¿Cómo cierras tu mente hoy?</h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                {new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' })}
              </span>
            </div>

            <form onSubmit={handleSaveReflection} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-2">
                  ¿Cómo describirías tu estado anímico general?
                </label>
                <div className="flex flex-wrap gap-2">
                  {MOOD_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCurrentMood(opt.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        currentMood === opt.id
                          ? `${opt.color} ring-2 ring-indigo-500/30 font-black`
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5 font-bold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <BatteryCharging className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Nivel de Batería Mental ({energyLevel}/10)</span>
                  </span>
                  <span className="text-indigo-600 dark:text-indigo-400">
                    {energyLevel <= 3 ? 'Batería baja 🪫' : energyLevel <= 7 ? 'Ritmo equilibrado ⚡' : 'A tope de chispa 🔥'}
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={energyLevel}
                  onChange={(e) => setEnergyLevel(parseInt(e.target.value, 10))}
                  className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1.5">
                  Tu pensamiento honesto de hoy:
                </label>
                <textarea
                  rows={3}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Hoy aprendí que no tengo que responder inmediatamente a cada mensaje. Mi paz mental vale más..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition leading-relaxed resize-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1.5">
                  Frase de cierre o aprendizaje:
                </label>
                <input
                  type="text"
                  value={closingReflection}
                  onChange={(e) => setClosingReflection(e.target.value)}
                  placeholder="Ej: Lo que no hice hoy, mañana tendrá su momento."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                {savedSuccess && (
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                    <Check className="w-4 h-4" />
                    <span>¡Descarga guardada en tu Daily Think!</span>
                  </span>
                )}
                <button
                  type="submit"
                  disabled={!noteText.trim() || saving}
                  className="ml-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-indigo-600/20 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{saving ? 'Guardando...' : 'Guardar Descarga del Día'}</span>
                </button>
              </div>
            </form>
          </div>

          {privatePosts.length > 0 && (
            <div className="space-y-4">
              <h3 className="font-heading font-black text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Lock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Pensamientos Privados ({privatePosts.length})</span>
              </h3>
              <div className="space-y-3">
                {privatePosts.map((post) => (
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
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading font-black text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span>Historial de Descargas Previas</span>
              </h3>

              {(reflections.length > 0 || privatePosts.length > 0) && (
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar notas (.txt)</span>
                </button>
              )}
            </div>

            {reflections.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500">Aún no tienes descargas guardadas.</p>
            ) : (
              reflections.map((ref) => (
                <div
                  key={ref.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 md:p-5 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-100">{ref.date}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                        Energía: {ref.energyLevel}/10
                      </span>
                      {otherThinkers.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSentToIds([]);
                            setSendError('');
                            setShareNoteTarget(ref);
                          }}
                          title="Enviar esta nota al Inbox de un Thinker"
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>Enviar al Inbox</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
                    "{ref.thoughtNote}"
                  </p>
                  {ref.closingReflection && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                      <span>Cierre: {ref.closingReflection}</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}

      {shareNoteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">
                Enviar nota privada al Inbox de:
              </h4>
              <button
                onClick={() => setShareNoteTarget(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 italic bg-slate-50 dark:bg-slate-800/60 p-3 rounded-2xl line-clamp-3">
              "{shareNoteTarget.thoughtNote}"
            </p>

            {sendError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">{sendError}</p>
            )}

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {otherThinkers.map((u) => {
                const isSent = sentToIds.includes(u.id);
                const isSending = sendingToId === u.id;
                return (
                  <div
                    key={u.id}
                    className="w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={u.avatar} name={u.name} className="w-9 h-9 rounded-xl shrink-0" />
                      <div className="text-left min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{u.name}</p>
                        <p className="text-[11px] text-slate-400 truncate">{u.handle}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isSending || isSent}
                      onClick={() => handleSendNoteToThinker(u)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer ${
                        isSent
                          ? 'bg-emerald-600 text-white'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {isSent ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                      <span>{isSent ? 'Enviado' : isSending ? 'Enviando...' : 'Enviar'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};