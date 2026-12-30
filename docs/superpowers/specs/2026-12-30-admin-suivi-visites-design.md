# Admin, étape 1 : suivi des visites — design

Date : 2026-12-30 · Statut : approuvé par Gédéon le 2026-12-30

> Ce dépôt est public. Ce document ne contient ni l'adresse de l'admin, ni
> mot de passe, ni secret, et aucun fichier du dépôt ne doit en contenir.

## 1. Intention

Gédéon veut une partie admin, à lui, pour suivre ce qui se passe sur son
portfolio : les visites, les visiteurs et ce qu'on peut savoir d'eux, les
clics, la provenance, les projets consultés.

Le pourquoi (ma lecture, proposée à Gédéon et non corrigée) : savoir si des
recruteurs et des clients regardent le portfolio, d'où ils arrivent et quels
projets les retiennent.

Le travail complet se fait en deux étapes. Ce document couvre **l'étape 1**.
L'étape 2 (modifier les textes du profil et gérer les projets depuis l'admin,
en FR et EN) aura son propre design ; elle réutilisera la base de données, la
connexion et la coquille de l'admin posées ici.

## 2. Objectifs, hors périmètre, anti-objectifs

**Objectifs**

- Enregistrer chaque visite du site public : provenance, pays et ville,
  appareil, pages et projets vus, temps passé, clics.
- Une page admin protégée qui montre ces données : vue d'ensemble par période,
  liste des visites, parcours complet d'une visite.
- Des liens personnalisés (`?ref=...`) pour savoir quelle personne ou quelle
  candidature est derrière une visite.
- Ne pas compter les visites de Gédéon ni celles des robots.

**Hors périmètre de l'étape 1**

- Modifier du contenu depuis l'admin (étape 2).
- Reconnaître un visiteur anonyme d'un jour à l'autre.
- Bandeau de consentement, plusieurs comptes admin, alertes par e-mail,
  export, vue « en direct », suppression automatique des anciennes données.

**Anti-objectifs** (ce serait un échec même si ça fonctionne)

- Ralentir le site public ou dégrader ses scores Lighthouse.
- Faire apparaître un bandeau cookies, ou stocker quoi que ce soit dans le
  navigateur du visiteur.
- Qu'une panne de la base de données casse ou ralentisse le site public.
- Que l'admin soit trouvable : par un lien, par Google, par le code public.

## 3. Contraintes

- **Next.js 16.4.6**, `cacheComponents: true`, `partialPrefetching: true`,
  React 19.3, Tailwind 4, pnpm. `AGENTS.md` impose de lire le guide concerné
  dans `node_modules/next/dist/docs/` avant d'écrire du code : cette version a
  des changements cassants (par exemple `src/proxy.ts` remplace le middleware).
- **Les pages publiques sont prérendues et servies depuis le cache.** Le proxy
  actuel ne voit pas les pages `/fr` et `/en` (son `matcher` les exclut, sauf
  les études de cas). La collecte ne peut donc pas se faire côté serveur au
  passage de la requête ; elle part du navigateur.
- **Le site n'a aujourd'hui ni base de données, ni route API, ni connexion, ni
  tests.** La racine HTML est dans `src/app/[lang]/layout.tsx` ; il n'y a pas
  de `src/app/layout.tsx`.
- **Hébergement Vercel**, offre gratuite. Pas de CLI Vercel sur la machine :
  les créations dans Vercel sont faites à la main par Gédéon (section 9).
- **Dépôt GitHub public** : tout secret vit dans les variables d'environnement.
- Le site public doit continuer à se construire et à tourner **sans base de
  données configurée** (la collecte ne fait alors rien).

## 4. Approches considérées

**Comment mesurer**

| Approche | Ce qu'elle donne | Pourquoi (pas) |
| --- | --- | --- |
| A. Outil prêt à l'emploi (Vercel Analytics, Umami, Plausible) | Visites, provenance, pays en quelques minutes | Écartée : pas de parcours par visite, pas de liens personnalisés, pas d'admin à soi |
| B. Suivi maison avec identifiant gardé dans le navigateur | Reconnaît un visiteur qui revient un autre jour | Écartée par Gédéon : impose un bandeau de consentement en Europe |
| **C. Suivi maison sans rien stocker chez le visiteur** | Parcours complet par visite, liens personnalisés, aucun bandeau | **Choisie par Gédéon** |

**Où stocker**

| Approche | Pourquoi (pas) |
| --- | --- |
| **Neon (Postgres) + Vercel Blob, dans le compte Vercel** | **Choisie par Gédéon** : un seul compte, accès branchés automatiquement, rien ne se met en pause. Blob ne sert qu'à l'étape 2 |
| Supabase | Écartée : compte séparé, projet gratuit mis en pause après une semaine sans activité |
| Contenu écrit dans le dépôt GitHub | Écartée : 1 à 2 minutes par modification, et il faut quand même une base pour les visites |

**Où collecter** (mon choix) : depuis le navigateur vers une route du site,
et non dans le proxy. Le proxy ne voit pas les pages servies depuis le cache
et ne peut mesurer ni le temps passé ni les clics.

## 5. Comportement

### 5.1 Définitions

- **Visiteur** : une empreinte anonyme valable un jour, calculée sur le
  serveur à partir de l'adresse IP, du navigateur (user-agent), de la date
  (UTC) et d'un secret. L'adresse IP n'est jamais enregistrée ni journalisée.
  Une personne qui revient le lendemain compte comme un nouveau visiteur.
- **Visite** : l'activité d'un même visiteur sans pause de plus de 30 minutes.
  Le regroupement se fait sur le serveur. Une visite à cheval sur minuit UTC
  est coupée en deux, c'est accepté.
- **Arrivée** : le premier chargement de page d'une visite. Provenance et lien
  personnalisé sont fixés à ce moment et ne changent plus, avec trois règles :
  - un chargement de page qui porte un code `ref`, différent de celui de la
    visite en cours (y compris quand elle n'en a pas), ouvre une nouvelle
    visite, pour qu'un lien ouvert ne passe jamais inaperçu ; un chargement
    sans code `ref` (rechargement, nouvel onglet) rejoint la visite en cours ;
  - les autres changements en cours de visite (nouveau site d'origine,
    nouveaux `utm_*`) sont ignorés ;
  - une visite rouverte sans chargement de page (onglet resté inactif plus de
    30 minutes) reprend la provenance et le lien de la visite qu'elle
    prolonge.
- **Page vue** : chaque affichage d'une page, au chargement comme lors d'une
  navigation interne. Type : accueil, projet (avec son `slug`) ou autre.
- **Temps passé** : le temps où l'onglet est visible, par page vue. La durée
  d'une visite est la somme de ses pages.

### 5.2 Ce qui est enregistré

Par visite : heure de début et de dernière activité, page d'arrivée, langue du
site, provenance (5.3), lien personnalisé éventuel, pays, région et ville
(fournis par Vercel), type d'appareil (mobile, tablette, ordinateur), système,
navigateur, langue du navigateur.

Par page vue : chemin, type, projet, heure, temps passé.

Clics et événements, liste fermée :

| Nom | Déclencheur | Détails enregistrés |
| --- | --- | --- |
| `cv_download` | Liens CV (À propos et Contact) | langue du CV, emplacement |
| `email_copy` | Bouton « Copier l'adresse » | — |
| `email_open` | Lien e-mail | — |
| `social_click` | GitHub, LinkedIn, X | réseau |
| `project_open` | Carte projet de l'accueil, « Projet suivant » | projet, origine |
| `project_link` | Lien externe d'un projet (carte ou page projet) | projet, libellé |
| `lang_switch` | Sélecteur FR / EN | langue choisie |
| `section_view` | Une section de l'accueil devient visible, une fois par page vue | section : projets, à propos, expertise, stack, contact |

### 5.3 Provenance

Calculée à l'arrivée, dans cet ordre :

1. La visite porte un lien personnalisé : provenance « Lien personnalisé ».
2. Un paramètre `utm_source` est présent : sa valeur, normalisée.
3. Le site d'où vient le visiteur est connu : LinkedIn, Google, GitHub, X,
   Facebook, Instagram, WhatsApp, Bing, DuckDuckGo. Sinon, le nom du site.
4. Rien : « Direct ».

Le site d'origine et les paramètres `utm_*` bruts sont gardés à côté du
libellé. Limite connue : WhatsApp, les e-mails et les PDF ne transmettent en
général pas leur origine, ces visites apparaissent en « Direct ».

### 5.4 Liens personnalisés

- N'importe quelle adresse publique du site accepte `?ref=<code>`. Le code
  est lu à l'arrivée et attaché à la visite. Il reste dans l'adresse : si la
  personne reclique sur le même lien un autre jour, la visite est de nouveau
  rattachée au lien. C'est ce qui remplace la reconnaissance entre les jours.
- Gédéon crée ses liens dans l'admin : un libellé (« Acme, candidature dev »)
  et un code (proposé d'après le libellé, modifiable ; minuscules, chiffres et
  tirets, 40 caractères au plus, unique). L'admin affiche l'adresse complète
  avec un bouton pour la copier.
- Un lien jamais ouvert se voit comme tel : c'est une information utile.
- Un code inconnu mais bien formé est enregistré et affiché « lien non
  enregistré ». Un code mal formé est ignoré.
- Un lien peut être archivé : il disparaît de la liste, ses visites restent.

### 5.5 Ce qui n'est pas compté

- **Robots** : navigateur sans user-agent ou reconnu comme robot, navigateur
  piloté par automate. Rien n'est enregistré.
- **Gédéon** : toute requête qui porte une session admin valide est ignorée.
  La session dure 30 jours ; pour exclure un autre appareil, il s'y connecte à
  l'admin une fois.
- **Hors production** : les statistiques de production ne contiennent que le
  trafic de production. Le développement local écrit dans une base séparée
  (branche Neon) ; les déploiements de prévisualisation n'enregistrent rien.

### 5.6 Collecte, côté technique

- Un petit module client monté uniquement dans le layout public. Les éléments
  à suivre portent un attribut de données ; un seul écouteur de clics pour
  tout le document. Les composants existants ne reçoivent que des attributs.
- Envoi par `navigator.sendBeacon` (repli `fetch` avec `keepalive`) vers une
  seule route `POST` sous `/api/`, au nom neutre pour limiter les blocages.
- La route répond tout de suite (204) et écrit en base après la réponse.
- Elle valide tout : même origine, taille maximale, noms d'événements connus,
  textes tronqués, plafond quotidien par visiteur. Hors limites : ignoré en
  silence.
- Aucun cookie, `localStorage` ou `sessionStorage` chez le visiteur. Les
  identifiants de page vue vivent en mémoire, le temps de la page.
- Le module ne lève jamais d'erreur et ne bloque jamais le rendu.

Limites acceptées : un visiteur sans JavaScript ou avec un bloqueur strict
n'est pas compté. La route étant publique dans un dépôt public, quelqu'un peut
y envoyer de faux événements ; la validation et les plafonds limitent les
dégâts, sans les empêcher totalement.

### 5.7 Accès à l'admin

- **Adresse secrète** : le chemin vient de la variable `ADMIN_PATH`, jamais du
  code. Le proxy réécrit ce chemin vers une route interne. Demandée
  directement, la route interne répond 404, comme si elle n'existait pas. Sans
  `ADMIN_PATH`, l'admin est inaccessible.
- **Mot de passe** unique (`ADMIN_PASSWORD`), comparé en temps constant.
- **Session** : cookie signé, `HttpOnly`, `Secure`, `SameSite=Lax`, 30 jours,
  sur tout le site (la collecte doit le voir pour ignorer Gédéon).
- **Essais limités** : 5 échecs en 15 minutes depuis une même origine bloquent
  la connexion pendant 15 minutes.
- Chaque page et chaque action de l'admin vérifie la session elle-même, sans
  se reposer sur le proxy.
- Réponses de l'admin : `noindex, nofollow`, jamais mises en cache. L'admin
  n'apparaît ni dans le sitemap ni dans `robots.txt` (qui est public et le
  révélerait).
- L'admin a sa propre racine HTML, séparée du layout public : pas de
  navigation ni de pied de page du site, pas de module de collecte.

### 5.8 L'admin

Interface en français, thème sombre du site, utilisable sur téléphone.
Navigation : Vue d'ensemble · Visites · Liens · Déconnexion.

**Vue d'ensemble**

```
Période [Aujourd'hui | 7 jours | 30 jours | Tout]

Visiteurs 128 · Visites 164 · Pages vues 402 · Durée moy. 2 min 10 · CV 9

Visites par jour      ▂▅▃▇▆▂▄
Provenance            LinkedIn 61 · Direct 40 · Lien personnalisé 22 · Google 18
Projets vus           Boble 74 · Kory 51 · Cadence 33 · …
Sections de l'accueil Projets 91 % · À propos 62 % · … · Contact 28 %
Clics                 CV FR 6 · CV EN 3 · E-mail 5 · LinkedIn 12 · GitHub 8
Pays et villes        Togo 48 (Lomé 44) · France 39 (Paris 21) · …
Appareils             Mobile 58 % · Ordinateur 40 % · iOS, Android, macOS…
Dernières visites     (20 lignes, lien « toutes les visites »)
  14:02  Paris, FR · iPhone · via LinkedIn · Accueil → Boble → CV FR · 3 min
  11:47  Lomé, TG · Mac · lien « Acme » · Accueil → Kory → E-mail copié · 5 min
```

- La période est dans l'adresse de la page. Les jours suivent le fuseau de
  Lomé (UTC+0). « 7 jours » veut dire aujourd'hui et les 6 jours d'avant.
  « Aujourd'hui » affiche le graphique par heure.
- « Visiteurs » additionne les empreintes de chaque jour : une personne venue
  deux jours différents compte deux fois. Le libellé le précise.
- « Projets vus » compte les visites qui ont ouvert la page du projet.
- « Sections de l'accueil » donne la part des pages d'accueil vues où la
  section est apparue à l'écran.
- Sans données, chaque bloc affiche « Pas encore de données ».

**Visites** : la liste complète, paginée, filtrable par période et par lien
personnalisé.

**Détail d'une visite** : tout ce qui est connu (lieu, appareil, système,
navigateur, langue, provenance, site d'origine, `utm`, lien), puis le
parcours dans l'ordre : pages avec leur temps passé, clics avec leur heure.

**Liens** : tableau (libellé, adresse et bouton copier, date de création,
nombre de visites, dernière ouverture), formulaire de création, archivage.
Un lien mène à ses visites.

## 6. Données

Postgres chez Neon, région Europe (Francfort) ; les fonctions Vercel sont
réglées sur la même région.

- **visites** : identifiant, empreinte du visiteur, début, dernière activité,
  page d'arrivée, langue, libellé de provenance, site d'origine, `utm_source`,
  `utm_medium`, `utm_campaign`, code du lien, pays, région, ville, type
  d'appareil, système, navigateur, langue du navigateur.
- **pages vues** : identifiant (créé par le navigateur), visite, chemin, type,
  projet, début, temps passé.
- **événements** : identifiant, visite, page vue, nom, détails (JSON), heure.
- **liens** : code, libellé, date de création, date d'archivage.
- **essais de connexion** : origine (empreinte, pas l'IP), heure.

Aucune suppression automatique : à ce volume, l'offre gratuite tient des
années.

## 7. Qui a décidé quoi

**Décidé par Gédéon**

- Une partie admin à lui, dans le site.
- Suivi sans rien stocker chez le visiteur, sans bandeau (option 1).
- Liens personnalisés.
- Adresse de l'admin peu devinable, protégée par mot de passe.
- Neon + Vercel Blob dans son compte Vercel.
- Ordre : suivi des visites d'abord, contenu ensuite.

**Mes choix, à corriger s'ils ne conviennent pas**

1. L'adresse de l'admin est dans un réglage secret, pas dans le code.
2. La visite se coupe après 30 minutes d'inactivité.
3. Suivi des sections de l'accueil, pour savoir si les visiteurs arrivent
   jusqu'à Contact.
4. Les liens se créent dans l'admin, pour voir aussi ceux jamais ouverts.
5. Les visites de Gédéon sont exclues par sa session admin de 30 jours.
6. Blocage après 5 mots de passe faux en 15 minutes.
7. Blocs ajoutés au croquis validé : graphique par jour, appareils, villes,
   pages vues, durée moyenne.
8. Admin en français seulement.
9. Une ligne discrète dans le pied de page public : « Mesure d'audience sans
   cookies. » en FR, « Audience measurement, no cookies. » en EN. Même sans
   bandeau, informer les visiteurs reste la bonne pratique. Le mot « anonyme »
   est volontairement absent : une visite par lien personnalisé ne l'est pas.
10. Outils : Drizzle (schéma et migrations) avec le pilote serverless de
    Neon ; SQL direct pour les agrégats du tableau de bord. Aucune
    bibliothèque de graphiques : SVG et CSS.
11. Aucune suppression automatique des données.
12. Les règles d'arrivée de la section 5.1 : ouvrir un lien personnalisé
    démarre toujours une nouvelle visite.

## 8. Laissé au constructeur

- Nom de la route de collecte et de la route interne de l'admin.
- Format exact du message envoyé, regroupement des envois, valeurs des
  plafonds.
- Détection des robots et lecture du user-agent (attention aux licences :
  `ua-parser-js` v2 est en AGPL).
- Forme du cookie de session, dérivation des secrets à partir de
  `APP_SECRET`, stockage des essais de connexion.
- Façon d'exécuter les migrations (commande manuelle recommandée, pas au
  build).
- Mise en page et composants de l'admin, dans le style du site.
- Outil de test (aucun aujourd'hui). À tester au minimum : provenance,
  lecture du user-agent, robots, regroupement en visites, validation des
  messages, bornes des périodes.
- Les API Next à utiliser, après lecture des guides de
  `node_modules/next/dist/docs/` (proxy, route handlers, `after`,
  authentification avec Cache Components, layouts racines multiples).

## 9. Mise en place par Gédéon (à la main, dans Vercel)

1. Projet → Storage → créer une base **Neon**, offre gratuite, région
   Francfort, reliée au projet. Vercel ajoute `DATABASE_URL`.
2. Dans Neon, créer une branche `dev` pour le développement local.
3. Projet → Settings → Functions : région Francfort.
4. Projet → Settings → Environment Variables : `ADMIN_PATH` (le chemin
   choisi, sans barre oblique), `ADMIN_PASSWORD`, `APP_SECRET` (au moins 32
   caractères aléatoires).
5. En local : les mêmes variables dans `.env.local` (déjà ignoré par git),
   avec l'adresse de la branche `dev`.

Vercel Blob sera créé à l'étape 2.

## 10. Comment on sait que ça marche

1. Ouvrir le site en navigation privée avec `?ref=test`, visiter un projet,
   télécharger le CV : la visite apparaît dans l'admin en quelques secondes,
   avec le bon lieu, le bon appareil, le lien « test » et le parcours dans
   l'ordre avec les temps passés.
2. Connecté à l'admin, naviguer sur le site dans le même navigateur : aucune
   nouvelle visite.
3. Une requête avec un user-agent de robot : rien n'est enregistré.
4. La route interne de l'admin demandée directement : 404. Six mots de passe
   faux d'affilée : connexion bloquée.
5. Base de données coupée : le site public s'affiche normalement, sans erreur
   dans la console.
6. Scores Lighthouse de l'accueil relevés avant et après : pas de baisse.
7. `pnpm build` et `pnpm lint` passent ; les tests passent.
8. Recherche dans le dépôt : ni l'adresse de l'admin, ni secret.
