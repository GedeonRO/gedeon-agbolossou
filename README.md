# Portfolio — Gédéon Agbolossou

Portfolio bilingue (FR / EN) de développeur full-stack web & mobile.

Next.js 16 (App Router, Cache Components) · React 19 · Tailwind CSS 4 · Motion · TypeScript.

## Démarrer

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm build && pnpm start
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

## Structure

```
src/
  proxy.ts                 redirection de langue, 404 des études de cas inconnues
  app/[lang]/              layout racine, accueil, études de cas, 404, image Open Graph
  app/sitemap.ts, robots.ts, icon.svg
  components/              sections (hero, terminal, cartes projets, expertise, stack, contact…)
  components/media.tsx     vidéo en lecture auto, cadres navigateur / fenêtre, écrans d'app
  public/projects/         captures réelles de chaque projet (images et vidéos de 5 s)
  content/                 contenu FR / EN
```

## Avant de mettre en ligne

- [ ] `site.ts` : passer `available` à `false` si tu n'es pas ouvert à de nouveaux projets
- [ ] Relire les textes de `projects.ts` et `dictionary.ts` (rôles, chiffres, formulations)
- [ ] Ajouter une vidéo de Cadence (pour l'instant, seulement des captures)
- [ ] Définir `NEXT_PUBLIC_SITE_URL` (ex. `https://gedeon.dev`). Sur Vercel, le domaine de production est utilisé par défaut.

## Déploiement

Le plus simple : importer le dépôt dans Vercel, sans configuration particulière.

## Accessibilité

- Les animations respectent `prefers-reduced-motion`.
- Les maquettes décoratives sont masquées aux lecteurs d'écran.
- Un lien d'évitement mène au contenu principal.
- La navigation au clavier est visible partout.
