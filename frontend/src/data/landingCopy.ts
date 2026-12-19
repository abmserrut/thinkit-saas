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
  privacyStrip: {
    eyebrow: string;
    title: string;
    subtitle: string;
    linkLabel: string;
    items: LandingFeatureCopy[];
  };
  faq: {
    eyebrow: string;
    title: string;
    items: Array<{ question: string; answer: string }>;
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
      durationBadge: '0:44',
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
    privacyStrip: {
      eyebrow: 'Privacidad y control',
      title: 'Tus ideas, tus reglas',
      subtitle:
        'Decisiones concretas y verificables, sin sellos inventados ni letra pequeña.',
      linkLabel: 'Leer la política de privacidad',
      items: [
        {
          title: 'Sin anuncios ni feeds de rastreo',
          description:
            'No hay trampas de engagement algorítmico ni venta de tus datos a terceros.',
        },
        {
          title: 'Privado donde importa',
          description:
            'Tu diario de Daily Think es privado; los videos solo se comparten en pensamientos públicos.',
        },
        {
          title: 'Controles reales de cuenta',
          description:
            'Contraseñas con Argon2id, herramientas de bloquear y reportar, eliminación de cuenta y límites honestos en los prompts de IA.',
        },
        {
          title: 'Código abierto y PWA bilingüe',
          description:
            'Repositorio público con licencia MIT, instalable en web y móvil en español e inglés.',
        },
      ],
    },
    faq: {
      eyebrow: 'Preguntas frecuentes',
      title: 'Lo que conviene saber antes de entrar',
      items: [
        {
          question: '¿Qué hace diferente a Think it de una red social común?',
          answer:
            'Think it está pensado para pensar con calma, no para retenerte con scroll infinito. Escribes ideas breves, las cruzas con otras perspectivas y usas Think it AI como una lente más, sin métricas infladas ni ruido.',
        },
        {
          question: '¿Think it AI reemplaza a personas reales?',
          answer:
            'No. Think it AI es una herramienta de síntesis y contraste; las personas y sus pensamientos siguen siendo el centro. La IA te ayuda a mirar una idea desde otro ángulo, no a sustituir conversaciones.',
        },
        {
          question: '¿Mis entradas de Daily Think son privadas?',
          answer:
            'Sí. Daily Think es tu diario personal y permanece privado. Los videos solo pueden publicarse en pensamientos públicos, nunca dentro de tu diario.',
        },
        {
          question: '¿Think it cuesta dinero o muestra anuncios?',
          answer:
            'No muestra anuncios ni vende tus datos, y puedes usar lo que ya está disponible de forma gratuita. Es un proyecto abierto y honesto sobre lo que ofrece hoy.',
        },
        {
          question:
            '¿Puedo usarlo en español e inglés e instalarlo como app?',
          answer:
            'Sí. Toda la interfaz y la experiencia de Think it AI funcionan en español e inglés, y puedes instalarlo como PWA en tu navegador o en tu móvil.',
        },
      ],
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
      durationBadge: '0:44',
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
    privacyStrip: {
      eyebrow: 'Privacy and control',
      title: 'Your thoughts, your rules',
      subtitle:
        'Concrete, verifiable choices — with no invented seals and no fine print.',
      linkLabel: 'Read the privacy policy',
      items: [
        {
          title: 'No ads or tracking feeds',
          description:
            'No algorithmic engagement traps, and your data is never sold to third parties.',
        },
        {
          title: 'Private where it matters',
          description:
            'Your Daily Think journal stays private; videos are only shared on public thoughts.',
        },
        {
          title: 'Real account controls',
          description:
            'Argon2id password hashing, block and report tools, account deletion, and honest AI prompt boundaries.',
        },
        {
          title: 'Open code and bilingual PWA',
          description:
            'Public MIT-licensed repository, installable on web and mobile in Spanish and English.',
        },
      ],
    },
    faq: {
      eyebrow: 'FAQ',
      title: 'A few things worth knowing before you join',
      items: [
        {
          question: 'What makes Think it different from regular social networks?',
          answer:
            'Think it is built for calm thinking, not for keeping you hooked with endless scrolling. You write short thoughts, cross them with other perspectives, and use Think it AI as one more lens — with no inflated metrics or noise.',
        },
        {
          question: 'Does Think it AI replace real people?',
          answer:
            'No. Think it AI is a synthesis and contrast tool; people and their thoughts stay at the center. AI helps you look at an idea from another angle, not replace real conversations.',
        },
        {
          question: 'Are my Daily Think entries private?',
          answer:
            'Yes. Daily Think is your personal journal and stays private. Videos can only be published on public thoughts, never inside your journal.',
        },
        {
          question: 'Does Think it cost money or show ads?',
          answer:
            'It shows no ads and does not sell your data, and you can use what is already available for free. It is an open, honest project about what it offers today.',
        },
        {
          question:
            'Can I use it in Spanish and English — and install it like an app?',
          answer:
            'Yes. The interface and Think it AI work in both Spanish and English, and you can install it as a PWA in your browser or on your phone.',
        },
      ],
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
