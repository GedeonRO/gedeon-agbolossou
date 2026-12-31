import type { Locale } from "@/lib/i18n";

const fr = {
  meta: {
    role: "Développeur Full-Stack Web & Mobile",
    description:
      "Gédéon Agbolossou, développeur full-stack web et mobile à Lomé (Togo). Caisse mobile, billetterie, SaaS et e-commerce : des produits complets, de l'API à l'app, avec les paiements par carte et mobile money.",
  },
  nav: {
    work: "Projets",
    about: "À propos",
    expertise: "Expertise",
    stack: "Stack",
    contact: "Me contacter",
    home: "Accueil",
    switchTo: "Switch to English",
  },
  hero: {
    status: "Disponible pour de nouveaux projets",
    titleBefore: "Je construis des produits qui",
    titleAccent: "encaissent.",
    intro:
      "Développeur full-stack web & mobile à Lomé. Caisse mobile, billetterie, SaaS pour créateurs, e-commerce : je livre des produits complets, de l'API à l'app, avec les paiements par carte et mobile money qui vont avec.",
    primary: "Voir mes projets",
    secondary: "Me contacter",
    scroll: "Défiler",
  },
  terminal: {
    title: "~/gedeon — zsh",
    lines: [
      { cmd: "whoami", out: ["Gédéon Agbolossou · full-stack · Lomé, TG"] },
      { cmd: "cat focus.txt", out: ["paiements · mobile money · apps mobiles · SaaS"] },
      { cmd: "ls projets/", out: ["boble/  kory/  blacklines/  we-outside/  cadence/  visuel-mesa/  cine-agent/"] },
    ],
  },
  stats: [
    { value: "3 500+", label: "contributions depuis 2025" },
    { value: "4", label: "apps React Native" },
    { value: "9", label: "applications web" },
    { value: "3", label: "SDK TypeScript" },
  ],
  work: {
    eyebrow: "Projets sélectionnés",
    title: "Ce que j'ai construit",
    intro:
      "Des produits en équipe, des projets clients et des outils pensés de A à Z. Chaque carte mène à l'étude de cas.",
    viewCase: "Voir l'étude de cas",
    role: "Rôle",
    year: "Année",
    status: "Statut",
    stack: "Stack",
  },
  caseStudy: {
    back: "Tous les projets",
    context: "Le contexte",
    built: "Ce que j'ai construit",
    highlights: "Points techniques",
    gallery: "Aperçus",
    app: "L'app",
    site: "Le site",
    visit: "Voir le site",
    next: "Projet suivant",
  },
  about: {
    eyebrow: "À propos",
    title: "Basé à Lomé, je livre des produits de bout en bout.",
    bio: [
      "Je suis Gédéon, développeur full-stack à Lomé, au Togo. Ingénieur informatique de formation, je construis depuis 2022 des produits web et mobiles de A à Z : APIs en TypeScript, applications Next.js, apps React Native, back-offices et mise en production.",
      "Mon terrain préféré, ce sont les produits où l'argent circule : caisse mobile, billetterie, paiements de créateurs, e-commerce. Mobile money, carte ou espèces, réseau qui coupe, reçus sur WhatsApp : je connais les contraintes des marchés d'Afrique de l'Ouest parce que j'y vis et que j'y construis.",
      "Au quotidien, j'utilise les agents de code IA pour explorer et refactorer plus vite. Les choix d'architecture et la relecture, je les garde pour moi.",
    ],
    facts: [
      { label: "Basé à", value: "Lomé, Togo · UTC+0" },
      { label: "Formation", value: "Ingénieur informatique" },
      { label: "Expérience", value: "Depuis 2022" },
    ],
    timelineTitle: "Parcours",
    timeline: [
      {
        period: "2025 → aujourd'hui",
        title: "Développeur full-stack & mobile",
        place: "Équipe Boble",
        body: "Boble, Kory et We Outside : tableau de bord et finances, apps React Native, APIs AdonisJS et back-offices Next.js.",
      },
      {
        period: "Mai 2024 → aujourd'hui",
        title: "Développeur full-stack freelance",
        place: "Indépendant",
        body: "Plateformes SaaS en React/Next.js et Node.js, intégrations de paiement et d'authentification, scraping avec Playwright, extension Chrome, mise en production sur AWS, GCP, Vercel et Railway.",
      },
      {
        period: "Nov. 2023 → avr. 2024",
        title: "Développeur web",
        place: "PennyGroupe SARL",
        body: "Applications web et APIs REST, participation à la gestion et au suivi des projets.",
      },
      {
        period: "Nov. 2022 → août 2023",
        title: "Développeur web freelance",
        place: "Indépendant",
        body: "Applications web pour des clients et des partenaires.",
      },
      {
        period: "2019 → 2022",
        title: "Ingénieur informatique",
        place: "Institut Africain d'Informatique",
        body: "Spécialisation génie logiciel et systèmes d'information.",
      },
    ],
    cv: "Télécharger mon CV",
    cvOther: "Resume in English",
  },
  expertise: {
    eyebrow: "Expertise",
    title: "Du schéma de base de données au pixel près.",
    intro:
      "Je travaille sur toute la chaîne d'un produit. Je peux reprendre une API, livrer l'app mobile qui la consomme et le back-office qui la pilote, avec le même soin du détail.",
    items: [
      {
        title: "Web",
        body: "Applications Next.js rapides et soignées : tableaux de bord, back-offices, tunnels de paiement et sites vitrines.",
      },
      {
        title: "Mobile",
        body: "Apps React Native en bare workflow, iOS d'abord, avec une interface native et les mêmes SDK que le web.",
      },
      {
        title: "Backend & APIs",
        body: "APIs TypeScript sur AdonisJS et Fastify, PostgreSQL, Prisma, et des SDK typés pour que chaque client parle à l'API sans friction.",
      },
      {
        title: "Paiements",
        body: "Stripe pour les créateurs, mobile money avec PayGate Global, factures PDF et e-mails transactionnels.",
      },
      {
        title: "IA appliquée",
        body: "LLM en streaming, voix (transcription et synthèse) et pipelines d'agents, toujours au service d'un usage concret.",
      },
      {
        title: "Automatisation",
        body: "Pipelines de scraping avec Playwright et extensions Chrome reliées à une plateforme web, pour faire travailler les données à ta place.",
      },
    ],
  },
  stack: {
    eyebrow: "Stack",
    title: "Mes outils du quotidien",
    groups: [
      { label: "Langages", items: ["TypeScript", "JavaScript", "Python", "PHP", "SQL"] },
      { label: "Front", items: ["React", "Next.js", "Vue.js", "Tailwind CSS", "Zustand", "TanStack Query", "Motion"] },
      { label: "Mobile & desktop", items: ["React Native", "iOS", "Android", "Electron"] },
      { label: "Back", items: ["AdonisJS", "Fastify", "Express", "Laravel", "Prisma", "PostgreSQL", "MongoDB", "SQLite", "Firebase", "Supabase"] },
      { label: "IA & automatisation", items: ["Claude Code", "Groq", "Gemini", "Whisper", "FFmpeg", "Playwright", "Extensions Chrome"] },
      { label: "Paiements & infra", items: ["Stripe", "PayGate Global", "Resend", "Vercel", "AWS", "GCP", "Railway", "Docker", "Cloudinary"] },
    ],
  },
  contact: {
    eyebrow: "Contact",
    titleBefore: "Construisons quelque chose",
    titleAccent: "ensemble.",
    body: "Un produit à lancer, une app à reprendre ou un poste à pourvoir ? Écris-moi, je réponds rapidement.",
    copy: "Copier l'adresse",
    copied: "Adresse copiée",
  },
  footer: {
    built: "Conçu et développé par",
    rights: "Tous droits réservés.",
    audience: "Mesure d'audience sans cookies.",
    top: "Retour en haut",
  },
  notFound: {
    title: "Page introuvable",
    body: "Cette page n'existe pas, ou plus.",
    back: "Retour à l'accueil",
  },
};

export type Dictionary = typeof fr;

const en: Dictionary = {
  meta: {
    role: "Full-Stack Web & Mobile Developer",
    description:
      "Gédéon Agbolossou, full-stack web and mobile developer in Lomé, Togo. Mobile point of sale, ticketing, SaaS and e-commerce: complete products, from API to app, with card and mobile money payments.",
  },
  nav: {
    work: "Work",
    about: "About",
    expertise: "Expertise",
    stack: "Stack",
    contact: "Get in touch",
    home: "Home",
    switchTo: "Passer en français",
  },
  hero: {
    status: "Available for new projects",
    titleBefore: "I build products that",
    titleAccent: "move money.",
    intro:
      "Full-stack web & mobile developer in Lomé, Togo. Mobile point of sale, ticketing, creator SaaS, e-commerce: I ship complete products, from API to app, with the card and mobile money payments that come with them.",
    primary: "See my work",
    secondary: "Get in touch",
    scroll: "Scroll",
  },
  terminal: {
    title: "~/gedeon — zsh",
    lines: [
      { cmd: "whoami", out: ["Gédéon Agbolossou · full-stack · Lomé, TG"] },
      { cmd: "cat focus.txt", out: ["payments · mobile money · mobile apps · SaaS"] },
      { cmd: "ls projects/", out: ["boble/  kory/  blacklines/  we-outside/  cadence/  visuel-mesa/  cine-agent/"] },
    ],
  },
  stats: [
    { value: "3,500+", label: "contributions since 2025" },
    { value: "4", label: "React Native apps" },
    { value: "9", label: "web applications" },
    { value: "3", label: "TypeScript SDKs" },
  ],
  work: {
    eyebrow: "Selected work",
    title: "What I've built",
    intro:
      "Team products, client projects and tools designed end to end. Each card opens the case study.",
    viewCase: "Read the case study",
    role: "Role",
    year: "Year",
    status: "Status",
    stack: "Stack",
  },
  caseStudy: {
    back: "All projects",
    context: "Context",
    built: "What I built",
    highlights: "Technical highlights",
    gallery: "Screens",
    app: "The app",
    site: "The website",
    visit: "Visit the site",
    next: "Next project",
  },
  about: {
    eyebrow: "About",
    title: "Based in Lomé, I ship products end to end.",
    bio: [
      "I'm Gédéon, a full-stack developer in Lomé, Togo. A software engineer by training, I've been building web and mobile products from start to finish since 2022: TypeScript APIs, Next.js apps, React Native apps, back offices and production deployments.",
      "My favourite ground is products where money moves: mobile point of sale, ticketing, creator payments, e-commerce. Mobile money, card or cash, flaky networks, receipts over WhatsApp: I know the constraints of West African markets because I live and build here.",
      "Day to day, I use AI coding agents to explore and refactor faster. Architecture decisions and code review stay with me.",
    ],
    facts: [
      { label: "Based in", value: "Lomé, Togo · UTC+0" },
      { label: "Education", value: "Software engineer" },
      { label: "Experience", value: "Since 2022" },
    ],
    timelineTitle: "Path",
    timeline: [
      {
        period: "2025 → today",
        title: "Full-stack & mobile developer",
        place: "Boble team",
        body: "Boble, Kory and We Outside: dashboard and finances, React Native apps, AdonisJS APIs and Next.js back offices.",
      },
      {
        period: "May 2024 → today",
        title: "Freelance full-stack developer",
        place: "Independent",
        body: "SaaS platforms in React/Next.js and Node.js, payment and authentication integrations, Playwright scraping, a Chrome extension, production deployments on AWS, GCP, Vercel and Railway.",
      },
      {
        period: "Nov 2023 → Apr 2024",
        title: "Web developer",
        place: "PennyGroupe SARL",
        body: "Web applications and REST APIs, plus project management and tracking.",
      },
      {
        period: "Nov 2022 → Aug 2023",
        title: "Freelance web developer",
        place: "Independent",
        body: "Web applications for clients and partners.",
      },
      {
        period: "2019 → 2022",
        title: "Software engineering degree",
        place: "Institut Africain d'Informatique",
        body: "Software engineering and information systems.",
      },
    ],
    cv: "Download my resume",
    cvOther: "CV en français",
  },
  expertise: {
    eyebrow: "Expertise",
    title: "From database schema to the last pixel.",
    intro:
      "I work across the whole product. I can pick up an API, ship the mobile app that uses it and the back office that runs it, with the same attention to detail.",
    items: [
      {
        title: "Web",
        body: "Fast, polished Next.js apps: dashboards, back offices, checkout flows and marketing sites.",
      },
      {
        title: "Mobile",
        body: "Bare-workflow React Native apps, iOS first, with native-feeling UI and the same SDKs as the web.",
      },
      {
        title: "Backend & APIs",
        body: "TypeScript APIs on AdonisJS and Fastify, PostgreSQL and Prisma, plus typed SDKs so every client talks to the API without friction.",
      },
      {
        title: "Payments",
        body: "Stripe for creators, mobile money with PayGate Global, PDF invoices and transactional email.",
      },
      {
        title: "Applied AI",
        body: "Streaming LLMs, voice (speech-to-text and synthesis) and agent pipelines, always in service of a real use case.",
      },
      {
        title: "Automation",
        body: "Playwright scraping pipelines and Chrome extensions wired to a web platform, so data does the work for you.",
      },
    ],
  },
  stack: {
    eyebrow: "Stack",
    title: "My everyday tools",
    groups: [
      { label: "Languages", items: ["TypeScript", "JavaScript", "Python", "PHP", "SQL"] },
      { label: "Front end", items: ["React", "Next.js", "Vue.js", "Tailwind CSS", "Zustand", "TanStack Query", "Motion"] },
      { label: "Mobile & desktop", items: ["React Native", "iOS", "Android", "Electron"] },
      { label: "Back end", items: ["AdonisJS", "Fastify", "Express", "Laravel", "Prisma", "PostgreSQL", "MongoDB", "SQLite", "Firebase", "Supabase"] },
      { label: "AI & automation", items: ["Claude Code", "Groq", "Gemini", "Whisper", "FFmpeg", "Playwright", "Chrome extensions"] },
      { label: "Payments & infra", items: ["Stripe", "PayGate Global", "Resend", "Vercel", "AWS", "GCP", "Railway", "Docker", "Cloudinary"] },
    ],
  },
  contact: {
    eyebrow: "Contact",
    titleBefore: "Let's build something",
    titleAccent: "together.",
    body: "A product to launch, an app to take over or a role to fill? Drop me a line, I reply quickly.",
    copy: "Copy address",
    copied: "Address copied",
  },
  footer: {
    built: "Designed and built by",
    rights: "All rights reserved.",
    audience: "Audience measurement, no cookies.",
    top: "Back to top",
  },
  notFound: {
    title: "Page not found",
    body: "This page doesn't exist, or no longer does.",
    back: "Back to home",
  },
};

export const dictionary: Record<Locale, Dictionary> = { fr, en };
