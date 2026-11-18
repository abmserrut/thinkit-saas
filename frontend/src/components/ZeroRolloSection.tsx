import React, { useState } from 'react';
import { ThoughtPost, ThinkerUser } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { UserX, Send, Sparkles, AlertCircle, HeartHandshake, HelpCircle } from 'lucide-react';
import { ThoughtCard } from './ThoughtCard';

interface Props {
  currentUser: ThinkerUser | null;
  zeroRolloPosts: ThoughtPost[];
  onAddZeroRolloPost: (payload: {
    original_thought: string;
    is_anonymous: boolean;
    transformed_output: string;
  }) => Promise<void>;
  onRequireAuth: () => void;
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

export const ZeroRolloSection: React.FC<Props> = ({
  currentUser,
  zeroRolloPosts,
  onAddZeroRolloPost,
  onRequireAuth,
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
  const [dilemmaText, setDilemmaText] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [isSynthesizing, setIsSynthesizing] = useState(false);

  const handlePostDilemma = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dilemmaText.trim()) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }

    setIsSynthesizing(true);
    let aiSynthesis = '';
    try {
      const res = await ThinkItService.synthesizeThought({
        thought: dilemmaText.trim(),
        cross_source: 'Espacio Cero Rollo • Resolución Humana',
        cross_quote: 'No puedes controlar cómo reaccionan los demás, solo cómo decides cuidar tu propia energía.',
        format: 'action',
      });
      aiSynthesis = res.synthesized_output;
    } catch {
      aiSynthesis =
        '🛡️ Paso Realista: Haz una pausa breve, identifica qué sí está bajo tu control hoy y da el primer paso concreto.';
    }

    try {
      await onAddZeroRolloPost({
        original_thought: dilemmaText.trim(),
        is_anonymous: isAnonymous,
        transformed_output: aiSynthesis,
      });
      setDilemmaText('');
    } finally {
      setIsSynthesizing(false);
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-2xl mx-auto space-y-6">
      <div className="bg-gradient-to-br from-emerald-950 via-slate-900 to-teal-950 text-white rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
            <HeartHandshake className="w-3.5 h-3.5 text-emerald-400" />
            <span>Zona Libre de Juicios</span>
          </div>
          <h2 className="text-2xl font-black font-heading tracking-tight">Espacio Cero Rollo</h2>
          <p className="text-xs md:text-sm text-slate-300 leading-relaxed max-w-lg">
            ¿Tienes un dilema laboral, familiar o personal que te tiene la cabeza a mil? Suéltalo aquí para recibir perspectivas sanas de otros thinkers o consejos prácticos de la IA.
          </p>
        </div>
      </div>

      <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/60 rounded-2xl p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3 shadow-xs">
        <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed space-y-1">
          <strong className="font-bold text-amber-950 dark:text-amber-100 block">Aviso importante de la comunidad:</strong>
          <p>
            Think it es un espacio de intercambio humano de experiencias y desahogo mutuo. Esta sección no brinda asesoramiento psicológico, médico ni terapéutico profesional.
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Desahoga tu situación</span>
          </h3>

          <button
            type="button"
            onClick={() => setIsAnonymous(!isAnonymous)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              isAnonymous
                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <UserX className="w-3.5 h-3.5" />
            <span>{isAnonymous ? 'Modo Anónimo Activado 🕵️' : 'Publicar con mi perfil'}</span>
          </button>
        </div>

        <form onSubmit={handlePostDilemma} className="space-y-3">
          <textarea
            rows={3}
            value={dilemmaText}
            onChange={(e) => setDilemmaText(e.target.value)}
            placeholder="¿Qué conflicto o situación te está quitando el sueño hoy?"
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition leading-relaxed resize-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              {isAnonymous ? 'Nadie sabrá quién eres' : `Publicando como ${currentUser?.name || 'tu perfil'}`}
            </span>
            <button
              type="submit"
              disabled={!dilemmaText.trim() || isSynthesizing}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-md shadow-emerald-600/20 disabled:opacity-40 cursor-pointer"
            >
              {isSynthesizing ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 animate-spin" />
                  <span>Sintetizando alivio...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Soltar al Espacio Cero Rollo</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-4">
        <h3 className="font-heading font-black text-sm text-slate-800 dark:text-white">
          Dilemas y Soluciones Compartidas ({zeroRolloPosts.length})
        </h3>

        {zeroRolloPosts.length === 0 ? (
          <div className="text-center py-10 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aún no hay dilemas compartidos aquí. Sé el primero en desahogar una idea.
            </p>
          </div>
        ) : (
          zeroRolloPosts.map((post) => (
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
          ))
        )}
      </div>
    </div>
  );
};