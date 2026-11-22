import React, { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'es' | 'en';

const TRANSLATIONS = {
  es: {
    nav: {
      feed: 'Explorar Feed',
      cruceIa: 'Cruces con IA',
      ceroRollo: 'Espacio Cero Rollo',
      daily: 'Daily Think (Diario)',
      thinkers: 'Mis Thinkers',
      inbox: 'Mensajes',
      profile: 'Mi Perfil',
    },
    mobileNav: {
      feed: 'Feed',
      crosses: 'Cruces',
      zeroFluff: 'Cero Rollo',
      daily: 'Diario',
      profile: 'Perfil',
    },
    sidebar: {
      compose: 'Soltar Pensamiento',
      login: 'Entrar / Registrarse',
      logout: 'Cerrar sesión',
      lightMode: 'Cambiar a modo claro',
      darkMode: 'Cambiar a modo oscuro',
      tour: 'Guía Think it',
      tourTitle: 'Ver guía rápida de Think it',
      langTitle: 'Cambiar idioma (ES / EN)',
    },
    header: {
      invite: '+ Invitar',
      login: 'Entrar',
      messages: 'Mensajes',
      refresh: 'Actualizar pensamientos',
    },
    feed: {
      forYou: 'Para Ti',
      following: 'Siguiendo',
      clearSearch: 'Limpiar',
      emptyFollowingTitle: 'Tu feed de Siguiendo está vacío',
      emptySearchTitle: 'No encontramos pensamientos aquí',
      emptyFollowingLogged: 'Sigue a otros pensadores desde "Para Ti" o la barra derecha para ver aquí solo sus ideas.',
      emptyFollowingGuest: 'Inicia sesión y sigue a otros pensadores para ver aquí su flujo.',
      emptyDefault: 'Sé el primero en soltar una idea y transformarla con Think it.',
      exploreForYou: 'Explorar Para Ti',
      searchEmptyPrefix: 'No hay coincidencias para',
      searchEmptySuffix: 'Prueba con otra palabra clave.',
    },
    emoji: {
      title: 'Insertar emoji',
      groups: {
        expr: 'Expresión',
        mind: 'Ideas',
        react: 'Reacción',
      },
    },
    tour: {
      closeAria: 'Cerrar guía',
      skip: 'Saltar tour',
      back: 'Atrás',
      next: 'Siguiente',
      finish: '¡Empezar a pensar!',
      stepAria: 'Ir al paso',
      steps: [
        {
          badge: 'Paso 1 de 4 · Tu espacio mental',
          title: 'Piénsalo, dilo en voz alta o suéltalo',
          description:
            'En Think it no vienes a presumir perfección: anota una duda, graba un audio rápido o sube una foto o captura con texto (Think it lo extraerá por ti) y elige si queda público o solo para ti.',
          highlight: 'Usa "Para Ti" para descubrir todas las ideas, o "Siguiendo" para leer solo a quienes elijas.',
        },
        {
          badge: 'Paso 2 de 4 · Cruce Dialéctico',
          title: 'Crúzalo con Think it AI',
          description:
            'Antes de publicar, puedes cruzar tu idea con filósofos, con otro Thinker o dejar que Think it AI elija una perspectiva: Chispa, Contraste Crítico (abogado del diablo), Micro-Pasos, Frase o Pregunta.',
          highlight: 'Tu pensamiento original y la respuesta de Think it AI se publican juntos para abrir debate real.',
        },
        {
          badge: 'Paso 3 de 4 · Reflexión & Cero Rollo',
          title: 'Daily Think y Cero Rollo',
          description:
            'Daily Think es tu libreta privada para descargar lo que llevas dentro sin presión social. Y en Cero Rollo compartes pensamientos directos, breves y sin adornos.',
          highlight: 'También puedes conectar con otros Thinkers mediante Neuronas (comentarios) o mensajes en Inbox.',
        },
        {
          badge: 'Paso 4 de 4 · Proyecto Abierto',
          title: 'Un proyecto abierto, gratuito y honesto',
          description:
            'Think it funciona 100% gratis, sin anuncios ni venta de datos, apoyado en infraestructura gratuita mientras sumamos mecenas o sponsors. Por eso, si el servidor estuvo en reposo, la primera carga puede tardar ~25s en despertar (y después responde en ~1–2s).',
          highlight: '¡Gracias por ser de los primeros Thinkers en probarlo y ayudarnos a hacerlo crecer!',
        },
      ],
    },
    daily: {
      badge: 'Espacio 100% Privado',
      title: 'Daily Think — Tu Descarga del Día',
      subtitle:
        'Un lugar seguro para vaciar tu cabeza sin filtros ni poses. Registra tu nivel de energía, descarga tus notas o compártelas en privado si lo deseas.',
      guestTitle: 'Tu diario privado te espera',
      guestDesc:
        'Inicia sesión o crea una cuenta gratuita para guardar tus descargas diarias de forma privada en tu perfil.',
      guestBtn: 'Entrar a mi Daily Think',
      cardTitle: '¿Cómo cierras tu mente hoy?',
      moodLabel: '¿Cómo describirías tu estado anímico general?',
      energyLabel: 'Nivel de Batería Mental',
      energyLow: 'Batería baja 🪫',
      energyMid: 'Ritmo equilibrado ⚡',
      energyHigh: 'A tope de chispa 🔥',
      noteLabel: 'Tu pensamiento honesto de hoy:',
      notePlaceholder:
        'Hoy aprendí que no tengo que responder inmediatamente a cada mensaje. Mi paz mental vale más...',
      closingLabel: 'Frase de cierre o aprendizaje:',
      closingPlaceholder: 'Ej: Lo que no hice hoy, mañana tendrá su momento.',
      savedOk: '¡Descarga guardada en tu Daily Think!',
      saveBtn: 'Guardar Descarga del Día',
      savingBtn: 'Guardando...',
      privatePostsTitle: 'Pensamientos Privados',
      historyTitle: 'Historial de Descargas Previas',
      exportTxt: 'Exportar .txt',
      exportMd: 'Exportar .md',
      filterAll: 'Todos',
      searchPlaceholder: 'Buscar en tus notas...',
      noReflections: 'Aún no tienes descargas guardadas.',
      noFilterMatches: 'No hay notas con ese filtro.',
      energyWord: 'Energía',
      sendInbox: 'Enviar al Inbox',
      promoteBtn: 'Llevar al Feed',
      promoting: 'Publicando...',
      promotedToast: 'Reflexión publicada en el feed Para Ti.',
      closingWord: 'Cierre',
      modalTitle: 'Enviar nota privada al Inbox de:',
      sent: 'Enviado',
      sending: 'Enviando...',
      send: 'Enviar',
      sentToast: 'Nota enviada al Inbox de',
      sendErr: 'No se pudo enviar la nota al Inbox.',
      addClosing: 'Añadir frase de cierre',
      hideClosing: 'Ocultar frase de cierre',
      moods: {
        'muy-bien': '🔥 Enérgico',
        tranquilo: '🧘 En Paz',
        pensativo: '🤔 Pensativo',
        agotado: '😴 Con Poca Batería',
        inspirado: '💡 Con Chispas',
      },
    },
    composer: {
      placeholder: '¿Qué pensamiento o inquietud ronda tu mente hoy?',
      publicLabel: 'Público',
      privateLabel: 'Privado',
      publicTitle: 'Visible para toda la comunidad',
      privateTitle: 'Solo tú podrás verlo en tu Daily Think',
      moodTitle: 'Elegir tono del pensamiento',
      audioIdle: 'Audio',
      audioRec: 'Detener',
      audioBusy: 'Leyendo...',
      audioTitle: 'Grabar pensamiento en voz alta',
      imgIdle: 'Imagen',
      imgBusy: 'Subiendo...',
      imgTitle: 'Subir foto o captura con texto',
      imgUploadOnly: 'Subir imagen',
      imgUploadOcr: 'Subir y extraer texto',
      imgOcrBtn: 'Extraer texto de la imagen',
      imgOcrBusy: 'Extrayendo...',
      imgRemoveTitle: 'Quitar imagen',
      aiToggle: 'Think it AI',
      aiToggleTitle: 'Cruzar idea y transformar con Think it AI',
      crossWith: 'Cruzar con',
      crossAuto: '✨ Conexión inteligente',
      crossDataset: '📖 Banco Think it',
      crossThinker: '👥 Thinker amigo',
      crossAutoDesc: 'Think it AI elegirá la idea más afín del banco para enriquecer tu pensamiento.',
      otherIdea: 'Otra idea',
      noThinkers: 'Aún no hay otros thinkers registrados.',
      aiLens: 'Lente IA',
      formats: {
        insight: '⚡ Chispa Perspectiva',
        contrast: '⚖️ Contraste Crítico',
        action: '🛡️ Micro-Pasos',
        quote: '🎨 Frase Síntesis',
        question: '❓ Pregunta Abierta',
      },
      aiBtn: 'Transformar con Think it AI',
      aiReBtn: 'Re-transformar con Think it AI',
      aiTooltip: 'Think it es 100% gratuito y sin anuncios. Si el servidor estaba en reposo puede tardar ~25s en despertar y luego responde al instante.',
      aiThinking: 'Pensando con Think it AI',
      aiPatience: 'Procesando en servidor gratuito — gracias por tu paciencia.',
      stopBtn: 'Detener',
      aiResultTitle: 'Resultado Think it AI',
      aiEditableHint: 'Puedes editarlo',
      chars: 'caracteres',
      publishBtn: 'Soltar',
      publishingBtn: 'Soltando...',
      errWriteFirst: 'Escribe primero un pensamiento para cruzarlo con Think it AI.',
      errWriteBefore: 'Escribe algo antes de soltar tu pensamiento.',
      errAudioClear: 'No logramos detectar palabras claras en el audio.',
      errAudioTrans: 'Error transcribiendo audio.',
      errMicDenied: 'Permiso de micrófono denegado o no disponible.',
      errImgUpload: 'No se pudo subir la imagen.',
      errOcrNone: 'No detectamos texto legible en esta imagen.',
      errOcrFail: 'Error extrayendo texto de la imagen.',
      errAiCancelled: 'Transformación cancelada.',
      errAiConnect: 'Error conectando con Think it AI.',
      errPublish: 'No se pudo publicar el pensamiento.',
      moods: {
        eureka: '💡 Eureka',
        duda: '🤔 Duda',
        crecimiento: '🌱 Crecimiento',
        calma: '🧘 Calma',
        chispa: '🔥 Chispa',
        divagacion: '💭 Divagación',
      },
    },
    zeroRollo: {
      badge: 'Espacio Libre de Posturas y Egos',
      title: 'Cero Rollo — Sé 100% Real',
      subtitle: 'Di lo que sientes de verdad sin miedo a qué pensarán. Puedes publicar de forma anónima y con una perspectiva realista de Think it AI.',
      promptLabel: 'Suelta una verdad sin adornos',
      anonOn: 'Anónimo',
      anonOff: 'Con mi nombre',
      anonTitle: 'Cambiar si muestras tu nombre o publicas anónimo',
      placeholder: '¿Qué te pesa, te ilusiona o quieres decir sin filtros hoy?',
      publishBtn: 'Soltar',
      publishingBtn: 'Soltando...',
      empty: 'Aún no hay publicaciones aquí. ¡Rompe el hielo!',
    },
    inbox: {
      guestTitle: 'Mensajes Privados (Inbox)',
      guestDesc: 'Inicia sesión para conversar en privado y compartir pensamientos con otros Thinkers.',
      guestBtn: 'Entrar para chatear',
      title: 'Mensajes',
      noThinkers: 'Aún no hay otros Thinkers para chatear.',
      emptyChat: 'Envía el primer pensamiento privado a',
      placeholderPrefix: 'Escribe un mensaje a',
      selectHint: 'Selecciona una conversación para chatear.',
      back: 'Volver',
    },
    drawer: {
      menuLabel: 'Menú',
      guestName: 'Modo invitado',
      guestSub: 'Inicia sesión para guardar tus ideas',
      inviteBtn: 'Invitar amigos a Think it',
      language: 'Idioma',
      theme: 'Apariencia',
      installApp: 'Instalar app en tu dispositivo',
      close: 'Cerrar menú',
    },
    thinkersSection: {
      title: 'Mis Thinkers & Mentes Aliadas',
      subtitle: 'Personas cuyos pensamientos nutren tu feed o han cruzado ideas contigo',
      inviteBtn: 'Invitar Thinker',
      following: 'Siguiendo',
      follow: 'Seguir',
      clearPrefix: 'Limpiar:',
    },
  },
  en: {
    nav: {
      feed: 'Explore Feed',
      cruceIa: 'AI Crosses',
      ceroRollo: 'Zero Fluff Space',
      daily: 'Daily Think (Journal)',
      thinkers: 'My Thinkers',
      inbox: 'Messages',
      profile: 'My Profile',
    },
    mobileNav: {
      feed: 'Feed',
      crosses: 'Crosses',
      zeroFluff: 'Zero Fluff',
      daily: 'Journal',
      profile: 'Profile',
    },
    sidebar: {
      compose: 'Drop a Thought',
      login: 'Sign in / Register',
      logout: 'Log out',
      lightMode: 'Switch to light mode',
      darkMode: 'Switch to dark mode',
      tour: 'Think it Tour',
      tourTitle: 'Take the quick Think it tour',
      langTitle: 'Switch language (ES / EN)',
    },
    header: {
      invite: '+ Invite',
      login: 'Sign in',
      messages: 'Messages',
      refresh: 'Refresh thoughts',
    },
    feed: {
      forYou: 'For You',
      following: 'Following',
      clearSearch: 'Clear',
      emptyFollowingTitle: 'Your Following feed is empty',
      emptySearchTitle: 'No thoughts found here',
      emptyFollowingLogged: 'Follow other thinkers from "For You" or the right sidebar to see only their ideas here.',
      emptyFollowingGuest: 'Sign in and follow other thinkers to see their stream here.',
      emptyDefault: 'Be the first to drop an idea and transform it with Think it.',
      exploreForYou: 'Explore For You',
      searchEmptyPrefix: 'No matches for',
      searchEmptySuffix: 'Try another keyword.',
    },
    emoji: {
      title: 'Insert emoji',
      groups: {
        expr: 'Expression',
        mind: 'Ideas',
        react: 'Reaction',
      },
    },
    tour: {
      closeAria: 'Close tour',
      skip: 'Skip tour',
      back: 'Back',
      next: 'Next',
      finish: 'Start thinking!',
      stepAria: 'Go to step',
      steps: [
        {
          badge: 'Step 1 of 4 · Your Mental Space',
          title: 'Think it, speak it, or drop it',
          description:
            'Think it is not about faking perfection: jot down a doubt, record a quick voice note, or upload a photo or screenshot with text (Think it will extract it for you) and choose public or private.',
          highlight: 'Use "For You" to discover every public idea, or "Following" to read only the thinkers you follow.',
        },
        {
          badge: 'Step 2 of 4 · Dialectical Cross',
          title: 'Cross it with Think it AI',
          description:
            'Before publishing, cross your idea with philosophers, another Thinker, or let Think it AI pick a lens: Perspective Spark, Critical Contrast (devil’s advocate), Micro-Steps, Quote, or Open Question.',
          highlight: 'Your original thought and Think it AI’s response are published together to spark real dialogue.',
        },
        {
          badge: 'Step 3 of 4 · Journal & Zero Fluff',
          title: 'Daily Think & Zero Fluff',
          description:
            'Daily Think is your private notebook to unload your mind without social pressure. In Zero Fluff you share raw, concise thoughts with zero noise.',
          highlight: 'Connect with other Thinkers through Neurons (comments) or private Inbox messages.',
        },
        {
          badge: 'Step 4 of 4 · Open & Honest',
          title: 'Open, free, and transparent',
          description:
            'Think it runs 100% free, with zero ads and zero data selling, powered by free-tier infrastructure while we grow sponsors. If the server was asleep, the first request may take ~25s to wake up (then responds in ~1–2s).',
          highlight: 'Thank you for being among our earliest Thinkers and helping this space grow!',
        },
      ],
    },
    daily: {
      badge: '100% Private Space',
      title: 'Daily Think — Your Daily Unload',
      subtitle:
        'A safe space to clear your mind with zero filters or poses. Track your mental battery, export your notes, or share privately when you want.',
      guestTitle: 'Your private journal awaits',
      guestDesc:
        'Sign in or create a free account to save your daily reflections privately on your profile.',
      guestBtn: 'Enter my Daily Think',
      cardTitle: 'How are you closing your mind today?',
      moodLabel: 'How would you describe your overall mood?',
      energyLabel: 'Mental Battery Level',
      energyLow: 'Low battery 🪫',
      energyMid: 'Balanced pace ⚡',
      energyHigh: 'Full of sparks 🔥',
      noteLabel: 'Your honest thought today:',
      notePlaceholder:
        'Today I learned I do not have to reply instantly to every message. My peace of mind comes first...',
      closingLabel: 'Closing thought or takeaway:',
      closingPlaceholder: 'Ex: What I did not finish today will have its moment tomorrow.',
      savedOk: 'Reflection saved to your Daily Think!',
      saveBtn: 'Save Daily Reflection',
      savingBtn: 'Saving...',
      privatePostsTitle: 'Private Thoughts',
      historyTitle: 'Previous Reflections',
      exportTxt: 'Export .txt',
      exportMd: 'Export .md',
      filterAll: 'All',
      searchPlaceholder: 'Search your notes...',
      noReflections: 'You have no saved reflections yet.',
      noFilterMatches: 'No notes match that filter.',
      energyWord: 'Energy',
      sendInbox: 'Send to Inbox',
      promoteBtn: 'Publish to Feed',
      promoting: 'Publishing...',
      promotedToast: 'Reflection published to the For You feed.',
      closingWord: 'Takeaway',
      modalTitle: 'Send private note to Inbox of:',
      sent: 'Sent',
      sending: 'Sending...',
      send: 'Send',
      sentToast: 'Note sent to Inbox of',
      sendErr: 'Could not send note to Inbox.',
      addClosing: 'Add takeaway line',
      hideClosing: 'Hide takeaway line',
      moods: {
        'muy-bien': '🔥 Energized',
        tranquilo: '🧘 Peaceful',
        pensativo: '🤔 Reflective',
        agotado: '😴 Low Battery',
        inspirado: '💡 Sparked Up',
      },
    },
    composer: {
      placeholder: "What's on your mind today? (An idea, doubt, or spark...)",
      publicLabel: 'Public',
      privateLabel: 'Private',
      publicTitle: 'Visible to the community',
      privateTitle: 'Only visible to you in Daily Think',
      moodTitle: 'Choose thought tone',
      audioIdle: 'Voice',
      audioRec: 'Stop',
      audioBusy: 'Reading...',
      audioTitle: 'Record a voice thought',
      imgIdle: 'Image',
      imgBusy: 'Uploading...',
      imgTitle: 'Upload a photo or screenshot with text',
      imgUploadOnly: 'Upload image',
      imgUploadOcr: 'Upload & extract text',
      imgOcrBtn: 'Extract text from image',
      imgOcrBusy: 'Extracting...',
      imgRemoveTitle: 'Remove image',
      aiToggle: 'Think it AI',
      aiToggleTitle: 'Cross idea & transform with Think it AI',
      crossWith: 'Cross with',
      crossAuto: '✨ Smart match',
      crossDataset: '📖 Think it Bank',
      crossThinker: '👥 Fellow Thinker',
      crossAutoDesc: 'Think it AI will pick the best matching idea from the bank to enrich your thought.',
      otherIdea: 'Another idea',
      noThinkers: 'No other thinkers registered yet.',
      aiLens: 'AI Lens',
      formats: {
        insight: '⚡ Perspective Spark',
        contrast: '⚖️ Critical Contrast',
        action: '🛡️ Micro-Steps',
        quote: '🎨 Synthesis Quote',
        question: '❓ Open Question',
      },
      aiBtn: 'Transform with Think it AI',
      aiReBtn: 'Re-transform with Think it AI',
      aiTooltip: 'Think it is 100% free with zero ads. If the server was resting, the first reply may take ~25s and then responds instantly.',
      aiThinking: 'Thinking with Think it AI',
      aiPatience: 'Running on free open infrastructure — thank you for your patience.',
      stopBtn: 'Stop',
      aiResultTitle: 'Think it AI Result',
      aiEditableHint: 'Editable',
      chars: 'chars',
      publishBtn: 'Drop it',
      publishingBtn: 'Dropping...',
      errWriteFirst: 'Write a thought first to cross it with Think it AI.',
      errWriteBefore: 'Write something before dropping your thought.',
      errAudioClear: 'Could not detect clear speech in the audio.',
      errAudioTrans: 'Error transcribing audio.',
      errMicDenied: 'Microphone permission denied or unavailable.',
      errImgUpload: 'Could not upload image.',
      errOcrNone: 'No readable text detected in this image.',
      errOcrFail: 'Error extracting text from image.',
      errAiCancelled: 'Transformation cancelled.',
      errAiConnect: 'Error connecting to Think it AI.',
      errPublish: 'Could not publish thought.',
      moods: {
        eureka: '💡 Eureka',
        duda: '🤔 Doubt',
        crecimiento: '🌱 Growth',
        calma: '🧘 Calm',
        chispa: '🔥 Spark',
        divagacion: '💭 Wandering',
      },
    },
    zeroRollo: {
      badge: 'Zero Ego & Zero Masks Space',
      title: 'Zero Fluff — Keep it 100% Real',
      subtitle: 'Say what you truly feel without worrying about appearances. Post anonymously with a grounded perspective from Think it AI.',
      promptLabel: 'Speak plainly with zero noise',
      anonOn: 'Anonymous',
      anonOff: 'Show my name',
      anonTitle: 'Switch between anonymous or showing your name',
      placeholder: 'What is weighing on you, exciting you, or needs saying without filters?',
      publishBtn: 'Drop it',
      publishingBtn: 'Dropping...',
      empty: 'No posts here yet. Break the ice!',
    },
    inbox: {
      guestTitle: 'Private Messages (Inbox)',
      guestDesc: 'Sign in to chat privately and share thoughts with other Thinkers.',
      guestBtn: 'Sign in to chat',
      title: 'Messages',
      noThinkers: 'No other Thinkers available to chat yet.',
      emptyChat: 'Send the first private thought to',
      placeholderPrefix: 'Message',
      selectHint: 'Select a conversation to chat.',
      back: 'Back',
    },
    drawer: {
      menuLabel: 'Menu',
      guestName: 'Guest mode',
      guestSub: 'Sign in to save your thoughts',
      inviteBtn: 'Invite friends to Think it',
      language: 'Language',
      theme: 'Appearance',
      installApp: 'Install app on your device',
      close: 'Close menu',
    },
    thinkersSection: {
      title: 'My Thinkers & Allied Minds',
      subtitle: 'People whose thoughts nourish your feed or have crossed ideas with you',
      inviteBtn: 'Invite Thinker',
      following: 'Following',
      follow: 'Follow',
      clearPrefix: 'Clear:',
    },
  },
} as const;

export type Translations = (typeof TRANSLATIONS)['es'];

interface I18nContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  t: Translations;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('thinkit_lang');
      if (saved === 'es' || saved === 'en') return saved;
      return navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'es';
    } catch {
      return 'es';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('thinkit_lang', lang);
      document.documentElement.lang = lang;
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const setLang = (next: Lang) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'es' ? 'en' : 'es'));

  return (
    <I18nContext.Provider value={{ lang, setLang, toggleLang, t: TRANSLATIONS[lang] as Translations }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = () => {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      lang: 'es' as Lang,
      setLang: () => {},
      toggleLang: () => {},
      t: TRANSLATIONS.es,
    };
  }
  return ctx;
};
