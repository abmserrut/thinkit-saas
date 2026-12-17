import React from 'react';
import { LifeBuoy, ExternalLink } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface Props {
  compact?: boolean;
}

export const SupportNotice: React.FC<Props> = ({ compact = false }) => {
  const { lang } = useI18n();
  const isEn = lang === 'en';

  return (
    <div
      role="note"
      className={`rounded-2xl border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-100 ${
        compact ? 'p-3.5 text-xs space-y-2' : 'p-4 sm:p-5 text-xs sm:text-[13px] space-y-3'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <LifeBuoy className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-extrabold text-emerald-900 dark:text-emerald-200">
            {isEn
              ? 'Think it is not therapy or emergency care'
              : 'Think it no es terapia ni atención de emergencias'}
          </p>
          <p className="text-emerald-900/85 dark:text-emerald-200/90 leading-relaxed">
            {isEn
              ? 'AI reflections and community posts are for personal journaling only—they do not replace medical, psychological, or psychiatric care. If you are in crisis or immediate danger, please reach out to trained support:'
              : 'Las síntesis con IA y los mensajes de la comunidad son solo apoyo para reflexionar; no sustituyen atención médica, psicológica ni psiquiátrica. Si estás en crisis o peligro inmediato, busca ayuda profesional:'}
          </p>
        </div>
      </div>

      <ul className="pl-6 space-y-1 text-emerald-900/90 dark:text-emerald-100/90 list-disc">
        <li>
          <span className="font-bold">{isEn ? 'Panama — Emergencies:' : 'Panamá — Emergencias:'}</span>{' '}
          <a href="tel:911" className="underline font-semibold hover:text-emerald-700 dark:hover:text-emerald-300">
            911
          </a>{' '}
          (SUME 911)
        </li>
        <li>
          <span className="font-bold">{isEn ? 'Panama — Line 147 (MIDES):' : 'Panamá — Línea 147 (MIDES):'}</span>{' '}
          <a href="tel:147" className="underline font-semibold hover:text-emerald-700 dark:hover:text-emerald-300">
            147
          </a>{' '}
          {isEn ? '(free, confidential, 24/7)' : '(gratuita, confidencial, 24/7)'}
        </li>
        <li>
          <span className="font-bold">{isEn ? 'Panama — INSAM:' : 'Panamá — INSAM:'}</span>{' '}
          <a href="tel:+5075236800" className="underline font-semibold hover:text-emerald-700 dark:hover:text-emerald-300">
            +507 523-6800
          </a>
        </li>
        <li>
          <span className="font-bold">{isEn ? 'US & Canada:' : 'EE. UU. y Canadá:'}</span>{' '}
          <a href="tel:988" className="underline font-semibold hover:text-emerald-700 dark:hover:text-emerald-300">
            988
          </a>{' '}
          (24/7)
        </li>
        <li>
          <span className="font-bold">{isEn ? 'International directory:' : 'Directorio internacional:'}</span>{' '}
          <a
            href="https://findahelpline.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline font-semibold hover:text-emerald-700 dark:hover:text-emerald-300"
          >
            <span>findahelpline.com</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </li>
      </ul>
    </div>
  );
};
