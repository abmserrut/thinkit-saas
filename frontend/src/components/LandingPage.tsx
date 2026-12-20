import { useRef, useState } from 'react';
import {
  LazyMotion,
  domAnimation,
  m,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  EyeOff,
  Globe,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Video,
} from 'lucide-react';
import { Logo } from './Logo';
import { ThemeGlyph } from './ThemeGlyph';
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
const privacyIcons = [ShieldCheck, Lock, EyeOff, Globe];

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
  const shouldReduceMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const demoRef = useRef<HTMLElement>(null);
  const featuresRef = useRef<HTMLElement>(null);
  const previewRef = useRef<HTMLElement>(null);
  const privacyRef = useRef<HTMLElement>(null);
  const faqRef = useRef<HTMLElement>(null);

  const { scrollY, scrollYProgress } = useScroll();
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const { scrollYProgress: demoProgress } = useScroll({
    target: demoRef,
    offset: ['start end', 'center 52%'],
  });
  const { scrollYProgress: featuresProgress } = useScroll({
    target: featuresRef,
    offset: ['start end', 'center 55%'],
  });
  const { scrollYProgress: previewProgress } = useScroll({
    target: previewRef,
    offset: ['start end', 'center 52%'],
  });
  const { scrollYProgress: privacyProgress } = useScroll({
    target: privacyRef,
    offset: ['start end', 'center 58%'],
  });
  const { scrollYProgress: faqProgress } = useScroll({
    target: faqRef,
    offset: ['start end', 'center 62%'],
  });

  const glowDriftDown = useTransform(scrollY, [0, 1600], [0, 120]);
  const glowDriftUp = useTransform(scrollY, [0, 1600], [0, -96]);
  const heroFrameY = useTransform(heroProgress, [0, 1], [0, -34]);
  const heroImgScale = useTransform(heroProgress, [0, 1], [1, 1.12]);
  const demoY = useTransform(demoProgress, [0, 1], [58, 0]);
  const demoScale = useTransform(demoProgress, [0, 1], [0.84, 1]);
  const demoPosterScale = useTransform(demoProgress, [0, 1], [1.1, 1]);
  const featuresY = useTransform(featuresProgress, [0, 1], [48, 0]);
  const featuresScale = useTransform(featuresProgress, [0, 1], [0.86, 1]);
  const previewY = useTransform(previewProgress, [0, 1], [56, 0]);
  const previewScale = useTransform(previewProgress, [0, 1], [0.84, 1]);
  const previewImgScale = useTransform(previewProgress, [0, 1], [1.12, 1]);
  const privacyY = useTransform(privacyProgress, [0, 1], [42, 0]);
  const privacyScale = useTransform(privacyProgress, [0, 1], [0.88, 1]);
  const faqY = useTransform(faqProgress, [0, 1], [36, 0]);
  const faqScale = useTransform(faqProgress, [0, 1], [0.9, 1]);
  const progressClip = useTransform(scrollYProgress, (v) => `inset(0 ${(1 - v) * 100}% 0 0)`);

  const handlePlayDemo = () => {
    if (!demoVideoUrl) {
      onOpenDemos();
      return;
    }
    setDemoFailed(false);
    setIsDemoPlaying(true);
  };

  return (
    <LazyMotion features={domAnimation} strict>
    <div className="relative overflow-x-clip min-h-screen w-full bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <m.div
          style={shouldReduceMotion ? undefined : { y: glowDriftDown }}
          className="absolute -top-24 -left-24 w-[26rem] h-[26rem] rounded-full bg-indigo-400/20 dark:bg-indigo-500/18 blur-3xl will-change-transform"
        />
        <m.div
          style={shouldReduceMotion ? undefined : { y: glowDriftUp }}
          className="absolute -top-24 -right-24 w-[24rem] h-[24rem] rounded-full bg-emerald-300/20 dark:bg-emerald-500/14 blur-3xl will-change-transform"
        />
        <m.div
          style={shouldReduceMotion ? undefined : { y: glowDriftDown }}
          className="absolute top-1/3 -left-32 w-[22rem] h-[22rem] rounded-full bg-emerald-300/20 dark:bg-emerald-500/14 blur-3xl will-change-transform"
        />
        <m.div
          style={shouldReduceMotion ? undefined : { y: glowDriftUp }}
          className="absolute -bottom-32 -right-28 w-[26rem] h-[26rem] rounded-full bg-indigo-400/20 dark:bg-indigo-500/18 blur-3xl will-change-transform"
        />
      </div>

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
              className={`group min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl cursor-pointer ${focusRing}`}
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white/70 dark:bg-slate-900/70 shadow-xs group-hover:border-indigo-300/80 dark:group-hover:border-emerald-400/45 group-hover:bg-white dark:group-hover:bg-slate-800/90 motion-safe:transition-colors motion-safe:duration-200">
                <ThemeGlyph isDark={isDark} />
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenSignIn}
              className={`hidden sm:inline-flex min-h-[44px] items-center justify-center px-3 rounded-xl thinkit-gradient-border thinkit-gradient-border-hover bg-white/75 dark:bg-slate-900/75 shadow-xs text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800/90 transition whitespace-nowrap cursor-pointer ${focusRing}`}
            >
              {copy.header.signIn}
            </button>
            <button
              type="button"
              onClick={onOpenRegister}
              className={`min-h-[44px] inline-flex items-center justify-center px-3 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-emerald-700 dark:to-emerald-500 hover:brightness-110 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-indigo-600/25 motion-safe:transition-all motion-safe:duration-200 motion-safe:hover:-translate-y-px whitespace-nowrap cursor-pointer ${focusRing}`}
            >
              {copy.header.getStarted}
            </button>
          </div>
        </div>
        {!shouldReduceMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -bottom-px h-px"
          >
            <m.div
              style={{ clipPath: progressClip }}
              className="absolute inset-x-0 -top-px h-[3px] blur-[2px] opacity-45 dark:opacity-65 bg-[linear-gradient(90deg,rgba(79,70,229,0.85)_0%,rgba(100,116,139,0.45)_38%,rgba(148,163,184,0.35)_62%,rgba(16,185,129,0.85)_100%)] dark:bg-[linear-gradient(90deg,rgba(99,102,241,0.9)_0%,rgba(129,140,248,0.4)_36%,rgba(52,211,153,0.4)_64%,rgba(16,185,129,0.88)_100%)]"
            />
            <m.div
              style={{ clipPath: progressClip }}
              className="absolute inset-0 bg-[linear-gradient(90deg,rgba(79,70,229,0.9)_0%,rgba(100,116,139,0.5)_38%,rgba(148,163,184,0.42)_62%,rgba(16,185,129,0.88)_100%)] dark:bg-[linear-gradient(90deg,rgba(99,102,241,0.92)_0%,rgba(129,140,248,0.45)_36%,rgba(52,211,153,0.45)_64%,rgba(16,185,129,0.9)_100%)]"
            />
          </div>
        )}
      </header>

      <main className="relative z-10">
        <section
          ref={heroRef}
          className="bg-gradient-to-b from-indigo-50/45 via-transparent to-transparent dark:from-indigo-950/20 dark:via-transparent dark:to-transparent"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-10 sm:pb-16 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 items-center">
            <m.div
              className="min-w-0 space-y-5 sm:space-y-6"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            >
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-full thinkit-gradient-border bg-white/95 dark:bg-slate-900/95 shadow-xs px-3 py-1 text-xs font-semibold leading-snug text-indigo-700 dark:text-indigo-300">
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
                  className={`min-h-[48px] inline-flex items-center justify-center gap-2 px-5 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-emerald-700 dark:to-emerald-500 hover:brightness-110 text-white text-sm font-extrabold shadow-lg shadow-indigo-600/25 motion-safe:transition-all motion-safe:duration-200 motion-safe:hover:-translate-y-0.5 cursor-pointer ${focusRing}`}
                >
                  <span>{copy.hero.primaryCta}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onOpenApp}
                  className={`min-h-[48px] inline-flex items-center justify-center px-5 rounded-2xl thinkit-gradient-border-strong bg-white/95 dark:bg-slate-900/95 shadow-md shadow-slate-900/5 dark:shadow-black/35 hover:bg-white dark:hover:bg-slate-800/95 text-slate-800 dark:text-slate-100 text-sm font-bold motion-safe:transition-all motion-safe:duration-200 motion-safe:hover:-translate-y-0.5 cursor-pointer ${focusRing}`}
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
            </m.div>
            <m.div
              className="min-w-0"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 24, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
            >
              <div className="motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-1.5">
                <m.div
                  style={shouldReduceMotion ? undefined : { y: heroFrameY }}
                  className="thinkit-gradient-border-strong thinkit-gradient-border-hover rounded-3xl overflow-hidden p-1.5 sm:p-2 dark:p-0 bg-gradient-to-br from-indigo-100/80 via-white to-emerald-100/70 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 shadow-xl shadow-indigo-950/10 dark:shadow-2xl dark:shadow-black/50 hover:shadow-2xl hover:shadow-indigo-600/15 dark:hover:shadow-indigo-500/20 motion-safe:transition-shadow motion-safe:duration-200 will-change-transform"
                >
                  <m.img
                    src="/landing-hero.webp"
                    alt={copy.hero.heroAlt}
                    width={1280}
                    height={720}
                    fetchPriority="high"
                    style={shouldReduceMotion ? undefined : { scale: heroImgScale }}
                    className="w-full h-auto rounded-2xl dark:rounded-none will-change-transform"
                  />
                </m.div>
              </div>
            </m.div>
          </div>
        </section>

        <section ref={demoRef} aria-labelledby="landing-demo-title" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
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
          <m.div
            className="aspect-video thinkit-gradient-border-strong thinkit-gradient-border-hover rounded-3xl overflow-hidden bg-slate-950 ring-4 ring-indigo-100/70 dark:ring-0 shadow-xl shadow-indigo-950/10 dark:shadow-2xl dark:shadow-black/50 group will-change-transform"
            style={shouldReduceMotion ? undefined : { y: demoY, scale: demoScale }}
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          >
            {isDemoPlaying && demoVideoUrl && !demoFailed ? (
              <video
                src={demoVideoUrl}
                poster="/landing-video-poster.webp"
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
              <div className="relative w-full aspect-video overflow-hidden">
                <m.img
                  src="/landing-video-poster.webp"
                  alt={copy.demo.posterAlt}
                  width={1920}
                  height={1080}
                  loading="lazy"
                  style={shouldReduceMotion ? undefined : { scale: demoPosterScale }}
                  className="block w-full aspect-video object-cover will-change-transform"
                />
                <button
                  type="button"
                  onClick={handlePlayDemo}
                  aria-label={copy.demo.playLabel}
                  className={`absolute inset-0 min-h-[56px] min-w-[56px] w-full h-full flex items-center justify-center bg-slate-950/20 hover:bg-slate-950/30 transition cursor-pointer ${focusRing}`}
                >
                  <span className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full thinkit-gradient-border-strong bg-white/95 dark:bg-slate-900/90 text-indigo-600 dark:text-emerald-300 shadow-2xl shadow-black/40 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:scale-105">
                    <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
                  </span>
                </button>
                <span className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] font-bold text-white">
                  {copy.demo.durationBadge}
                </span>
              </div>
            )}
          </m.div>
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
          ref={featuresRef}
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
          <m.div
            style={shouldReduceMotion ? undefined : { y: featuresY, scale: featuresScale }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6 will-change-transform"
          >
            {copy.features.items.map((feature, index) => {
              const Icon = featureIcons[index] ?? Sparkles;
              const isEven = index % 2 === 0;
              return (
                <m.div
                  key={feature.title}
                  className="h-full"
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 24, scale: 0.92 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1], delay: index * 0.06 }}
                >
                  <article className="h-full rounded-3xl overflow-hidden thinkit-gradient-border thinkit-gradient-border-hover bg-gradient-to-br from-white via-white to-white dark:from-slate-900/95 dark:via-slate-900/95 dark:to-slate-900/95 p-6 sm:p-7 shadow-[0_1px_3px_rgba(15,23,42,0.07),0_10px_24px_rgba(15,23,42,0.06)] dark:shadow-md dark:shadow-black/35 motion-safe:transition-[transform,box-shadow] motion-safe:duration-200 motion-safe:hover:-translate-y-1">
                    <div
                      className={`w-11 h-11 rounded-2xl thinkit-gradient-border bg-indigo-50/90 dark:bg-slate-950/80 flex items-center justify-center mb-4 ${
                        isEven ? 'text-indigo-600 dark:text-indigo-300' : 'text-emerald-600 dark:text-emerald-300'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-heading font-black text-base sm:text-lg text-slate-900 dark:text-white mb-2">
                      {feature.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {feature.description}
                    </p>
                  </article>
                </m.div>
              );
            })}
          </m.div>
        </section>

        <section ref={previewRef} aria-labelledby="landing-preview-title" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <m.div
            className="rounded-3xl overflow-hidden thinkit-gradient-border-strong bg-gradient-to-br from-white via-white to-indigo-50/35 dark:from-slate-900/95 dark:via-slate-900/95 dark:to-slate-900/95 p-6 sm:p-9 lg:p-10 shadow-xl shadow-slate-900/10 dark:shadow-black/40 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center will-change-transform"
            style={shouldReduceMotion ? undefined : { y: previewY, scale: previewScale }}
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
          >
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
                className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-emerald-700 dark:to-emerald-500 hover:brightness-110 text-white text-xs font-extrabold shadow-md shadow-indigo-600/25 motion-safe:transition-all motion-safe:duration-200 motion-safe:hover:-translate-y-0.5 cursor-pointer ${focusRing}`}
              >
                <span>{copy.preview.cta}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="min-w-0">
              <div className="thinkit-gradient-border thinkit-gradient-border-hover rounded-2xl overflow-hidden p-1.5 dark:p-0 bg-gradient-to-br from-indigo-100/70 via-white to-emerald-100/60 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 shadow-lg shadow-indigo-950/10 dark:shadow-black/40 hover:shadow-xl hover:shadow-indigo-600/15 dark:hover:shadow-indigo-500/20 motion-safe:transition-[transform,box-shadow] motion-safe:duration-200 motion-safe:hover:-translate-y-1">
                <m.img
                  src="/landing-preview.webp"
                  alt={copy.preview.imageAlt}
                  width={1280}
                  height={720}
                  loading="lazy"
                  style={shouldReduceMotion ? undefined : { scale: previewImgScale }}
                  className="w-full h-auto rounded-xl dark:rounded-none will-change-transform"
                />
              </div>
            </div>
          </m.div>
        </section>

        <section
          ref={privacyRef}
          aria-labelledby="landing-privacy-title"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14"
        >
          <div className="max-w-2xl space-y-2 mb-6">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {copy.privacyStrip.eyebrow}
            </p>
            <h2
              id="landing-privacy-title"
              className="font-heading font-black tracking-tight text-2xl sm:text-3xl text-slate-900 dark:text-white"
            >
              {copy.privacyStrip.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {copy.privacyStrip.subtitle}
            </p>
          </div>
          <m.div
            style={shouldReduceMotion ? undefined : { y: privacyY, scale: privacyScale }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 will-change-transform"
          >
            {copy.privacyStrip.items.map((item, index) => {
              const Icon = privacyIcons[index] ?? ShieldCheck;
              return (
                <m.div
                  key={item.title}
                  className="h-full"
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.92 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1], delay: index * 0.05 }}
                >
                  <article className="h-full rounded-2xl thinkit-gradient-border thinkit-gradient-border-hover bg-white/95 dark:bg-slate-900/95 p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,23,42,0.07),0_8px_20px_rgba(15,23,42,0.05)] dark:shadow-md dark:shadow-black/35 motion-safe:transition-[transform,box-shadow] motion-safe:duration-200 motion-safe:hover:-translate-y-1 hover:shadow-lg hover:shadow-indigo-950/10 dark:hover:shadow-xl dark:hover:shadow-black/50">
                    <div className="w-9 h-9 rounded-xl thinkit-gradient-border bg-indigo-50/90 dark:bg-slate-950/80 text-indigo-600 dark:text-indigo-300 flex items-center justify-center mb-3">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className="font-heading font-black text-sm sm:text-base text-slate-900 dark:text-white mb-1.5">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.description}
                    </p>
                  </article>
                </m.div>
              );
            })}
          </m.div>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl thinkit-gradient-border thinkit-gradient-border-hover bg-white/95 dark:bg-slate-900/95 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800/95 shadow-xs transition cursor-pointer ${focusRing}`}
            >
              <span>{copy.privacyStrip.linkLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </section>

        <section
          ref={faqRef}
          aria-labelledby="landing-faq-title"
          className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16"
        >
          <div className="max-w-2xl space-y-2 mb-6">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {copy.faq.eyebrow}
            </p>
            <h2
              id="landing-faq-title"
              className="font-heading font-black tracking-tight text-2xl sm:text-3xl text-slate-900 dark:text-white"
            >
              {copy.faq.title}
            </h2>
          </div>
          <m.div
            style={shouldReduceMotion ? undefined : { y: faqY, scale: faqScale }}
            className="space-y-3 will-change-transform"
          >
            {copy.faq.items.map((item) => (
              <details
                key={item.question}
                className="group rounded-2xl thinkit-gradient-border bg-white/95 dark:bg-slate-900/95 shadow-[0_1px_3px_rgba(15,23,42,0.07),0_8px_20px_rgba(15,23,42,0.05)] dark:shadow-md dark:shadow-black/35"
              >
                <summary
                  className={`flex items-center justify-between gap-4 min-h-[48px] px-4 sm:px-5 py-3.5 list-none [&::-webkit-details-marker]:hidden cursor-pointer rounded-2xl text-sm sm:text-base font-bold text-slate-900 dark:text-white hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition ${focusRing}`}
                >
                  <span className="min-w-0">{item.question}</span>
                  <ChevronDown
                    className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400 motion-safe:transition-transform motion-safe:duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="px-4 sm:px-5 pb-4 sm:pb-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.answer}
                </p>
              </details>
            ))}
          </m.div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-950">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2 max-w-sm">
            <Logo size="sm" showSlogan={false} />
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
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
    </LazyMotion>
  );
}
