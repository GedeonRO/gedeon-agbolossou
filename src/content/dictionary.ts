import type { Locale } from "@/lib/i18n";

const fr = {
  meta: {
    role: "Développeur Full-Stack Web & Mobile",
    description:
      "Gédéon Agbolossou, développeur full-stack web et mobile. Je conçois et je livre des produits complets : APIs, applications web Next.js, apps React Native et fonctionnalités IA.",
  },
  nav: {
    work: "Projets",
    expertise: "Expertise",
    stack: "Stack",
    contact: "Me contacter",
    home: "Accueil",
    switchTo: "Switch to English",
  },
  hero: {
    status: "Disponible pour de nouveaux projets",
    titleBefore: "Je construis des produits qui",
    titleAccent: "vivent.",
    intro:
      "Développeur full-stack web & mobile. Des APIs aux apps React Native, je conçois et je livre des produits complets : paiements, back-offices, temps réel et IA.",
    primary: "Voir mes projets",
    secondary: "Me contacter",
    scroll: "Défiler",
  },
  terminal: {
    title: "~/gedeon — zsh",
    lines: [
      { cmd: "whoami", out: ["Gédéon Agbolossou · full-stack web & mobile"] },
      { cmd: "cat focus.txt", out: ["produits SaaS · paiements · apps mobiles · IA"] },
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
    ],
  },
  stack: {
    eyebrow: "Stack",
    title: "Mes outils du quotidien",
    groups: [
      { label: "Langages", items: ["TypeScript", "JavaScript", "Python", "SQL"] },
      { label: "Front", items: ["React", "Next.js", "Tailwind CSS", "Zustand", "TanStack Query", "Motion"] },
      { label: "Mobile & desktop", items: ["React Native", "iOS", "Android", "Electron"] },
      { label: "Back", items: ["AdonisJS", "Fastify", "Express", "Prisma", "PostgreSQL", "SQLite", "Supabase"] },
      { label: "IA", items: ["Groq", "Gemini", "Whisper", "TTS", "FFmpeg"] },
      { label: "Paiements & infra", items: ["Stripe", "PayGate Global", "Resend", "Vercel", "Docker", "Cloudinary"] },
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
      "Gédéon Agbolossou, full-stack web and mobile developer. I design and ship complete products: APIs, Next.js web apps, React Native apps and AI features.",
  },
  nav: {
    work: "Work",
    expertise: "Expertise",
    stack: "Stack",
    contact: "Get in touch",
    home: "Home",
    switchTo: "Passer en français",
  },
  hero: {
    status: "Available for new projects",
    titleBefore: "I build products that",
    titleAccent: "come alive.",
    intro:
      "Full-stack web & mobile developer. From APIs to React Native apps, I design and ship complete products: payments, back offices, real time and AI.",
    primary: "See my work",
    secondary: "Get in touch",
    scroll: "Scroll",
  },
  terminal: {
    title: "~/gedeon — zsh",
    lines: [
      { cmd: "whoami", out: ["Gédéon Agbolossou · full-stack web & mobile"] },
      { cmd: "cat focus.txt", out: ["SaaS products · payments · mobile apps · AI"] },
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
    ],
  },
  stack: {
    eyebrow: "Stack",
    title: "My everyday tools",
    groups: [
      { label: "Languages", items: ["TypeScript", "JavaScript", "Python", "SQL"] },
      { label: "Front end", items: ["React", "Next.js", "Tailwind CSS", "Zustand", "TanStack Query", "Motion"] },
      { label: "Mobile & desktop", items: ["React Native", "iOS", "Android", "Electron"] },
      { label: "Back end", items: ["AdonisJS", "Fastify", "Express", "Prisma", "PostgreSQL", "SQLite", "Supabase"] },
      { label: "AI", items: ["Groq", "Gemini", "Whisper", "TTS", "FFmpeg"] },
      { label: "Payments & infra", items: ["Stripe", "PayGate Global", "Resend", "Vercel", "Docker", "Cloudinary"] },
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
    top: "Back to top",
  },
  notFound: {
    title: "Page not found",
    body: "This page doesn't exist, or no longer does.",
    back: "Back to home",
  },
};

export const dictionary: Record<Locale, Dictionary> = { fr, en };
