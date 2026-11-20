import type { Localized } from "@/lib/i18n";

export type Shot = { src: string; width: number; height: number; alt: Localized };

export type Project = {
  slug: string;
  name: string;
  year: Localized;
  // Two colors that tint the card glow and the case study.
  accent: [string, string];
  kind: Localized;
  tagline: Localized;
  summary: Localized;
  role: Localized;
  status: Localized;
  stack: string[];
  metrics: { value: string; label: Localized }[];
  context: Localized;
  built: Localized<string[]>;
  highlights: Localized<{ title: string; body: string }[]>;
  links?: { label: string; href: string }[];
  // Real captures. `display` picks what the card and the case-study hero show:
  // the framed screen (recording or cover) or the phone screens.
  media: {
    display: "screen" | "phones";
    frame: { kind: "browser" | "window"; label: string };
    video?: { src: string; poster: string; width: number; height: number; alt: Localized };
    cover?: Shot;
    phones?: Shot[];
    gallery?: Shot[];
  };
};

const site = (src: string, alt: Localized, width = 2400, height = 1500): Shot => ({ src, width, height, alt });

export const projects: Project[] = [
  {
    slug: "boble",
    name: "Boble",
    year: { fr: "Depuis 2025", en: "Since 2025" },
    accent: ["#2ea6ff", "#7b6bff"],
    kind: { fr: "SaaS créateurs · Paiements · Communauté", en: "Creator SaaS · Payments · Community" },
    tagline: {
      fr: "La plateforme pour vendre des produits, des cours vidéo et des communautés privées en ligne, sur le web et sur mobile.",
      en: "The platform to sell products, video courses and private communities online, on the web and on mobile.",
    },
    summary: {
      fr: "Les créateurs vendent depuis un tableau de bord, encaissent dans leur devise et gardent leurs clients dans une communauté privée. Je suis le principal contributeur du tableau de bord web.",
      en: "Creators sell from a dashboard, get paid in their currency and keep customers in a private community. I am the main contributor to the web dashboard.",
    },
    role: { fr: "Développeur full-stack & mobile, équipe Boble", en: "Full-stack & mobile developer, Boble team" },
    status: { fr: "En ligne", en: "Live" },
    stack: ["Next.js", "TypeScript", "React Native", "AdonisJS", "PostgreSQL", "Stripe", "Zustand", "TanStack Query", "Mux"],
    metrics: [
      { value: "2 200+", label: { fr: "commits sur Boble", en: "commits on Boble" } },
      { value: "4", label: { fr: "apps web", en: "web apps" } },
      { value: "2", label: { fr: "apps mobiles", en: "mobile apps" } },
      { value: "1", label: { fr: "SDK partagé", en: "shared SDK" } },
    ],
    context: {
      fr: "Boble permet aux créateurs et aux entreprises de vendre des produits numériques, des cours vidéo et l'accès à des communautés privées. Le client achète une fois, puis retrouve ses achats, ses cours et sa communauté sur le web ou dans l'app, sur iOS et Android. Le créateur pilote tout depuis un tableau de bord : produits, paiements, finances et clients.",
      en: "Boble lets creators and businesses sell digital products, video courses and access to private communities. Customers buy once, then find their purchases, courses and community on the web or in the app, on iOS and Android. Creators run everything from a dashboard: products, payments, finances and customers.",
    },
    built: {
      fr: [
        "Principal contributeur du tableau de bord créateur en Next.js (plus de 900 commits) : produits, paiements, finances et réglages.",
        "Le module Finances : portefeuilles par devise, retraits mobile money par opérateur, code OTP avant chaque retrait, vérification d'identité et d'entreprise intégrée.",
        "Le checkout de l'espace client : choix du pays, puis paiement par carte ou par mobile money avec l'opérateur local.",
        "Le SDK TypeScript de Boble, partagé par toutes les apps web et mobiles, et le parcours d'inscription des créateurs.",
        "Des contributions aux deux apps mobiles React Native : Boble pour les membres et Boble Creator pour les créateurs.",
      ],
      en: [
        "Main contributor to the Next.js creator dashboard (over 900 commits): products, payments, finances and settings.",
        "The Finances module: wallets per currency, mobile money payouts per operator, an OTP code before every payout, built-in identity and business verification.",
        "The customer checkout: pick a country, then pay by card or by mobile money with the local operator.",
        "Boble's TypeScript SDK, shared by every web and mobile app, and the creator sign-up flow.",
        "Contributions to the two React Native apps: Boble for members and Boble Creator for creators.",
      ],
    },
    highlights: {
      fr: [
        {
          title: "Un paiement adapté à chaque pays",
          body: "Le checkout part du pays de l'acheteur pour proposer le bon moyen de paiement : carte, ou mobile money avec l'opérateur local.",
        },
        {
          title: "Des retraits protégés",
          body: "Chaque retrait passe par un code OTP, et les numéros mobile money sont enregistrés opérateur par opérateur.",
        },
        {
          title: "Un SDK partagé",
          body: "Le SDK TypeScript n'a aucune dépendance à React Native et n'impose pas de stockage du jeton : le web et le mobile partagent les mêmes appels typés.",
        },
      ],
      en: [
        {
          title: "Payment that fits each country",
          body: "Checkout starts from the buyer's country to offer the right method: card, or mobile money with the local operator.",
        },
        {
          title: "Protected payouts",
          body: "Every payout goes through an OTP code, and mobile money numbers are registered operator by operator.",
        },
        {
          title: "A shared SDK",
          body: "The TypeScript SDK has no React Native dependency and imposes no token storage: web and mobile share the same typed calls.",
        },
      ],
    },
    links: [{ label: "boble.io", href: "https://boble.io/" }],
    media: {
      display: "screen",
      frame: { kind: "browser", label: "boble.io" },
      video: {
        src: "/projects/boble/scroll.mp4",
        poster: "/projects/boble/scroll.jpg",
        width: 1440,
        height: 900,
        alt: { fr: "Défilement du site boble.io et de ses écrans produit.", en: "Scrolling through boble.io and its product screens." },
      },
      gallery: [
        site("/projects/boble/finances.jpg", { fr: "Finances : un portefeuille par devise et ses retraits.", en: "Finances: one wallet per currency and its payouts." }, 2144, 1466),
        site("/projects/boble/products.jpg", { fr: "Un produit et ses transactions dans le tableau de bord.", en: "A product and its transactions in the dashboard." }, 2144, 1472),
        site("/projects/boble/checkout.jpg", { fr: "Le checkout d'un produit.", en: "A product checkout." }, 2144, 1524),
        site("/projects/boble/community.jpg", { fr: "La communauté privée : fil, canaux et calendrier.", en: "The private community: feed, channels and calendar." }, 2144, 1514),
      ],
    },
  },
  {
    slug: "kory",
    name: "Kory",
    year: { fr: "2026", en: "2026" },
    accent: ["#e0a100", "#ff7a3d"],
    kind: { fr: "Caisse mobile · Fintech", en: "Mobile POS · Fintech" },
    tagline: {
      fr: "La caisse d'un commerce sur un simple téléphone : on encaisse en espèces, en mobile money ou par carte, et le reçu part sur WhatsApp.",
      en: "A shop's till on a plain phone: take cash, mobile money or card, and send the receipt over WhatsApp.",
    },
    summary: {
      fr: "Pour les restaurants, cafés et boutiques : ventes, reçus, stock, clients et fidélité au même endroit. Côté particuliers, la même app sert à payer et à suivre ses dépenses.",
      en: "For restaurants, cafés and shops: sales, receipts, stock, customers and loyalty in one place. For individuals, the same app pays and tracks spending.",
    },
    role: { fr: "Développeur mobile & full-stack, équipe Boble", en: "Mobile & full-stack developer, Boble team" },
    status: { fr: "En ligne", en: "Live" },
    stack: ["React Native", "TypeScript", "Android", "iOS", "AdonisJS", "PostgreSQL", "Next.js"],
    metrics: [
      { value: "3", label: { fr: "façons d'encaisser", en: "ways to get paid" } },
      { value: "0", label: { fr: "terminal à acheter", en: "terminals to buy" } },
      { value: "2", label: { fr: "profils : commerce et particulier", en: "profiles: shop and individual" } },
    ],
    context: {
      fr: "Dans beaucoup de restaurants, cafés et boutiques, les ventes se notent encore dans un carnet et les reçus s'écrivent à la main. Kory remplace la caisse par un téléphone : commande, encaissement, reçu, stock, clients et clôture du soir. Le client n'a pas besoin de Kory pour payer.",
      en: "In many restaurants, cafés and shops, sales still go in a notebook and receipts are handwritten. Kory replaces the till with a phone: order, payment, receipt, stock, customers and end-of-day close. Customers don't need Kory to pay.",
    },
    built: {
      fr: [
        "La sortie de l'app Android sur Google Play, version après version, avec les mises à jour proposées dans l'app et des liens de paiement qui ouvrent directement l'app.",
        "L'envoi d'argent : le choix d'un contact, rendu fluide même avec 2 500 contacts dans le répertoire, et le suivi de l'envoi en direct dans une notification.",
        "Côté API : le paiement d'un commerce par son @identifiant et le rattachement d'une vente mobile money à son payeur.",
        "Dans le back-office : la prise en charge des retraits, transferts, identités et documents par l'équipe, les alertes et les e-mails de décision.",
        "La migration du site et du back-office vers Next.js, sur le SDK Kory.",
      ],
      en: [
        "Shipping the Android app on Google Play release after release, with in-app update prompts and payment links that open the app directly.",
        "Sending money: picking a contact, kept smooth even with 2,500 contacts in the address book, and following the send live in a notification.",
        "On the API: paying a shop by its @handle and linking a mobile money sale to its payer.",
        "In the back office: staff claiming payouts, transfers, identity checks and documents, plus alerts and decision emails.",
        "Moving the website and back office to Next.js, on the Kory SDK.",
      ],
    },
    highlights: {
      fr: [
        {
          title: "Même sans réseau",
          body: "Pendant une coupure, les ventes en espèces restent sur le téléphone et partent dès que le réseau revient.",
        },
        {
          title: "Le menu en une photo",
          body: "Le commerçant photographie sa carte, Kory lit chaque ligne et son prix, puis crée les articles de la caisse.",
        },
        {
          title: "Des rôles clairs",
          body: "Les caissiers vendent et voient leur journée, sans accès aux soldes ni aux retraits. Les remboursements passent par le gérant.",
        },
      ],
      en: [
        {
          title: "Even offline",
          body: "During an outage, cash sales stay on the phone and sync as soon as the network is back.",
        },
        {
          title: "The menu in one photo",
          body: "The owner photographs the menu, Kory reads each line and its price, then creates the till items.",
        },
        {
          title: "Clear roles",
          body: "Cashiers sell and see their day, with no access to balances or payouts. Refunds go through the manager.",
        },
      ],
    },
    links: [{ label: "koryapp.com", href: "https://koryapp.com/" }],
    media: {
      display: "phones",
      frame: { kind: "browser", label: "koryapp.com" },
      video: {
        src: "/projects/kory/scroll.mp4",
        poster: "/projects/kory/scroll.jpg",
        width: 1440,
        height: 900,
        alt: { fr: "Défilement du site koryapp.com.", en: "Scrolling through koryapp.com." },
      },
      phones: [
        { src: "/projects/kory/app-merchant.jpg", width: 750, height: 1287, alt: { fr: "Accueil d'un commerce : balance disponible, encaisser, retirer.", en: "A shop's home: available balance, collect, withdraw." } },
        { src: "/projects/kory/app-mobile-money.jpg", width: 716, height: 1229, alt: { fr: "Encaissement mobile money par code QR.", en: "Collecting mobile money with a QR code." } },
        { src: "/projects/kory/app-receipt.jpg", width: 722, height: 1212, alt: { fr: "Le reçu d'une vente, émis avec Kory.", en: "A sale's receipt, issued with Kory." } },
        { src: "/projects/kory/app-menu.jpg", width: 770, height: 1216, alt: { fr: "La carte du commerce, en tuiles avec photos et prix.", en: "The shop's menu, as tiles with photos and prices." } },
        { src: "/projects/kory/app-personal.jpg", width: 540, height: 1200, alt: { fr: "Côté particulier : solde, payer, ajouter et historique.", en: "Personal side: balance, pay, top up and history." } },
      ],
      gallery: [
        site("/projects/kory/site.jpg", { fr: "L'accueil de koryapp.com.", en: "The koryapp.com home page." }),
        site("/projects/kory/site-caisse.jpg", { fr: "La caisse : commander, encaisser, envoyer le reçu, sans réseau.", en: "The till: order, collect, send the receipt, offline." }),
      ],
    },
  },
  {
    slug: "blacklines",
    name: "Blacklines",
    year: { fr: "2026", en: "2026" },
    accent: ["#ff6a3d", "#ffc24b"],
    kind: { fr: "E-commerce · Multi-marques", en: "E-commerce · Multi-brand" },
    tagline: {
      fr: "La boutique en ligne de cinq marques togolaises : un site, un back-office et une API, conçus de bout en bout.",
      en: "The online store for five Togolese brands: a storefront, a back office and an API, designed end to end.",
    },
    summary: {
      fr: "Boutique Next.js, panel d'administration React et API Fastify pour Capsule Textile, Spicysoul, Rihan Wa Harir, Artmoi'R et Spicy Kids, avec paiement en ligne ou à la livraison.",
      en: "Next.js storefront, React admin panel and Fastify API for Capsule Textile, Spicysoul, Rihan Wa Harir, Artmoi'R and Spicy Kids, with online or cash-on-delivery payment.",
    },
    role: { fr: "Conception et développement full-stack", en: "Full-stack design and development" },
    status: { fr: "En ligne", en: "Live" },
    stack: ["Next.js", "React", "Vite", "Tailwind CSS", "Fastify", "Prisma", "PostgreSQL", "PayGate Global", "Cloudinary", "Resend"],
    metrics: [
      { value: "5", label: { fr: "marques", en: "brands" } },
      { value: "3", label: { fr: "applications", en: "applications" } },
      { value: "21", label: { fr: "modèles de données", en: "data models" } },
    ],
    context: {
      fr: "Blacklines porte cinq marques togolaises (textile, mode, encens, céramique, enfants), chacune avec son identité. Il fallait une seule boutique pour toutes les vendre, avec livraison à Lomé et à l'international, paiement en ligne ou à la livraison, sans diluer les marques.",
      en: "Blacklines carries five Togolese brands (textiles, fashion, incense, ceramics, kids), each with its own identity. They needed a single store to sell them all, with delivery in Lomé and abroad, online or cash-on-delivery payment, without blurring the brands.",
    },
    built: {
      fr: [
        "L'API en Fastify et TypeScript, avec Prisma sur PostgreSQL : catalogue et variantes, stocks, commandes, livraison, clients et authentification JWT.",
        "La boutique publique en Next.js et Tailwind : pages marques, favoris, avis, codes promo, newsletter et référencement.",
        "Le panel d'administration en React et Vite : ventes, produits, commandes, clients, annonces et bannières d'accueil.",
        "Le paiement mobile money via PayGate Global, les factures PDF et les e-mails transactionnels.",
        "Un programme de fidélité et des notifications pour les clients et pour l'équipe.",
      ],
      en: [
        "The Fastify and TypeScript API, with Prisma on PostgreSQL: catalogue and variants, stock, orders, delivery, customers and JWT auth.",
        "The public Next.js and Tailwind storefront: brand pages, favourites, reviews, promo codes, newsletter and SEO.",
        "The React and Vite admin panel: sales, products, orders, customers, announcements and homepage banners.",
        "Mobile money payments through PayGate Global, PDF invoices and transactional email.",
        "A loyalty programme and notifications for both customers and the team.",
      ],
    },
    highlights: {
      fr: [
        {
          title: "Cinq marques, une base",
          body: "Chaque produit appartient à une marque et les accès de l'équipe sont filtrés par marque. Une seule API sert les cinq identités sans qu'elles se mélangent.",
        },
        {
          title: "Le paiement local d'abord",
          body: "Le mobile money est le moyen de paiement le plus courant pour cette clientèle. Les paiements sont rapprochés puis soldés côté serveur avant de valider la commande.",
        },
        {
          title: "Trois projets indépendants",
          body: "API, boutique et admin vivent dans trois dépôts séparés, chacun déployable seul, sans monorepo à maintenir.",
        },
      ],
      en: [
        {
          title: "Five brands, one foundation",
          body: "Every product belongs to a brand and team access is scoped per brand. A single API serves all five identities without mixing them.",
        },
        {
          title: "Local payments first",
          body: "Mobile money is how most of these customers pay. Payments are matched and settled server side before an order is confirmed.",
        },
        {
          title: "Three independent projects",
          body: "API, storefront and admin live in three separate repositories, each deployable on its own, with no monorepo to maintain.",
        },
      ],
    },
    links: [{ label: "blallery.com", href: "https://www.blallery.com/" }],
    media: {
      display: "screen",
      frame: { kind: "browser", label: "blallery.com" },
      video: {
        src: "/projects/blacklines/scroll.mp4",
        poster: "/projects/blacklines/scroll.jpg",
        width: 1440,
        height: 900,
        alt: { fr: "Défilement de la boutique blallery.com.", en: "Scrolling through the blallery.com store." },
      },
      gallery: [
        site("/projects/blacklines/products.jpg", { fr: "Les dernières pièces, filtrables par marque.", en: "Latest pieces, filterable by brand." }),
        site("/projects/blacklines/brands.jpg", { fr: "Les cinq marques de la boutique.", en: "The store's five brands." }),
      ],
    },
  },
  {
    slug: "we-outside",
    name: "We Outside",
    year: { fr: "2026", en: "2026" },
    accent: ["#c6f432", "#1f7a4a"],
    kind: { fr: "Billetterie · Mobile money", en: "Ticketing · Mobile money" },
    tagline: {
      fr: "La billetterie des festivals et soirées : on achète depuis le lien de l'organisateur, on paie en Flooz ou T-Money, on entre avec un QR code.",
      en: "Ticketing for festivals and nights out: buy from the organiser's link, pay with Flooz or T-Money, get in with a QR code.",
    },
    summary: {
      fr: "Les organisateurs vendent leurs billets avec un lien par événement, l'équipe d'accueil scanne à l'entrée, et les acheteurs gardent leurs billets dans l'app.",
      en: "Organisers sell tickets with one link per event, door staff scan at the entrance, and buyers keep their tickets in the app.",
    },
    role: { fr: "Développeur mobile & full-stack, équipe Boble", en: "Mobile & full-stack developer, Boble team" },
    status: { fr: "En ligne", en: "Live" },
    stack: ["React Native", "TypeScript", "AdonisJS", "PostgreSQL", "Next.js", "PayGate Global"],
    metrics: [
      { value: "3", label: { fr: "étapes, du lien à l'entrée", en: "steps, from link to entrance" } },
      { value: "1", label: { fr: "QR code par personne", en: "QR code per person" } },
      { value: "0", label: { fr: "compte requis pour acheter", en: "account needed to buy" } },
    ],
    context: {
      fr: "Pour les festivals et événements culturels, la vente passe souvent par WhatsApp et des listes papier à l'entrée. We Outside donne aux organisateurs un lien de vente par événement, encaisse en mobile money et fournit à l'équipe d'accueil un scanner sur téléphone.",
      en: "For festivals and cultural events, sales often run through WhatsApp and paper lists at the door. We Outside gives organisers one sales link per event, collects mobile money and gives door staff a phone scanner.",
    },
    built: {
      fr: [
        "Dans l'app mobile : les galeries d'événement (jusqu'à dix photos et vidéos), les outils de l'organisateur et les versions Android.",
        "Côté API : les billets en PDF liés à l'e-mail, les codes promo des organisateurs, les événements annoncés avant l'ouverture des ventes et leur validation par l'équipe avant publication.",
        "Sur le site : le checkout web (relance de la demande de paiement, changement d'e-mail), le champ code promo et les liens de promoteurs qui leur créditent chaque vente.",
        "Dans le back-office : la relecture d'un événement tel qu'il apparaîtra dans l'app, avant sa mise en ligne.",
      ],
      en: [
        "In the mobile app: event galleries (up to ten photos and videos), organiser tools and the Android releases.",
        "On the API: PDF tickets linked from the email, organisers' promo codes, events announced before sales open, and staff review before they go live.",
        "On the website: the web checkout (resend the payment prompt, change email), the promo code field and promoter links that credit them each sale.",
        "In the back office: reviewing an event exactly as the app will show it, before it goes live.",
      ],
    },
    highlights: {
      fr: [
        {
          title: "Pas de compte pour acheter",
          body: "On choisit ses billets depuis le lien partagé, on valide la demande de paiement sur son téléphone, et les billets arrivent par e-mail.",
        },
        {
          title: "Un billet n'entre qu'une fois",
          body: "L'équipe d'accueil scanne avec son téléphone. Sans QR code, elle retrouve l'acheteur par son e-mail.",
        },
        {
          title: "Des promoteurs suivis",
          body: "Chaque promoteur a son code, avec ou sans réduction, et l'organisateur voit qui vend le plus.",
        },
      ],
      en: [
        {
          title: "No account to buy",
          body: "Pick tickets from the shared link, approve the payment prompt on your phone, and the tickets arrive by email.",
        },
        {
          title: "Each ticket gets in once",
          body: "Door staff scan with their phone. Without a QR code, they find the buyer by email.",
        },
        {
          title: "Tracked promoters",
          body: "Each promoter has a code, with or without a discount, and the organiser sees who sells the most.",
        },
      ],
    },
    links: [{ label: "weoutside.host", href: "https://weoutside.host/" }],
    media: {
      display: "phones",
      frame: { kind: "browser", label: "weoutside.host" },
      video: {
        src: "/projects/we-outside/scroll.mp4",
        poster: "/projects/we-outside/scroll.jpg",
        width: 1440,
        height: 900,
        alt: { fr: "Défilement du site weoutside.host.", en: "Scrolling through weoutside.host." },
      },
      phones: [
        { src: "/projects/we-outside/app-event.jpg", width: 736, height: 1600, alt: { fr: "Choisir ses billets : tous les tarifs au même endroit.", en: "Picking tickets: every price in one place." } },
        { src: "/projects/we-outside/app-discover.jpg", width: 736, height: 1600, alt: { fr: "Découvrir les festivals, concerts et soirées à proximité.", en: "Discovering festivals, concerts and parties nearby." } },
        { src: "/projects/we-outside/app-ticket.jpg", width: 736, height: 1600, alt: { fr: "Le billet et son QR code, gardés dans l'app.", en: "The ticket and its QR code, kept in the app." } },
      ],
      gallery: [
        site("/projects/we-outside/site.jpg", { fr: "L'accueil de weoutside.host.", en: "The weoutside.host home page." }),
        site("/projects/we-outside/site-steps.jpg", { fr: "Du lien à l'entrée en trois étapes.", en: "From link to entrance in three steps." }),
      ],
    },
  },
  {
    slug: "cadence",
    name: "Cadence",
    year: { fr: "2026", en: "2026" },
    accent: ["#6d5cff", "#1fc3e6"],
    kind: { fr: "EdTech · IA vocale · PWA", en: "EdTech · Voice AI · PWA" },
    tagline: {
      fr: "Un coach d'anglais professionnel qui fait parler, corrige en direct et fait réviser au bon moment.",
      en: "A business English coach that gets you talking, corrects you live and brings mistakes back at the right time.",
    },
    summary: {
      fr: "Une PWA pour pratiquer l'anglais pro à l'oral. On parle à une IA dans cinq situations de travail, et chaque erreur devient une carte de révision espacée.",
      en: "A PWA to practise spoken business English. You talk to an AI in five work situations, and every mistake becomes a spaced-repetition card.",
    },
    role: { fr: "Conception, design et développement", en: "Design and development" },
    status: { fr: "Projet personnel", en: "Personal project" },
    stack: ["Next.js 16", "React 19", "Tailwind CSS 4", "Groq", "Whisper", "Supabase", "FSRS", "PWA"],
    metrics: [
      { value: "5", label: { fr: "scénarios de conversation", en: "conversation scenarios" } },
      { value: "2", label: { fr: "corrections max par réplique", en: "corrections max per turn" } },
      { value: "FSRS", label: { fr: "révision espacée", en: "spaced repetition" } },
    ],
    context: {
      fr: "Les cours d'anglais apprennent à lire et à écrire, rarement à tenir une réunion ou une négociation. Cadence fait l'inverse : on parle d'abord, à voix haute, dans des situations réelles de travail, et l'app se souvient de chaque erreur pour la faire retravailler.",
      en: "English classes teach reading and writing, rarely how to run a meeting or a negotiation. Cadence does the opposite: you speak first, out loud, in real work situations, and the app remembers every mistake so you practise it again.",
    },
    built: {
      fr: [
        "Des conversations vocales sur cinq scénarios : réunion d'équipe, appel client, entretien, négociation et small talk.",
        "Des corrections en direct, deux au maximum par réplique, expliquées en français et affichées sans jamais être lues à voix haute.",
        "Un carnet qui transforme chaque correction en carte de révision orale, planifiée par l'algorithme FSRS.",
        "Un mode écrit qui corrige les e-mails, les note sur 100 et propose une version prête à envoyer.",
        "Un test de placement oral qui estime le niveau CECRL dès l'inscription.",
      ],
      en: [
        "Voice conversations across five scenarios: team meeting, client call, job interview, negotiation and small talk.",
        "Live corrections, two per turn at most, explained in French and shown on screen without ever being read aloud.",
        "A notebook that turns each correction into a spoken review card scheduled by the FSRS algorithm.",
        "A writing mode that corrects emails, scores them out of 100 and suggests a version ready to send.",
        "A spoken placement test that estimates the CEFR level during onboarding.",
      ],
    },
    highlights: {
      fr: [
        {
          title: "La révision dans la conversation",
          body: "L'IA glisse dans l'échange les expressions à revoir. Les réemployer correctement compte comme une révision réussie.",
        },
        {
          title: "Un streaming structuré",
          body: "Le LLM répond en streaming au format JSON (réponse, corrections, expressions réemployées), ce qui permet d'afficher chaque partie séparément.",
        },
        {
          title: "Local d'abord",
          body: "Sans compte, tout reste dans le navigateur. Avec Supabase, la synchro ordinateur-mobile passe par un lien magique et des tables protégées par Row Level Security.",
        },
      ],
      en: [
        {
          title: "Review inside the conversation",
          body: "The AI slips phrases due for review into the exchange. Reusing them correctly counts as a successful review.",
        },
        {
          title: "Structured streaming",
          body: "The LLM streams JSON (reply, corrections, reused phrases), so each part can be displayed on its own.",
        },
        {
          title: "Local first",
          body: "Without an account, everything stays in the browser. With Supabase, desktop-to-phone sync uses a magic link and tables protected by Row Level Security.",
        },
      ],
    },
    media: {
      display: "screen",
      frame: { kind: "browser", label: "cadence" },
      cover: {
        src: "/projects/cadence/sombre.png",
        width: 1440,
        height: 1000,
        alt: { fr: "Scénario de négociation en thème sombre, avec une correction en direct.", en: "Negotiation scenario in dark mode, with a live correction." },
      },
      gallery: [
        {
          src: "/projects/cadence/accueil.png",
          width: 1440,
          height: 1423,
          alt: {
            fr: "Tableau de bord de Cadence : conversation du jour, objectif quotidien, révisions et scénarios.",
            en: "Cadence dashboard: today's conversation, daily goal, reviews and scenarios.",
          },
        },
        {
          src: "/projects/cadence/conversation.png",
          width: 1440,
          height: 1000,
          alt: {
            fr: "Conversation vocale avec deux corrections de grammaire affichées sous la réplique.",
            en: "Voice conversation with two grammar corrections shown under the user's turn.",
          },
        },
      ],
    },
  },
  {
    slug: "visuel-mesa",
    name: "Visuel Mesa",
    year: { fr: "2026", en: "2026" },
    accent: ["#ffb547", "#ff5f7a"],
    kind: { fr: "Desktop · Vidéo en direct", en: "Desktop · Live video" },
    tagline: {
      fr: "Une régie d'église tout-en-un : versets, titrages et médias pilotés depuis une seule fenêtre pendant le direct.",
      en: "An all-in-one church control room: verses, titles and media driven from a single window during the live service.",
    },
    summary: {
      fr: "Une application desktop Electron qui remplace Bible Show, CapCut et PowerPoint pendant le culte, avec une recherche de versets instantanée, des titrages animés et une sortie OBS transparente.",
      en: "An Electron desktop app that replaces Bible Show, CapCut and PowerPoint during the service, with instant verse search, animated titles and a transparent OBS output.",
    },
    role: { fr: "Conception et développement", en: "Design and development" },
    status: { fr: "En développement", en: "In development" },
    stack: ["Electron", "React", "TypeScript", "Tailwind CSS", "SQLite", "Express", "WebSockets"],
    metrics: [
      { value: "3", label: { fr: "sorties synchronisées", en: "synced outputs" } },
      { value: "1", label: { fr: "app au lieu de 3", en: "app instead of 3" } },
      { value: "2", label: { fr: "installeurs (Windows, macOS)", en: "installers (Windows, macOS)" } },
    ],
    context: {
      fr: "Pendant un culte, l'équipe régie jongle entre trois logiciels pour afficher les versets, les titrages et les annonces. Chaque bascule est un risque d'erreur à l'écran, en direct, devant toute l'assemblée et sur le stream.",
      en: "During a service, the control-room team juggles three programs to show verses, titles and announcements. Every switch risks a mistake on screen, live, in front of the room and the stream.",
    },
    built: {
      fr: [
        "Une régie avec aperçu et programme, comme en télé : on prépare un verset, puis on l'envoie à l'antenne d'un TAKE.",
        "Une fenêtre de projection sans bordure pour le vidéoprojecteur de la salle.",
        "Une source OBS servie en local, avec fond transparent pour se passer du fond vert.",
        "Un module Bible sur SQLite : import de la Louis Segond 1910, recherche par référence (« Jean 3:16 », « J3:16 ») ou par mots-clés.",
        "Des bandeaux et titrages personnalisables, animés, et des installeurs Windows et macOS.",
      ],
      en: [
        "A control room with preview and program, like in TV: prepare a verse, then send it live with a TAKE.",
        "A borderless projection window for the room's projector.",
        "A local OBS source with a transparent background, so no green screen is needed.",
        "A SQLite Bible module: Louis Segond 1910 import, search by reference (\"Jean 3:16\", \"J3:16\") or by keywords.",
        "Customisable animated lower thirds and titles, plus Windows and macOS installers.",
      ],
    },
    highlights: {
      fr: [
        {
          title: "Synchro en temps réel",
          body: "Le process principal d'Electron embarque un serveur Express et WebSockets : la projection et l'overlay OBS reflètent la régie à l'instant.",
        },
        {
          title: "Transparence native",
          body: "L'overlay est une page web au fond transparent : OBS l'affiche par-dessus la caméra sans chroma key.",
        },
        {
          title: "Rien ne dépend du réseau",
          body: "Bibles, titrages, médias et réglages vivent dans SQLite et sur le disque. Une coupure internet pendant le culte ne change rien.",
        },
      ],
      en: [
        {
          title: "Real-time sync",
          body: "Electron's main process runs an Express and WebSocket server, so the projection and the OBS overlay mirror the control room instantly.",
        },
        {
          title: "Native transparency",
          body: "The overlay is a web page with a transparent background: OBS lays it over the camera with no chroma key.",
        },
        {
          title: "Nothing depends on the network",
          body: "Bibles, titles, media and settings live in SQLite and on disk. An internet outage during the service changes nothing.",
        },
      ],
    },
    media: {
      display: "screen",
      frame: { kind: "window", label: "Visuel Mesa — Régie" },
      video: {
        src: "/projects/visuel-mesa/take.mp4",
        poster: "/projects/visuel-mesa/take.jpg",
        width: 1440,
        height: 836,
        alt: { fr: "Recherche de Jean 3:16 puis envoi du verset à l'antenne.", en: "Searching John 3:16, then sending the verse live." },
      },
      gallery: [
        site("/projects/visuel-mesa/projection.jpg", { fr: "La sortie projection, plein écran sur le vidéoprojecteur.", en: "The projection output, full screen on the projector." }, 2400, 1376),
        site("/projects/visuel-mesa/control.jpg", { fr: "La régie : recherche, aperçu, programme et TAKE.", en: "The control room: search, preview, program and TAKE." }, 2400, 1394),
        site("/projects/visuel-mesa/titles.jpg", { fr: "Les titrages et leurs modèles.", en: "Titles and their templates." }, 2400, 1394),
      ],
    },
  },
  {
    slug: "cine-agent",
    name: "Cine-Agent",
    year: { fr: "2026", en: "2026" },
    accent: ["#e0703f", "#2f6f73"],
    kind: { fr: "IA · Vidéo · Pipeline d'agents", en: "AI · Video · Agent pipeline" },
    tagline: {
      fr: "Un pipeline d'agents qui transforme un film ou une série en résumé narré, avec l'humain aux points de décision.",
      en: "An agent pipeline that turns a film or a series into a narrated recap, with a human at every decision point.",
    },
    summary: {
      fr: "Extraction des événements depuis la vidéo et les sous-titres, écriture de la narration, voix de synthèse et rendu. Cine Studio expose chaque étape dans le navigateur.",
      en: "Story events extracted from video and subtitles, narration writing, synthetic voice and rendering. Cine Studio exposes every stage in the browser.",
    },
    role: { fr: "Contributeur", en: "Contributor" },
    status: { fr: "En cours", en: "Work in progress" },
    stack: ["Python", "FFmpeg", "Gemini", "Groq", "WhisperX", "Qwen3-TTS", "React"],
    metrics: [
      { value: "5", label: { fr: "étapes, de la source au rendu", en: "stages, source to render" } },
      { value: "2", label: { fr: "validations humaines", en: "human review gates" } },
    ],
    context: {
      fr: "Produire un résumé de film narré prend des heures : regarder, repérer les scènes clés, écrire, enregistrer, monter. Le projet automatise cette chaîne sans inventer : chaque fait du récit doit venir de la source, et l'humain valide avant la voix et le rendu.",
      en: "A narrated film recap takes hours: watch, spot key scenes, write, record, edit. The project automates that chain without making things up: every story fact must come from the source, and a human approves before voice and rendering.",
    },
    built: {
      fr: [
        "Le workflow séries : épisodes produits indépendamment puis assemblés en saison sans nouvel appel IA.",
        "Une étape de recherche de contexte multi-fournisseurs, avec des relances résilientes quand un fournisseur IA échoue ou atteint son quota.",
        "Des améliorations du moteur de synthèse vocale et du suivi de l'état du workflow.",
        "Les tests qui couvrent ces parcours.",
      ],
      en: [
        "The series workflow: episodes produced independently, then assembled into a season with no new AI calls.",
        "A multi-provider context research stage, with resilient retries when an AI provider fails or hits its quota.",
        "Improvements to the speech synthesis engine and to workflow state tracking.",
        "The tests covering those paths.",
      ],
    },
    highlights: {
      fr: [
        {
          title: "Ancré dans la source",
          body: "Chaque événement du récit est extrait de la vidéo, de la transcription ou des sous-titres, puis audité avant la narration.",
        },
        {
          title: "Des validations humaines",
          body: "Le pipeline s'arrête pour faire valider l'histoire, puis les plans, avant de lancer la voix et le rendu.",
        },
        {
          title: "Pensé pour les quotas",
          body: "Les appels aux fournisseurs IA sont relancés quand l'un d'eux échoue ou sature, pour ne pas perdre une étape longue.",
        },
      ],
      en: [
        {
          title: "Grounded in the source",
          body: "Every story event is extracted from the video, transcript or subtitles, then audited before narration.",
        },
        {
          title: "Human review gates",
          body: "The pipeline stops for story approval, then shot approval, before voice and rendering start.",
        },
        {
          title: "Built for quotas",
          body: "AI provider calls are retried when one fails or is rate-limited, so a long stage isn't lost.",
        },
      ],
    },
    media: {
      display: "screen",
      frame: { kind: "browser", label: "Cine Studio · local" },
      video: {
        src: "/projects/cine-agent/walkthrough.mp4",
        poster: "/projects/cine-agent/walkthrough.jpg",
        width: 1440,
        height: 900,
        alt: { fr: "Navigation dans Cine Studio : tableau de bord, projets, saison.", en: "Navigating Cine Studio: dashboard, projects, season." },
      },
      gallery: [
        site("/projects/cine-agent/season.jpg", { fr: "Une saison : chaque épisode suit les cinq étapes, de la source à l'aperçu.", en: "A season: each episode goes through five stages, source to preview." }),
        site("/projects/cine-agent/dashboard.jpg", { fr: "Le tableau de bord de Cine Studio.", en: "The Cine Studio dashboard." }),
        site("/projects/cine-agent/episode.jpg", { fr: "L'espace de travail d'un épisode.", en: "An episode's workspace." }),
        site("/projects/cine-agent/fact-check.jpg", { fr: "La vérification des faits, étape par étape.", en: "Fact checking, stage by stage." }),
      ],
    },
  },
];

export const getProject = (slug: string) => projects.find((project) => project.slug === slug);
