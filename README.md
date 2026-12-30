# Portfolio — Gédéon Agbolossou

Portfolio bilingue (FR / EN) de développeur full-stack web & mobile.

Next.js 16 (App Router, Cache Components) · React 19 · Tailwind CSS 4 · Motion · TypeScript.
Suivi des visites et admin : Postgres (Neon) · Drizzle.

## Démarrer

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm build && pnpm start
pnpm test         # tests, sans réseau ni base à installer
```

`/` redirige vers `/fr` ou `/en` selon la langue du navigateur. Le choix fait avec le sélecteur FR / EN est mémorisé dans un cookie.

## Modifier le contenu

Tout le texte est dans `src/content/`, rien n'est écrit en dur dans les composants.

| Fichier | Contenu |
| --- | --- |
| `site.ts` | Nom, e-mail, liens (GitHub, LinkedIn), badge « disponible », URL du site |
| `dictionary.ts` | Textes de l'interface en FR et EN : hero, terminal, chiffres clés, expertise, stack, contact |
| `projects.ts` | Les études de cas : résumé, rôle, stack, chiffres, contexte, réalisations, points techniques, liens et médias (vidéo, écrans d'app, galerie) |

Pour ajouter un projet :

1. Mets ses captures dans `public/projects/<slug>/` : une vidéo MP4 courte (H.264, sans son) avec son poster JPEG, des captures d'écran, et des écrans d'app pour un projet mobile.
2. Ajoute une entrée dans `projects.ts`. Dans `media`, `display: "screen"` affiche la vidéo (ou `cover`) dans un cadre navigateur ou fenêtre, et `display: "phones"` affiche les écrans d'app.

La page `/[lang]/work/<slug>` est générée automatiquement.

## Admin et suivi des visites

Le site compte ses visites lui-même, sans service tiers et sans cookie. Un admin protégé par mot de passe les affiche.

### Ce qui est mesuré

Pour chaque visite : les pages vues et le temps passé sur chacune, les sections de l'accueil affichées, les clics utiles (CV, e-mail, GitHub, LinkedIn, liens d'un projet, changement de langue), la provenance (site d'origine, paramètres `utm_*`, lien personnalisé), le pays et la ville approximatifs fournis par Vercel, l'appareil, le système, le navigateur et sa langue.

### Comment

- Le navigateur envoie de petits messages à `/api/journal`. Rien n'est stocké chez le visiteur : ni cookie, ni `localStorage`, ni `sessionStorage`. Aucun bandeau de consentement n'est donc nécessaire, et le pied de page le dit.
- Un visiteur est reconnu pendant une journée seulement, par une empreinte anonyme calculée sur le serveur à partir du jour, de l'adresse IP et du navigateur. L'adresse IP n'est ni enregistrée ni écrite dans les journaux. Une personne venue deux jours différents compte donc deux fois.
- Ne sont pas comptés : les robots, les navigateurs pilotés par un outil, et tes propres visites tant que tu es connecté à l'admin dans le même navigateur.
- Rien n'est enregistré sans `DATABASE_URL`, ni sur les déploiements de prévisualisation de Vercel. Si la base est injoignable, le site public s'affiche normalement.

### L'admin

Trois pages : la vue d'ensemble (visiteurs, visites, pages vues, temps moyen, CV téléchargés, provenance, projets vus, pays, appareils…), la liste des visites avec le parcours de chacune, et les liens personnalisés.

Les heures et les jours affichés sont en temps universel (UTC), pas à l'heure de Paris : « aujourd'hui » commence à minuit UTC, et un visiteur est recompté comme nouveau à cette heure-là.

Son adresse n'est pas `/admin` : c'est la valeur de la variable `ADMIN_PATH`. **Cette adresse ne s'écrit nulle part dans ce dépôt**, qui est public : ni dans le code, ni dans un test, ni dans la documentation, ni dans un message de commit. Toute autre adresse répond 404, y compris le dossier interne `backoffice`. Cinq mots de passe faux en 15 minutes bloquent la connexion pendant 15 minutes.

### Liens personnalisés

Dans l'admin, la page « Liens » crée une adresse par personne ou par candidature, par exemple `https://ton-site/?ref=acme`. Les visites venues par ce lien apparaissent sous son nom. Un lien archivé garde ses visites, et son code ne peut plus resservir.

### Variables d'environnement

À définir dans Vercel et, pour le développement, dans `.env.local` (ignoré par git). Jamais dans le dépôt.

| Variable | Rôle | Contrainte |
| --- | --- | --- |
| `DATABASE_URL` | Adresse de la base Neon | Ajoutée par Vercel quand la base est reliée au projet. En local : celle de la branche `dev` |
| `ADMIN_PATH` | Adresse de l'admin, sans barre oblique | 6 à 64 caractères : minuscules, chiffres, tirets |
| `ADMIN_PASSWORD` | Mot de passe de l'admin | Long, et utilisé nulle part ailleurs |
| `APP_SECRET` | Signe la session et l'empreinte des visiteurs | 32 caractères aléatoires au moins (`openssl rand -hex 32`) |

Changer `ADMIN_PASSWORD` ou `APP_SECRET` déconnecte l'admin. Changer `APP_SECRET` fait aussi recompter comme nouveaux les visiteurs du jour.

### Base de données

```bash
pnpm db:migrate    # crée ou met à jour les tables ; lit DATABASE_URL dans .env.local
pnpm db:generate   # à lancer après une modification de src/db/schema.ts
```

`pnpm db:migrate` agit sur la base que désigne `DATABASE_URL` dans `.env.local`, donc en temps normal sur la branche `dev`. Pour mettre à jour la base de production, lance la même commande avec son adresse (lue dans Vercel), **avant** de déployer le code qui en a besoin :

```bash
DATABASE_URL="<adresse de la base de production>" pnpm db:migrate
```

Les tests n'ont besoin d'aucune base : ils utilisent un Postgres en mémoire.

La connexion à la base passe par le WebSocket intégré à Node : il faut Node 22 ou plus récent, en local comme sur Vercel (Settings → Build and Deployment → Node.js Version).

## Structure

```
src/
  proxy.ts                 redirection de langue, 404 des études de cas inconnues, adresse de l'admin
  app/[lang]/              layout racine, accueil, études de cas, 404, image Open Graph
  app/backoffice/          pages de l'admin (servies à l'adresse ADMIN_PATH, 404 en accès direct)
  app/api/journal/         réception des messages de suivi
  app/sitemap.ts, robots.ts, icon.svg
  components/              sections (hero, terminal, cartes projets, expertise, stack, contact…)
  components/media.tsx     vidéo en lecture auto, cadres navigateur / fenêtre, écrans d'app
  components/tracker.tsx   démarre le suivi dans le navigateur
  components/admin/        tableau de bord : chiffres, graphique, listes, visites, liens
  lib/tracking/            suivi : messages, provenance, appareil, empreinte, enregistrement
  lib/admin/               session, connexion, statistiques, visites, liens
  db/                      schéma et accès à la base
  public/projects/         captures réelles de chaque projet (images et vidéos de 5 s)
  content/                 contenu FR / EN
drizzle/                   migrations de la base
vercel.json                région des fonctions (Francfort, comme la base)
```

## Avant de mettre en ligne

- [ ] `site.ts` : passer `available` à `false` si tu n'es pas ouvert à de nouveaux projets
- [ ] Relire les textes de `projects.ts` et `dictionary.ts` (rôles, chiffres, formulations)
- [ ] Ajouter une vidéo de Cadence (pour l'instant, seulement des captures)
- [ ] Définir `NEXT_PUBLIC_SITE_URL` (ex. `https://gedeon.dev`). Sur Vercel, le domaine de production est utilisé par défaut.
- [ ] Admin et suivi : relier une base Neon au projet (région Francfort), définir `ADMIN_PATH`, `ADMIN_PASSWORD` et `APP_SECRET` dans Vercel, puis lancer `pnpm db:migrate` sur la base de production.

## Déploiement

Le plus simple : importer le dépôt dans Vercel. Le site public ne demande aucune configuration ; l'admin et le suivi des visites demandent la base et les variables décrites plus haut.

## Accessibilité

- Les animations respectent `prefers-reduced-motion`.
- Les maquettes décoratives sont masquées aux lecteurs d'écran.
- Un lien d'évitement mène au contenu principal.
- La navigation au clavier est visible partout.
