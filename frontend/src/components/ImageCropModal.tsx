import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw, RotateCw, Check, Move, Maximize2, Minimize2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface Props {
  file: File | null;
  aspect: 'avatar' | 'cover' | 'post';
  title?: string;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

type PostPreset = 'original' | '4:3' | '1:1' | '16:9';

export const ImageCropModal: React.FC<Props> = ({ file, aspect, title, onCancel, onConfirm }) => {
  const { t } = useI18n();
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [preset, setPreset] = useState<PostPreset>('original');
  const [fitMode, setFitMode] = useState<'fit' | 'fill'>(aspect === 'post' ? 'fit' : 'fill');
  const [rotation, setRotation] = useState<number>(0);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!file) {
      setImgEl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImgEl(img);
      setPreset('original');
      setFitMode(aspect === 'post' ? 'fit' : 'fill');
      setRotation(0);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file, aspect]);

  const { boxW, boxH } = useMemo(() => {
    if (aspect === 'cover') return { boxW: 380, boxH: 140 };
    if (aspect === 'avatar') return { boxW: 280, boxH: 280 };
    if (preset === '1:1') return { boxW: 300, boxH: 300 };
    if (preset === '16:9') return { boxW: 360, boxH: 202 };
    if (preset === '4:3') return { boxW: 340, boxH: 255 };
    if (!imgEl) return { boxW: 340, boxH: 255 };
    const swapped = rotation % 180 !== 0;
    const natW = swapped ? imgEl.naturalHeight : imgEl.naturalWidth;
    const natH = swapped ? imgEl.naturalWidth : imgEl.naturalHeight;
    const r = natW / Math.max(1, natH);
    const maxW = 360;
    const maxH = 340;
    if (r >= maxW / maxH) return { boxW: maxW, boxH: Math.max(150, Math.round(maxW / r)) };
    return { boxW: Math.max(180, Math.round(maxH * r)), boxH: maxH };
  }, [aspect, preset, imgEl, rotation]);

  const drawScene = (ctx: CanvasRenderingContext2D, targetW: number, targetH: number) => {
    if (!imgEl) return;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, targetW, targetH);

    const swapped = rotation % 180 !== 0;
    const effW = swapped ? imgEl.naturalHeight : imgEl.naturalWidth;
    const effH = swapped ? imgEl.naturalWidth : imgEl.naturalHeight;
    const baseScale =
      fitMode === 'fit'
        ? Math.min(boxW / effW, boxH / effH)
        : Math.max(boxW / effW, boxH / effH);
    const ratio = targetW / boxW;
    const scale = baseScale * zoom * ratio;

    ctx.save();
    ctx.translate((boxW / 2 + offset.x) * ratio, (boxH / 2 + offset.y) * ratio);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(
      imgEl,
      (-imgEl.naturalWidth * scale) / 2,
      (-imgEl.naturalHeight * scale) / 2,
      imgEl.naturalWidth * scale,
      imgEl.naturalHeight * scale,
    );
    ctx.restore();
  };

  useEffect(() => {
    if (!imgEl || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (ctx) drawScene(ctx, boxW, boxH);
  }, [imgEl, zoom, offset, boxW, boxH, rotation, fitMode]);

  if (!file) return null;

  const getScaledCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (boxW / Math.max(1, rect.width)),
      y: (e.clientY - rect.top) * (boxH / Math.max(1, rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getScaledCoords(e);
    setDragging(true);
    dragStartRef.current = { x: pt.x - offset.x, y: pt.y - offset.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragging) return;
    const pt = getScaledCoords(e);
    setOffset({ x: pt.x - dragStartRef.current.x, y: pt.y - dragStartRef.current.y });
  };

  const handleConfirm = () => {
    if (!imgEl) return;
    const outW = aspect === 'cover' ? 1200 : aspect === 'avatar' ? 512 : 1200;
    const outH = Math.round(outW * (boxH / boxW));
    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;
    drawScene(ctx, outW, outH);
    outCanvas.toBlob(
      (blob) => {
        if (!blob) return;
        onConfirm(new File([blob], `edited-${Date.now()}.webp`, { type: 'image/webp' }));
      },
      'image/webp',
      0.92,
    );
  };

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/80 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full max-h-[92dvh] overflow-y-auto border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between">
          <h3 className="font-heading font-black text-sm text-slate-900 dark:text-white">
            {title || t.crop.defaultTitle}
          </h3>
          <button type="button" onClick={onCancel} className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {aspect === 'post' && (
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {(['original', '4:3', '1:1', '16:9'] as PostPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setPreset(p);
                    setFitMode(p === 'original' ? 'fit' : 'fill');
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    preset === p
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {p === 'original' ? t.crop.ratioOriginal : p}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => { setFitMode((m) => (m === 'fit' ? 'fill' : 'fit')); setZoom(1); setOffset({ x: 0, y: 0 }); }}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              {fitMode === 'fit' ? <Maximize2 className="w-3 h-3" /> : <Minimize2 className="w-3 h-3" />}
              <span>{fitMode === 'fit' ? t.crop.fillBtn : t.crop.fitBtn}</span>
            </button>
          </div>
        )}

        <div className="flex flex-col items-center gap-2">
          <canvas
            ref={canvasRef}
            width={boxW}
            height={boxH}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            className={`max-w-full max-h-[45dvh] w-auto h-auto border border-slate-200 dark:border-slate-700 cursor-grab active:cursor-grabbing touch-none ${
              aspect === 'avatar' ? 'rounded-3xl' : 'rounded-2xl'
            }`}
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Move className="w-3 h-3" />
            <span>{t.crop.dragHint}</span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-2 rounded-2xl">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
            className="p-2 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            title={t.crop.zoomOut}
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <input
            type="range"
            min="0.4"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            className="flex-1 min-w-0 accent-indigo-600 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
            className="p-2 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            title={t.crop.zoomIn}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => { setRotation((r) => (r + 90) % 360); setOffset({ x: 0, y: 0 }); }}
            className="p-2 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            title={t.crop.rotateBtn}
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); setRotation(0); }}
            className="p-2 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
            title={t.crop.reset}
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {t.crop.cancel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{t.crop.apply}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
