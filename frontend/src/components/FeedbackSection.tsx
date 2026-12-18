import React, { useEffect, useState } from 'react';
import {
  LifeBuoy,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Ban,
  VolumeX,
  FileText,
  Lock,
  LogIn,
} from 'lucide-react';
import { FeedbackCategory, SafetyRelations, ThinkerUser } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { useI18n } from '../i18n/I18nContext';
import { Avatar } from './Avatar';
import { SupportNotice } from './SupportNotice';
import { LegalDoc } from './LegalModal';

interface Props {
  currentUser: ThinkerUser | null;
  onOpenAuthModal: () => void;
  onOpenLegal: (doc: LegalDoc) => void;
  onRelationsChanged?: () => void;
}

const CATEGORIES: { value: FeedbackCategory; es: string; en: string }[] = [
  { value: 'idea', es: 'Idea', en: 'Idea' },
  { value: 'bug', es: 'Error / Bug', en: 'Bug' },
  { value: 'ux', es: 'Diseño / UX', en: 'UX' },
  { value: 'privacy', es: 'Privacidad', en: 'Privacy' },
  { value: 'contact', es: 'Contacto', en: 'Contact' },
  { value: 'other', es: 'Otro', en: 'Other' },
];

export const FeedbackSection: React.FC<Props> = ({
  currentUser,
  onOpenAuthModal,
  onOpenLegal,
  onRelationsChanged,
}) => {
  const { lang } = useI18n();
  const isEn = lang === 'en';

  const [category, setCategory] = useState<FeedbackCategory>('idea');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [relations, setRelations] = useState<SafetyRelations>({ blocked: [], muted: [] });
  const [loadingRelations, setLoadingRelations] = useState(false);
  const [relationsError, setRelationsError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser) {
      setRelations({ blocked: [], muted: [] });
      setRelationsError(null);
      setLoadingRelations(false);
      return;
    }

    let cancelled = false;
    setLoadingRelations(true);
    setRelationsError(null);
    ThinkItService.getSafetyRelations()
      .then((data) => {
        if (!cancelled) setRelations(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setRelationsError(
            err instanceof Error
              ? err.message
              : isEn
                ? 'Could not load safety preferences.'
                : 'No se pudieron cargar tus preferencias de seguridad.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRelations(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser, isEn]);

  const trimmedMessage = message.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trimmedMessage.length < 5) {
      setFormError(isEn ? 'Please write at least 5 characters.' : 'Escribe al menos 5 caracteres.');
      return;
    }
    setFormError(null);
    setSending(true);
    try {
      await ThinkItService.createFeedback({
        category,
        subject: subject.trim(),
        message: trimmedMessage,
        contact_email: contactEmail.trim() || null,
        page_path: window.location.pathname || '/',
        lang,
      });
      setSent(true);
      setSubject('');
      setMessage('');
      setContactEmail('');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not send your message. Please try again.'
            : 'No se pudo enviar tu mensaje. Intenta de nuevo.',
      );
    } finally {
      setSending(false);
    }
  };

  const handleRemoveRelation = async (kind: 'block' | 'mute', userId: string) => {
    const key = `${kind}:${userId}`;
    setBusyKey(key);
    setRelationsError(null);
    try {
      if (kind === 'block') {
        await ThinkItService.unblockUser(userId);
        setRelations((prev) => ({ ...prev, blocked: prev.blocked.filter((u) => u.id !== userId) }));
      } else {
        await ThinkItService.unmuteUser(userId);
        setRelations((prev) => ({ ...prev, muted: prev.muted.filter((u) => u.id !== userId) }));
      }
      onRelationsChanged?.();
    } catch (err) {
      setRelationsError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not update this setting.'
            : 'No se pudo actualizar esta preferencia.',
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="px-3.5 py-4 sm:p-6 md:p-8 max-w-2xl mx-auto space-y-6">
      <div className="border-b border-slate-100 dark:border-slate-800/80 pb-4 space-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
          <LifeBuoy className="w-4 h-4" />
          <span>{isEn ? 'Safety & Support' : 'Seguridad y soporte'}</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black font-heading text-slate-900 dark:text-white tracking-tight">
          {isEn ? 'Feedback & Contact' : 'Feedback y Ayuda'}
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          {isEn
            ? 'Share bugs, ideas, or privacy requests. Manage blocked or muted accounts and review legal notes below.'
            : 'Reporta errores, comparte ideas o envía consultas de privacidad. También puedes gestionar cuentas bloqueadas o silenciadas.'}
        </p>
      </div>

      <section className="rounded-3xl border border-slate-300/75 dark:border-slate-700/75 bg-white thinkit-card-surface p-4 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_12px_rgba(15,23,42,0.04)] space-y-4">
        <h3 className="text-sm font-black font-heading text-slate-900 dark:text-white">
          {isEn ? 'Send a message' : 'Enviar un mensaje'}
        </h3>

        {sent ? (
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 text-center space-y-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                {isEn ? 'Thank you — message received' : 'Gracias — recibimos tu mensaje'}
              </p>
              <p className="text-xs text-emerald-800/90 dark:text-emerald-200/85">
                {isEn
                  ? 'We read every note carefully to improve Think it.'
                  : 'Leemos cada mensaje con calma para mejorar Think it.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
            >
              {isEn ? 'Send another message' : 'Enviar otro mensaje'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                {isEn ? 'Category' : 'Categoría'}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CATEGORIES.map((cat) => {
                  const active = category === cat.value;
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => setCategory(cat.value)}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700/75 bg-slate-50 dark:bg-slate-900/75 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isEn ? cat.en : cat.es}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="feedback-subject"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1"
              >
                {isEn ? 'Subject (optional)' : 'Asunto (opcional)'}
              </label>
              <input
                id="feedback-subject"
                type="text"
                maxLength={140}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={isEn ? 'Short summary' : 'Resumen breve'}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700/75 dark:hover:border-slate-600/80 bg-slate-50 dark:bg-slate-950/65 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="feedback-message"
                  className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                >
                  {isEn ? 'Message' : 'Mensaje'}
                </label>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {trimmedMessage.length}/3000
                </span>
              </div>
              <textarea
                id="feedback-message"
                required
                minLength={5}
                maxLength={3000}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={isEn ? 'Tell us what happened or what you would like to see…' : 'Cuéntanos qué ocurrió o qué te gustaría ver…'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/75 dark:hover:border-slate-600/80 bg-slate-50 dark:bg-slate-950/65 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-y"
              />
            </div>

            <div>
              <label
                htmlFor="feedback-email"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1"
              >
                {isEn ? 'Contact email (optional)' : 'Correo de contacto (opcional)'}
              </label>
              <input
                id="feedback-email"
                type="email"
                autoComplete="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder={isEn ? 'you@example.com' : 'tu@correo.com'}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700/75 dark:hover:border-slate-600/80 bg-slate-50 dark:bg-slate-950/65 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Stored only if you want a reply; we never copy your account email automatically.'
                  : 'Solo se guarda si deseas recibir respuesta; nunca copiamos tu correo automáticamente.'}
              </p>
            </div>

            {formError && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={sending || trimmedMessage.length < 5}
              className="w-full sm:w-auto min-h-[44px] px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold transition inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{isEn ? 'Send feedback' : 'Enviar mensaje'}</span>
            </button>
          </form>
        )}
      </section>

      <section className="rounded-3xl border border-slate-300/75 dark:border-slate-700/75 bg-white thinkit-card-surface p-4 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_12px_rgba(15,23,42,0.04)] space-y-4">
        <h3 className="text-sm font-black font-heading text-slate-900 dark:text-white">
          {isEn ? 'Blocked & muted accounts' : 'Cuentas bloqueadas y silenciadas'}
        </h3>

        {!currentUser ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-slate-50 dark:bg-slate-950/55 dark:border dark:border-slate-700/60 p-4">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isEn
                ? 'Sign in to view or manage accounts you have blocked or muted.'
                : 'Inicia sesión para ver o gestionar las cuentas que has bloqueado o silenciado.'}
            </p>
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-600 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isEn ? 'Sign in' : 'Iniciar sesión'}</span>
            </button>
          </div>
        ) : loadingRelations ? (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{isEn ? 'Loading…' : 'Cargando…'}</span>
          </div>
        ) : (
          <div className="space-y-4">
            {relationsError && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{relationsError}</span>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Ban className="w-3.5 h-3.5 text-rose-500" />
                <span>{isEn ? `Blocked (${relations.blocked.length})` : `Bloqueados (${relations.blocked.length})`}</span>
              </p>
              {relations.blocked.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEn ? 'No blocked accounts.' : 'No tienes cuentas bloqueadas.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {relations.blocked.map((u) => (
                    <div key={u.id} className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/55 border border-slate-100 dark:border-slate-700/65">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={u.avatar} name={u.name} className="w-9 h-9 rounded-xl shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{u.name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{u.handle}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyKey === `block:${u.id}`}
                        onClick={() => handleRemoveRelation('block', u.id)}
                        className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700/75 bg-white dark:bg-slate-900/80 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 shrink-0 cursor-pointer"
                      >
                        {isEn ? 'Unblock' : 'Desbloquear'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <VolumeX className="w-3.5 h-3.5 text-slate-500" />
                <span>{isEn ? `Muted (${relations.muted.length})` : `Silenciados (${relations.muted.length})`}</span>
              </p>
              {relations.muted.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEn ? 'No muted accounts.' : 'No tienes cuentas silenciadas.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {relations.muted.map((u) => (
                    <div key={u.id} className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/55 border border-slate-100 dark:border-slate-700/65">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={u.avatar} name={u.name} className="w-9 h-9 rounded-xl shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{u.name}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{u.handle}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyKey === `mute:${u.id}`}
                        onClick={() => handleRemoveRelation('mute', u.id)}
                        className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700/75 bg-white dark:bg-slate-900/80 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 shrink-0 cursor-pointer"
                      >
                        {isEn ? 'Unmute' : 'Quitar silencio'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <SupportNotice />

      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => onOpenLegal('terms')}
          className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700/75 bg-white dark:bg-slate-900/80 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition inline-flex items-center gap-2 cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 text-indigo-500" />
          <span>{isEn ? 'Terms of Use' : 'Términos de uso'}</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenLegal('privacy')}
          className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700/75 bg-white dark:bg-slate-900/80 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition inline-flex items-center gap-2 cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5 text-emerald-500" />
          <span>{isEn ? 'Privacy Policy' : 'Política de privacidad'}</span>
        </button>
      </div>
    </div>
  );
};
