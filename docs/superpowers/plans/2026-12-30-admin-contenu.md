# Admin, étape 2 : contenu, barre latérale et mode clair — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gérer les projets et les textes de présentation depuis l'admin, en français et en anglais, avec envoi de médias, dans un admin à barre latérale et à deux thèmes.

**Architecture:** Un petit moteur décrit chaque formulaire par une « forme » (champs, listes, langues) et sert à la fois à valider sur le serveur et à dessiner le formulaire. Les projets et les textes vivent dans deux tables ; le site public les lit par une seule fonction mise en cache (`'use cache'` + `cacheTag`), que chaque enregistrement rafraîchit avec `updateTag`. Sans base, ou si elle ne répond pas, le contenu du code sert de secours.

**Tech Stack:** Next.js 16.4.6 (App Router, Cache Components), React 19.3, Tailwind 4, Drizzle ORM 0.45 + Neon, `@vercel/blob` 3.0.1, Vitest 5 + PGlite.

**Spec:** `docs/superpowers/specs/2026-12-30-admin-contenu-design.md` — à lire avant de commencer ; ce plan en découle et ne la répète pas. L'étape 1 : `docs/superpowers/specs/2026-12-30-admin-suivi-visites-design.md`.

## Global Constraints

- **Lire le guide avant de coder** (`AGENTS.md`) : `node_modules/next/dist/docs/01-app/`. Utiles ici : `03-api-reference/01-directives/use-cache.md`, `04-functions/{cacheLife,cacheTag,updateTag,generate-static-params}.md`, `03-file-conventions/{proxy,route}.md`, `05-config/01-next-config-js/images.md`.
- **Dépôt public** : aucun fichier (code, test, doc, message de commit) ne contient l'adresse de l'admin, un mot de passe ou un secret. Dans les tests : chemin `porte-test-123`, secret `test-secret-0123456789abcdef0123456789abcdef`.
- **Rien chez le visiteur public** : ni cookie ni stockage. Seules les pages de l'admin écrivent le thème et l'état de la barre.
- **Le site public se construit et tourne sans `DATABASE_URL`** ; une base en panne ne provoque ni erreur ni attente sur la page d'un projet en ligne.
- Cache : une seule étiquette, `site-content` ; durée `max` quand la base a répondu, `minutes` sinon (jamais `seconds` : exclue du prérendu).
- Valeurs de la spec : adresse de projet `^[a-z0-9-]{2,40}$` ; couleur `^#[0-9a-fA-F]{6}$` ; lien `https://` ; images JPEG/PNG/WebP/AVIF 8 Mo ; vidéos MP4/WebM 50 Mo ; 8 écrans de téléphone, 12 aperçus ; longueurs et nombres d'éléments des sections 5.4 et 5.5.
- Une seule dépendance d'exécution ajoutée : `@vercel/blob`. Pas de bibliothèque de formulaires ni de validation.
- Interface de l'admin en français. Identifiants et commentaires de code en anglais.
- Toute action serveur commence par `await requireAdmin()` et valide elle-même ce qu'elle reçoit.
- Avec Cache Components, lire `cookies()`, `headers()` ou `searchParams` hors d'un `<Suspense>` est une erreur de build.
- pnpm. Un commit par tâche sur `feat/admin-suivi-visites`. Ne pas pousser avant la fin.
- Chaque tâche se termine par `pnpm test`, `pnpm typecheck`, `pnpm lint` et `env -u DATABASE_URL pnpm build` verts.

## Review Focus

Cas que la spec implique sans les nommer, du plus probable au moins probable. Chacun a son test dans la tâche indiquée.

1. **Postgres réordonne les clés d'un JSON** : après « Publier », le projet ne doit pas apparaître « modifications non publiées » parce que le brouillon et la version publiée ont été relus dans un autre ordre (tâche 4).
2. **Projet tout juste publié, liste d'adresses en mémoire plus ancienne** : sa page ne doit pas répondre 404 (tâche 6).
3. **Brouillon à moitié traduit** : il s'enregistre, mais « Publier » le refuse en nommant le champ et la langue (tâches 1 et 3).
4. **Valeurs hostiles dans une charge forgée** : lien `javascript:`, média `//autre-site/x.jpg`, caractères de contrôle, listes française et anglaise de longueurs différentes : refus, sans exception (tâches 1 et 3).
5. **Base injoignable pendant une régénération** : le contenu du code, sans exception ni page d'erreur (tâche 5).

---

## Structure des fichiers

```
src/lib/content/
  shape.ts            moteur : formes, validation d'une paire fr/en, opérations de liste
  sections.ts         formes des 9 rubriques, textes d'origine, fusion dans le dictionnaire
  project.ts          forme d'un projet, conversions, règles des médias, contrôle de publication
  store.ts            lecture et écriture des deux tables
  load.ts             contenu du site depuis la base, avec secours sur le code
  cached.ts           lecture mise en cache pour les pages publiques
  slug-gate.ts        liste en mémoire des adresses de projets en ligne, pour le proxy
src/lib/admin/
  content-actions.ts  actions serveur des pages Projets et Présentation
  prefs.ts            thème et état de la barre (navigateur)
src/components/
  case-study.tsx      page d'un projet, partagée entre le site et l'aperçu
  admin/sidebar.tsx, theme-script.ts, shape-editor.tsx, section-form.tsx,
        project-list.tsx, project-form.tsx, media-editor.tsx
src/app/backoffice/(app)/
  presentation/page.tsx
  projets/page.tsx, projets/[slug]/page.tsx, projets/[slug]/apercu/page.tsx
  medias/envoi/route.ts
drizzle/0001_*.sql
```

---

### Task 1: Moteur de formes

**Files:**
- Create: `src/lib/content/shape.ts`
- Test: `src/lib/content/shape.test.ts`

**Interfaces:**
- Produces:

```ts
export type TextShape = { type: "text"; label: string; max: number; area?: boolean; optional?: boolean;
  shared?: boolean; enOptional?: boolean; format?: "color" | "url" };
export type ObjectShape = { type: "object"; fields: Record<string, Shape> };
export type ListShape = { type: "list"; label: string; itemLabel: string; item: Shape; min: number; max: number };
export type Shape = TextShape | ObjectShape | ListShape;
export type Value = string | Value[] | { [key: string]: Value };
export type Pair = { fr: Value; en: Value };
export type Path = (string | number)[];
export type FieldError = { path: string; lang: Locale | null; message: string };
export type ParseResult = { ok: true; value: Pair } | { ok: false; errors: FieldError[] };
export type Mode = "draft" | "strict";

export function cleanText(input: unknown): string;
export function parsePair(shape: Shape, input: unknown, mode: Mode): ParseResult;
export function blank(shape: Shape): Value;
export function getAt(value: Value, path: Path): Value | undefined;
export function setText(pair: Pair, path: Path, lang: Locale | "both", text: string): Pair;
export function listInsert(pair: Pair, path: Path, item: Shape): Pair;
export function listRemove(pair: Pair, path: Path, index: number): Pair;
export function listMove(pair: Pair, path: Path, index: number, delta: -1 | 1): Pair;
```

Règles :
- `cleanText` : une chaîne ; les caractères de contrôle sont retirés, toute suite d'espaces (retours à la ligne et tabulations compris) devient une espace, puis `trim`. Tout ce qui n'est pas une chaîne donne `""`.
- `parsePair` reconstruit la valeur à partir de la forme : clés inconnues ignorées, types inattendus remplacés par la valeur vide. `shared` : `en` reprend `fr`. `enOptional` : `en` vide reprend `fr`.
- Toujours refusé : texte plus long que `max` ; `format` non respecté quand le texte n'est pas vide (`color` : `^#[0-9a-fA-F]{6}$` ; `url` : `new URL` réussit et `protocol === "https:"`) ; liste plus longue que `max` ; listes `fr` et `en` de longueurs différentes (erreur sur la liste, `lang: null`).
- En `strict` seulement : texte vide sans `optional` ; liste plus courte que `min`.
- `path` d'une erreur : clés et indices joints par des points (`"timeline.2.title"`), `lang` pour un texte (`null` pour un texte `shared` ou une liste).
- Messages : `"À remplir"`, `"{max} caractères au plus"`, `"Couleur : # suivi de 6 chiffres hexadécimaux"`, `"Adresse commençant par https://"`, `"{max} éléments au plus"`, `"Au moins {min}"`, `"Les deux langues doivent avoir le même nombre d'éléments"`.
- `blank` : `""`, objet de valeurs vides, `[]`. Les opérations de liste agissent sur `fr` et `en` ensemble et ne modifient pas leur argument.

- [ ] **Step 1: Write the failing tests** (`shape.test.ts`)

```ts
const person: ObjectShape = { type: "object", fields: {
  name: { type: "text", label: "Nom", max: 10, shared: true },
  bio: { type: "text", label: "Bio", max: 20 },
  site: { type: "text", label: "Site", max: 80, shared: true, format: "url", optional: true },
  tags: { type: "list", label: "Tags", itemLabel: "Tag", min: 1, max: 2, item: { type: "text", label: "Tag", max: 8, enOptional: true } },
} };
const input = { fr: { name: "Ada", bio: "Bonjour", site: "", tags: ["un"] }, en: { name: "x", bio: "Hello", site: "", tags: [""] } };
```

  - `cleans text`: `cleanText("  a\u0000b\n\tc  ")` → `"ab c"` ; `cleanText(42)` → `""`.
  - `a shared text is copied to English and an optional English name falls back`: `parsePair(person, input, "strict")` → `ok`, `value.en.name === "Ada"`, `value.en.tags` → `["un"]`.
  - `a draft may be incomplete`: `bio.en = ""`, `tags = []` des deux côtés → `"draft"` ok ; `"strict"` → erreurs `{ path: "bio", lang: "en", message: "À remplir" }` et `{ path: "tags", lang: null, message: "Au moins 1" }`.
  - `lengths, formats and counts are refused even in a draft`: `bio.fr` de 21 caractères → `"20 caractères au plus"` ; `site: "javascript:alert(1)"` et `"http://a.b"` → `"Adresse commençant par https://"` ; trois tags → `"2 éléments au plus"`.
  - `lists of different lengths are refused`: `fr.tags = ["a","b"]`, `en.tags = ["a"]` → erreur sur `tags`, `lang: null`.
  - `unknown keys and wrong types are dropped`: `parsePair(person, { fr: { name: 5, extra: 1, tags: "x" }, en: null }, "draft")` → ok, `value.fr` → `{ name: "", bio: "", site: "", tags: [] }`.
  - `input that is not an object is treated as blank`: `parsePair(person, "nope", "draft")` → ok.
  - `list operations keep both languages in step`: `listInsert` ajoute un élément vide des deux côtés ; `listMove(pair, ["tags"], 0, 1)` échange les deux premiers en `fr` et en `en` ; `listRemove` retire l'indice des deux côtés ; l'argument n'est pas modifié ; `listMove` hors bornes rend la paire inchangée.
  - `setText writes one language or both`.

- [ ] **Step 2: Run** `pnpm vitest run src/lib/content/shape.test.ts` — Expected: FAIL (module introuvable).
- [ ] **Step 3: Implement `shape.ts`.**
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** — `git add src/lib/content/shape.ts src/lib/content/shape.test.ts && git commit -m "Describe forms as shapes and validate both languages together"`

---

### Task 2: Rubriques de la présentation

**Files:**
- Create: `src/lib/content/sections.ts`
- Test: `src/lib/content/sections.test.ts`

**Interfaces:**
- Consumes: `Shape`, `ObjectShape`, `Pair`, `ParseResult`, `parsePair` (tâche 1) ; `dictionary`, `Dictionary` (`@/content/dictionary`).
- Produces:

```ts
export const SECTION_KEYS = ["meta", "hero", "terminal", "stats", "work", "about", "expertise", "stack", "contact"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];
export const SECTIONS: Record<SectionKey, { title: string; shape: ObjectShape }>;
export function isSectionKey(value: unknown): value is SectionKey;
export function sectionDefaults(key: SectionKey): Pair;
export function parseSection(key: SectionKey, input: unknown): ParseResult; // strict
export type SectionOverrides = Partial<Record<SectionKey, unknown>>;
export function buildDictionary(lang: Locale, overrides: SectionOverrides, projectSlugs: string[],
  onInvalid?: (key: SectionKey) => void): Dictionary;
```

Formes (titres en français ; nombres de la spec 5.4, longueurs de 5.5) :

| Clé | Titre | Champs |
| --- | --- | --- |
| `meta` | Référencement | `role` 120 ; `description` 300 (zone) |
| `hero` | Accroche | `status` 120 facultatif ; `titleBefore` 120 ; `titleAccent` 120 ; `intro` 600 (zone) |
| `terminal` | Terminal | `lines` 1–3 : `cmd` 60, `out` 1–3 textes de 120 |
| `stats` | Chiffres | `items` 4–4 : `value` 12, `label` 120 |
| `work` | Rubrique Projets | `title` 120 ; `intro` 600 (zone) |
| `about` | À propos | `title` 120 ; `bio` 1–5 zones de 1500 ; `facts` 3–3 : `label` 120, `value` 120 ; `timeline` 1–8 : `period` 120, `title` 120, `place` 120, `body` 600 (zone) |
| `expertise` | Expertise | `title` 120 ; `intro` 600 (zone) ; `items` 3–6 : `title` 120, `body` 600 (zone) |
| `stack` | Stack | `title` 120 ; `groups` 1–8 : `label` 120, `items` 1–12 textes de 40 `enOptional` |
| `contact` | Contact | `titleBefore` 120 ; `titleAccent` 120 ; `body` 600 (zone) |

- `stats` est un tableau dans le dictionnaire : sa forme l'enveloppe dans `items`.
- `sectionDefaults("terminal")` : toutes les lignes du code sauf la dernière. `buildDictionary` ajoute en dernière ligne `{ cmd: <cmd de la dernière ligne du code>, out: [slugs.map((s) => s + "/").join(" ")] }`, avec ou sans surcharge.
- `buildDictionary` part de `dictionary[lang]` ; chaque surcharge est repassée par `parseSection` ; valide, ses champs remplacent ceux de la rubrique (les autres champs, libellés compris, restent) ; invalide, elle est ignorée et `onInvalid(key)` est appelé.

- [ ] **Step 1: Write the failing tests**
  - `the defaults of every section pass their own rules`: pour chaque clé, `parseSection(key, sectionDefaults(key)).ok === true`.
  - `without overrides the dictionary is the code's, with the project line generated`: `buildDictionary("fr", {}, ["a", "b"])` → `hero`, `about`, `nav` égaux à `dictionary.fr` ; `terminal.lines.at(-1)` → `{ cmd: dictionary.fr.terminal.lines.at(-1).cmd, out: ["a/ b/"] }` ; `terminal.lines.length === dictionary.fr.terminal.lines.length`.
  - `an override replaces the editable fields and keeps the labels`: surcharge de `hero` avec `intro` modifié → `hero.intro` change dans la bonne langue, `hero.primary` inchangé.
  - `stats are replaced as a whole` ; `an empty badge is allowed` (`hero.status` vide des deux côtés → `parseSection` ok).
  - `an invalid override is ignored and reported`: surcharge `stats` à 3 éléments → dictionnaire d'origine pour `stats`, `onInvalid` appelé avec `"stats"`.
  - `a stack name without English uses the French one`.
  - `isSectionKey("constructor") === false`.
- [ ] **Step 2: Run** `pnpm vitest run src/lib/content/sections.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement `sections.ts`.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -m "Define the editable sections of the home page"`

---

### Task 3: Modèle d'un projet

**Files:**
- Create: `src/lib/content/project.ts`
- Test: `src/lib/content/project.test.ts`

**Interfaces:**
- Consumes: tâche 1 ; `Project`, `projects` (`@/content/projects`) ; `slugify` (`@/lib/admin/link-code`).
- Produces:

```ts
export type ProjectContent = Omit<Project, "slug">;
export type ProjectMedia = Project["media"];
export type ProjectForm = { text: Pair; media: ProjectMedia };
export const SLUG_PATTERN = /^[a-z0-9-]{2,40}$/;
export const PROJECT_SHAPE: ObjectShape;
export const MEDIA_LIMITS: { phones: 8; gallery: 12; imageBytes: number; videoBytes: number;
  imageTypes: readonly string[]; videoTypes: readonly string[] };
export function isMediaSrc(value: string): boolean;
export function toForm(content: ProjectContent): ProjectForm;
export function parseProject(input: unknown, mode: Mode):
  { ok: true; value: ProjectContent } | { ok: false; errors: FieldError[] };
export function parseStored(value: unknown): ProjectContent | null; // strict, for what the site shows
export function blankProject(name: string): ProjectContent;
export function sameContent(a: unknown, b: unknown): boolean; // key order does not matter
```

- `PROJECT_SHAPE` : `name` 60 partagé ; `year`, `kind`, `role`, `status` 120 ; `accentA`, `accentB` partagés `color` ; `tagline` 240 (zone) ; `summary` 600 (zone) ; `context` 1500 (zone) ; `built` 1–10 zones de 400 ; `highlights` 0–6 : `title` 120, `body` 600 (zone) ; `metrics` 0–4 : `value` 12 partagé, `label` 120 ; `stack` 1–20 textes de 40 partagés ; `links` 0–4 : `label` 60 partagé, `href` 300 partagé `url`.
- `toForm` / `parseProject` convertissent entre cette paire et `ProjectContent` (`accent: [accentA, accentB]`, `built: { fr, en }`, `metrics: { value, label: { fr, en } }[]`, `links` absent quand la liste est vide).
- `isMediaSrc` : un chemin du site (`/` puis autre chose que `/` ou `\`, sans espace) ou une URL `https:` dont l'hôte finit par `.public.blob.vercel-storage.com`.
- Média : `display` ∈ `screen | phones` ; `frame.kind` ∈ `browser | window`, `frame.label` ≤ 60 ; `video` `{ src, poster, width, height, alt }` ; `cover`, `phones[]`, `gallery[]` `{ src, width, height, alt }` ; `width`/`height` entiers de 1 à 20000 ; `alt` ≤ 200 par langue. Toujours refusé : `src`/`poster` non vide qui n'est pas un `isMediaSrc`, dimensions invalides, plus de 8 téléphones ou 12 aperçus, `display`/`frame.kind` inconnus (remplacés par `screen`/`browser`).
- En `strict` : `frame.label` rempli ; chaque média a `src`, dimensions et `alt` dans les deux langues, la vidéo a un `poster` ; `display: "screen"` exige une vidéo ou une couverture (`path: "media"`, `"Ajoute une vidéo ou une image de couverture"`) ; `display: "phones"` exige au moins 3 écrans (`"Au moins 3 écrans de téléphone"`).
- `blankProject(name)` : textes vides, `accent: ["#8b7bff", "#4de2f0"]`, `media: { display: "screen", frame: { kind: "browser", label: "" } }`.
- Chemins d'erreur des médias : `media.video.src`, `media.cover.alt` (+ `lang`), `media.phones.2.src`…

- [ ] **Step 1: Write the failing tests**
  - `every project of the site survives the round trip`: pour chaque projet du code, `parseProject(toForm(content), "strict")` → ok et `sameContent(value, content)`.
  - `a blank project saves as a draft but cannot be published`: `parseProject(toForm(blankProject("Nouveau")), "draft").ok` ; en `strict`, erreurs contenant `{ path: "tagline", lang: "fr" }`, `{ path: "built", lang: null }`, `{ path: "media", lang: null }`.
  - `a half-translated project names the field and the language`: Boble avec `summary.en = ""` → une seule erreur `{ path: "summary", lang: "en", message: "À remplir" }`.
  - `phones need three screens`: `display: "phones"` avec 2 écrans → erreur `path: "media.phones"`.
  - `media addresses outside the site and the store are refused`: `"//evil.example/x.jpg"`, `"https://evil.example/x.jpg"`, `"javascript:alert(1)"`, `"/\\evil"` refusés même en brouillon ; `"/projects/a/b.jpg"` et `"https://abc.public.blob.vercel-storage.com/x.jpg"` acceptés.
  - `sizes must be whole positive numbers` ; `a link must be https` (`http://…` refusé en brouillon).
  - `sameContent ignores key order`: `sameContent({ a: 1, b: [{ c: 2, d: 3 }] }, { b: [{ d: 3, c: 2 }], a: 1 })` → `true` ; ordre d'une liste différent → `false`.
  - `parseStored returns null for something that is not a project`.
- [ ] **Step 2: Run** `pnpm vitest run src/lib/content/project.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement `project.ts`.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** — `git commit -m "Model a project's draft and what publishing requires"`

---

### Task 4: Tables et écritures

**Files:**
- Modify: `src/db/schema.ts`
- Create: `drizzle/0001_*.sql` (par `pnpm db:generate`), `src/lib/content/store.ts`
- Test: `src/lib/content/store.test.ts`

**Interfaces:**
- Consumes: tâches 1 à 3 ; `Db` ; `createTestDb()` (`@/db/testing`).
- Produces (schéma) : `projects` (`slug` texte clé, `position` entier, `draft` jsonb non nul, `published` jsonb, `hidden` booléen défaut faux, `createdAt`, `updatedAt`, `publishedAt`) ; `siteSections` (`section` texte clé, `content` jsonb non nul, `updatedAt`).
- Produces (`store.ts`) :

```ts
export type ProjectRow = { slug: string; position: number; draft: ProjectContent; published: ProjectContent | null;
  hidden: boolean; updatedAt: Date; publishedAt: Date | null };
export type ProjectStatus = { state: "draft" | "online" | "hidden"; changed: boolean };
export function projectStatus(row: ProjectRow): ProjectStatus;
export function listProjects(db: Db): Promise<ProjectRow[]>;            // by position
export function findProject(db: Db, slug: string): Promise<ProjectRow | null>;
export function importProjects(db: Db, source: Project[]): Promise<number>; // 0 when the table is not empty
export function createProject(db: Db, input: { name: string; slug: string }):
  Promise<{ ok: true } | { ok: false; error: "name" | "slug" | "taken" }>;
export function saveDraft(db: Db, slug: string, form: unknown, newSlug?: string):
  Promise<{ ok: true; slug: string } | { ok: false; errors: FieldError[] } | { ok: false; error: "missing" | "slug" | "taken" | "fixed" }>;
export function publishProject(db: Db, slug: string, now: Date):
  Promise<{ ok: true } | { ok: false; errors: FieldError[] } | { ok: false; error: "missing" }>;
export function discardDraft(db: Db, slug: string): Promise<void>;
export function setHidden(db: Db, slug: string, hidden: boolean): Promise<void>;
export function moveProject(db: Db, slug: string, delta: -1 | 1): Promise<void>;
export function deleteDraft(db: Db, slug: string): Promise<boolean>;    // false when it was ever published
export function onlineProjects(db: Db): Promise<Project[] | null>;      // null: nothing imported yet
export function onlineSlugs(db: Db): Promise<string[] | null>;
export function projectNames(db: Db): Promise<Map<string, string>>;
export function readSections(db: Db): Promise<SectionOverrides>;
export function saveSection(db: Db, key: SectionKey, input: unknown): Promise<ParseResult>;
export function resetSection(db: Db, key: SectionKey): Promise<void>;
```

- `projectStatus` : `published === null` → `draft` ; sinon `hidden` → `hidden` ; sinon `online`. `changed` : `published !== null && !sameContent(draft, published)`.
- `importProjects` : dans une transaction, seulement si la table est vide ; chaque projet créé avec `draft = published`, `publishedAt = now`, positions `0…n-1`.
- `createProject` : nom nettoyé non vide de 60 caractères au plus, adresse `SLUG_PATTERN`, position en dernier, `draft = blankProject(name)`.
- `saveDraft` : `parseProject(form, "draft")` ; `newSlug` différent seulement si `published === null` (sinon `fixed`).
- `publishProject` : `parseProject(toForm(draft), "strict")` ; `published = draft` (valeur validée), `publishedAt = now`. Ne touche pas à `hidden`.
- `moveProject` : échange la position avec le voisin, dans une transaction ; sans voisin, rien.
- `onlineProjects` : `null` si la table n'a aucune ligne ; sinon les projets publiés et non masqués, dans l'ordre, chacun repassé par `parseStored` (un contenu invalide est écarté et `console.error("content", "project", slug)`).
- `projectNames` : pour chaque ligne, le nom publié, sinon celui du brouillon.

- [ ] **Step 1: Add the two tables to `schema.ts`, run `pnpm db:generate`** — Expected: un fichier `drizzle/0001_*.sql` avec deux `CREATE TABLE`, rien d'autre.
- [ ] **Step 2: Write the failing tests** (`store.test.ts`, une base PGlite par test)
  - `importing creates every project online, in order, once`: 7 lignes, toutes `{ state: "online", changed: false }` ; second appel → `0`.
  - `a published project read back from the database has no pending changes` (Review Focus 1) : `createProject`, `saveDraft` avec le formulaire de Boble, `publishProject`, puis `projectStatus(await findProject(...))` → `{ state: "online", changed: false }`.
  - `a new project is a draft at the end of the list` ; `a taken or malformed address is refused` (`"A"`, `"a"`, `"boble"` déjà pris).
  - `publishing an incomplete draft changes nothing and lists what is missing`.
  - `editing an online project leaves the published version alone until published`: `changed: true`, `onlineProjects` rend encore l'ancien résumé ; après `discardDraft`, `changed: false`.
  - `the address can change only before the first publication`.
  - `hiding removes a project from the site and publishing does not bring it back`.
  - `moving swaps two neighbours and stops at the ends`.
  - `only a never-published project can be deleted`.
  - `onlineProjects is null until something is imported` ; `a stored project that breaks the rules is left out` (ligne écrite directement avec `published: { name: 1 }`).
  - `names cover hidden projects and drafts`.
  - `a section is saved, read back and reset` ; `an invalid section is refused and not stored`.
- [ ] **Step 3: Run** `pnpm vitest run src/lib/content/store.test.ts` — Expected: FAIL.
- [ ] **Step 4: Implement `store.ts`.**
- [ ] **Step 5: Run** — Expected: PASS.
- [ ] **Step 6: Commit** — `git commit -m "Store projects and section texts"`

---

### Task 5: Le site public lit le contenu par le cache

**Files:**
- Create: `src/lib/content/load.ts`, `src/lib/content/cached.ts`, `src/components/case-study.tsx`
- Modify: `src/app/[lang]/page.tsx`, `src/app/[lang]/layout.tsx`, `src/app/[lang]/opengraph-image.tsx`, `src/app/[lang]/work/[slug]/page.tsx`, `src/app/sitemap.ts`, `src/components/hero.tsx`, `next.config.ts`
- Test: `src/lib/content/load.test.ts`, `src/components/case-study.test.tsx`

**Interfaces:**
- Consumes: tâches 2 à 4.
- Produces:

```ts
// load.ts
export type SiteContent = { projects: Project[]; dictionary: Record<Locale, Dictionary> };
export function codeContent(): SiteContent;
export function loadContent(db: Db): Promise<SiteContent>;
export function resolveContent(db: Db | null): Promise<{ content: SiteContent; fresh: boolean }>;
// cached.ts ("server-only")
export const CONTENT_TAG = "site-content";
export function getSiteContent(): Promise<SiteContent>;   // 'use cache'
export function getProjects(): Promise<Project[]>;
export function getProject(slug: string): Promise<Project | undefined>;
export function getDictionary(lang: Locale): Promise<Dictionary>;
// case-study.tsx
export function CaseStudy(props: { project: Project; next: Project; lang: Locale; t: Dictionary }): ReactNode;
```

- `loadContent` : `onlineProjects(db) ?? projects du code` ; `buildDictionary` par langue avec `readSections(db)` et les adresses des projets retenus ; une rubrique invalide est journalisée (`console.error("content", "section", key)`).
- `resolveContent` : sans base → `{ content: codeContent(), fresh: true }` ; erreur → `{ content: codeContent(), fresh: false }` et `console.error("content", <code ou nom de l'erreur>)` (jamais le message : il peut porter l'adresse de la base).
- `getSiteContent` : `'use cache'`, `cacheTag(CONTENT_TAG)`, `cacheLife(fresh ? "max" : "minutes")`.
- `generateStaticParams` de la page projet : les projets de `getProjects()` × langues ; liste vide → `[{ lang: defaultLocale, slug: "-" }]` (au moins un paramètre exigé), que la page traite comme inconnu.
- `CaseStudy` reprend le JSX actuel de la page ; les rubriques Chiffres et Points techniques ne sont rendues que si leur liste n'est pas vide.
- `Hero` : le badge n'est rendu que si `site.available && t.status`.
- `next.config.ts` : `images.remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }]`.

- [ ] **Step 1: Write the failing tests**
  - `load.test.ts` — `without a database the content is the code's` (`resolveContent(null)` → `fresh: true`, 7 projets) ; `before the import the projects are the code's and saved texts already apply` ; `after the import the database decides: order, hidden projects, edits` ; `the terminal lists the projects that are online` ; `a database that fails gives the code's content and says so` (Review Focus 5 : `resolveContent` avec un faux `Db` dont `select` lève → `fresh: false`, 7 projets, aucune exception).
  - `case-study.test.tsx` — `a project without figures or highlights shows neither section` (`renderToStaticMarkup` : pas de `<dl` de chiffres, pas de titre de points techniques) ; `a full project shows its name, tagline and next project`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement `load.ts`, `cached.ts`, `case-study.tsx`, then switch the pages, the sitemap, the image config and the hero.**
- [ ] **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint && env -u DATABASE_URL pnpm build` — Expected: tout vert ; dans la sortie du build, `/[lang]` et `/[lang]/work/[slug]` restent prérendus, avec les 14 pages de projets.
- [ ] **Step 5: Commit** — `git commit -m "Read the site's content through one cached loader"`

---

### Task 6: Adresses de projets pour le proxy, le suivi et les libellés

**Files:**
- Create: `src/lib/content/slug-gate.ts`
- Modify: `src/proxy.ts`, `src/lib/tracking/page.ts`, `src/lib/tracking/record.ts`, `src/lib/admin/labels.ts`, `src/lib/admin/visits.ts`, `src/app/backoffice/(app)/page.tsx` (et les appelants des libellés)
- Test: `src/lib/content/slug-gate.test.ts`, `src/proxy.test.ts`, `src/lib/tracking/page.test.ts`, `src/lib/tracking/record.test.ts`, `src/lib/admin/labels.test.ts`

**Interfaces:**
- Consumes: `onlineSlugs`, `projectNames` (tâche 4).
- Produces:

```ts
// slug-gate.ts
export type SlugGate = { has(slug: string, defer?: (work: Promise<unknown>) => void): Promise<boolean> };
export function createSlugGate(options: { load: () => Promise<string[] | null>; fallback: readonly string[];
  now?: () => number; ttlMs?: number; missMs?: number; timeoutMs?: number }): SlugGate;
// page.ts
export function classifyPath(path: string, isProject: (slug: string) => boolean): PageInfo;
// labels.ts
export type ProjectNames = ReadonlyMap<string, string>;
export function pageLabel(kind: PageKind, projectSlug: string | null, names?: ProjectNames): string;
export function eventLabel(name: EventName, props: Record<string, string>, names?: ProjectNames): string;
```

- La liste de départ du portail est `fallback` (les adresses du code), datée de « jamais ». Défauts : `ttlMs` 60 000, `missMs` 5 000, `timeoutMs` 1 500.
- `has` : adresse connue → `true` tout de suite ; si la liste a plus de `ttlMs`, un rafraîchissement part en arrière-plan (`defer`, sans l'attendre). Adresse inconnue → si le dernier essai date de plus de `missMs`, rafraîchir **en attendant**, au plus `timeoutMs`, puis revérifier.
- Un rafraîchissement qui échoue, dépasse le délai ou rend `null` garde la liste en place. Deux appels simultanés partagent le même rafraîchissement.
- `proxy` devient `async (request, event?)` ; il passe `event?.waitUntil.bind(event)` comme `defer`. `load` : `getDb()` puis `onlineSlugs`, `null` sans base.
- `record.ts` : pour un chemin `/xx/work/yy`, `isProject` interroge la table dans la transaction en cours (`onlineSlugs`) et retombe sur les adresses du code quand elle rend `null`.
- Libellés : `names` d'abord, puis le nom du code, puis l'adresse.

- [ ] **Step 1: Write the failing tests**
  - `slug-gate.test.ts` — `a known address never waits for the database` (`load` jamais résolu → `has("boble")` répond `true`) ; `a just-published project is found by refreshing on a miss` (Review Focus 2) ; `misses do not query more than once per interval` ; `a stale list is refreshed in the background` (`defer` appelé, la liste suivante ne contient plus le projet masqué) ; `a failing or slow database keeps the last list` ; `nothing imported keeps the code's addresses`.
  - `proxy.test.ts` — les tests existants avec `await` ; `an unknown case study is still sent to the missing page`.
  - `page.test.ts` — `a project page counts only when the address is online`.
  - `record.test.ts` — `a visit to a project created in the admin is recorded as a project page`.
  - `labels.test.ts` — `names from the database win, then the code's, then the address`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full gate — Expected: tout vert.
- [ ] **Step 5: Commit** — `git commit -m "Know which projects are online in the proxy, the tracking and the labels"`

---

### Task 7: Barre latérale et mode clair

**Files:**
- Create: `src/components/admin/sidebar.tsx`, `src/components/admin/theme-script.ts`, `src/lib/admin/prefs.ts`
- Delete: `src/components/admin/admin-nav.tsx`
- Modify: `src/app/globals.css`, `src/app/backoffice/layout.tsx`, `src/app/backoffice/(app)/layout.tsx`, `src/components/icons.tsx`, `src/components/admin/{copy-button,visit-list,visits-chart,bar-list}.tsx` (couleurs codées en dur)
- Test: `src/components/admin/sidebar.test.tsx`, `src/lib/admin/prefs.test.ts`

**Interfaces:**
- Produces:

```ts
// prefs.ts
export const THEME_KEY = "admin:theme"; export const NAV_KEY = "admin:nav";
export type Theme = "dark" | "light"; export type NavState = "open" | "collapsed";
export function parseTheme(value: string | null): Theme;       // anything else -> "dark"
export function parseNav(value: string | null): NavState;      // anything else -> "open"
// theme-script.ts
export const THEME_SCRIPT: string; // sets data-theme and data-nav on <html> from localStorage, before paint
// sidebar.tsx
export const NAV_ITEMS: readonly { segment: string | null; sub: string; label: string }[];
export function Sidebar(props: { base: string }): ReactNode;
```

- `NAV_ITEMS` : Vue d'ensemble (`""`), Visites (`/visites`), Liens (`/liens`), Projets (`/projets`), Présentation (`/presentation`).
- `<html>` de l'admin porte `data-theme` et `data-nav`, posés par le script en ligne (dans `<head>`, `suppressHydrationWarning` sur `<html>`). Tout l'état visuel réduit / ouvert vient du CSS (`@custom-variant nav-collapsed`), pas de l'état React : pas de clignotement.
- Thème clair : `html[data-theme="light"]` redéfinit les jetons `--color-*` et `color-scheme: light`. `.theme-dark` rétablit les jetons sombres (pour l'aperçu d'un projet, tâche 10).
- Sous 768 px : bande du haut avec « Admin » et un bouton « Menu » (`aria-expanded`, `aria-controls`), panneau par-dessus la page, fermé par Échap et au choix d'une entrée.
- Lire `frontend-design` avant de dessiner ; valider les couleurs du graphique sur le fond clair avec `scripts/validate_palette.js` du skill `dataviz`, et vérifier les contrastes des jetons clairs (4,5:1 texte, 3:1 graphique) par un test.

- [ ] **Step 1: Write the failing tests**
  - `prefs.test.ts` — `unknown values fall back to dark and open` ; `the script reads the two keys and sets both attributes` (le script évalué avec un faux `document`/`localStorage` pose `data-theme="light"` et `data-nav="collapsed"` ; un `localStorage` qui lève ne casse rien).
  - `sidebar.test.tsx` — `lists the five sections with the admin's address` ; `marks the current section` (`aria-current="page"`) ; `every entry keeps its name when collapsed` (texte présent dans le balisage, `title` sur le lien) ; `has the theme, collapse and sign-out controls`.
  - `theme.test.ts` (dans `src/app/`) — `light tokens keep text readable` : calcule le contraste WCAG des couples clair (`fg`, `muted`, `dim`, `acid`, `rose` sur `ink` et `surface` ; `ink` sur `acid`) lus dans `globals.css` → ≥ 4,5 ; `violet` sur `ink` → ≥ 3.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full gate — Expected: tout vert.
- [ ] **Step 5: Commit** — `git commit -m "Move the admin menu to a collapsible sidebar and add a light theme"`

---

### Task 8: Page « Présentation »

**Files:**
- Create: `src/lib/admin/content-actions.ts`, `src/components/admin/shape-editor.tsx`, `src/components/admin/section-form.tsx`, `src/app/backoffice/(app)/presentation/page.tsx`
- Test: `src/lib/admin/content-actions.test.ts`, `src/components/admin/shape-editor.test.tsx`

**Interfaces:**
- Consumes: tâches 1, 2, 4, 5 (`CONTENT_TAG`).
- Produces:

```ts
// content-actions.ts ("use server")
export type SaveState = { ok: true } | { ok: false; message: string; errors?: FieldError[] };
export function saveSectionAction(key: string, input: unknown): Promise<SaveState>;
export function resetSectionAction(key: string): Promise<SaveState>;
// shape-editor.tsx ("use client")
export function ShapeEditor(props: { shape: ObjectShape; value: Pair; onChange: (next: Pair) => void;
  errors: FieldError[]; idPrefix: string }): ReactNode;
// section-form.tsx ("use client")
export function SectionForm(props: { sectionKey: SectionKey; title: string; shape: ObjectShape;
  initial: Pair; defaults: Pair; edited: boolean }): ReactNode;
```

- Chaque action : `await requireAdmin()` ; clé inconnue → `{ ok: false, message: "Rubrique inconnue." }` ; sans base → `"Base de données non configurée."` ; erreur de base → `"Base de données injoignable. Réessaie dans un instant."` ; succès → `updateTag(CONTENT_TAG)` puis `refresh()`.
- `ShapeEditor` : un texte localisé = deux champs étiquetés « FR » et « EN » côte à côte (l'un sous l'autre sous 640 px) ; un texte `shared` = un champ ; `enOptional` = le champ EN porte le texte d'aide « si différent » ; `area` = `<textarea>` ; une liste = ses éléments numérotés avec « Monter », « Descendre », « Retirer » et un bouton « Ajouter … » (masqués quand `min === max`, désactivés aux bornes). L'erreur d'un champ s'affiche sous lui, reliée par `aria-describedby`.
- `SectionForm` : « Enregistrer » (désactivé sans modification), message « Enregistré » (`role="status"`), « Revenir au texte d'origine » (seulement si `edited`, après `confirm`-like en deux clics : le bouton devient « Confirmer »), avertissement `beforeunload` tant qu'il y a des modifications.
- La page charge `readSections` et montre les 9 rubriques ; sans base ou base injoignable, le même message que les autres pages.

- [ ] **Step 1: Write the failing tests**
  - `content-actions.test.ts` (mêmes mocks de frontière que `auth.test.ts`, base PGlite injectée par mock de `@/db/client`) — `without a session nothing is saved` (`requireAdmin` rejette → table vide) ; `a valid section is stored and the site's cache is refreshed` (`updateTag` appelé avec `"site-content"`) ; `an invalid section returns its field errors and stores nothing` ; `an unknown section is refused` ; `resetting removes the stored text`.
  - `shape-editor.test.tsx` — `a translated text has a French and an English field` ; `a shared text has one field` ; `a fixed-length list has no add or remove buttons` ; `an error is shown under its field and linked to it`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full gate — Expected: tout vert.
- [ ] **Step 5: Commit** — `git commit -m "Edit the home page's texts from the admin"`

---

### Task 9: Page « Projets » : liste, import, ordre, état

**Files:**
- Modify: `src/lib/admin/content-actions.ts`
- Create: `src/components/admin/project-list.tsx`, `src/app/backoffice/(app)/projets/page.tsx`
- Test: `src/lib/admin/content-actions.test.ts`, `src/components/admin/project-list.test.tsx`

**Interfaces:**
- Produces:

```ts
export function importProjectsAction(): Promise<void>;
export function createProjectAction(previous: SaveState | null, formData: FormData): Promise<SaveState>; // redirects on success
export function moveProjectAction(formData: FormData): Promise<void>;    // slug, delta
export function setHiddenAction(formData: FormData): Promise<void>;      // slug, hidden
export function deleteDraftAction(formData: FormData): Promise<void>;    // slug ; redirects to the list
export function ProjectList(props: { rows: { slug: string; name: string; status: ProjectStatus }[]; base: string;
  move: typeof moveProjectAction; setHidden: typeof setHiddenAction }): ReactNode;
```

- Libellés d'état : « Brouillon », « En ligne », « En ligne · modifications non publiées », « Masqué », « Masqué · modifications non publiées ».
- Table vide : les projets du code en lecture seule et le bouton « Importer les N projets du site » ; « Nouveau projet » n'apparaît qu'après.
- « Nouveau projet » : nom + adresse (prérenseignée par `slugify`, comme le formulaire des liens) ; erreurs « Donne un nom (60 caractères au plus). », « Adresse : minuscules, chiffres et tirets, 2 à 40 caractères. », « Cette adresse existe déjà. » ; succès → redirection vers `adminHref("/projets/<slug>")`.
- Import, ordre, masquer, remettre en ligne, supprimer : `updateTag(CONTENT_TAG)` puis `refresh()`.

- [ ] **Step 1: Write the failing tests**
  - actions — `importing fills the table and refreshes the site` ; `a new project needs a name and a free address` ; `hiding and showing refresh the site` ; `no action writes without a session`.
  - `project-list.test.tsx` — `shows each project's state in words` ; `the first row cannot go up and the last cannot go down` ; `a draft has no hide button`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full gate — Expected: tout vert.
- [ ] **Step 5: Commit** — `git commit -m "List, import, order and hide projects from the admin"`

---

### Task 10: Formulaire d'un projet et aperçu

**Files:**
- Modify: `src/lib/admin/content-actions.ts`
- Create: `src/components/admin/project-form.tsx`, `src/components/admin/media-editor.tsx`, `src/app/backoffice/(app)/projets/[slug]/page.tsx`, `src/app/backoffice/(app)/projets/[slug]/apercu/page.tsx`
- Test: `src/lib/admin/content-actions.test.ts`, `src/components/admin/media-editor.test.tsx`

**Interfaces:**
- Produces:

```ts
export type ProjectSaveState = { ok: true; slug: string } | { ok: false; message: string; errors?: FieldError[] };
export function saveDraftAction(slug: string, form: unknown, newSlug?: string): Promise<ProjectSaveState>;
export function publishProjectAction(slug: string, form: unknown): Promise<ProjectSaveState>; // saves, then publishes
export function discardDraftAction(slug: string): Promise<ProjectSaveState>;
export function MediaEditor(props: { value: ProjectMedia; onChange: (next: ProjectMedia) => void;
  errors: FieldError[]; uploadUrl: string | null }): ReactNode;
export function ProjectForm(props: { slug: string; initial: ProjectForm; status: ProjectStatus; base: string;
  uploadUrl: string | null }): ReactNode;
```

- `publishProjectAction` enregistre le brouillon reçu puis publie ; si la publication est refusée, le brouillon reste enregistré et la réponse porte les erreurs, message « Il manque des éléments pour publier. ».
- Le formulaire suit les huit parties de la spec 5.2 ; les sept premières sont un `ShapeEditor` sur `PROJECT_SHAPE` (regroupées par un tableau de noms de champs par partie), la huitième est `MediaEditor`. L'adresse est un champ à part, modifiable seulement en état « Brouillon ».
- Boutons : « Enregistrer le brouillon », « Aperçu » (lien, nouvel onglet, désactivé tant qu'il y a des modifications non enregistrées), « Publier », « Annuler les modifications » (si `changed`), « Masquer » / « Remettre en ligne », « Supprimer ce brouillon » (état « Brouillon », en deux clics). Un projet masqué affiche « Ce projet est masqué : publier ne le remet pas en ligne. »
- `MediaEditor` sans `uploadUrl` : chaque emplacement accepte l'adresse d'un fichier du site ; les dimensions sont lues en chargeant le fichier dans le navigateur ; le texte « Stockage des fichiers non configuré : indique l'adresse d'un fichier du site. » remplace les boutons d'envoi.
- Aperçu : `requireAdmin()`, lit le **brouillon**, `?lang=fr|en` (défaut `fr`, lu sous `<Suspense>`), rend `CaseStudy` dans un bloc `.theme-dark` avec les polices du site, précédé d'une bande « Aperçu du brouillon » (FR / EN, retour au formulaire). Projet inconnu → `notFound()`. `next` : le projet lui-même.

- [ ] **Step 1: Write the failing tests**
  - actions — `saving a draft does not change the site` (pas d'`updateTag`) ; `publishing a complete draft puts it online and refreshes the site` ; `publishing an incomplete draft keeps the draft and lists what is missing` ; `a published project's address cannot change` ; `discarding restores the published version` ; `no action writes without a session`.
  - `media-editor.test.tsx` — `without storage it asks for a site address and offers no upload` ; `shows one row per phone screen with both descriptions` ; `an error is shown on the media it names`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the full gate — Expected: tout vert.
- [ ] **Step 5: Commit** — `git commit -m "Edit, preview and publish a project from the admin"`

---

### Task 11: Envoi des médias

**Files:**
- Modify: `package.json` (`@vercel/blob`), `src/components/admin/media-editor.tsx`, `src/app/backoffice/(app)/projets/[slug]/page.tsx`
- Create: `src/lib/admin/uploads.ts`, `src/app/backoffice/(app)/medias/envoi/route.ts`
- Test: `src/lib/admin/uploads.test.ts`

**Interfaces:**
- Produces:

```ts
// uploads.ts
export type UploadKind = "image" | "video";
export function uploadRules(clientPayload: string | null):
  { allowedContentTypes: string[]; maximumSizeInBytes: number; addRandomSuffix: true } | null; // null: refused
export function uploadsEnabled(): boolean;          // BLOB_READ_WRITE_TOKEN is set
export function uploadPath(kind: UploadKind, fileName: string): string; // "projects/<kind>s/<clean-name>"
```

- Lire d'abord les déclarations de `@vercel/blob/client` installées (`handleUpload`, `upload`) : l'interface peut différer de ce plan.
- Route `POST` : pas de session → réponse 404 vide ; stockage non configuré → 503 ; sinon `handleUpload({ body, request, onBeforeGenerateToken })` où `onBeforeGenerateToken` rend `uploadRules(clientPayload)` ou lève. Pas de `onUploadCompleted` : l'adresse revient au navigateur, qui la range dans le brouillon.
- Navigateur : `upload(uploadPath(kind, file.name), file, { access: "public", handleUploadUrl, clientPayload: kind, multipart: file.size > 8 Mo })`. Type et taille vérifiés avant l'envoi avec les mêmes limites ; dimensions lues sur le fichier ; l'image d'attente d'une vidéo est tirée de sa première image (canvas → JPEG) et envoyée comme image, remplaçable.
- Pendant un envoi : progression affichée, bouton d'enregistrement désactivé. Erreur : « Envoi impossible : <raison>. » sous l'emplacement.

- [ ] **Step 1: `pnpm add @vercel/blob@3.0.1`**
- [ ] **Step 2: Write the failing tests** — `an image may be JPEG, PNG, WebP or AVIF up to 8 MB` ; `a video may be MP4 or WebM up to 50 MB` ; `any other payload is refused` (`null`, `"exe"`) ; `file names are reduced to safe characters` (`"../Écran 1 (final).PNG"` → `"projects/images/ecran-1-final.png"`).
- [ ] **Step 3: Run** `pnpm vitest run src/lib/admin/uploads.test.ts` — Expected: FAIL.
- [ ] **Step 4: Implement the rules, the route and the browser side.**
- [ ] **Step 5: Run** the full gate — Expected: tout vert.
- [ ] **Step 6: Commit** — `git commit -m "Upload images and videos straight to the file store"`

---

### Task 12: Documentation et vérification de bout en bout

**Files:**
- Modify: `README.md`, `docs/superpowers/specs/2026-12-30-admin-contenu-design.md` (si une décision a changé en route)

- [ ] **Step 1: README** — la partie « Admin » gagne : les pages Projets et Présentation, le stockage Blob (`BLOB_READ_WRITE_TOKEN`), la migration à passer avant le déploiement, le bouton d'import, le fait que le site retombe sur le contenu du code sans base.
- [ ] **Step 2: Gate** — `pnpm test && pnpm typecheck && pnpm lint && env -u DATABASE_URL pnpm build` — Expected: tout vert.
- [ ] **Step 3: Sans base** — `next start` sans `DATABASE_URL` : `/fr`, `/en`, `/fr/work/boble` répondent 200 ; `/fr/work/zzz` répond 404 ; le HTML de `/fr` contient les textes du code.
- [ ] **Step 4: Avec la base de test (PGlite, patch d'aperçu, jamais commité)** — dans le navigateur : connexion ; barre réduite puis agrandie, thème clair puis sombre, rechargement qui garde les deux ; largeur 390 px, menu ouvert puis fermé ; import (7 projets « En ligne ») ; un texte de l'accroche modifié puis lu sur `/fr` et `/en`, puis « Revenir au texte d'origine » ; nouveau projet enregistré incomplet, aperçu, refus de publier, complété avec des fichiers du site, publié : sa page répond 200, il est dans la liste de l'accueil, le terminal et `sitemap.xml` ; modification sans publication invisible sur le site ; masqué : 404 et absent de la liste ; une visite sur ce projet apparaît sous son nom dans « Visites ».
- [ ] **Step 5: Sans session** — chaque nouvelle adresse (`/projets`, `/presentation`, `/medias/envoi`, l'aperçu) sous le chemin interne répond comme une page manquante, et le chemin secret n'apparaît dans aucune réponse.
- [ ] **Step 6: Envoi réel** — seulement si `BLOB_READ_WRITE_TOKEN` est présent en local : une image de test envoyée, affichée, puis supprimée du stockage. Sinon, noter que ce contrôle attend la création du stockage.
- [ ] **Step 7: Commit** — `git commit -m "Document content management"`
