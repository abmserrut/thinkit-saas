import React, { useEffect, useRef, useState } from 'react';
import { ThinkerUser, CrossType, AIOutputFormat, IdeaDatasetItem } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { Avatar } from './Avatar';
import { EmojiPickerButton } from './EmojiPickerButton';
import { ImageCropModal } from './ImageCropModal';
import {
  Sparkles,
  Mic,
  Square,
  Image as ImageIcon,
  ArrowRight,
  BookOpen,
  Users,
  RefreshCw,
  Lock,
  Globe,
  X,
  FileText,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface Props {
  currentUser: ThinkerUser | null;
  thinkers: ThinkerUser[];
  datasetItems: IdeaDatasetItem[];
  onPublish: (payload: {
    original_thought: string;
    mood_tag: string;
    cross_type: CrossType;
    cross_source?: string;
    cross_quote?: string;
    transformed_output?: string;
    output_format: AIOutputFormat;
    image_url?: string;
    is_private: boolean;
  }) => Promise<void>;
  onRequireAuth: () => void;
}

const MOODS = [
  '💡 Eureka',
  '🤔 Duda',
  '🌱 Crecimiento',
  '🧘 Calma',
  '🔥 Chispa',
  '💭 Divagación',
] as const;

export const ThoughtComposer: React.FC<Props> = ({
  currentUser,
  thinkers,
  datasetItems,
  onPublish,
  onRequireAuth,
}) => {
  const [thoughtText, setThoughtText] = useState('');
  const [mood, setMood] = useState<(typeof MOODS)[number]>('🤔 Duda');
  const [crossType, setCrossType] = useState<CrossType>('dataset');
  const [selectedDatasetId, setSelectedDatasetId] = useState('');
  const [datasetPage, setDatasetPage] = useState(0);
  const [showDatasetList, setShowDatasetList] = useState(false);

  const [selectedThinkerId, setSelectedThinkerId] = useState('');
  const [aiFormat, setAiFormat] = useState<AIOutputFormat>('insight');
  const [synthesizedResult, setSynthesizedResult] = useState<string | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthSeconds, setSynthSeconds] = useState(0);
  const thoughtTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const synthesizeAbortRef = useRef<AbortController | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Audio Whisper
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Image + Crop + Extraer texto
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [attachedImageUrl, setAttachedImageUrl] = useState<string | null>(null);
  const [extractTextOnUpload, setExtractTextOnUpload] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isExtractingText, setIsExtractingText] = useState(false);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(datasetItems.length / pageSize));
  const visibleDataset = datasetItems.slice(datasetPage * pageSize, datasetPage * pageSize + pageSize);
  const activeDatasetId = selectedDatasetId || datasetItems[0]?.id || '';
  const selectedDatasetItem = datasetItems.find((d) => d.id === activeDatasetId);

  const otherThinkers = thinkers.filter((t) => t.id !== currentUser?.id);
  const activeThinkerId = selectedThinkerId || otherThinkers[0]?.id || '';

  const toggleRecording = async () => {
    setErrorMsg(null);
    setInfoNotice(null);
    if (!currentUser) {
      onRequireAuth();
      return;
    }

    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) {
          setErrorMsg('La grabación fue muy corta. Intenta hablar un par de segundos.');
          return;
        }
        setIsTranscribing(true);
        try {
          const { transcription } = await ThinkItService.uploadAudio(blob);
          if (transcription) {
            setThoughtText((prev) => (prev ? `${prev} ${transcription}` : transcription));
          } else {
            setInfoNotice('No se detectó voz clara en la grabación.');
          }
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Error al transcribir el audio.');
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
    } catch {
      setErrorMsg('Permiso de micrófono denegado o no disponible en este navegador.');
    }
  };

  const handleImagePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setInfoNotice(null);
    setPendingImageFile(file);
  };

  const handleCroppedImageUpload = async (croppedFile: File) => {
    setPendingImageFile(null);
    setIsUploadingImage(true);
    try {
      const res = await ThinkItService.uploadImage(croppedFile, extractTextOnUpload);
      setAttachedImageUrl(res.image_url);
      if (res.extracted_text) {
        setThoughtText((prev) => (prev ? `${prev}\n${res.extracted_text}` : res.extracted_text));
        setInfoNotice('Texto detectado de la imagen y agregado a tu pensamiento.');
      } else if (extractTextOnUpload) {
        setInfoNotice('Imagen subida, pero no contenía texto legible para extraer.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo subir la imagen.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleExtractTextFromAttached = async () => {
    if (!attachedImageUrl) return;
    setErrorMsg(null);
    setInfoNotice(null);
    setIsExtractingText(true);
    try {
      const { extracted_text } = await ThinkItService.extractImageText(attachedImageUrl);
      if (extracted_text) {
        setThoughtText((prev) => (prev ? `${prev}\n${extracted_text}` : extracted_text));
        setInfoNotice('Texto leído de la imagen y agregado arriba.');
      } else {
        setInfoNotice('No se detectó texto legible en esta imagen.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo leer texto de la imagen.');
    } finally {
      setIsExtractingText(false);
    }
  };

  const getCrossData = () => {
    if (crossType === 'dataset' && selectedDatasetItem) {
      return { source: selectedDatasetItem.title, quote: selectedDatasetItem.concept };
    }
    if (crossType === 'thinker') {
      const target = otherThinkers.find((t) => t.id === activeThinkerId);
      if (target) return { source: `${target.name} (${target.handle})`, quote: target.bio };
    }
    return { source: undefined, quote: undefined };
  };

  useEffect(() => {
    if (!isSynthesizing) {
      setSynthSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setSynthSeconds((sec) => sec + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isSynthesizing]);

  const insertEmojiAtCursor = (emoji: string) => {
    const el = thoughtTextareaRef.current;
    if (!el) {
      setThoughtText((prev) => `${prev}${emoji}`);
      return;
    }
    const start = el.selectionStart ?? thoughtText.length;
    const end = el.selectionEnd ?? thoughtText.length;
    const next = thoughtText.slice(0, start) + emoji + thoughtText.slice(end);
    setThoughtText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSynthesize = async () => {
    if (!thoughtText.trim()) return;
    synthesizeAbortRef.current?.abort();
    const controller = new AbortController();
    synthesizeAbortRef.current = controller;

    setErrorMsg(null);
    setIsSynthesizing(true);
    const { source, quote } = getCrossData();

    try {
      const res = await ThinkItService.synthesizeThought(
        {
          thought: thoughtText.trim(),
          cross_source: source,
          cross_quote: quote,
          format: aiFormat,
        },
        controller.signal,
      );
      setSynthesizedResult(res.synthesized_output);
      setStep(3);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setInfoNotice('Generación detenida. Puedes cambiar el enfoque o editar tu idea.');
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo conectar con la IA.');
    } finally {
      if (synthesizeAbortRef.current === controller) {
        synthesizeAbortRef.current = null;
      }
      setIsSynthesizing(false);
    }
  };

  const handleStopSynthesize = () => {
    synthesizeAbortRef.current?.abort();
    synthesizeAbortRef.current = null;
    setIsSynthesizing(false);
  };

  const handleReleaseThought = async () => {
    if (!thoughtText.trim()) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    setIsPublishing(true);
    const { source, quote } = getCrossData();

    try {
      await onPublish({
        original_thought: thoughtText.trim(),
        mood_tag: mood,
        cross_type: source ? crossType : 'none',
        cross_source: source,
        cross_quote: quote,
        transformed_output: synthesizedResult || undefined,
        output_format: aiFormat,
        image_url: attachedImageUrl || undefined,
        is_private: isPrivate,
      });

      setThoughtText('');
      setSynthesizedResult(null);
      setAttachedImageUrl(null);
      setInfoNotice(null);
      setStep(1);

      try {
        confetti({
          particleCount: 30,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#4F46E5', '#10B981', '#6366F1'],
          disableForReducedMotion: true,
        });
      } catch {
        // safe
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo publicar el pensamiento.');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <>
      <div className="w-full max-w-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-4 sm:p-5 md:p-6 shadow-sm relative transition-all">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0">
              {step}
            </div>
            <div className="min-w-0">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 block truncate">
                {step === 1
                  ? '1. Piénsalo & Anótalo'
                  : step === 2
                    ? '2. Crúzalo & Elige Enfoque'
                    : '3. Transfórmalo & ¡Suéltalo!'}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                Piénsalo → Anótalo → Crúzalo → Transfórmalo → ¡Suéltalo!
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsPrivate(!isPrivate)}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer shrink-0 ${
              isPrivate
                ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {isPrivate ? <Lock className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
            <span>{isPrivate ? 'Solo para mí' : 'Público'}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoNotice && (
          <div className="mb-3 p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs">
            {infoNotice}
          </div>
        )}

        <div className="space-y-3 min-w-0">
          <div className="flex items-start gap-3 min-w-0">
            <Avatar
              src={currentUser?.avatar}
              name={currentUser?.name || 'Thinker'}
              className="w-10 h-10 rounded-2xl shrink-0 ring-2 ring-indigo-500/10"
            />
            <div className="flex-1 min-w-0 space-y-2.5">
              <textarea
                ref={thoughtTextareaRef}
                rows={3}
                value={thoughtText}
                onChange={(e) => {
                  setThoughtText(e.target.value);
                  if (step === 3 && synthesizedResult) setSynthesizedResult(null);
                }}
                placeholder="¿Qué pensamiento o inquietud ronda tu mente hoy? (Una duda, sensación o chispa...)"
                className="w-full box-border bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition leading-relaxed resize-none"
              />

              {attachedImageUrl && (
                <div className="space-y-2">
                  <div className="relative inline-block">
                    <img
                      src={attachedImageUrl}
                      alt="Vista previa adjunta"
                      className="max-h-56 rounded-2xl border border-slate-200 dark:border-slate-700 object-contain bg-slate-100 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => setAttachedImageUrl(null)}
                      className="absolute top-2 right-2 p-1 rounded-full bg-slate-900/75 text-white hover:bg-slate-900 transition cursor-pointer"
                      aria-label="Quitar imagen"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={handleExtractTextFromAttached}
                      disabled={isExtractingText}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{isExtractingText ? 'Leyendo texto...' : 'Leer texto de esta imagen'}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider shrink-0 mr-1">
                  Tono:
                </span>
                {MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={`px-2.5 py-1 rounded-xl font-semibold transition shrink-0 text-xs cursor-pointer ${
                      mood === m
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                <button
                  type="button"
                  onClick={toggleRecording}
                  disabled={isTranscribing}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition shrink-0 cursor-pointer ${
                    isRecording
                      ? 'bg-rose-500 text-white animate-pulse'
                      : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60'
                  }`}
                >
                  {isRecording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>
                    {isTranscribing ? 'Transcribiendo...' : isRecording ? 'Detener audio' : 'En voz alta'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  disabled={isUploadingImage}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition shrink-0 cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{isUploadingImage ? 'Subiendo...' : 'Subir imagen'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setExtractTextOnUpload(!extractTextOnUpload)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-bold transition shrink-0 cursor-pointer border ${
                    extractTextOnUpload
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                      : 'bg-transparent text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title="Al subir una foto con texto (captura o apunte), extrae sus palabras automáticamente"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Leer texto al subir: {extractTextOnUpload ? 'Sí' : 'No'}</span>
                </button>

                <EmojiPickerButton
                  direction="down"
                  align="left"
                  title="Insertar emoji en tu pensamiento"
                  onSelect={insertEmojiAtCursor}
                />

                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImagePicked}
                  className="hidden"
                />
              </div>
            </div>
          </div>

          {thoughtText.trim().length > 0 && (
            <div className="bg-gradient-to-r from-indigo-50/60 via-slate-50 to-emerald-50/40 dark:from-indigo-950/40 dark:via-slate-800/50 dark:to-emerald-950/30 rounded-2xl p-4 border border-indigo-100/70 dark:border-indigo-900/50 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>¿Con qué cruzamos tu pensamiento?</span>
                </span>

                <div className="flex flex-wrap gap-1 bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                  <button
                    type="button"
                    onClick={() => setCrossType('dataset')}
                    className={`px-3 py-1 rounded-lg font-bold transition flex items-center gap-1 cursor-pointer ${
                      crossType === 'dataset'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>Banco Think it</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCrossType('thinker')}
                    className={`px-3 py-1 rounded-lg font-bold transition flex items-center gap-1 cursor-pointer ${
                      crossType === 'thinker'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Users className="w-3 h-3" />
                    <span>Thinker Amigo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCrossType('none')}
                    className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                      crossType === 'none'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>✨ Conexión inteligente</span>
                  </button>
                </div>
              </div>

              {crossType === 'none' && (
                <p className="text-xs text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700">
                  La IA analizará tu pensamiento y buscará automáticamente la idea más inspiradora y compatible del banco para cruzarla de forma creativa.
                </p>
              )}

              {crossType === 'dataset' && datasetItems.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Chispa seleccionada del banco:
                    </span>
                    <div className="flex items-center gap-2">
                      {totalPages > 1 && (
                        <button
                          type="button"
                          onClick={() => setDatasetPage((p) => (p + 1) % totalPages)}
                          className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Ver otras ideas ({datasetPage + 1}/{totalPages})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowDatasetList(!showDatasetList)}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                      >
                        <span>{showDatasetList ? 'Ocultar lista' : 'Cambiar idea'}</span>
                        {showDatasetList ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {selectedDatasetItem && (
                    <div
                      onClick={() => setShowDatasetList(!showDatasetList)}
                      className="bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 rounded-xl p-3 text-xs space-y-1 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-indigo-700 dark:text-indigo-300">{selectedDatasetItem.title}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 shrink-0">
                          {selectedDatasetItem.category}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{selectedDatasetItem.concept}</p>
                    </div>
                  )}

                  {showDatasetList && (
                    <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                      {visibleDataset.map((ds) => (
                        <button
                          key={ds.id}
                          type="button"
                          onClick={() => {
                            setSelectedDatasetId(ds.id);
                            setShowDatasetList(false);
                          }}
                          className={`w-full text-left p-3 rounded-xl border text-xs transition cursor-pointer space-y-1 ${
                            ds.id === activeDatasetId
                              ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400 dark:border-indigo-600'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-800 dark:text-slate-100">{ds.title}</span>
                            <span className="text-[10px] text-slate-400 shrink-0">{ds.category}</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-normal">
                            {ds.concept}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {crossType === 'thinker' && (
                <div className="space-y-1">
                  {otherThinkers.length === 0 ? (
                    <p className="text-xs text-slate-500">Aún no hay otros thinkers registrados para cruzar ideas.</p>
                  ) : (
                    <>
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                        Elige una mente aliada de tu red:
                      </label>
                      <select
                        value={activeThinkerId}
                        onChange={(e) => setSelectedThinkerId(e.target.value)}
                        className="w-full min-w-0 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none"
                      >
                        {otherThinkers.map((th) => (
                          <option key={th.id} value={th.id} className="dark:bg-slate-800 dark:text-slate-200">
                            {th.name} ({th.handle}) — {th.bio}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-indigo-100/60 dark:border-indigo-900/50 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mr-1">
                    Formato IA:
                  </span>
                  {(
                    [
                      ['insight', '⚡ Chispa Perspectiva'],
                      ['contrast', '⚖️ Contraste Crítico'],
                      ['action', '🛡️ Micro-Pasos'],
                      ['quote', '🎨 Frase Síntesis'],
                      ['question', '❓ Pregunta Abierta'],
                    ] as const
                  ).map(([fmt, label]) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setAiFormat(fmt)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                        aiFormat === fmt
                          ? fmt === 'contrast'
                            ? 'bg-rose-600 text-white'
                            : 'bg-indigo-600 text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    {isSynthesizing ? (
                      <>
                        <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Pensando con Think it AI ({synthSeconds}s)...</span>
                        </span>
                        <button
                          type="button"
                          onClick={handleStopSynthesize}
                          className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md shadow-rose-600/20 transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <Square className="w-3 h-3 fill-current" />
                          <span>Detener</span>
                        </button>
                      </>
                    ) : (
                      <div className="relative group inline-block">
                        <button
                          type="button"
                          onClick={handleSynthesize}
                          disabled={!thoughtText.trim()}
                          className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-600/20 transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                          <span>{synthesizedResult ? 'Re-transformar con Think it AI' : 'Transformar con Think it AI'}</span>
                        </button>
                        <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute right-0 sm:left-0 sm:right-auto bottom-full mb-2 w-64 sm:w-72 p-2.5 rounded-xl bg-slate-900 dark:bg-slate-950 text-slate-100 text-[11px] leading-snug shadow-xl border border-slate-700 z-30">
                          MVP 100% gratuito sin anuncios: Think it AI corre en servidor gratuito (si estuvo en reposo puede tardar ~25s en despertar, luego responde al instante).
                        </div>
                      </div>
                    )}
                  </div>
                  {isSynthesizing && (
                    <p className="text-[11px] text-indigo-700 dark:text-indigo-300 font-medium">
                      Procesando en infraestructura gratuita ({synthSeconds}s). Tu paciencia mantiene vivo este MVP mientras sumamos mecenas.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {synthesizedResult && (
            <div className="bg-slate-900 dark:bg-slate-950 text-slate-100 p-4 rounded-2xl space-y-2 border border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Resultado IA Listo para Publicar</span>
                </span>
                <span className="text-[10px] text-slate-400">Puedes editarlo si deseas</span>
              </div>
              <textarea
                rows={4}
                value={synthesizedResult}
                onChange={(e) => setSynthesizedResult(e.target.value)}
                className="w-full bg-slate-800/80 dark:bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-400 resize-none font-sans leading-relaxed"
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
              {thoughtText.length} caracteres • Diseñado para mentes abiertas
            </p>

            <button
              type="button"
              onClick={handleReleaseThought}
              disabled={!thoughtText.trim() || isPublishing}
              className="ml-auto px-6 py-2.5 bg-gradient-to-r from-indigo-600 via-indigo-600 to-emerald-500 hover:scale-[1.02] active:scale-[0.98] text-white font-extrabold text-xs md:text-sm rounded-xl shadow-lg shadow-indigo-600/25 transition flex items-center gap-2 disabled:opacity-40 cursor-pointer"
            >
              <span>{isPublishing ? 'Publicando...' : isPrivate ? '¡Guardar en Mi Daily Think!' : '¡Soltar Pensamiento!'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <ImageCropModal
        file={pendingImageFile}
        aspect="post"
        title="Encuadra la imagen de tu publicación"
        onCancel={() => setPendingImageFile(null)}
        onConfirm={handleCroppedImageUpload}
      />
    </>
  );
};