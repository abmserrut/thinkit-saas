export type LandingLang = 'es' | 'en';

export interface LandingFeatureCopy {
  title: string;
  description: string;
}

export interface LandingCopy {
  header: {
    langToggleAria: string;
    themeToggleToLight: string;
    themeToggleToDark: string;
    signIn: string;
    getStarted: string;
  };
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    signInPrompt: string;
    heroAlt: string;
  };
  demo: {
    eyebrow: string;
    title: string;
    description: string;
    playLabel: string;
    durationBadge: string;
    error: string;
    demosCta: string;
    posterAlt: string;
  };
  features: {
    eyebrow: string;
    title: string;
    subtitle: string;
    items: LandingFeatureCopy[];
  };
  preview: {
    eyebrow: string;
    title: string;
    description: string;
    imageAlt: string;
    cta: string;
  };
  footer: {
    tagline: string;
    navAria: string;
    explore: string;
    demos: string;
    feedback: string;
    privacy: string;
    terms: string;
  };
}

export const landingCopy: Record<LandingLang, LandingCopy> = {
  es: {
    header: {
      langToggleAria: 'Cambiar idioma entre español e inglés',
      themeToggleToLight: 'Cambiar a modo claro',
      themeToggleToDark: 'Cambiar a modo oscuro',
      signIn: 'Entrar',
      getStarted: 'Crear cuenta',
    },
    hero: {
      badge: 'Espacio social de IA, bilingüe y sin ruido',
      title: 'Pensamientos claros, sin ruido ni poses.',
      subtitle:
        'Un espacio bilingüe y calmado para soltar lo que piensas, cruzarlo con ideas de otros y sintetizar perspectivas con Think it AI.',
      primaryCta: 'Crear cuenta',
      secondaryCta: 'Explorar feed',
      signInPrompt: '¿Ya tienes una cuenta?',
      heroAlt: 'Persona escribiendo con calma junto a un portátil en un escritorio soleado, representando Think it',
    },
    demo: {
      eyebrow: 'Demo',
      title: 'Míralo en movimiento',
      description:
        'Una muestra breve del flujo de Think it. La página no carga el video hasta que decides reproducirlo.',
      playLabel: 'Reproducir video de demostración',
      durationBadge: '0:30',
      error:
        'No pudimos reproducir el video aquí. Puedes ver la demostración completa en la sección de ejemplos.',
      demosCta: 'Ver demos',
      posterAlt: 'Miniatura del video de demostración de Think it',
    },
    features: {
      eyebrow: 'Funciones reales',
      title: 'Diseñado para pensar con calma',
      subtitle:
        'Lo que ya puedes usar hoy, sin métricas infladas ni promesas que no cumplimos.',
      items: [
        {
          title: 'Flujo calmado de pensamientos',
          description:
            'Comparte ideas breves, imágenes y videos públicos cortos de hasta 15 MB o 60 segundos, con portada automática y reproducción bajo demanda.',
        },
        {
          title: 'Síntesis y cruce semántico con Think it AI',
          description:
            'Cruza tu pensamiento con un banco de ideas, con otros Thinkers o deja que Think it AI elija una lente: chispa, contraste crítico, micro-pasos, frase o pregunta.',
        },
        {
          title: 'Cero Rollo y Daily Think',
          description:
            'Publica de forma anónima en Cero Rollo cuando quieras soltar algo sin filtro, o guarda tu diario personal en Daily Think de forma privada.',
        },
        {
          title: 'Privacidad y control por diseño',
          description:
            'Tu diario privado es solo tuyo. Puedes silenciar, bloquear y reportar cuentas, eliminar tu cuenta e instalar Think it como PWA bilingüe en tu dispositivo.',
        },
      ],
    },
    preview: {
      eyebrow: 'Antes de entrar',
      title: 'Explora sin crear cuenta',
      description:
        'Recorre la sección de ejemplos para ver perfiles, pensamientos, cruces con IA y Cero Rollo sin registro.',
      imageAlt: 'Vista previa de la interfaz de Think it con pensamientos y cruces con IA',
      cta: 'Explorar ejemplos',
    },
    footer: {
      tagline: 'Un proyecto abierto, gratuito y honesto. Sin anuncios ni venta de datos.',
      navAria: 'Enlaces del pie de página',
      explore: 'Explorar',
      demos: 'Ejemplos',
      feedback: 'Feedback y Ayuda',
      privacy: 'Privacidad',
      terms: 'Términos',
    },
  },
  en: {
    header: {
      langToggleAria: 'Switch language between Spanish and English',
      themeToggleToLight: 'Switch to light mode',
      themeToggleToDark: 'Switch to dark mode',
      signIn: 'Sign in',
      getStarted: 'Get started',
    },
    hero: {
      badge: 'Calm bilingual AI social space',
      title: 'Clear thoughts, without noise or posturing.',
      subtitle:
        'A calm bilingual space to drop what is on your mind, cross it with other perspectives, and synthesize ideas with Think it AI.',
      primaryCta: 'Create account',
      secondaryCta: 'Explore feed',
      signInPrompt: 'Already have an account?',
      heroAlt: 'Person calmly writing beside a laptop at a sunlit desk, representing Think it',
    },
    demo: {
      eyebrow: 'Demo',
      title: 'See it in motion',
      description:
        'A short look at the Think it flow. The page does not load the video until you choose to play it.',
      playLabel: 'Play demo video',
      durationBadge: '0:30',
      error:
        'We could not play the video here. You can watch the full demo in the examples section.',
      demosCta: 'Open demos',
      posterAlt: 'Think it demo video poster',
    },
    features: {
      eyebrow: 'Real features',
      title: 'Built for thinking calmly',
      subtitle:
        'What you can already use today, with no inflated metrics or promises we cannot keep.',
      items: [
        {
          title: 'Calm thought stream',
          description:
            'Share short thoughts, images, and public videos up to 15 MB or 60 seconds, with automatic posters and on-demand playback.',
        },
        {
          title: 'Think it AI synthesis and semantic crossing',
          description:
            'Cross your thought with an idea bank, with other Thinkers, or let Think it AI choose a lens: perspective spark, critical contrast, micro-steps, synthesis quote, or open question.',
        },
        {
          title: 'Zero Fluff and Daily Think',
          description:
            'Post anonymously in Zero Fluff when you want to speak plainly, or keep your personal journal private in Daily Think.',
        },
        {
          title: 'Privacy and control by design',
          description:
            'Your private journal stays yours. Mute, block, and report accounts, delete your account, and install Think it as a bilingual PWA on your device.',
        },
      ],
    },
    preview: {
      eyebrow: 'Before you sign in',
      title: 'Explore without an account',
      description:
        'Browse the examples section to see profiles, thoughts, AI crosses, and Zero Fluff without registering.',
      imageAlt: 'Preview of the Think it interface with thoughts and AI crosses',
      cta: 'Explore demos',
    },
    footer: {
      tagline: 'An open, free, and honest project. No ads and no data selling.',
      navAria: 'Footer links',
      explore: 'Explore',
      demos: 'Demos',
      feedback: 'Feedback & Safety',
      privacy: 'Privacy',
      terms: 'Terms',
    },
  },
};
