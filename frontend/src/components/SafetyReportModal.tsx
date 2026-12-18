import React, { useEffect, useRef, useState } from 'react';
import { X, Flag, AlertCircle, Loader2 } from 'lucide-react';
import { ReportReason, ReportTargetType } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { useI18n } from '../i18n/I18nContext';
import { SupportNotice } from './SupportNotice';
import { useDialog } from '../hooks/useDialog';

export interface ReportTarget {
  targetType: ReportTargetType;
  targetId: string;
  label?: string;
}

interface Props {
  target: ReportTarget | null;
  onClose: () => void;
  onSubmitted?: () => void;
}

const REASONS: { value: ReportReason; es: string; en: string }[] = [
  { value: 'harassment', es: 'Acoso o intimidación', en: 'Harassment or bullying' },
  { value: 'spam', es: 'Spam o contenido repetitivo', en: 'Spam or repetitive content' },
  { value: 'hate', es: 'Discurso de odio', en: 'Hate speech' },
  { value: 'self_harm', es: 'Autolesión o crisis emocional', en: 'Self-harm or emotional crisis' },
  { value: 'impersonation', es: 'Suplantación de identidad', en: 'Impersonation' },
  { value: 'other', es: 'Otro motivo', en: 'Other' },
];

export const SafetyReportModal: React.FC<Props> = ({ target, onClose, onSubmitted }) => {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const [reason, setReason] = useState<ReportReason>('harassment');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialog({ isOpen: Boolean(target), onClose, dialogRef });

  useEffect(() => {
    if (!target) return;
    setReason('harassment');
    setDetails('');
    setError(null);
    setSubmitting(false);
  }, [target]);

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await ThinkItService.createReport({
        target_type: target.targetType,
        target_id: target.targetId,
        reason,
        details: details.trim(),
      });
      onSubmitted?.();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not submit the report. Please try again.'
            : 'No se pudo enviar el reporte. Intenta de nuevo.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative z-10 w-full max-w-md max-h-[90vh] flex flex-col bg-white thinkit-card-surface border border-slate-200 dark:border-slate-700/75 rounded-3xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-slate-100 dark:border-slate-700/65">
          <div className="flex items-center gap-2 min-w-0">
            <Flag className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <h2 id="report-modal-title" className="text-base font-black font-heading text-slate-900 dark:text-white truncate">
              {isEn ? 'Report content' : 'Reportar contenido'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Cerrar'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto thinkit-scrollbar-auto space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {target.label
              ? isEn
                ? `Tell us why you are reporting ${target.label}. Reports are private.`
                : `Cuéntanos por qué reportas ${target.label}. Los reportes son privados.`
              : isEn
                ? 'Choose a reason below. Reports are reviewed privately.'
                : 'Elige un motivo. Los reportes se revisan de forma privada.'}
          </p>

          <div className="space-y-1.5" role="radiogroup" aria-label={isEn ? 'Report reason' : 'Motivo del reporte'}>
            {REASONS.map((opt) => {
              const selected = reason === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setReason(opt.value)}
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-left text-xs font-semibold transition cursor-pointer ${
                    selected
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-700/75 bg-slate-50/70 dark:bg-slate-900/75 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {isEn ? opt.en : opt.es}
                </button>
              );
            })}
          </div>

          {reason === 'self_harm' && <SupportNotice compact />}

          <div>
            <label
              htmlFor="report-details"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1"
            >
              {isEn ? 'Additional details (optional)' : 'Detalles adicionales (opcional)'}
            </label>
            <textarea
              id="report-details"
              rows={3}
              maxLength={1000}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder={isEn ? 'Share any helpful context…' : 'Comparte contexto útil si lo deseas…'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/75 dark:hover:border-slate-600/80 bg-slate-50 dark:bg-slate-950/65 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 resize-none"
            />
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/75 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              {isEn ? 'Cancel' : 'Cancelar'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flag className="w-3.5 h-3.5" />}
              <span>{isEn ? 'Submit report' : 'Enviar reporte'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
