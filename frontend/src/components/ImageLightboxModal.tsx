import React, { useEffect, useState } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface Props {
  src: string | null;
  alt?: string;
  onClose: () => void;
}

export const ImageLightboxModal: React.FC<Props> = ({ src, alt, onClose }) => {
  const { t } = useI18n();
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setZoom(1);
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.card.viewFullImg}
      className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex flex-col h-[100dvh]"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between gap-2 px-4 py-3 bg-slate-900/80 border-b border-slate-800 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
            title={t.card.zoomOutImg}
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold text-slate-200 min-w-[46px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2))))}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
            title={t.card.zoomInImg}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
            title={t.card.resetImg}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.card.resetImg}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2.5 rounded-xl bg-slate-800 hover:bg-rose-600 text-white transition cursor-pointer"
          aria-label={t.card.closeImg}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div
        className="flex-1 overflow-auto p-3 sm:p-6 flex items-center justify-center touch-pan-x touch-pan-y"
        onClick={onClose}
      >
        <img
          src={src}
          alt={alt || t.card.attachedAlt}
          onClick={(e) => {
            e.stopPropagation();
            setZoom((z) => (z === 1 ? 1.85 : 1));
          }}
          style={{ width: zoom === 1 ? 'auto' : `${Math.round(zoom * 100)}%` }}
          className={`rounded-2xl shadow-2xl select-none transition-all duration-150 ${
            zoom === 1 ? 'max-w-full max-h-[82dvh] object-contain cursor-zoom-in' : 'max-w-none cursor-zoom-out'
          }`}
        />
      </div>
    </div>
  );
};
