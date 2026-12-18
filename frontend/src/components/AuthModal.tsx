import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Sparkles,
  LogIn,
  UserPlus,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  KeyRound,
  Mail,
  LifeBuoy,
  Loader2,
} from 'lucide-react';
import { ThinkerUser } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { useI18n } from '../i18n/I18nContext';
import { useDialog } from '../hooks/useDialog';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset' | 'verify-sent';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: ThinkerUser) => void;
  onOpenLegal?: (doc: 'terms' | 'privacy') => void;
  onOpenFeedback?: () => void;
  resetToken?: string | null;
  onClearResetToken?: () => void;
  emailEnabled?: boolean | null;
  initialMode?: 'login' | 'register';
}

export const AuthModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSuccess,
  onOpenLegal,
  onOpenFeedback,
  resetToken,
  onClearResetToken,
  emailEnabled = null,
  initialMode = 'login',
}) => {
  const { t, lang } = useI18n();
  const isEn = lang === 'en';

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [showResendOnLogin, setShowResendOnLogin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialog({ isOpen, onClose, dialogRef });

  useEffect(() => {
    if (!isOpen) return;
    setMode(resetToken ? 'reset' : initialMode);
    setError(null);
    setInfo(null);
    setLoading(false);
    setResending(false);
    setShowResendOnLogin(false);
    setPassword('');
    setNewPassword('');
    setConfirmPassword('');
  }, [isOpen, resetToken, initialMode]);

  if (!isOpen) return null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfo(null);
    setShowResendOnLogin(false);
  };

  const handleResend = async () => {
    const clean = email.trim();
    if (!clean) {
      setError(isEn ? 'Enter your email address first.' : 'Escribe tu correo primero.');
      return;
    }
    setResending(true);
    setError(null);
    try {
      const res = await ThinkItService.resendVerification(clean, lang);
      setInfo(res.message);
      setShowResendOnLogin(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.errGeneric);
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setShowResendOnLogin(false);

    if (mode === 'reset') {
      if (!resetToken) {
        setError(isEn ? 'Missing or expired reset link.' : 'El enlace de recuperación falta o expiró.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError(isEn ? 'Passwords do not match.' : 'Las contraseñas no coinciden.');
        return;
      }
      if (new TextEncoder().encode(newPassword).length > 72) {
        setError(isEn ? 'Password exceeds the 72-byte limit.' : 'La contraseña supera los 72 bytes permitidos.');
        return;
      }
      setLoading(true);
      try {
        const res = await ThinkItService.resetPassword(resetToken, newPassword);
        onClearResetToken?.();
        setNewPassword('');
        setConfirmPassword('');
        setMode('login');
        setInfo(res.message);
      } catch (err) {
        setError(err instanceof Error ? err.message : t.auth.errGeneric);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'forgot') {
      setLoading(true);
      try {
        const res = await ThinkItService.forgotPassword(email.trim(), lang);
        setInfo(res.message);
      } catch (err) {
        setError(err instanceof Error ? err.message : t.auth.errGeneric);
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const user = await ThinkItService.login({ email: email.trim(), password });
        onSuccess(user);
        onClose();
      } else if (mode === 'register') {
        if (new TextEncoder().encode(password).length > 72) {
          setError(isEn ? 'Password exceeds the 72-byte limit.' : 'La contraseña supera los 72 bytes permitidos.');
          setLoading(false);
          return;
        }
        const result = await ThinkItService.register({
          email: email.trim(),
          password,
          username: username.trim().replace(/^@/, ''),
          full_name: fullName.trim(),
          lang,
        });
        if (result.requiresVerification) {
          setPassword('');
          setInfo(result.message);
          setMode('verify-sent');
        } else {
          onSuccess(result.user);
          onClose();
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.auth.errGeneric;
      setError(msg);
      if (mode === 'login' && emailEnabled === true && /confirma tu correo|verify/i.test(msg)) {
        setShowResendOnLogin(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const title =
    mode === 'login'
      ? t.auth.loginTitle
      : mode === 'register'
        ? t.auth.registerTitle
        : mode === 'forgot'
          ? isEn ? 'Recover your account' : 'Recuperar tu cuenta'
          : mode === 'reset'
            ? isEn ? 'Set a new password' : 'Nueva contraseña'
            : isEn ? 'Check your inbox' : 'Revisa tu correo';

  const inputClass =
    'w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 dark:hover:border-slate-600/80 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30';
  const labelClass =
    'text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider block mb-1';

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative z-10 bg-white thinkit-card-surface rounded-3xl max-w-md w-full max-h-[92vh] overflow-y-auto thinkit-scrollbar-auto shadow-2xl border border-slate-200 dark:border-slate-700/75 p-6 md:p-8">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          aria-label={t.auth.close}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-2 mb-6">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-indigo-600 to-emerald-400 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
            {mode === 'forgot' || mode === 'reset' ? (
              <KeyRound className="w-6 h-6" />
            ) : mode === 'verify-sent' ? (
              <Mail className="w-6 h-6" />
            ) : (
              <Sparkles className="w-6 h-6" />
            )}
          </div>
          <h3 id="auth-modal-title" className="text-xl font-black text-slate-900 dark:text-white font-heading">
            {title}
          </h3>
          {(mode === 'login' || mode === 'register') && (
            <p className="text-xs text-slate-600 dark:text-slate-400">{t.auth.subtitle}</p>
          )}
        </div>

        {(mode === 'login' || mode === 'register') && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-950/70 dark:border dark:border-slate-700/75 rounded-2xl mb-5 text-xs font-bold">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`min-h-[40px] rounded-xl transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-800/90 text-indigo-600 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.auth.loginTab}
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`min-h-[40px] rounded-xl transition cursor-pointer ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-800/90 text-indigo-600 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.auth.registerTab}
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs space-y-2"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            {showResendOnLogin && (
              <button
                type="button"
                disabled={resending}
                onClick={handleResend}
                className="min-h-[40px] px-3 rounded-lg bg-white dark:bg-slate-900/85 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 font-bold hover:bg-rose-100/60 dark:hover:bg-rose-900/40 disabled:opacity-50 cursor-pointer"
              >
                {resending
                  ? isEn ? 'Sending…' : 'Enviando…'
                  : isEn ? 'Resend verification link' : 'Reenviar enlace de verificación'}
              </button>
            )}
          </div>
        )}

        {info && (
          <div
            role="status"
            className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <span className="leading-relaxed">{info}</span>
          </div>
        )}

        {mode === 'verify-sent' ? (
          <div className="space-y-3 text-center">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {isEn
                ? 'Open the confirmation link sent to your email (also check spam) to activate your account.'
                : 'Abre el enlace de confirmación que enviamos a tu correo (revisa también spam) para activar tu cuenta.'}
            </p>
            <button
              type="button"
              disabled={resending}
              onClick={handleResend}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700/75 bg-slate-50 dark:bg-slate-900/85 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {resending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
              <span>{isEn ? 'Resend confirmation email' : 'Reenviar correo de confirmación'}</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full min-h-[44px] rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEn ? 'Back to sign in' : 'Volver a iniciar sesión'}</span>
            </button>
          </div>
        ) : mode === 'forgot' && emailEnabled === false ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              {isEn
                ? 'Automatic email recovery is not enabled yet because Think it currently runs without a custom email domain. If you lost access to your account, write to us from Feedback & Safety.'
                : 'La recuperación automática por correo aún no está activada porque Think it opera actualmente sin dominio propio de correo. Si perdiste acceso a tu cuenta, escríbenos desde Feedback y Ayuda.'}
            </div>
            {onOpenFeedback && (
              <button
                type="button"
                onClick={onOpenFeedback}
                className="w-full min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold transition inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LifeBuoy className="w-4 h-4" />
                <span>{isEn ? 'Go to Feedback & Safety' : 'Ir a Feedback y Ayuda'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full min-h-[44px] rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEn ? 'Back to sign in' : 'Volver a iniciar sesión'}</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-fullname" className={labelClass}>
                    {t.auth.fullNameLabel}
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t.auth.fullNamePlaceholder}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="auth-username" className={labelClass}>
                    {t.auth.usernameLabel}
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    required
                    minLength={3}
                    maxLength={30}
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t.auth.usernamePlaceholder}
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {mode !== 'reset' && (
              <div>
                <label htmlFor="auth-email" className={labelClass}>
                  {t.auth.emailLabel}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className={inputClass}
                />
              </div>
            )}

            {(mode === 'login' || mode === 'register') && (
              <div>
                <label htmlFor="auth-password" className={labelClass}>
                  {t.auth.passwordLabel}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  maxLength={72}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className={inputClass}
                />
                {mode === 'register' && (
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {isEn ? 'Minimum 8 characters (up to 72 bytes).' : 'Mínimo 8 caracteres (máximo 72 bytes).'}
                  </p>
                )}
                {mode === 'login' && (
                  <div className="flex justify-end mt-1">
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline py-1 cursor-pointer"
                    >
                      {isEn ? 'Forgot your password?' : '¿Olvidaste tu contraseña?'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode === 'reset' && (
              <>
                <div>
                  <label htmlFor="auth-new-password" className={labelClass}>
                    {isEn ? 'New password' : 'Nueva contraseña'}
                  </label>
                  <input
                    id="auth-new-password"
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="auth-confirm-password" className={labelClass}>
                    {isEn ? 'Confirm password' : 'Confirmar contraseña'}
                  </label>
                  <input
                    id="auth-confirm-password"
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className={inputClass}
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] py-3 bg-gradient-to-r from-indigo-600 to-emerald-500 hover:opacity-95 text-white rounded-xl text-xs font-extrabold shadow-lg shadow-indigo-600/20 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : mode === 'login' ? (
                <LogIn className="w-4 h-4" />
              ) : mode === 'register' ? (
                <UserPlus className="w-4 h-4" />
              ) : mode === 'forgot' ? (
                <Mail className="w-4 h-4" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              <span>
                {loading
                  ? t.auth.processing
                  : mode === 'login'
                    ? t.auth.loginBtn
                    : mode === 'register'
                      ? t.auth.registerBtn
                      : mode === 'forgot'
                        ? isEn ? 'Send reset link' : 'Enviar enlace'
                        : isEn ? 'Update password' : 'Actualizar contraseña'}
              </span>
            </button>

            {(mode === 'forgot' || mode === 'reset') && (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full min-h-[44px] rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isEn ? 'Back to sign in' : 'Volver a iniciar sesión'}</span>
              </button>
            )}

            {(mode === 'login' || mode === 'register') && onOpenLegal && (
              <p className="text-[11px] text-center text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
                {isEn ? 'By continuing, you accept our ' : 'Al continuar, aceptas nuestros '}
                <button
                  type="button"
                  onClick={() => onOpenLegal('terms')}
                  className="underline font-semibold hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                >
                  {isEn ? 'Terms' : 'Términos'}
                </button>
                {isEn ? ' and ' : ' y la '}
                <button
                  type="button"
                  onClick={() => onOpenLegal('privacy')}
                  className="underline font-semibold hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                >
                  {isEn ? 'Privacy Policy' : 'Política de privacidad'}
                </button>
                .
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
