import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Globe,
  Moon,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
  Video,
} from 'lucide-react';
import { Logo } from './Logo';
import { useI18n } from '../i18n/I18nContext';
import { landingCopy } from '../data/landingCopy';
import { resolveLandingDemoVideoUrl } from '../utils/video';

interface LandingPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenApp: () => void;
  onOpenDemos: () => void;
  onOpenSignIn: () => void;
  onOpenRegister: () => void;
  onOpenLegal: (doc: 'privacy' | 'terms') => void;
  onOpenFeedback: () => void;
}

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:focus-visible:outline-indigo-400';
const featureIcons = [Video, Sparkles, BookOpen, ShieldCheck];

export function LandingPage({
  isDark,
  onToggleTheme,
  onOpenApp,
  onOpenDemos,
  onOpenSignIn,
  onOpenRegister,
  onOpenLegal,
  onOpenFeedback,
}: LandingPageProps) {
  const { lang, toggleLang } = useI18n();
  const copy = landingCopy[lang];
  const demoVideoUrl = resolveLandingDemoVideoUrl(import.meta.env.VITE_LANDING_DEMO_VIDEO_URL);
  const [isDemoPlaying, setIsDemoPlaying] = useState(false);
  const [demoFailed, setDemoFailed] = useState(false);

  const handlePlayDemo = () => {
    if (!demoVideoUrl) {
      onOpenDemos();
      return;
    }
    setDemoFailed(false);
    setIsDemoPlaying(true);
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-2 sm:px-6 py-2 min-h-[60px] flex flex-wrap items-center justify-between gap-2">
          <div className="shrink-0">
            <Logo size="sm" showSlogan={false} />
          </div>
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={copy.header.langToggleAria}
              className={`min-h-[44px] inline-flex items-center gap-1 px-2 rounded-xl text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer ${focusRing}`}
            >
              <Globe className="hidden sm:block w-3.5 h-3.5" aria-hidden="true" />
              <span className={lang === 'es' ? 'text-indigo-600 dark:text-indigo-400' : ''}>ES</span>
              <span aria-hidden="true">/</span>
              <span className={lang === 'en' ? 'text-indigo-600 dark:text-indigo-400' : ''}>EN</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? copy.header.themeToggleToLight : copy.header.themeToggleToDark}
              className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer ${focusRing}`}
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-500" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenSignIn}
              className={`hidden sm:inline-flex min-h-[44px] items-center justify-center px-3 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap cursor-pointer ${focusRing}`}
            >
              {copy.header.signIn}
            </button>
            <button
              type="button"
              onClick={onOpenRegister}
              className={`min-h-[44px] inline-flex items-center justify-center px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-extrabold shadow-sm shadow-indigo-600/20 transition whitespace-nowrap cursor-pointer ${focusRing}`}
            >
              {copy.header.getStarted}
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="bg-gradient-to-b from-indigo-50/70 via-slate-50 to-slate-50 dark:from-indigo-950/30 dark:via-slate-950 dark:to-slate-950">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-12 sm:pb-20 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 items-center">
            <div className="min-w-0 space-y-5 sm:space-y-6">
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-indigo-200/80 dark:border-indigo-900/60 bg-white/80 dark:bg-slate-900/70 px-3 py-1 text-xs font-semibold leading-snug text-indigo-700 dark:text-indigo-300">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.hero.badge}</span>
              </span>
              <h1 className="font-heading font-black tracking-tight text-3xl sm:text-4xl lg:text-5xl leading-[1.1] text-slate-900 dark:text-white">
                {copy.hero.title}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {copy.hero.subtitle}
              </p>
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className={`min-h-[48px] inline-flex items-center justify-center gap-2 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold shadow-md shadow-indigo-600/20 transition cursor-pointer ${focusRing}`}
                >
                  <span>{copy.hero.primaryCta}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onOpenApp}
                  className={`min-h-[48px] inline-flex items-center justify-center px-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-bold transition cursor-pointer ${focusRing}`}
                >
                  {copy.hero.secondaryCta}
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-1">
                <span>{copy.hero.signInPrompt}</span>
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  className={`min-h-[44px] px-1.5 font-bold text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer ${focusRing}`}
                >
                  {copy.header.signIn}
                </button>
              </p>
            </div>
            <div className="min-w-0">
              <img
                src="/landing-hero.png"
                alt={copy.hero.heroAlt}
                width={1280}
                height={720}
                fetchPriority="high"
                className="w-full h-auto rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900"
              />
            </div>
          </div>
        </section>

        <section aria-labelledby="landing-demo-title" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="max-w-2xl space-y-2 mb-6">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {copy.demo.eyebrow}
            </p>
            <h2
              id="landing-demo-title"
              className="font-heading font-black tracking-tight text-2xl sm:text-3xl text-slate-900 dark:text-white"
            >
              {copy.demo.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.demo.description}
            </p>
          </div>
          <div className="aspect-video rounded-3xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-950 shadow-sm">
            {isDemoPlaying && demoVideoUrl && !demoFailed ? (
              <video
                src={demoVideoUrl}
                poster="/landing-video-poster.png"
                controls
                autoPlay
                playsInline
                preload="metadata"
                controlsList="nodownload"
                onError={() => {
                  setDemoFailed(true);
                  setIsDemoPlaying(false);
                }}
                className="block w-full h-full object-contain bg-slate-950"
              />
            ) : (
              <div className="relative w-full aspect-video">
                <img
                  src="/landing-video-poster.png"
                  alt={copy.demo.posterAlt}
                  width={1920}
                  height={1080}
                  loading="lazy"
                  className="block w-full aspect-video object-cover"
                />
                <button
                  type="button"
                  onClick={handlePlayDemo}
                  aria-label={copy.demo.playLabel}
                  className={`absolute inset-0 min-h-[56px] min-w-[56px] w-full h-full flex items-center justify-center bg-slate-950/20 hover:bg-slate-950/30 transition cursor-pointer ${focusRing}`}
                >
                  <span className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white/95 dark:bg-slate-900/90 text-indigo-600 dark:text-indigo-300 shadow-xl border border-white/60 dark:border-slate-700">
                    <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
                  </span>
                </button>
                <span className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] font-bold text-white">
                  {copy.demo.durationBadge}
                </span>
              </div>
            )}
          </div>
          {demoFailed && (
            <div
              role="alert"
              className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/90 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
            >
              <p className="leading-relaxed">{copy.demo.error}</p>
              <button
                type="button"
                onClick={onOpenDemos}
                className={`shrink-0 min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer ${focusRing}`}
              >
                {copy.demo.demosCta}
              </button>
            </div>
          )}
        </section>

        <section
          aria-labelledby="landing-features-title"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16"
        >
          <div className="max-w-2xl space-y-2 mb-6 sm:mb-8">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {copy.features.eyebrow}
            </p>
            <h2
              id="landing-features-title"
              className="font-heading font-black tracking-tight text-2xl sm:text-3xl text-slate-900 dark:text-white"
            >
              {copy.features.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.features.subtitle}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            {copy.features.items.map((feature, index) => {
              const Icon = featureIcons[index] ?? Sparkles;
              return (
                <article
                  key={feature.title}
                  className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm"
                >
                  <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-heading font-black text-base sm:text-lg text-slate-900 dark:text-white mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="landing-preview-title" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div className="min-w-0 space-y-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                {copy.preview.eyebrow}
              </p>
              <h2
                id="landing-preview-title"
                className="font-heading font-black tracking-tight text-2xl sm:text-3xl text-slate-900 dark:text-white"
              >
                {copy.preview.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {copy.preview.description}
              </p>
              <button
                type="button"
                onClick={onOpenDemos}
                className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold transition cursor-pointer ${focusRing}`}
              >
                <span>{copy.preview.cta}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="min-w-0">
              <img
                src="/landing-preview.png"
                alt={copy.preview.imageAlt}
                width={1280}
                height={720}
                loading="lazy"
                className="w-full h-auto rounded-2xl border border-slate-200/80 dark:border-slate-800"
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-950">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2 max-w-sm">
            <Logo size="sm" showSlogan={false} />
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {copy.footer.tagline}
            </p>
          </div>
          <nav aria-label={copy.footer.navAria} className="flex flex-wrap items-center gap-x-1 gap-y-1">
            <button
              type="button"
              onClick={onOpenApp}
              className={`min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer ${focusRing}`}
            >
              {copy.footer.explore}
            </button>
            <button
              type="button"
              onClick={onOpenDemos}
              className={`min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer ${focusRing}`}
            >
              {copy.footer.demos}
            </button>
            <button
              type="button"
              onClick={onOpenFeedback}
              className={`min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer ${focusRing}`}
            >
              {copy.footer.feedback}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className={`min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer ${focusRing}`}
            >
              {copy.footer.privacy}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className={`min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer ${focusRing}`}
            >
              {copy.footer.terms}
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
