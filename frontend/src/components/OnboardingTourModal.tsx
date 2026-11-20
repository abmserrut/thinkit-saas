import React, { useState } from 'react';
import { AppTab } from './Sidebar';
import { Sparkles, BookOpen, ShieldCheck, HeartHandshake, X, ArrowRight, ArrowLeft } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: AppTab) => void;
}

const TOUR_STEPS: {
  tab: AppTab;
  badge: string;
  title: string;
  description: string;
  highlight: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    tab: 'feed',
    badge: 'Paso 1 de 4 · Tu espacio mental',
    title: 'Piénsalo, dilo en voz alta o suéltalo',
    description:
      'En Think it no vienes a presumir perfección: anota una duda, graba un audio rápido o sube una foto (incluso leyendo su texto con OCR) y elige si queda público o solo para ti.',
    highlight: 'Usa "Para Ti" para descubrir todas las ideas, o "Siguiendo" para leer solo a quienes elijas.',
    icon: Sparkles,
  },
  {
    tab: 'feed',
    badge: 'Paso 2 de 4 · Cruce Dialéctico',
    title: 'Crúzalo con Think it AI',
    description:
      'Antes de publicar, puedes cruzar tu idea con filósofos, con otro Thinker o dejar que Think it AI elija una perspectiva: Chispa, Contraste Crítico (abogado del diablo), Micro-Pasos, Frase o Pregunta.',
    highlight: 'Tu pensamiento original y la respuesta de Think it AI se publican juntos para abrir debate real.',
    icon: Sparkles,
  },
  {
    tab: 'daily',
    badge: 'Paso 3 de 4 · Reflexión & Cero Rollo',
    title: 'Daily Think y Cero Rollo',
    description:
      'Daily Think es tu libreta privada para descargar lo que llevas dentro sin presión social. Y en Cero Rollo compartes pensamientos directos, breves y sin adornos.',
    highlight: 'También puedes conectar con otros Thinkers mediante Neuronas (comentarios) o mensajes en Inbox.',
    icon: BookOpen,
  },
  {
    tab: 'feed',
    badge: 'Paso 4 de 4 · Transparencia MVP',
    title: 'Un proyecto abierto, gratuito y honesto',
    description:
      'Think it funciona 100% gratis, sin anuncios ni venta de datos, apoyado en infraestructura gratuita mientras sumamos mecenas o sponsors. Por eso, si el servidor estuvo en reposo, la primera carga puede tardar ~25s en despertar (y después responde en ~1–2s).',
    highlight: '¡Gracias por ser de los primeros Thinkers en probarlo y ayudarnos a hacerlo crecer!',
    icon: HeartHandshake,
  },
];

export const OnboardingTourModal: React.FC<Props> = ({ isOpen, onClose, onNavigateTab }) => {
  const [stepIdx, setStepIdx] = useState(0);

  if (!isOpen) return null;

  const current = TOUR_STEPS[stepIdx];
  const Icon = current.icon;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  const goTo = (nextIdx: number) => {
    setStepIdx(nextIdx);
    onNavigateTab(TOUR_STEPS[nextIdx].tab);
  };

  const handleFinish = () => {
    setStepIdx(0);
    onNavigateTab('feed');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl shadow-2xl overflow-hidden">
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[11px] font-black uppercase tracking-wider">
              <Icon className="w-3.5 h-3.5" />
              <span>{current.badge}</span>
            </span>
            <button
              type="button"
              onClick={handleFinish}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              aria-label="Cerrar guía"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            <h3 className="font-heading text-lg font-black text-slate-900 dark:text-white leading-snug">
              {current.title}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {current.description}
            </p>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 font-medium flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>{current.highlight}</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 pt-1">
            {TOUR_STEPS.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Ir al paso ${i + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  i === stepIdx ? 'w-6 bg-indigo-600' : 'w-2 bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleFinish}
              className="text-xs font-bold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 px-2 py-1.5 cursor-pointer"
            >
              Saltar tour
            </button>

            <div className="flex items-center gap-2">
              {stepIdx > 0 && (
                <button
                  type="button"
                  onClick={() => goTo(stepIdx - 1)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Atrás</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => (isLast ? handleFinish() : goTo(stepIdx + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition shadow-sm shadow-indigo-600/25 cursor-pointer"
              >
                <span>{isLast ? '¡Empezar a pensar!' : 'Siguiente'}</span>
                {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
