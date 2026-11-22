import React, { useEffect, useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw, Check, Move } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface Props {
  file: File | null;
  aspect: 'avatar' | 'cover' | 'post';
  title?: string;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

export const ImageCropModal: React.FC<Props> = ({ file, aspect, title, onCancel, onConfirm }) => {
  const { t } = useI18n();
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const boxW = aspect === 'cover' ? 380 : aspect === 'avatar' ? 280 : 340;
  const boxH = aspect === 'cover' ? 140 : aspect === 'avatar' ? 280 : 255;

  useEffect(() => {
    if (!file) {
      setImgEl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImgEl(img);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!imgEl || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, boxW, boxH);

    const baseScale = Math.max(boxW / imgEl.naturalWidth, boxH / imgEl.naturalHeight);
    const scale = baseScale * zoom;
    const drawW = imgEl.naturalWidth * scale;
    const drawH = imgEl.naturalHeight * scale;
    const x = boxW / 2 + offset.x - drawW / 2;
    const y = boxH / 2 + offset.y - drawH / 2;

    ctx.drawImage(imgEl, x, y, drawW, drawH);
  }, [imgEl, zoom, offset, boxW, boxH]);

  if (!file) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragging) return;
    setOffset({ x: e.clientX - dragStartRef.current.x, y: e.clientY - dragStartRef.current.y });
  };

  const handleConfirm = () => {
    if (!imgEl) return;
    const outW = aspect === 'cover' ? 1200 : aspect === 'avatar' ? 512 : 1080;
    const outH = Math.round(outW * (boxH / boxW));
    const ratio = outW / boxW;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, outW, outH);

    const baseScale = Math.max(boxW / imgEl.naturalWidth, boxH / imgEl.naturalHeight);
    const scale = baseScale * zoom * ratio;
    const drawW = imgEl.naturalWidth * scale;
    const drawH = imgEl.naturalHeight * scale;
    const x = (boxW / 2 + offset.x) * ratio - drawW / 2;
    const y = (boxH / 2 + offset.y) * ratio - drawH / 2;

    ctx.drawImage(imgEl, x, y, drawW, drawH);
    outCanvas.toBlob(
      (blob) => {
        if (!blob) return;
        const cropped = new File([blob], `edited-${Date.now()}.webp`, { type: 'image/webp' });
        onConfirm(cropped);
      },
      'image/webp',
      0.9,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-heading font-black text-sm text-slate-900 dark:text-white">
            {title || t.crop.defaultTitle}
          </h3>
          <button
            onClick={onCancel}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-2">
          <canvas
            ref={canvasRef}
            width={boxW}
            height={boxH}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            className={`max-w-full border border-slate-200 dark:border-slate-700 cursor-grab active:cursor-grabbing touch-none ${
              aspect === 'avatar' ? 'rounded-3xl' : 'rounded-2xl'
            }`}
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Move className="w-3 h-3" />
            <span>{t.crop.dragHint}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 rounded-2xl">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            title={t.crop.zoomOut}
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <input
            type="range"
            min="0.5"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            className="flex-1 accent-indigo-600 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
            className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            title={t.crop.zoomIn}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }}
            className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
            title={t.crop.reset}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {t.crop.cancel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{t.crop.apply}</span>
          </button>
        </div>
      </div>
    </div>
  );
};