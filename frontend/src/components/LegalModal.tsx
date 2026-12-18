import React, { useRef } from 'react';
import { X, FileText, Lock, MessageSquare } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useDialog } from '../hooks/useDialog';

export type LegalDoc = 'terms' | 'privacy';

interface Props {
  doc: LegalDoc | null;
  onChangeDoc: (doc: LegalDoc) => void;
  onClose: () => void;
  onOpenFeedback?: () => void;
}

export const LegalModal: React.FC<Props> = ({ doc, onChangeDoc, onClose, onOpenFeedback }) => {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialog({ isOpen: Boolean(doc), onClose, dialogRef });

  if (!doc) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative z-10 w-full max-w-2xl max-h-[88vh] flex flex-col bg-white thinkit-card-surface border border-slate-200 dark:border-slate-700/75 rounded-3xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-700/65">
          <div className="flex items-center gap-2.5 min-w-0">
            {doc === 'terms' ? (
              <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            ) : (
              <Lock className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <h2 id="legal-modal-title" className="text-base sm:text-lg font-black font-heading text-slate-900 dark:text-white truncate">
              {doc === 'terms'
                ? isEn ? 'Terms of Use' : 'Términos de uso'
                : isEn ? 'Privacy Policy' : 'Política de privacidad'}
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

        <div className="px-5 pt-3 flex gap-2 border-b border-slate-100 dark:border-slate-700/65 pb-3">
          <button
            type="button"
            onClick={() => onChangeDoc('terms')}
            className={`min-h-[44px] px-4 rounded-xl text-xs font-bold transition cursor-pointer ${
              doc === 'terms'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/75 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {isEn ? 'Terms of Use' : 'Términos de uso'}
          </button>
          <button
            type="button"
            onClick={() => onChangeDoc('privacy')}
            className={`min-h-[44px] px-4 rounded-xl text-xs font-bold transition cursor-pointer ${
              doc === 'privacy'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/75 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {isEn ? 'Privacy Policy' : 'Privacidad'}
          </button>
        </div>

        <div tabIndex={0} className="p-5 overflow-y-auto thinkit-scrollbar-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500/40 space-y-4 text-xs sm:text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
          <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 px-3.5 py-2.5 text-amber-900 dark:text-amber-200 text-xs">
            {isEn
              ? 'Operational version — pending formal external legal review. Think it makes no third-party security certification claims.'
              : 'Versión operativa preliminar — pendiente de revisión legal externa formal. Think it no declara certificaciones de seguridad de terceros.'}
          </div>

          {doc === 'terms' ? (
            isEn ? (
              <>
                <section className="space-y-1.5">
                  <h3 className="font-extrabold text-slate-900 dark:text-white">1. Purpose & eligibility</h3>
                  <p>Think it is a calm reflection and idea-sharing platform. You must be at least 16 years old (or the minimum digital consent age in your country) to create an account.</p>
                </section>
                <section className="space-y-1.5">
                  <h3 className="font-extrabold text-slate-900 dark:text-white">2. Not professional advice or therapy</h3>
                  <p>AI-assisted synthesis, prompts, and community posts are purely informational and reflective. They do not constitute medical, psychological, psychiatric, legal, or financial advice, and the platform cannot handle emergencies.</p>
                </section>
                <section className="space-y-1.5">
                  <h3 className="font-extrabold text-slate-900 dark:text-white">3. Community conduct</h3>
                  <p>Do not post harassment, hate speech, spam, impersonation, illegal content, or material encouraging self-harm. You may report content, mute accounts, or block users at any time. Reported content may be reviewed and removed.</p>
                </section>
                <section className="space-y-1.5">
                  <h3 className="font-extrabold text-slate-900 dark:text-white">4. Your content & availability</h3>
                  <p>You keep ownership of the thoughts you write and grant Think it permission to host and display them according to your chosen visibility (public, anonymous, or private). The service is evolving and provided as-is; occasional cold starts or maintenance may occur.</p>
                </section>
              </>
            ) : (
              <>
                <section className="space-y-1.5">
                  <h3 className="font-extrabold text-slate-900 dark:text-white">1. Propósito y edad mínima</h3>
                  <p>Think it es un espacio calmado para reflexionar y compartir ideas. Debes tener al menos 16 años (o la edad mínima de consentimiento digital aplicable en tu país) para crear una cuenta.</p>
                </section>
                <section className="space-y-1.5">
                  <h3 className="font-extrabold text-slate-900 dark:text-white">2. No es terapia ni asesoría profesional</h3>
                  <p>Las síntesis generadas con IA y las publicaciones de la comunidad son únicamente informativas y de apoyo reflexivo. No sustituyen atención médica, psicológica, psiquiátrica, legal ni financiera, y la plataforma no atiende emergencias.</p>
                </section>
                <section className="space-y-1.5">
                  <h3 className="font-extrabold text-slate-900 dark:text-white">3. Normas de convivencia</h3>
                  <p>No se permite acoso, discurso de odio, spam, suplantación de identidad, contenido ilegal ni contenido que promueva autolesiones. Puedes reportar contenido, silenciar o bloquear cuentas en cualquier momento. El contenido reportado puede ser revisado y retirado.</p>
                </section>
                <section className="space-y-1.5">
                  <h3 className="font-extrabold text-slate-900 dark:text-white">4. Tu contenido y disponibilidad</h3>
                  <p>Conservas la titularidad de lo que escribes y autorizas a Think it a alojarlo y mostrarlo según la visibilidad que elijas (público, anónimo o privado). El servicio está en evolución activa y se ofrece tal cual, sujeto a posibles arranques en frío o mantenimientos.</p>
                </section>
              </>
            )
          ) : isEn ? (
            <>
              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 dark:text-white">1. Data we store</h3>
                <p>Account credentials (email and salted password hash), profile details you enter, thoughts, daily reflections, direct messages, safety reports, and block/mute preferences. In the Feedback form, a contact email is stored only if you explicitly type it.</p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 dark:text-white">2. Anonymous posts</h3>
                <p>Anonymous thoughts hide your name, handle, and profile from other users. The internal link to your account is retained in the database solely for moderation, block/mute filtering, and letting you edit or delete your content.</p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 dark:text-white">3. Infrastructure providers</h3>
                <p>Think it runs on <strong>Supabase</strong> (PostgreSQL database and uploaded media), <strong>Render</strong> (backend API), <strong>Vercel</strong> (web frontend), and <strong>Groq</strong> (cloud AI text synthesis when you explicitly trigger it; self-hosted setups may use local Ollama). We do not sell your personal data.</p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 dark:text-white">4. Your rights (Panama Law 81 of 2019 & GDPR)</h3>
                <p>You may request access, rectification, deletion, opposition, or portability of your personal data. You can edit your profile or permanently delete your account (and owned records via cascade) directly from your Profile settings, or contact us through the Feedback &amp; Safety module under the Privacy category.</p>
              </section>
            </>
          ) : (
            <>
              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 dark:text-white">1. Qué datos almacenamos</h3>
                <p>Datos de cuenta (correo electrónico y contraseña cifrada con hash), perfil que decidas completar, pensamientos, reflexiones diarias, mensajes directos, reportes de seguridad y relaciones de bloqueo o silencio. En el módulo de Feedback, el correo de contacto solo se guarda si lo escribes explícitamente.</p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 dark:text-white">2. Publicaciones anónimas</h3>
                <p>Los pensamientos anónimos ocultan tu nombre, usuario y perfil ante las demás personas. El vínculo interno con tu cuenta se conserva en la base de datos únicamente para moderación, filtros de bloqueo/silencio y permitirte editar o eliminar tus publicaciones.</p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 dark:text-white">3. Proveedores de infraestructura</h3>
                <p>Think it utiliza <strong>Supabase</strong> (base de datos PostgreSQL y almacenamiento de imágenes), <strong>Render</strong> (API backend), <strong>Vercel</strong> (frontend web) y <strong>Groq</strong> (síntesis de texto con IA en la nube cuando tú la solicitas; en instalaciones locales puede usarse Ollama). No vendemos tus datos personales.</p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-extrabold text-slate-900 dark:text-white">4. Tus derechos (Ley 81 de 2019 de Panamá y RGPD)</h3>
                <p>Tienes derecho de acceso, rectificación, cancelación/eliminación, oposición y portabilidad sobre tus datos personales. Puedes editar tu perfil o eliminar tu cuenta permanentemente (con borrado en cascada de tus registros propios) desde tu Perfil, o escribirnos en el módulo de Feedback y Ayuda eligiendo la categoría Privacidad.</p>
              </section>
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-700/65 flex items-center justify-between gap-2 flex-wrap">
          {onOpenFeedback ? (
            <button
              type="button"
              onClick={onOpenFeedback}
              className="min-h-[44px] px-3.5 rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{isEn ? 'Privacy inquiry / Contact' : 'Consulta de privacidad / Contacto'}</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-bold hover:opacity-90 transition cursor-pointer"
          >
            {isEn ? 'Done' : 'Entendido'}
          </button>
        </div>
      </div>
    </div>
  );
};
