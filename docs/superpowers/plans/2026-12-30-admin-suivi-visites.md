# Admin, étape 1 : suivi des visites — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enregistrer les visites du portfolio sans rien stocker chez le visiteur, et les montrer dans un admin protégé, à une adresse secrète.

**Architecture:** Un petit module client envoie des messages à une route `POST /api/journal`, qui répond 204 puis écrit en base après la réponse. Toutes les règles (provenance, robots, regroupement en visites, validation) sont des fonctions pures testées à part ; l'écriture et les lectures passent par Drizzle et sont testées sur un Postgres en mémoire (PGlite). L'admin est un second layout racine (`src/app/backoffice`) atteint uniquement par une réécriture du proxy depuis le chemin secret `ADMIN_PATH`.

**Tech Stack:** Next.js 16.4.6 (App Router, Cache Components), React 19.3, Tailwind 4, Drizzle ORM 0.45 + `@neondatabase/serverless` 1.2 (Postgres Neon), Vitest 5 + PGlite 0.6 pour les tests.

**Spec:** `docs/superpowers/specs/2026-12-30-admin-suivi-visites-design.md` — à lire avant de commencer ; ce plan en découle et ne la répète pas.

## Global Constraints

- **Lire le guide avant de coder** (`AGENTS.md`) : `node_modules/next/dist/docs/01-app/`. Guides utiles : `03-api-reference/03-file-conventions/proxy.md`, `route.md`, `layout.md` ; `03-api-reference/04-functions/after.md`, `cookies.md`, `next-root-params.md` ; `02-guides/authentication-with-cache-components.md`, `forms.md` ; `01-getting-started/07-mutating-data.md`. Les bibliothèques Drizzle 0.45, Vitest 5 et PGlite 0.6 sont plus récentes que tes habitudes : lis leur doc avant d'écrire la config.
- **Dépôt public** : aucun fichier (code, test, doc, message de commit) ne contient l'adresse de l'admin, un mot de passe ou un secret. Dans les tests, le faux chemin est `porte-test-123` et le faux secret `test-secret-0123456789abcdef0123456789abcdef`.
- **Rien chez le visiteur** : pas de cookie, `localStorage` ni `sessionStorage` côté public. L'adresse IP n'est jamais enregistrée ni journalisée.
- **Le site public se construit et tourne sans `DATABASE_URL`** ; une base en panne ne provoque ni erreur ni ralentissement côté visiteur.
- Valeurs de la spec : pause de visite `30 min` ; session admin `30 jours` ; blocage après `5` échecs en `15 min` pendant `15 min` ; code de lien `^[a-z0-9-]{1,40}$`.
- Dépendances d'exécution ajoutées : `drizzle-orm` et `@neondatabase/serverless`, rien d'autre. Pas de bibliothèque de graphiques.
- Interface de l'admin en français. Identifiants et commentaires de code en anglais, comme le reste du dépôt.
- Avec Cache Components, lire `cookies()`, `headers()` ou `searchParams` hors d'un `<Suspense>` est une erreur de build.
- pnpm. Un commit par tâche sur la branche `feat/admin-suivi-visites`. Ne jamais pousser.
- Chaque tâche se termine par `pnpm test`, `pnpm typecheck`, `pnpm lint` et `pnpm build` verts.

## Review Focus

Cas que la spec implique sans les nommer, du plus probable au moins probable. Chacun a son test dans la tâche indiquée.

1. **`/?ref=acme` passe par la redirection de langue** : le code doit survivre jusqu'à `/fr?ref=acme`, sinon tous les liens personnalisés sont perdus (tâche 8).
2. **Navigateurs intégrés aux apps** (LinkedIn, Instagram, Facebook) : leur user-agent porte le nom de l'app ; ce sont des personnes, pas des robots (tâche 3).
3. **Villes accentuées** : Vercel les envoie encodées (`Lom%C3%A9`) ; un encodage invalide ne doit rien casser (tâche 2).
4. **Message reçu deux fois** (deux onglets, renvoi réseau) : ni seconde visite, ni page vue en double (tâche 5).
5. **Base injoignable pendant l'écriture** : la route répond quand même 204 et rien ne remonte au visiteur (tâche 6).

---

## Structure des fichiers

```
vitest.config.ts · drizzle.config.ts · vercel.json · drizzle/   (migrations SQL générées)
src/db/schema.ts        5 tables
src/db/client.ts        type Db, getDb()
src/db/testing.ts       createTestDb(), visitFixture()   (tests seulement)
src/lib/tracking/
  protocol.ts           limites, noms d'événements, TrackMessage, parseMessage
  page.ts               classifyPath
  source.ts             classifySource
  request.ts            isSameOrigin, readGeo, readIp
  user-agent.ts         isBot, parseUserAgent
  visitor.ts            utcDay, visitorHash
  visit.ts              decideVisit
  record.ts             recordMessage (transaction)
  journal.ts            trackingEnabled, prepareJournal
  client.ts             logique navigateur
src/app/api/journal/route.ts
src/components/tracker.tsx
src/lib/admin/
  config.ts             ADMIN_SEGMENT, adminPath, adminHref
  session.ts            jeton de session signé
  login.ts              checkPassword, originHash, attemptLogin
  auth.ts               isAdmin, requireAdmin        (server-only)
  actions.ts            "use server"
  period.ts · stats.ts · labels.ts · visits.ts · links.ts
src/app/backoffice/layout.tsx                    layout racine de l'admin
src/app/backoffice/connexion/page.tsx
src/app/backoffice/(app)/layout.tsx · page.tsx · visites/page.tsx · visites/[id]/page.tsx · liens/page.tsx
src/components/admin/   login-form, admin-nav, period-tabs, stat-tiles, visits-chart, bar-list, visit-list, link-form, copy-button
```

Modifiés : `package.json`, `src/proxy.ts`, `src/app/[lang]/layout.tsx`, `src/app/[lang]/not-found.tsx`, `src/app/[lang]/work/[slug]/page.tsx`, `src/components/{about,contact,project-stack,nav,footer}.tsx`, `src/content/dictionary.ts`, `README.md`.

Les modules `src/lib/**` testés n'importent pas `server-only` (Vitest ne le résout pas) ; seuls `auth.ts` et `actions.ts` le font.

---

### Task 1: Outils et base de données

**Files:**
- Create: `vitest.config.ts`, `drizzle.config.ts`, `src/db/schema.ts`, `src/db/client.ts`, `src/db/testing.ts`, `drizzle/` (généré)
- Modify: `package.json`
- Test: `src/db/schema.test.ts`

**Interfaces:**
- Produces:
  - `src/db/schema.ts` : tables `visits`, `pageviews`, `events`, `links`, `loginAttempts` ; types `Visit`, `NewVisit`, `Pageview`, `EventRow`, `Link` (`$inferSelect` / `$inferInsert`).
  - `src/db/client.ts` : `type Db = PgDatabase<PgQueryResultHKT, typeof schema>` ; `getDb(): Db | null`.
  - `src/db/testing.ts` : `createTestDb(): Promise<Db>` ; `visitFixture(overrides?: Partial<NewVisit>): NewVisit`.

- [ ] **Step 1: Installer et configurer**

```bash
pnpm add drizzle-orm@^0.45.4 @neondatabase/serverless@^1.2.2
pnpm add -D drizzle-kit@^0.31.11 vitest@^5.1.2 @electric-sql/pglite@^0.6.4
```

Scripts à ajouter dans `package.json` : `"test": "vitest run"`, `"typecheck": "tsc --noEmit"`, `"db:generate": "drizzle-kit generate"`, `"db:migrate": "drizzle-kit migrate"`.

`vitest.config.ts` : environnement `node`, `include: ["src/**/*.test.{ts,tsx}"]`, alias `@` vers `./src`, JSX automatique, `testTimeout: 20000`.

`drizzle.config.ts` : dialecte `postgresql`, schéma `./src/db/schema.ts`, sortie `./drizzle`, `DATABASE_URL` lu après `process.loadEnvFile(".env.local")` dans un `try` (le fichier peut manquer).

Si pnpm signale des scripts de build ignorés, les déclarer dans `allowBuilds` de `pnpm-workspace.yaml` avec `false`, sauf si un outil en a réellement besoin.

- [ ] **Step 2: Écrire le test qui échoue**

```ts
// src/db/schema.test.ts
test("deleting a visit removes its page views and events", async () => {
  const db = await createTestDb();
  const [visit] = await db.insert(visits).values(visitFixture()).returning();
  const [page] = await db.insert(pageviews).values({
    id: randomUUID(), visitId: visit.id, loadId: randomUUID(), path: "/fr",
    kind: "home", startedAt: new Date("2026-12-30T10:00:00Z"),
  }).returning();
  await db.insert(events).values({
    visitId: visit.id, pageviewId: page.id, name: "email_copy", at: new Date("2026-12-30T10:00:05Z"),
  });
  expect(page.durationMs).toBe(0);
  await db.delete(visits).where(eq(visits.id, visit.id));
  expect(await db.select().from(pageviews)).toHaveLength(0);
  expect(await db.select().from(events)).toHaveLength(0);
});

test("a link code is unique", async () => {
  const db = await createTestDb();
  await db.insert(links).values({ slug: "acme", label: "Acme" });
  await expect(db.insert(links).values({ slug: "acme", label: "Autre" })).rejects.toThrow();
});
```

- [ ] **Step 3: Lancer, vérifier l'échec** — `pnpm test src/db` → FAIL (modules absents).

- [ ] **Step 4: Écrire `src/db/schema.ts`**

Colonnes en `snake_case` en base, `camelCase` en TypeScript. Toutes les dates en `timestamp with time zone`.

| Table | Colonnes |
| --- | --- |
| `visits` | `id` uuid PK aléatoire · `visitorHash` text · `startedAt` · `lastSeenAt` · `landingPath` text · `lang` text? · `source` text · `referrerHost`? · `utmSource`? · `utmMedium`? · `utmCampaign`? · `ref`? · `country`? · `region`? · `city`? · `device` text · `os`? · `browser`? · `browserLang`? |
| `pageviews` | `id` uuid PK **fourni par le client** · `visitId` → visits (cascade) · `loadId` uuid · `path` text · `kind` text · `projectSlug`? · `startedAt` · `durationMs` integer défaut 0 |
| `events` | `id` uuid PK aléatoire · `visitId` → visits (cascade) · `pageviewId` → pageviews (cascade) · `name` text · `props` jsonb défaut `{}` · `at` |
| `links` | `slug` text PK · `label` text · `createdAt` défaut now · `archivedAt`? |
| `login_attempts` | `id` uuid PK aléatoire · `originHash` text · `at` |

`?` = nullable ; le reste est `NOT NULL`. Index : `visits(visitor_hash, last_seen_at)`, `visits(started_at)`, `visits(ref)`, `pageviews(visit_id)`, `pageviews(load_id)`, `events(visit_id)`, `events(name, at)`, `login_attempts(origin_hash, at)`.

- [ ] **Step 5: Générer la migration** — `pnpm db:generate` → un fichier SQL dans `drizzle/`, à committer.

- [ ] **Step 6: Écrire `src/db/client.ts` et `src/db/testing.ts`**

`getDb()` : `null` sans `DATABASE_URL` ; sinon un singleton paresseux `drizzle-orm/neon-serverless` sur un `Pool` de `@neondatabase/serverless` (il faut les transactions interactives, que le pilote HTTP n'a pas).

`createTestDb()` : PGlite en mémoire + migrations de `./drizzle` (`drizzle-orm/pglite/migrator`). `visitFixture()` : `visitorHash: "a".repeat(64)`, `startedAt` et `lastSeenAt` à `2026-12-30T10:00:00Z`, `landingPath: "/fr"`, `lang: "fr"`, `source: "Direct"`, `device: "desktop"`.

- [ ] **Step 7: Vérifier** — `pnpm test && pnpm typecheck && pnpm lint && pnpm build` → tout passe, sans `DATABASE_URL`.

- [ ] **Step 8: Commit**

```bash
git add package.json pnpm-lock.yaml pnpm-workspace.yaml vitest.config.ts drizzle.config.ts drizzle src/db
git commit -m "Add database schema, Drizzle setup and test tooling"
```

---

### Task 2: Protocole des messages et lecture de la requête

**Files:**
- Create: `src/lib/tracking/protocol.ts`, `page.ts`, `source.ts`, `request.ts`
- Test: `src/lib/tracking/protocol.test.ts`, `page.test.ts`, `source.test.ts`, `request.test.ts`

**Interfaces:**
- Produces:

```ts
// protocol.ts
export const EVENT_NAMES = ["cv_download", "email_copy", "email_open", "social_click",
  "project_open", "project_link", "lang_switch", "section_view"] as const;
export type EventName = (typeof EVENT_NAMES)[number];
export const SECTIONS = ["work", "about", "expertise", "stack", "contact"] as const;
export const REF_PATTERN = /^[a-z0-9-]{1,40}$/;
export const LIMITS = { bodyBytes: 4096, eventsPerMessage: 20, propsPerEvent: 6,
  text: 200, path: 300, referrer: 2000, durationMs: 10_800_000 } as const;
export type Arrival = { referrer: string | null; ref: string | null;
  utm: { source: string | null; medium: string | null; campaign: string | null } };
export type TrackEvent = { name: EventName; props: Record<string, string>; offsetMs: number };
export type TrackMessage = { load: string; page: { id: string; path: string };
  arrival: Arrival | null; durationMs: number; events: TrackEvent[] };
export function parseMessage(body: string): TrackMessage | null;

// page.ts
export type PageKind = "home" | "project" | "other";
export type PageInfo = { kind: PageKind; lang: "fr" | "en" | null; projectSlug: string | null };
export function classifyPath(path: string): PageInfo;

// source.ts
export function classifySource(input: { ref: string | null; utmSource: string | null;
  referrer: string | null; siteHost: string }): { source: string; referrerHost: string | null };

// request.ts
export function isSameOrigin(headers: Headers): boolean;
export function readGeo(headers: Headers): { country: string | null; region: string | null; city: string | null };
export function readIp(headers: Headers): string | null;
```

- [ ] **Step 1: Écrire les tests qui échouent**

```ts
// protocol.test.ts
const LOAD = "11111111-1111-4111-8111-111111111111";
const PAGE = "22222222-2222-4222-8222-222222222222";
const valid = { load: LOAD, page: { id: PAGE, path: "/fr" }, arrival: null, durationMs: 1200, events: [] };
const parse = (value: unknown) => parseMessage(JSON.stringify(value));

test("accepts a well-formed message", () => expect(parse(valid)).toEqual(valid));
test("rejects garbage", () => {
  expect(parseMessage("not json")).toBeNull();
  expect(parse([])).toBeNull();
  expect(parse({ ...valid, load: "nope" })).toBeNull();
  expect(parse({ ...valid, page: { id: PAGE, path: "fr" } })).toBeNull();
  expect(parse({ ...valid, page: { id: PAGE, path: "/" + "a".repeat(300) } })).toBeNull();
  expect(parseMessage(JSON.stringify(valid) + " ".repeat(4096))).toBeNull();
});
test("clamps the duration", () => {
  expect(parse({ ...valid, durationMs: 99_999_999 })?.durationMs).toBe(10_800_000);
  expect(parse({ ...valid, durationMs: -5 })?.durationMs).toBe(0);
  expect(parse({ ...valid, durationMs: 12.7 })?.durationMs).toBe(12);
});
test("drops unknown events and keeps the rest", () => {
  const events = [
    { name: "nope", props: {}, offsetMs: 1 },
    { name: "section_view", props: { section: "moon" }, offsetMs: 2 },
    { name: "cv_download", props: { lang: "fr", place: "about", n: 3 }, offsetMs: 3 },
  ];
  expect(parse({ ...valid, events })?.events).toEqual([
    { name: "cv_download", props: { lang: "fr", place: "about" }, offsetMs: 3 },
  ]);
});
test("keeps at most 20 events and truncates texts to 200", () => {
  const events = Array.from({ length: 25 }, () => ({ name: "email_copy", props: { x: "y".repeat(500) }, offsetMs: 0 }));
  const parsed = parse({ ...valid, events })!;
  expect(parsed.events).toHaveLength(20);
  expect(parsed.events[0].props.x).toHaveLength(200);
});
test("normalizes the arrival", () => {
  const arrival = { referrer: "", ref: "Acme", utm: { source: " news ", medium: "", campaign: null } };
  expect(parse({ ...valid, arrival })?.arrival).toEqual({
    referrer: null, ref: "acme", utm: { source: "news", medium: null, campaign: null } });
  expect(parse({ ...valid, arrival: { ...arrival, ref: "a b!" } })?.arrival?.ref).toBeNull();
});

// page.test.ts
test.each([
  ["/fr", { kind: "home", lang: "fr", projectSlug: null }],
  ["/en/", { kind: "home", lang: "en", projectSlug: null }],
  ["/fr/work/boble", { kind: "project", lang: "fr", projectSlug: "boble" }],
  ["/en/work/inconnu", { kind: "other", lang: "en", projectSlug: null }],
  ["/fr/ailleurs", { kind: "other", lang: "fr", projectSlug: null }],
  ["/ailleurs", { kind: "other", lang: null, projectSlug: null }],
])("classifies %s", (path, expected) => expect(classifyPath(path)).toEqual(expected));

// source.test.ts
const site = "gedeon.example";
const from = (referrer: string | null, extra = {}) =>
  classifySource({ ref: null, utmSource: null, referrer, siteHost: site, ...extra });
test("a personalized link wins over everything", () =>
  expect(from("https://www.linkedin.com/feed/", { ref: "acme", utmSource: "x" }))
    .toEqual({ source: "Lien personnalisé", referrerHost: "linkedin.com" }));
test("utm_source comes next", () => {
  expect(from("https://news.ycombinator.com/", { utmSource: "linkedin" }).source).toBe("LinkedIn");
  expect(from(null, { utmSource: "newsletter" }).source).toBe("Newsletter");
});
test.each([
  ["https://www.linkedin.com/feed/", "LinkedIn"], ["https://lnkd.in/abc", "LinkedIn"],
  ["https://www.google.fr/", "Google"], ["https://github.com/GedeonRO", "GitHub"],
  ["https://t.co/xyz", "X"], ["https://l.facebook.com/l.php", "Facebook"],
  ["https://l.instagram.com/", "Instagram"], ["https://web.whatsapp.com/", "WhatsApp"],
  ["https://www.bing.com/search", "Bing"], ["https://duckduckgo.com/", "DuckDuckGo"],
  ["https://blog.example.org/post", "blog.example.org"],
])("%s → %s", (referrer, source) => expect(from(referrer).source).toBe(source));
test("nothing, garbage or the site itself is Direct", () => {
  expect(from(null)).toEqual({ source: "Direct", referrerHost: null });
  expect(from("not a url")).toEqual({ source: "Direct", referrerHost: null });
  expect(from(`https://${site}/fr`)).toEqual({ source: "Direct", referrerHost: null });
});

// request.test.ts
const h = (init: Record<string, string>) => new Headers(init);
test("same origin", () => {
  expect(isSameOrigin(h({ host: "a.dev", origin: "https://a.dev", "sec-fetch-site": "same-origin" }))).toBe(true);
  expect(isSameOrigin(h({ host: "a.dev" }))).toBe(true);
  expect(isSameOrigin(h({ host: "a.dev", origin: "https://evil.dev" }))).toBe(false);
  expect(isSameOrigin(h({ host: "a.dev", origin: "https://a.dev", "sec-fetch-site": "cross-site" }))).toBe(false);
  expect(isSameOrigin(h({ host: "internal", "x-forwarded-host": "a.dev", origin: "https://a.dev" }))).toBe(true);
});
test("geo comes from Vercel headers, decoded", () => {
  expect(readGeo(h({ "x-vercel-ip-country": "TG", "x-vercel-ip-country-region": "M", "x-vercel-ip-city": "Lom%C3%A9" })))
    .toEqual({ country: "TG", region: "M", city: "Lomé" });
  expect(readGeo(h({ "x-vercel-ip-city": "S%C3%A3o%20Paulo" })).city).toBe("São Paulo");
  expect(readGeo(h({ "x-vercel-ip-city": "%E0%A4%A" })).city).toBe("%E0%A4%A");
  expect(readGeo(h({}))).toEqual({ country: null, region: null, city: null });
});
test("ip", () => {
  expect(readIp(h({ "x-real-ip": "203.0.113.7" }))).toBe("203.0.113.7");
  expect(readIp(h({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  expect(readIp(h({}))).toBeNull();
});
```

- [ ] **Step 2: Lancer, vérifier l'échec** — `pnpm test src/lib/tracking` → FAIL.

- [ ] **Step 3: Implémenter les quatre modules**

- `parseMessage` : `null` si le corps dépasse `LIMITS.bodyBytes` octets, n'est pas un objet JSON, si `load` ou `page.id` ne sont pas des UUID, si `page.path` ne commence pas par `/` ou dépasse `LIMITS.path`. Le reste est nettoyé, pas rejeté : espaces de bord retirés, chaînes vides → `null`, textes coupés à leur limite, valeurs non textuelles des `props` écartées, `ref` mis en minuscules puis validé par `REF_PATTERN` (invalide → `null`).
- `classifyPath` : un projet n'est reconnu que si son `slug` existe (`getProject` de `@/content/projects`).
- `classifySource`, dans l'ordre de la spec §5.3. `referrerHost` : hôte sans `www.`, `null` s'il est invalide ou égal à `siteHost`. Sites connus, sous-domaines compris : `linkedin.com`, `lnkd.in` → LinkedIn ; tout hôte qui commence par `google.` ou contient `.google.` → Google ; `github.com` → GitHub ; `t.co`, `x.com`, `twitter.com` → X ; `facebook.com`, `fb.com` → Facebook ; `instagram.com` → Instagram ; `wa.me`, `whatsapp.com` → WhatsApp ; `bing.com` → Bing ; `duckduckgo.com` → DuckDuckGo. Un `utm_source` qui correspond à un nom connu prend ce libellé ; sinon sa valeur avec une majuscule initiale.
- `isSameOrigin` : faux si `sec-fetch-site` existe et n'est pas `same-origin` ; faux si `origin` existe et que son hôte diffère de `x-forwarded-host ?? host` ; vrai sinon.

- [ ] **Step 4: Vérifier** — `pnpm test && pnpm typecheck && pnpm lint` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/tracking
git commit -m "Add tracking message protocol, source and request parsing"
```

---

### Task 3: Identité du visiteur

**Files:**
- Create: `src/lib/tracking/user-agent.ts`, `visitor.ts`, `visit.ts`
- Test: `src/lib/tracking/user-agent.test.ts`, `visitor.test.ts`, `visit.test.ts`

**Interfaces:**
- Produces:

```ts
// user-agent.ts
export type Device = "mobile" | "tablet" | "desktop";
export function isBot(userAgent: string | null): boolean;
export function parseUserAgent(userAgent: string): { device: Device; os: string | null; browser: string | null };

// visitor.ts
export function utcDay(now: Date): string; // "2026-12-30"
export function visitorHash(input: { secret: string; day: string; ip: string; userAgent: string }): string;

// visit.ts
export const VISIT_GAP_MS = 30 * 60 * 1000;
export type VisitRef = { id: string; ref: string | null; lastSeenAt: Date };
export type VisitDecision = { kind: "reuse"; visitId: string } | { kind: "create"; inheritFrom: string | null };
export function decideVisit(input: { now: Date; isArrival: boolean; arrivalRef: string | null;
  latest: VisitRef | null; loadVisit: VisitRef | null }): VisitDecision;
```

- [ ] **Step 1: Écrire les tests qui échouent**

```ts
// user-agent.test.ts
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const MAC_CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const WIN_EDGE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const ANDROID_TAB = "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const IPAD = "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const LINUX_FF = "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0";
const LINKEDIN_APP = `${IPHONE.replace(" Version/18.1", "")} [LinkedInApp]/9.30.1`;
const INSTAGRAM_APP = `${ANDROID} Instagram 350.0.0.0 Android`;
const FACEBOOK_APP = `${IPHONE.replace(" Version/18.1", "")} [FBAN/FBIOS;FBAV/480.0]`;

test.each([
  [IPHONE, { device: "mobile", os: "iOS", browser: "Safari" }],
  [MAC_CHROME, { device: "desktop", os: "macOS", browser: "Chrome" }],
  [WIN_EDGE, { device: "desktop", os: "Windows", browser: "Edge" }],
  [ANDROID, { device: "mobile", os: "Android", browser: "Chrome" }],
  [ANDROID_TAB, { device: "tablet", os: "Android", browser: "Chrome" }],
  [IPAD, { device: "tablet", os: "iOS", browser: "Safari" }],
  [LINUX_FF, { device: "desktop", os: "Linux", browser: "Firefox" }],
  ["something odd", { device: "desktop", os: null, browser: null }],
])("parses %s", (ua, expected) => expect(parseUserAgent(ua)).toEqual(expected));

test("in-app browsers are people", () => {
  for (const ua of [LINKEDIN_APP, INSTAGRAM_APP, FACEBOOK_APP, IPHONE, MAC_CHROME]) expect(isBot(ua)).toBe(false);
  expect(parseUserAgent(LINKEDIN_APP).device).toBe("mobile");
});
test.each([
  null, "", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/140.0.0.0 Safari/537.36",
  `${MAC_CHROME} Chrome-Lighthouse`, "curl/8.7.1", "python-requests/2.32", "Mozilla/5.0 (compatible; AhrefsBot/7.0)",
])("%s is a bot", (ua) => expect(isBot(ua)).toBe(true));

// visitor.test.ts
const base = { secret: "test-secret-0123456789abcdef0123456789abcdef", day: "2026-12-30", ip: "203.0.113.7", userAgent: "UA" };
test("is a stable 64-char hex that hides its inputs", () => {
  const hash = visitorHash(base);
  expect(hash).toMatch(/^[0-9a-f]{64}$/);
  expect(visitorHash(base)).toBe(hash);
  expect(hash).not.toContain("203");
});
test("changes with the day, the ip, the browser and the secret", () => {
  const hash = visitorHash(base);
  for (const change of [{ day: "2026-12-31" }, { ip: "203.0.113.8" }, { userAgent: "UB" }, { secret: "x".repeat(40) }])
    expect(visitorHash({ ...base, ...change })).not.toBe(hash);
});
test("utcDay", () => expect(utcDay(new Date("2026-12-30T23:59:59Z"))).toBe("2026-12-30"));

// visit.test.ts
const now = new Date("2026-12-30T12:00:00Z");
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
const v = (id: string, minutes: number, ref: string | null = null): VisitRef => ({ id, ref, lastSeenAt: ago(minutes) });
const decide = (input: Partial<Parameters<typeof decideVisit>[0]>) =>
  decideVisit({ now, isArrival: false, arrivalRef: null, latest: null, loadVisit: null, ...input });

test("first message of a visitor creates a visit", () =>
  expect(decide({ isArrival: true })).toEqual({ kind: "create", inheritFrom: null }));
test("the same page load stays in its visit", () =>
  expect(decide({ loadVisit: v("A", 5), latest: v("B", 1) })).toEqual({ kind: "reuse", visitId: "A" }));
test("30 minutes exactly is still the same visit, 31 is not", () => {
  expect(decide({ loadVisit: v("A", 30) })).toEqual({ kind: "reuse", visitId: "A" });
  expect(decide({ loadVisit: v("A", 31, "acme") })).toEqual({ kind: "create", inheritFrom: "A" });
});
test("a new page load without a code joins the open visit", () =>
  expect(decide({ isArrival: true, latest: v("A", 10, "acme") })).toEqual({ kind: "reuse", visitId: "A" }));
test("a new page load with a different code opens a visit", () => {
  expect(decide({ isArrival: true, arrivalRef: "acme", latest: v("A", 10) })).toEqual({ kind: "create", inheritFrom: null });
  expect(decide({ isArrival: true, arrivalRef: "acme", latest: v("A", 10, "other") })).toEqual({ kind: "create", inheritFrom: null });
});
test("reloading the same personalized link stays in the visit", () =>
  expect(decide({ isArrival: true, arrivalRef: "acme", latest: v("A", 10, "acme") })).toEqual({ kind: "reuse", visitId: "A" }));
test("a stale latest visit is not reused", () =>
  expect(decide({ isArrival: true, latest: v("A", 45) })).toEqual({ kind: "create", inheritFrom: null }));
test("a lost first message still attaches to the open visit", () =>
  expect(decide({ latest: v("A", 2) })).toEqual({ kind: "reuse", visitId: "A" }));
```

- [ ] **Step 2: Lancer, vérifier l'échec** — `pnpm test src/lib/tracking` → FAIL.

- [ ] **Step 3: Implémenter**

- `isBot` : vrai sans user-agent, ou s'il contient (sans casse) `bot`, `crawl`, `spider`, `slurp`, `headless`, `lighthouse`, `pagespeed`, `gtmetrix`, `pingdom`, `uptime`, `monitor`, `phantomjs`, `puppeteer`, `playwright`, `selenium`, `curl`, `wget`, `python`, `axios`, `node-fetch`, `go-http-client`, `okhttp`. Les noms d'apps (LinkedIn, Instagram, FBAN…) n'y figurent pas, volontairement.
- `parseUserAgent` : écrit à la main, sans dépendance. Ordre des navigateurs : Edge, Opera, Samsung Internet, Firefox, Chrome, Safari.
- `visitorHash` : HMAC-SHA256 (`node:crypto`), clé `secret`, message `day`, `ip` et `userAgent` séparés par un saut de ligne.
- `decideVisit`, « ouverte » voulant dire `now - lastSeenAt <= VISIT_GAP_MS` :
  1. `loadVisit` ouverte → la réutiliser.
  2. `loadVisit` fermée → créer, `inheritFrom: loadVisit.id`.
  3. `latest` ouverte, sauf si `isArrival` avec un `arrivalRef` non nul et différent de `latest.ref` → la réutiliser.
  4. sinon créer, `inheritFrom: null`.

- [ ] **Step 4: Vérifier** — `pnpm test && pnpm typecheck && pnpm lint` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/tracking
git commit -m "Add user-agent parsing, visitor fingerprint and visit grouping rules"
```

---

### Task 4: Accès admin — chemin, session, connexion

**Files:**
- Create: `src/lib/admin/config.ts`, `session.ts`, `login.ts`
- Test: `src/lib/admin/config.test.ts`, `session.test.ts`, `login.test.ts`

**Interfaces:**
- Consumes: `Db`, `loginAttempts`, `createTestDb` (tâche 1).
- Produces:

```ts
// config.ts
export const ADMIN_SEGMENT = "backoffice";
export function adminPath(): string | null;      // reads process.env.ADMIN_PATH at call time
export function adminHref(sub?: string): string; // "/<ADMIN_PATH><sub>", throws when unset

// session.ts
export const SESSION_COOKIE = "ga_admin";
export const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;
export type AdminEnv = { APP_SECRET?: string; ADMIN_PASSWORD?: string };
export function sessionKey(env: AdminEnv): string | null;
export function createSessionToken(key: string, now: Date): string; // "<expiry epoch seconds>.<hmac hex>"
export function verifySessionToken(token: string | undefined, key: string | null, now: Date): boolean;

// login.ts
export const MAX_FAILURES = 5;
export const FAILURE_WINDOW_MS = 15 * 60 * 1000;
export function checkPassword(candidate: string, expected: string): boolean;
export function originHash(secret: string, ip: string | null): string;
export type LoginResult = { ok: true; token: string } | { ok: false; reason: "unconfigured" | "blocked" | "invalid" };
export function attemptLogin(db: Db | null, input: { password: string; ip: string | null; now: Date; env: AdminEnv }): Promise<LoginResult>;
```

- [ ] **Step 1: Écrire les tests qui échouent**

```ts
// config.test.ts — vi.stubEnv / vi.unstubAllEnvs around each test
test("reads a valid path", () => {
  vi.stubEnv("ADMIN_PATH", "porte-test-123");
  expect(adminPath()).toBe("porte-test-123");
  expect(adminHref()).toBe("/porte-test-123");
  expect(adminHref("/visites")).toBe("/porte-test-123/visites");
});
test.each([undefined, "", "abc", "Porte-Test", "with/slash", "with.dot", "backoffice", "a".repeat(65)])(
  "%s is not a usable path", (value) => {
    vi.stubEnv("ADMIN_PATH", value as string);
    expect(adminPath()).toBeNull();
    expect(() => adminHref()).toThrow();
  });

// session.test.ts
const env = { APP_SECRET: "test-secret-0123456789abcdef0123456789abcdef", ADMIN_PASSWORD: "correct horse" };
const now = new Date("2026-12-30T12:00:00Z");
const days = (n: number) => new Date(now.getTime() + n * 86_400_000);
test("no key without both settings or with a short secret", () => {
  expect(sessionKey({})).toBeNull();
  expect(sessionKey({ APP_SECRET: env.APP_SECRET })).toBeNull();
  expect(sessionKey({ ...env, APP_SECRET: "short" })).toBeNull();
  expect(sessionKey(env)).toEqual(expect.any(String));
});
test("a token is valid for 30 days", () => {
  const key = sessionKey(env)!;
  const token = createSessionToken(key, now);
  expect(verifySessionToken(token, key, days(29))).toBe(true);
  expect(verifySessionToken(token, key, days(31))).toBe(false);
});
test("rejects missing, tampered or foreign tokens", () => {
  const key = sessionKey(env)!;
  const token = createSessionToken(key, now);
  const [expiry, signature] = token.split(".");
  expect(verifySessionToken(undefined, key, now)).toBe(false);
  expect(verifySessionToken("garbage", key, now)).toBe(false);
  expect(verifySessionToken(`${Number(expiry) + 999}.${signature}`, key, now)).toBe(false);
  expect(verifySessionToken(token, null, now)).toBe(false);
  expect(verifySessionToken(token, sessionKey({ ...env, ADMIN_PASSWORD: "changed" }), now)).toBe(false);
});

// login.test.ts
const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
const tryLogin = (db: Db | null, password: string, minutes = 0, ip = "203.0.113.7") =>
  attemptLogin(db, { password, ip, now: at(minutes), env });
test("checkPassword", () => {
  expect(checkPassword("correct horse", "correct horse")).toBe(true);
  expect(checkPassword("correct horsf", "correct horse")).toBe(false);
  expect(checkPassword("", "correct horse")).toBe(false);
});
test("the right password returns a valid token", async () => {
  const result = await tryLogin(await createTestDb(), "correct horse");
  expect(result.ok && verifySessionToken(result.token, sessionKey(env), now)).toBe(true);
});
test("unconfigured without database or settings", async () => {
  expect(await tryLogin(null, "correct horse")).toEqual({ ok: false, reason: "unconfigured" });
  expect(await attemptLogin(await createTestDb(), { password: "x", ip: null, now, env: {} }))
    .toEqual({ ok: false, reason: "unconfigured" });
});
test("five failures block for 15 minutes, even the right password", async () => {
  const db = await createTestDb();
  for (let i = 0; i < 5; i++) expect(await tryLogin(db, "wrong", i)).toEqual({ ok: false, reason: "invalid" });
  expect(await tryLogin(db, "correct horse", 5)).toEqual({ ok: false, reason: "blocked" });
  expect(await tryLogin(db, "correct horse", 18)).toEqual({ ok: false, reason: "blocked" });
  expect((await tryLogin(db, "correct horse", 20)).ok).toBe(true);
});
test("attempts while blocked do not extend the block, and other origins are unaffected", async () => {
  const db = await createTestDb();
  for (let i = 0; i < 5; i++) await tryLogin(db, "wrong", 0);
  await tryLogin(db, "wrong", 10);
  expect((await tryLogin(db, "correct horse", 16)).ok).toBe(true);
  for (let i = 0; i < 5; i++) await tryLogin(db, "wrong", 30);
  expect((await tryLogin(db, "correct horse", 31, "198.51.100.9")).ok).toBe(true);
});
test("a success clears earlier failures", async () => {
  const db = await createTestDb();
  for (let i = 0; i < 4; i++) await tryLogin(db, "wrong", 0);
  await tryLogin(db, "correct horse", 1);
  for (let i = 0; i < 4; i++) expect(await tryLogin(db, "wrong", 2)).toEqual({ ok: false, reason: "invalid" });
  expect(await db.select().from(loginAttempts)).toHaveLength(4);
});
test("the stored origin is not the ip", async () => {
  const db = await createTestDb();
  await tryLogin(db, "wrong");
  expect(JSON.stringify(await db.select().from(loginAttempts))).not.toContain("203.0.113.7");
});
```

- [ ] **Step 2: Lancer, vérifier l'échec** — `pnpm test src/lib/admin` → FAIL.

- [ ] **Step 3: Implémenter**

- `adminPath` : la valeur de `ADMIN_PATH` si elle respecte `^[a-z0-9-]{6,64}$` et n'est pas `ADMIN_SEGMENT` ; `null` sinon.
- `sessionKey` : `null` si `APP_SECRET` (32 caractères au moins) ou `ADMIN_PASSWORD` manque ; sinon HMAC-SHA256 de `"session:" + ADMIN_PASSWORD` avec `APP_SECRET`. Changer le mot de passe invalide donc les sessions.
- `verifySessionToken` et `checkPassword` comparent en temps constant (`timingSafeEqual` sur des empreintes de même longueur).
- `attemptLogin` : `unconfigured` sans base ou sans clé. **Bloqué** si les 5 derniers échecs de cette origine tiennent en 15 minutes et que le plus récent a moins de 15 minutes ; dans ce cas, ne rien vérifier et ne rien enregistrer. Mauvais mot de passe : enregistrer l'échec, supprimer ceux de plus de 24 h. Bon mot de passe : supprimer les échecs de cette origine.

- [ ] **Step 4: Vérifier** — `pnpm test && pnpm typecheck && pnpm lint` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/admin
git commit -m "Add admin path config, signed session and throttled login"
```

---

### Task 5: Enregistrement d'un message

**Files:**
- Create: `src/lib/tracking/record.ts`
- Test: `src/lib/tracking/record.test.ts`

**Interfaces:**
- Consumes: `TrackMessage`, `classifyPath`, `classifySource`, `Device`, `decideVisit`, `Db`, tables.
- Produces:

```ts
export const CAPS = { pageviewsPerVisitor: 300, eventsPerVisitor: 1500, visitsPerDay: 5000 } as const;
export type RecordInput = {
  now: Date; visitorHash: string; message: TrackMessage; siteHost: string;
  geo: { country: string | null; region: string | null; city: string | null };
  agent: { device: Device; os: string | null; browser: string | null };
  browserLang: string | null;
};
export function recordMessage(db: Db, input: RecordInput): Promise<void>;
```

- [ ] **Step 1: Écrire les tests qui échouent**

Aides du fichier de test : `HASH_A = "a".repeat(64)`, `HASH_B = "b".repeat(64)` ; `id(n)` renvoie un UUID déterministe ; `at(minutes)` une date à partir de `2026-12-30T12:00:00Z` ; `send(db, overrides)` appelle `recordMessage` avec, par défaut, `visitorHash: HASH_A`, `siteHost: "gedeon.example"`, `geo: { country: "FR", region: "IDF", city: "Paris" }`, `agent: { device: "mobile", os: "iOS", browser: "Safari" }`, `browserLang: "fr-FR"`, et un message `{ load: id(1), page: { id: id(10), path: "/fr" }, arrival: LINKEDIN, durationMs: 0, events: [] }` où `LINKEDIN = { referrer: "https://www.linkedin.com/feed/", ref: null, utm: { source: null, medium: null, campaign: null } }`. `arrive(ref)` renvoie une arrivée sans site d'origine avec ce code. `overrides.message` est fusionné dans le message par défaut, les autres clés de `overrides` remplacent les valeurs par défaut.

```ts
test("the first message creates a visit and a page view", async () => {
  const db = await createTestDb();
  await send(db);
  const [visit] = await db.select().from(visits);
  expect(visit).toMatchObject({ visitorHash: HASH_A, landingPath: "/fr", lang: "fr", source: "LinkedIn",
    referrerHost: "linkedin.com", ref: null, country: "FR", city: "Paris", device: "mobile", browserLang: "fr-FR" });
  expect(visit.startedAt).toEqual(at(0));
  expect(await db.select().from(pageviews)).toMatchObject([{ id: id(10), visitId: visit.id, loadId: id(1), kind: "home" }]);
});
test("the same message delivered twice changes nothing", async () => {
  const db = await createTestDb();
  await send(db); await send(db);
  expect(await db.select().from(visits)).toHaveLength(1);
  expect(await db.select().from(pageviews)).toHaveLength(1);
});
test("the duration only grows", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, { now: at(1), message: { durationMs: 40_000, arrival: null } });
  await send(db, { now: at(2), message: { durationMs: 9_000, arrival: null } });
  expect((await db.select().from(pageviews))[0].durationMs).toBe(40_000);
  expect((await db.select().from(visits))[0].lastSeenAt).toEqual(at(2));
});
test("an in-site navigation adds a page view to the visit", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, { now: at(3), message: { page: { id: id(11), path: "/fr/work/boble" }, arrival: null } });
  expect(await db.select().from(visits)).toHaveLength(1);
  expect((await db.select().from(pageviews)).find((p) => p.id === id(11)))
    .toMatchObject({ kind: "project", projectSlug: "boble" });
});
test("a reload or a new tab without a code joins the visit", async () => {
  const db = await createTestDb();
  await send(db, { message: { arrival: arrive("acme") } });
  await send(db, { now: at(5), message: { load: id(2), page: { id: id(12), path: "/fr" }, arrival: arrive(null) } });
  expect(await db.select().from(visits)).toMatchObject([{ ref: "acme", source: "Lien personnalisé" }]);
});
test("opening a personalized link starts a new visit", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, { now: at(5), message: { load: id(2), page: { id: id(12), path: "/fr" }, arrival: arrive("acme") } });
  const all = await db.select().from(visits).orderBy(visits.startedAt);
  expect(all.map((visit) => [visit.source, visit.ref])).toEqual([["LinkedIn", null], ["Lien personnalisé", "acme"]]);
});
test("a page opened after 31 idle minutes starts a visit that inherits the provenance", async () => {
  const db = await createTestDb();
  await send(db, { message: { arrival: { ...LINKEDIN, ref: "acme", utm: { source: "cv", medium: null, campaign: null } } } });
  await send(db, { now: at(31), message: { page: { id: id(11), path: "/fr/work/kory" }, arrival: null } });
  const all = await db.select().from(visits).orderBy(visits.startedAt);
  expect(all).toHaveLength(2);
  expect(all[1]).toMatchObject({ ref: "acme", source: "Lien personnalisé", referrerHost: "linkedin.com",
    utmSource: "cv", landingPath: "/fr/work/kory" });
});
test("a late message for a known page stays with its visit", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, { now: at(45), message: { durationMs: 5_000, arrival: null } });
  expect(await db.select().from(visits)).toHaveLength(1);
});
test("a lost first message still records, as Direct", async () => {
  const db = await createTestDb();
  await send(db, { message: { arrival: null, page: { id: id(10), path: "/en/work/boble" } } });
  expect(await db.select().from(visits)).toMatchObject([{ source: "Direct", landingPath: "/en/work/boble", lang: "en" }]);
});
test("events are stored against their page view", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, { now: new Date(at(0).getTime() + 8_000), message: { arrival: null, durationMs: 8_000, events: [
    { name: "section_view", props: { section: "work" }, offsetMs: 2_000 },
    { name: "cv_download", props: { lang: "fr", place: "about" }, offsetMs: 7_000 } ] } });
  const stored = await db.select().from(events).orderBy(events.at);
  expect(stored.map((event) => [event.name, event.props, event.pageviewId])).toEqual([
    ["section_view", { section: "work" }, id(10)], ["cv_download", { lang: "fr", place: "about" }, id(10)]]);
  expect(stored[1].at).toEqual(new Date(at(0).getTime() + 7_000));
});
test("another visitor cannot write into someone's page view or visit", async () => {
  const db = await createTestDb();
  await send(db);
  await send(db, { visitorHash: HASH_B, now: at(1), message: { arrival: null, durationMs: 99_000,
    events: [{ name: "email_copy", props: {}, offsetMs: 0 }] } });
  expect((await db.select().from(pageviews))[0].durationMs).toBe(0);
  expect(await db.select().from(events)).toHaveLength(0);
  expect(await db.select().from(visits)).toHaveLength(1);
});
test("a visitor over the page view cap is ignored", async () => {
  const db = await createTestDb();
  await send(db);
  const [visit] = await db.select().from(visits);
  await db.insert(pageviews).values(Array.from({ length: CAPS.pageviewsPerVisitor }, () => ({
    id: randomUUID(), visitId: visit.id, loadId: id(1), path: "/fr", kind: "home", startedAt: at(0) })));
  await send(db, { now: at(1), message: { page: { id: id(99), path: "/fr" }, arrival: null } });
  expect((await db.select().from(pageviews)).some((page) => page.id === id(99))).toBe(false);
});
```

- [ ] **Step 2: Lancer, vérifier l'échec** — `pnpm test src/lib/tracking/record` → FAIL.

- [ ] **Step 3: Implémenter `recordMessage`**

Une seule transaction, qui commence par `select pg_advisory_xact_lock(hashtextextended(<visitorHash>, 0))` pour que deux messages simultanés du même visiteur ne créent pas deux visites. Puis :

1. **Plafonds** : si ce visiteur a déjà `CAPS.pageviewsPerVisitor` pages vues ou `CAPS.eventsPerVisitor` événements, sortir.
2. **Page connue** (`page.id` existe) : si elle appartient à un autre visiteur, sortir. Sinon sa visite est la visite ; `durationMs` devient le plus grand des deux.
3. **Page nouvelle** : `loadVisit` = la visite de la page vue la plus récente de ce `load`, pour ce visiteur ; `latest` = la visite la plus récente de ce visiteur ; `decideVisit({ isArrival: message.arrival !== null, arrivalRef: message.arrival?.ref ?? null, … })`.
   - **Créer** : sortir si `CAPS.visitsPerDay` visites ont déjà commencé ce jour UTC. `landingPath` = `page.path`, `lang` de `classifyPath`. Avec `inheritFrom` : recopier `source`, `referrerHost`, `utm*` et `ref` de cette visite. Sinon, avec une arrivée : `classifySource`. Sinon : `source: "Direct"`.
   - Insérer la page vue (`startedAt: now`, `kind` et `projectSlug` de `classifyPath`).
4. `lastSeenAt` de la visite = `now`.
5. Insérer les événements : `at` = début de la page vue + `offsetMs`, sans dépasser `now`.

- [ ] **Step 4: Vérifier** — `pnpm test && pnpm typecheck && pnpm lint` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/tracking/record.ts src/lib/tracking/record.test.ts
git commit -m "Record tracking messages into visits, page views and events"
```

---

### Task 6: Route de collecte

**Files:**
- Create: `src/lib/tracking/journal.ts`, `src/app/api/journal/route.ts`
- Test: `src/lib/tracking/journal.test.ts`

**Interfaces:**
- Consumes: tâches 2, 3, 5 ; `SESSION_COOKIE`, `sessionKey`, `verifySessionToken`, `createSessionToken` (tâche 4) ; `getDb`.
- Produces:

```ts
export type JournalEnv = { DATABASE_URL?: string; VERCEL_ENV?: string; APP_SECRET?: string; ADMIN_PASSWORD?: string };
export function trackingEnabled(env: JournalEnv): boolean;
export function prepareJournal(request: Pick<Request, "headers" | "text">,
  deps: { db: Db | null; now: Date; env: JournalEnv }): Promise<(() => Promise<void>) | null>;
// the returned work never rejects
```

- [ ] **Step 1: Écrire les tests qui échouent**

Aides : `env = { DATABASE_URL: "postgres://test", APP_SECRET: "test-secret-0123456789abcdef0123456789abcdef", ADMIN_PASSWORD: "correct horse" }` ; `request(overrides)` renvoie `{ headers: new Headers(…), text: async () => body }` (pas un vrai `Request`, qui filtrerait `host`, `origin` et `cookie`) avec le message valide de la tâche 5 et les en-têtes `host: gedeon.example`, `origin: https://gedeon.example`, `user-agent` iPhone Safari, `x-real-ip: 203.0.113.7`, `accept-language: fr-FR,fr;q=0.9`, `x-vercel-ip-country: TG`, `x-vercel-ip-city: Lom%C3%A9` ; `overrides.headers` les remplace, `overrides.body` remplace le corps.

```ts
test("trackingEnabled", () => {
  expect(trackingEnabled(env)).toBe(true);
  expect(trackingEnabled({ ...env, VERCEL_ENV: "production" })).toBe(true);
  expect(trackingEnabled({ ...env, VERCEL_ENV: "preview" })).toBe(false);
  expect(trackingEnabled({ ...env, DATABASE_URL: undefined })).toBe(false);
});
test("a valid message is recorded with what the request tells", async () => {
  const db = await createTestDb();
  const work = await prepareJournal(request(), { db, now, env });
  await work!();
  const [visit] = await db.select().from(visits);
  expect(visit).toMatchObject({ country: "TG", city: "Lomé", device: "mobile", os: "iOS",
    browser: "Safari", browserLang: "fr-FR", source: "LinkedIn" });
  expect(visit.visitorHash).toMatch(/^[0-9a-f]{64}$/);
});
test("the ip address is stored nowhere", async () => {
  const db = await createTestDb();
  await (await prepareJournal(request(), { db, now, env }))!();
  const everything = JSON.stringify([await db.select().from(visits), await db.select().from(pageviews), await db.select().from(events)]);
  expect(everything).not.toContain("203.0.113.7");
});
test.each([
  ["a robot", { headers: { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" } }],
  ["no user-agent", { headers: { "user-agent": "" } }],
  ["another site", { headers: { origin: "https://evil.example" } }],
  ["an oversized body", { body: "x".repeat(5000) }],
  ["garbage", { body: "{" }],
])("%s is ignored", async (_label, overrides) => {
  const db = await createTestDb();
  expect(await prepareJournal(request(overrides), { db, now, env })).toBeNull();
});
test("the admin's own visits are ignored", async () => {
  const db = await createTestDb();
  const cookie = `other=1; ${SESSION_COOKIE}=${createSessionToken(sessionKey(env)!, now)}`;
  expect(await prepareJournal(request({ headers: { cookie } }), { db, now, env })).toBeNull();
  const forged = `${SESSION_COOKIE}=9999999999.deadbeef`;
  expect(await prepareJournal(request({ headers: { cookie: forged } }), { db, now, env })).not.toBeNull();
});
test("nothing is recorded outside production or without settings", async () => {
  const db = await createTestDb();
  expect(await prepareJournal(request(), { db, now, env: { ...env, VERCEL_ENV: "preview" } })).toBeNull();
  expect(await prepareJournal(request(), { db, now, env: { ...env, APP_SECRET: undefined } })).toBeNull();
  expect(await prepareJournal(request(), { db: null, now, env })).toBeNull();
});
test("a failing database never surfaces", async () => {
  const broken = { transaction: () => Promise.reject(new Error("down")) } as unknown as Db;
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const work = await prepareJournal(request(), { db: broken, now, env });
  await expect(work!()).resolves.toBeUndefined();
  expect(JSON.stringify(log.mock.calls)).not.toContain("203.0.113.7");
});
```

- [ ] **Step 2: Lancer, vérifier l'échec** — `pnpm test src/lib/tracking/journal` → FAIL.

- [ ] **Step 3: Implémenter**

`prepareJournal` renvoie `null` dès qu'un contrôle échoue, dans cet ordre : `trackingEnabled`, base présente, `APP_SECRET` présent, `isSameOrigin`, `parseMessage(await request.text())`, `isBot`, session admin valide dans l'en-tête `cookie`. Sinon il calcule `visitorHash` (IP absente : la chaîne `"unknown"`), `readGeo`, `parseUserAgent`, la première langue d'`accept-language` (35 caractères au plus), `siteHost` (`x-forwarded-host ?? host`) et renvoie une fonction qui appelle `recordMessage` dans un `try` ; en cas d'erreur, `console.error("journal", error)` et rien d'autre.

`route.ts` :

```ts
export async function POST(request: Request) {
  const work = await prepareJournal(request, { db: getDb(), now: new Date(), env: process.env });
  if (work) after(work);
  return new Response(null, { status: 204 });
}
```

- [ ] **Step 4: Vérifier**

`pnpm test && pnpm typecheck && pnpm lint && pnpm build` → PASS. Puis `pnpm start` et :

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST localhost:3000/api/journal -d '{}'
```

Attendu : `204`, sans `DATABASE_URL`.

- [ ] **Step 5: Commit**

```bash
git add src/lib/tracking/journal.ts src/lib/tracking/journal.test.ts src/app/api/journal
git commit -m "Add the journal route that collects tracking messages"
```

---

### Task 7: Collecte dans le navigateur

**Files:**
- Create: `src/lib/tracking/client.ts`, `src/components/tracker.tsx`
- Modify: `src/app/[lang]/layout.tsx`, `src/app/[lang]/work/[slug]/page.tsx`, `src/components/about.tsx`, `contact.tsx`, `project-stack.tsx`, `nav.tsx`, `footer.tsx`, `src/content/dictionary.ts`
- Test: `src/lib/tracking/client.test.ts`

**Interfaces:**
- Consumes: `Arrival`, `EventName`, `EVENT_NAMES`, `SECTIONS`, `REF_PATTERN`, `TrackMessage`, `parseMessage`.
- Produces:

```ts
// client.ts
export function readArrival(href: string, referrer: string): Arrival;
export function createActiveTimer(now: () => number): { resume(): void; pause(): void; elapsed(): number };
export function eventFromDataset(dataset: Record<string, string | undefined>):
  { name: EventName; props: Record<string, string> } | null;
export type Tracker = { pageview(path: string): void; stop(): void };
export function startTracker(options: { endpoint: string; respectAutomation: boolean }): Tracker;

// tracker.tsx
export function Tracker(): null;
```

- [ ] **Step 1: Écrire les tests qui échouent**

```ts
test("readArrival", () => {
  expect(readArrival("https://gedeon.example/fr?ref=Acme&utm_source=newsletter&utm_medium=email", "https://www.linkedin.com/feed/"))
    .toEqual({ referrer: "https://www.linkedin.com/feed/", ref: "acme",
      utm: { source: "newsletter", medium: "email", campaign: null } });
  expect(readArrival("https://gedeon.example/fr", ""))
    .toEqual({ referrer: null, ref: null, utm: { source: null, medium: null, campaign: null } });
  expect(readArrival("https://gedeon.example/fr?ref=a%20b!", "").ref).toBeNull();
});
test("the timer only counts while resumed", () => {
  let clock = 0;
  const timer = createActiveTimer(() => clock);
  timer.resume(); clock = 5_000; timer.pause();
  clock = 60_000; timer.resume(); timer.resume(); clock = 62_000;
  expect(timer.elapsed()).toBe(7_000);
  timer.pause(); clock = 90_000;
  expect(timer.elapsed()).toBe(7_000);
});
test("eventFromDataset", () => {
  expect(eventFromDataset({ track: "cv_download", trackLang: "fr", trackPlace: "about", other: "x" }))
    .toEqual({ name: "cv_download", props: { lang: "fr", place: "about" } });
  expect(eventFromDataset({ track: "email_copy" })).toEqual({ name: "email_copy", props: {} });
  expect(eventFromDataset({ track: "nope" })).toBeNull();
  expect(eventFromDataset({})).toBeNull();
});
test("what the client sends is what the server accepts", () => {
  const message: TrackMessage = { load: "11111111-1111-4111-8111-111111111111",
    page: { id: "22222222-2222-4222-8222-222222222222", path: "/fr" },
    arrival: readArrival("https://gedeon.example/fr?ref=acme", ""), durationMs: 0,
    events: [{ ...eventFromDataset({ track: "social_click", trackNetwork: "linkedin" })!, offsetMs: 10 }] };
  expect(parseMessage(JSON.stringify(message))).toEqual(message);
});
```

- [ ] **Step 2: Lancer, vérifier l'échec** — `pnpm test src/lib/tracking/client` → FAIL.

- [ ] **Step 3: Implémenter `client.ts`**

`startTracker` ne fait rien si `respectAutomation` est vrai et `navigator.webdriver` aussi. Sinon :

- un identifiant de chargement (`crypto.randomUUID()`) pour la durée de vie du script ; un identifiant et un `createActiveTimer` par page vue ; l'arrivée (`readArrival(location.href, document.referrer)`) n'accompagne que la première page vue ;
- `pageview(path)` : envoie la durée finale de la page précédente, puis ouvre la suivante et l'envoie aussitôt ;
- un écouteur `click` et un `auxclick` sur `document`, en capture : `target.closest("[data-track]")` puis `eventFromDataset` ; envoi immédiat ;
- sur l'accueil seulement, un `IntersectionObserver` (`rootMargin: "0px 0px -25% 0px"`, seuil 0) sur les éléments d'identifiant `SECTIONS` : un `section_view` par section et par page vue, envois regroupés après 2 secondes ;
- `visibilitychange` : pause et envoi quand l'onglet se masque, reprise quand il revient ; `pagehide` : envoi ;
- chaque envoi porte la durée cumulée de la page courante et les événements en attente ; corps = `JSON.stringify` d'un `TrackMessage`, par `navigator.sendBeacon(endpoint, body)`, repli `fetch(endpoint, { method: "POST", body, keepalive: true })` ;
- tout est dans des `try` : le module ne lève jamais d'erreur ; aucun accès à `document.cookie`, `localStorage` ni `sessionStorage`.

- [ ] **Step 4: Écrire `tracker.tsx` et le monter**

Composant client qui rend `null`. Il démarre le tracker une fois, après `requestIdleCallback` (repli `setTimeout`), avec `endpoint: "/api/journal"` et `respectAutomation: process.env.NODE_ENV === "production"`, puis appelle `pageview(pathname)` à chaque changement de `usePathname()`. À monter dans `src/app/[lang]/layout.tsx`, après `<Footer />`.

- [ ] **Step 5: Poser les attributs**

| Fichier | Élément | Attributs |
| --- | --- | --- |
| `about.tsx` | lien CV principal | `data-track="cv_download" data-track-lang={lang} data-track-place="about"` |
| `about.tsx` | lien CV autre langue | idem avec `data-track-lang={other}` |
| `contact.tsx` | lien `mailto:` | `data-track="email_open"` |
| `contact.tsx` | bouton copier | `data-track="email_copy"` |
| `contact.tsx` | liens sociaux | `data-track="social_click" data-track-network={label.toLowerCase()}` |
| `contact.tsx` | lien CV | `data-track="cv_download" data-track-lang={lang} data-track-place="contact"` |
| `project-stack.tsx` | lien de la carte | `data-track="project_open" data-track-slug={project.slug} data-track-from="card"` |
| `project-stack.tsx` | liens externes | `data-track="project_link" data-track-slug={project.slug} data-track-label={link.label}` |
| `work/[slug]/page.tsx` | liens externes | idem |
| `work/[slug]/page.tsx` | « Projet suivant » | `data-track="project_open" data-track-slug={next.slug} data-track-from="next"` |
| `nav.tsx` | lien de l'autre langue | `data-track="lang_switch" data-track-to={locale}`, absent sur la langue courante |

Aucun autre changement dans ces composants.

- [ ] **Step 6: Ligne du pied de page**

`dictionary.ts`, clé `footer.audience` : `"Mesure d'audience sans cookies."` (fr), `"Audience measurement, no cookies."` (en). `footer.tsx` l'affiche à la suite de `{t.rights}`, dans le même paragraphe.

- [ ] **Step 7: Vérifier**

`pnpm test && pnpm typecheck && pnpm lint && pnpm build` → PASS. Puis `pnpm dev`, ouvrir `/fr?ref=test` avec l'onglet Réseau :

- un `POST /api/journal` → 204 peu après le chargement, avec `arrival.ref: "test"` ;
- un clic sur « Télécharger mon CV » → un envoi avec `cv_download`, `lang: "fr"`, `place: "about"` ;
- ouvrir un projet → un envoi qui clôt l'accueil (durée > 0), puis un autre avec le nouveau chemin, le même `load` et `arrival: null` ;
- changer d'onglet → un envoi avec la durée ;
- Application → Stockage : aucun cookie, `localStorage` ni `sessionStorage` créé par le site (le cookie de langue `NEXT_LOCALE` existait déjà et n'apparaît qu'après un clic sur FR / EN).

- [ ] **Step 8: Commit**

```bash
git add src/lib/tracking/client.ts src/lib/tracking/client.test.ts src/components src/app/\[lang\] src/content/dictionary.ts
git commit -m "Track page views, clicks and sections from the public site"
```

---

### Task 8: Adresse secrète, connexion et coquille de l'admin

**Files:**
- Create: `src/lib/admin/auth.ts`, `src/lib/admin/actions.ts`, `src/app/backoffice/layout.tsx`, `src/app/backoffice/connexion/page.tsx`, `src/app/backoffice/(app)/layout.tsx`, `src/app/backoffice/(app)/page.tsx`, `src/components/admin/login-form.tsx`, `src/components/admin/admin-nav.tsx`
- Modify: `src/proxy.ts`, `src/app/[lang]/not-found.tsx`
- Test: `src/proxy.test.ts`

**Interfaces:**
- Consumes: tâche 4 ; `readIp` ; `getDb`.
- Produces:

```ts
// auth.ts (server-only)
export function isAdmin(): Promise<boolean>;
export function requireAdmin(): Promise<void>; // redirects to adminHref("/connexion")

// actions.ts ("use server")
export type FormState = { error: string } | null;
export function login(previous: FormState, formData: FormData): Promise<FormState>;
export function logout(): Promise<void>;
```

- [ ] **Step 1: Écrire les tests qui échouent**

```ts
// src/proxy.test.ts
import { NextRequest } from "next/server";
import { getRedirectUrl, getRewrittenUrl, isRewrite, unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config, proxy } from "./proxy";

const run = (path: string, headers: Record<string, string> = {}) =>
  proxy(new NextRequest(`https://gedeon.example${path}`, { headers }));
beforeEach(() => vi.stubEnv("ADMIN_PATH", "porte-test-123"));
afterEach(() => vi.unstubAllEnvs());

test("the secret path reaches the admin", () => {
  const response = run("/porte-test-123/visites?p=7d")!;
  expect(isRewrite(response)).toBe(true);
  expect(getRewrittenUrl(response)).toBe("https://gedeon.example/backoffice/visites?p=7d");
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(getRewrittenUrl(run("/porte-test-123")!)).toBe("https://gedeon.example/backoffice");
});
test("the internal path answers like a missing page", () => {
  for (const path of ["/backoffice", "/backoffice/visites", "/backoffice/connexion"])
    expect(getRewrittenUrl(run(path)!)).toBe("https://gedeon.example/fr/not-found");
});
test("without a configured path the admin does not exist", () => {
  vi.stubEnv("ADMIN_PATH", "");
  expect(getRedirectUrl(run("/porte-test-123")!)).toBe("https://gedeon.example/fr/porte-test-123");
  expect(getRewrittenUrl(run("/backoffice")!)).toBe("https://gedeon.example/fr/not-found");
});
test("a personalized link survives the language redirect", () => {
  expect(getRedirectUrl(run("/?ref=acme", { "accept-language": "en-US,en;q=0.9" })!))
    .toBe("https://gedeon.example/en?ref=acme");
  expect(getRedirectUrl(run("/?ref=acme&utm_source=cv")!)).toBe("https://gedeon.example/fr?ref=acme&utm_source=cv");
});
test("existing behaviour is unchanged", () => {
  expect(getRewrittenUrl(run("/fr/work/inconnu")!)).toBe("https://gedeon.example/fr/not-found");
  expect(run("/fr/work/boble")).toBeUndefined();
});
test("the proxy sees admin paths and skips the journal", () => {
  expect(unstable_doesMiddlewareMatch({ config, url: "/porte-test-123/visites" })).toBe(true);
  expect(unstable_doesMiddlewareMatch({ config, url: "/backoffice" })).toBe(true);
  expect(unstable_doesMiddlewareMatch({ config, url: "/api/journal" })).toBe(false);
});
```

Si `unstable_doesMiddlewareMatch` exige `nextConfig`, lui passer l'export par défaut de `next.config.ts`.

- [ ] **Step 2: Lancer, vérifier l'échec** — `pnpm test src/proxy` → FAIL.

- [ ] **Step 3: Modifier `src/proxy.ts`**

Avant la logique existante, sur le premier segment du chemin : s'il vaut `ADMIN_SEGMENT`, réécrire vers `/${defaultLocale}/not-found` ; s'il vaut `adminPath()`, réécrire vers `/${ADMIN_SEGMENT}` + le reste du chemin, paramètres conservés, avec les en-têtes de réponse `X-Robots-Tag: noindex, nofollow` et `Cache-Control: private, no-store`. Le `matcher` ne change pas.

- [ ] **Step 4: Écrire `auth.ts` et `actions.ts`**

- `isAdmin` lit `SESSION_COOKIE` avec `cookies()` et le vérifie ; `requireAdmin` redirige si c'est faux.
- `login` : `attemptLogin` avec l'IP lue par `readIp(await headers())`. Succès : poser le cookie (`httpOnly`, `secure` en production, `sameSite: "lax"`, `path: "/"`, `maxAge: SESSION_MAX_AGE_S`) puis `redirect(adminHref())`. Échec : `{ error }` avec « Mot de passe incorrect. », « Trop d'essais. Réessaie dans 15 minutes. » ou « Admin non configuré. ».
- `logout` : supprimer le cookie, `redirect(adminHref("/connexion"))`.

- [ ] **Step 5: Écrire les layouts et pages**

- `backoffice/layout.tsx` : layout racine (`<html lang="fr">`, `<body>`), importe `../globals.css` et les polices Geist du layout public, `metadata = { title: "Admin", robots: { index: false, follow: false } }`, `export const instant = false`. Ni `Nav`, ni `Footer`, ni `Tracker`.
- `connexion/page.tsx` : sous `<Suspense>`, redirige vers `adminHref()` si `isAdmin()`, sinon affiche `LoginForm` (`useActionState(login, null)` ; champ « Mot de passe », bouton « Se connecter », erreur dans un `role="alert"`).
- `(app)/layout.tsx` : sous `<Suspense>`, `await requireAdmin()` puis `AdminNav` et `children`. `AdminNav` (client) reçoit `base = adminHref()` : liens « Vue d'ensemble » (`base`), « Visites » (`base + "/visites"`), « Liens » (`base + "/liens"`), bouton « Déconnexion » (`logout`) ; lien actif par `useSelectedLayoutSegment()`.
- `(app)/page.tsx` : sous `<Suspense>`, `await requireAdmin()` puis le titre « Vue d'ensemble » et « Pas encore de données ». La tâche 11 la remplace.
- Les liens et redirections de l'admin passent toujours par `adminHref()`, jamais par `/backoffice`.
- **Règle pour toutes les pages et actions de l'admin** (tâches 11 et 12 comprises) : chacune appelle `requireAdmin()` elle-même avant de lire ou d'écrire quoi que ce soit ; le layout ne protège pas les pages.

- [ ] **Step 6: Corriger `src/app/[lang]/not-found.tsx`**

Avec un second layout racine sans paramètre `lang`, `lang()` de `next/root-params` devient `string | undefined`. Remplacer `hasLocale(current)` par `hasLocale(current ?? "")`.

- [ ] **Step 7: Vérifier**

`pnpm test && pnpm typecheck && pnpm lint && pnpm build` → PASS. Puis `ADMIN_PATH=porte-test-123 pnpm start` :

```bash
curl -s -o /dev/null -w "%{http_code}\n" localhost:3000/backoffice              # 404
curl -s -o /dev/null -w "%{http_code}\n" localhost:3000/backoffice/connexion    # 404
curl -s -D - -o /dev/null localhost:3000/porte-test-123/connexion | grep -i -E "^HTTP|x-robots-tag|cache-control"
# HTTP 200, x-robots-tag: noindex, nofollow, cache-control: private, no-store
curl -s localhost:3000/porte-test-123/connexion | grep -c "Mot de passe"        # 1
curl -s localhost:3000/robots.txt localhost:3000/sitemap.xml | grep -c -i -E "porte-test|backoffice"   # 0
```

Dans un navigateur, `/porte-test-123` sans session mène à la page de connexion. `/fr` et `/fr/une-page-absente` se comportent comme avant.

- [ ] **Step 8: Commit**

```bash
git add src/proxy.ts src/proxy.test.ts src/lib/admin src/app/backoffice src/components/admin src/app/\[lang\]/not-found.tsx
git commit -m "Serve the admin behind a secret path with password login"
```

---

### Task 9: Chiffres de la vue d'ensemble

**Files:**
- Create: `src/lib/admin/period.ts`, `src/lib/admin/stats.ts`
- Test: `src/lib/admin/period.test.ts`, `src/lib/admin/stats.test.ts`

**Interfaces:**
- Consumes: `Db`, tables, `SECTIONS`, `EventName`, `createTestDb`, `visitFixture`.
- Produces:

```ts
// period.ts
export const PERIODS = ["today", "7d", "30d", "all"] as const;
export type Period = (typeof PERIODS)[number];
export type PeriodRange = { from: Date | null; to: Date; bucket: "hour" | "day" };
export function parsePeriod(value: string | string[] | undefined): Period; // default "7d"
export function periodRange(period: Period, now: Date): PeriodRange;

// stats.ts
export type Count = { label: string; count: number };
export type Overview = {
  totals: { visitors: number; visits: number; pageviews: number; avgDurationMs: number; cvDownloads: number };
  series: { start: Date; visits: number }[];
  sources: Count[];
  projects: { slug: string; visits: number }[];
  sections: { section: (typeof SECTIONS)[number]; rate: number }[];
  clicks: { name: EventName; detail: string | null; count: number }[];
  countries: { country: string | null; count: number; cities: Count[] }[];
  devices: { types: Count[]; os: Count[]; browsers: Count[]; languages: Count[] };
};
export function detailKey(name: EventName): "lang" | "network" | "to" | "slug" | null;
export function getOverview(db: Db, range: PeriodRange): Promise<Overview>;
```

- [ ] **Step 1: Écrire les tests qui échouent**

```ts
// period.test.ts
const now = new Date("2026-12-30T15:20:00Z");
test.each([
  ["today", "2026-12-30T00:00:00.000Z", "hour"],
  ["7d", "2026-12-24T00:00:00.000Z", "day"],
  ["30d", "2026-12-01T00:00:00.000Z", "day"],
])("%s starts at %s", (period, from, bucket) =>
  expect(periodRange(period as Period, now)).toEqual({ from: new Date(from), to: now, bucket }));
test("all has no start", () => expect(periodRange("all", now)).toEqual({ from: null, to: now, bucket: "day" }));
test("parsePeriod", () => {
  expect(parsePeriod("30d")).toBe("30d");
  for (const value of [undefined, "nope", ["today", "all"]]) expect(parsePeriod(value)).toBe("7d");
});
```

`stats.test.ts` charge ce jeu de données (`seed(db)`), toutes les heures en UTC :

| Visite | Début | Empreinte | Provenance | Lien | Lieu | Appareil | Langue | Pages vues | Événements |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| V0 | 29 déc. 09:00 | C | Google | — | TG, Lomé | desktop, Windows, Edge | fr-FR | accueil 20 s | — |
| V1 | 30 déc. 09:10 | A | LinkedIn | — | FR, Paris | mobile, iOS, Safari | fr-FR | accueil 60 s ; projet `boble` 120 s | accueil : `section_view` work, about ; `cv_download` fr/about |
| V2 | 30 déc. 11:30 | B | Lien personnalisé | acme | TG, Lomé | desktop, macOS, Chrome | en-US | accueil 30 s | `section_view` work ; `social_click` linkedin |
| V3 | 30 déc. 14:00 | A | Direct | — | FR, Paris | mobile, iOS, Safari | fr-FR | projet `boble` 10 s | — |

```ts
const today = periodRange("today", new Date("2026-12-30T15:20:00Z"));
test("totals", async () => {
  const { totals } = await getOverview(await seeded(), today);
  expect(totals).toEqual({ visitors: 2, visits: 3, pageviews: 4, avgDurationMs: 73_333, cvDownloads: 1 });
});
test("hourly series is zero-filled up to now", async () => {
  const { series } = await getOverview(await seeded(), today);
  expect(series).toHaveLength(16);
  expect(series[0].start).toEqual(new Date("2026-12-30T00:00:00Z"));
  expect(series.map((point) => point.visits)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0]);
});
test("breakdowns", async () => {
  const overview = await getOverview(await seeded(), today);
  expect(overview.sources).toEqual([
    { label: "Direct", count: 1 }, { label: "Lien personnalisé", count: 1 }, { label: "LinkedIn", count: 1 }]);
  expect(overview.projects).toEqual([{ slug: "boble", visits: 2 }]);
  expect(overview.sections).toEqual([
    { section: "work", rate: 1 }, { section: "about", rate: 0.5 }, { section: "expertise", rate: 0 },
    { section: "stack", rate: 0 }, { section: "contact", rate: 0 }]);
  expect(overview.clicks).toEqual([
    { name: "cv_download", detail: "fr", count: 1 }, { name: "social_click", detail: "linkedin", count: 1 }]);
  expect(overview.countries).toEqual([
    { country: "FR", count: 2, cities: [{ label: "Paris", count: 2 }] },
    { country: "TG", count: 1, cities: [{ label: "Lomé", count: 1 }] }]);
  expect(overview.devices.types).toEqual([{ label: "mobile", count: 2 }, { label: "desktop", count: 1 }]);
  expect(overview.devices.languages).toEqual([{ label: "fr", count: 2 }, { label: "en", count: 1 }]);
});
test("seven days include yesterday, by day", async () => {
  const overview = await getOverview(await seeded(), periodRange("7d", new Date("2026-12-30T15:20:00Z")));
  expect(overview.totals.visits).toBe(4);
  expect(overview.series.map((point) => point.visits)).toEqual([0, 0, 0, 0, 0, 1, 3]);
});
test("all time starts at the first visit", async () => {
  const overview = await getOverview(await seeded(), periodRange("all", new Date("2026-12-30T15:20:00Z")));
  expect(overview.series.map((point) => point.visits)).toEqual([1, 3]);
});
test("an empty database gives zeros, not errors", async () => {
  const overview = await getOverview(await createTestDb(), today);
  expect(overview.totals).toEqual({ visitors: 0, visits: 0, pageviews: 0, avgDurationMs: 0, cvDownloads: 0 });
  expect(overview.sources).toEqual([]);
  expect(overview.sections.every((item) => item.rate === 0)).toBe(true);
});
```

- [ ] **Step 2: Lancer, vérifier l'échec** — `pnpm test src/lib/admin` → FAIL.

- [ ] **Step 3: Implémenter**

- `periodRange` : jours UTC (Lomé est à UTC+0, sans heure d'été). `7d` = aujourd'hui et les 6 jours précédents ; `30d` = aujourd'hui et les 29 précédents.
- `getOverview` : une visite appartient à la période par son `startedAt` (`from` ≤ `startedAt` ≤ `to`). Constructeur de requêtes Drizzle avec fragments `sql`, pas de SQL brut dépendant du pilote.
  - `visitors` : empreintes distinctes. `avgDurationMs` : moyenne, par visite, de la somme des durées de ses pages, arrondie.
  - `series` : du premier créneau au créneau qui contient `to`, zéros compris ; pour `all`, à partir du jour de la première visite (vide sans visite).
  - Tous les classements : par nombre décroissant ; à égalité, ordre alphabétique du libellé, trié en JavaScript (`localeCompare(…, "fr")`) pour ne pas dépendre de la collation de la base. `sources` : 8 au plus. `countries` : 8 pays, 3 villes chacun. `os`, `browsers`, `languages` : 5 chacun ; `languages` ne garde que la partie avant le tiret, en minuscules.
  - `projects` : nombre de visites distinctes ayant une page vue de ce projet.
  - `sections` : dans l'ordre de `SECTIONS` ; part des pages vues d'accueil ayant un `section_view` de cette section.
  - `clicks` : tous les événements sauf `section_view` ; `detail` = la valeur de la propriété `detailKey(name)` : `lang` pour `cv_download`, `network` pour `social_click`, `to` pour `lang_switch`, `slug` pour `project_open` et `project_link`, `null` sinon.

- [ ] **Step 4: Vérifier** — `pnpm test && pnpm typecheck && pnpm lint` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/admin/period.ts src/lib/admin/stats.ts src/lib/admin/period.test.ts src/lib/admin/stats.test.ts
git commit -m "Compute the overview figures for a period"
```

---

### Task 10: Visites, parcours et liens (données)

**Files:**
- Create: `src/lib/admin/labels.ts`, `src/lib/admin/visits.ts`, `src/lib/admin/links.ts`
- Test: `src/lib/admin/labels.test.ts`, `visits.test.ts`, `links.test.ts`

**Interfaces:**
- Consumes: `Db`, tables, `PeriodRange`, `PageKind`, `EventName`, `Device`, `REF_PATTERN`, `getProject`.
- Produces:

```ts
// labels.ts
export function pageLabel(kind: PageKind, projectSlug: string | null): string;
export function eventLabel(name: EventName, props: Record<string, string>): string;
export function sectionLabel(section: string): string;
export function deviceLabel(device: Device, os: string | null): string;
export function countryName(code: string | null): string;
export function formatDuration(ms: number): string;
export function formatWhen(date: Date, now: Date): string;

// visits.ts
export type VisitSummary = { id: string; startedAt: Date; country: string | null; city: string | null;
  device: Device; os: string | null; source: string; ref: string | null; refLabel: string | null;
  durationMs: number; steps: string[] };
export function listVisits(db: Db, options: { range: PeriodRange; ref?: string; limit: number; offset: number }):
  Promise<{ visits: VisitSummary[]; total: number }>;
export type TimelineItem =
  | { kind: "page"; at: Date; label: string; path: string; durationMs: number }
  | { kind: "event"; at: Date; label: string };
export type VisitDetail = VisitSummary & { lastSeenAt: Date; landingPath: string; lang: string | null;
  region: string | null; browser: string | null; browserLang: string | null; referrerHost: string | null;
  utmSource: string | null; utmMedium: string | null; utmCampaign: string | null; timeline: TimelineItem[] };
export function getVisit(db: Db, id: string): Promise<VisitDetail | null>;

// links.ts
export function slugify(label: string): string;
export function linkUrl(siteUrl: string, slug: string): string;
export type LinkRow = { slug: string; label: string; createdAt: Date; visits: number; lastOpenedAt: Date | null };
export function listLinks(db: Db): Promise<LinkRow[]>;
export function createLink(db: Db, input: { label: string; slug: string }):
  Promise<{ ok: true } | { ok: false; error: "label" | "slug" | "taken" }>;
export function archiveLink(db: Db, slug: string): Promise<void>;
```

- [ ] **Step 1: Écrire les tests qui échouent**

```ts
// labels.test.ts
test("pages", () => {
  expect(pageLabel("home", null)).toBe("Accueil");
  expect(pageLabel("project", "boble")).toBe("Boble");
  expect(pageLabel("project", "disparu")).toBe("disparu");
  expect(pageLabel("other", null)).toBe("Autre page");
});
test.each([
  ["cv_download", { lang: "fr" }, "CV FR"], ["email_copy", {}, "E-mail copié"], ["email_open", {}, "E-mail ouvert"],
  ["social_click", { network: "linkedin" }, "LinkedIn"], ["social_click", { network: "github" }, "GitHub"],
  ["social_click", { network: "x" }, "X"], ["project_open", { slug: "kory" }, "Projet Kory"],
  ["project_link", { slug: "boble", label: "Site" }, "Lien Boble : Site"], ["project_link", { slug: "boble" }, "Lien Boble"],
  ["lang_switch", { to: "en" }, "Langue EN"],
  ["section_view", { section: "about" }, "Section À propos"],
])("%s %o → %s", (name, props, label) => expect(eventLabel(name as EventName, props)).toBe(label));
test("sections, devices, countries", () => {
  expect(["work", "about", "expertise", "stack", "contact"].map(sectionLabel))
    .toEqual(["Projets", "À propos", "Expertise", "Stack", "Contact"]);
  expect(deviceLabel("mobile", "iOS")).toBe("iPhone");
  expect(deviceLabel("tablet", "iOS")).toBe("iPad");
  expect(deviceLabel("desktop", "macOS")).toBe("Mac");
  expect(deviceLabel("mobile", "Android")).toBe("Android");
  expect(deviceLabel("desktop", "Windows")).toBe("Windows");
  expect(deviceLabel("desktop", null)).toBe("Ordinateur");
  expect(deviceLabel("mobile", null)).toBe("Mobile");
  expect(deviceLabel("tablet", null)).toBe("Tablette");
  expect(countryName("TG")).toBe("Togo");
  expect(countryName(null)).toBe("Inconnu");
});
test.each([[0, "0 s"], [45_400, "45 s"], [180_000, "3 min"], [130_000, "2 min 10"], [3_900_000, "1 h 05"]])(
  "formatDuration(%i) → %s", (ms, text) => expect(formatDuration(ms)).toBe(text));
test("formatWhen", () => {
  const now = new Date("2026-12-30T15:20:00Z");
  expect(formatWhen(new Date("2026-12-30T14:02:00Z"), now)).toBe("14:02");
  expect(formatWhen(new Date("2026-12-29T09:05:00Z"), now)).toBe("29 déc. 09:05");
});

// links.test.ts
test.each([
  ["Acme, candidature dev", "acme-candidature-dev"], ["Société Générale — Été 2027", "societe-generale-ete-2027"],
  ["  --Hello--  ", "hello"], ["!!!", ""],
])("slugify(%s) → %s", (label, slug) => expect(slugify(label)).toBe(slug));
test("slugify stays within 40 characters without a trailing dash", () => {
  const slug = slugify("a".repeat(39) + " bcd");
  expect(slug).toBe("a".repeat(39));
});
test("linkUrl", () => expect(linkUrl("https://gedeon.example", "acme")).toBe("https://gedeon.example/?ref=acme"));
test("createLink validates and refuses duplicates, archived included", async () => {
  const db = await createTestDb();
  expect(await createLink(db, { label: " Acme ", slug: "acme" })).toEqual({ ok: true });
  expect(await createLink(db, { label: "", slug: "vide" })).toEqual({ ok: false, error: "label" });
  expect(await createLink(db, { label: "x".repeat(81), slug: "long" })).toEqual({ ok: false, error: "label" });
  expect(await createLink(db, { label: "Bad", slug: "Not Valid" })).toEqual({ ok: false, error: "slug" });
  await archiveLink(db, "acme");
  expect(await createLink(db, { label: "Again", slug: "acme" })).toEqual({ ok: false, error: "taken" });
});
test("listLinks counts visits and hides archived links", async () => {
  const db = await createTestDb();
  await createLink(db, { label: "Acme", slug: "acme" });
  await createLink(db, { label: "Jamais ouvert", slug: "jamais" });
  await createLink(db, { label: "Vieux", slug: "vieux" });
  await archiveLink(db, "vieux");
  await db.insert(visits).values([
    visitFixture({ ref: "acme", startedAt: new Date("2026-12-28T10:00:00Z") }),
    visitFixture({ ref: "acme", startedAt: new Date("2026-12-30T10:00:00Z") })]);
  const rows = await listLinks(db);
  expect(rows.map((row) => [row.slug, row.label, row.visits, row.lastOpenedAt])).toEqual(expect.arrayContaining([
    ["acme", "Acme", 2, new Date("2026-12-30T10:00:00Z")], ["jamais", "Jamais ouvert", 0, null]]));
  expect(rows).toHaveLength(2);
});
```

`visits.test.ts` reprend le jeu de données de la tâche 9 (le sortir dans `src/lib/admin/testing.ts` et l'importer dans les deux fichiers), plus un lien `{ slug: "acme", label: "Acme" }`.

```ts
const all = periodRange("all", new Date("2026-12-30T15:20:00Z"));
test("lists newest first with a journey", async () => {
  const { visits: rows, total } = await listVisits(await seeded(), { range: all, limit: 50, offset: 0 });
  expect(total).toBe(4);
  expect(rows.map((row) => row.steps)).toEqual([
    ["Boble"], ["Accueil", "LinkedIn"], ["Accueil", "CV FR", "Boble"], ["Accueil"]]);
  expect(rows[2]).toMatchObject({ source: "LinkedIn", country: "FR", city: "Paris", durationMs: 180_000, refLabel: null });
  expect(rows[1]).toMatchObject({ ref: "acme", refLabel: "Acme" });
});
test("pagination, period and link filter", async () => {
  const db = await seeded();
  const page = await listVisits(db, { range: all, limit: 2, offset: 2 });
  expect(page.total).toBe(4);
  expect(page.visits).toHaveLength(2);
  const today = periodRange("today", new Date("2026-12-30T15:20:00Z"));
  expect((await listVisits(db, { range: today, limit: 50, offset: 0 })).total).toBe(3);
  expect((await listVisits(db, { range: all, ref: "acme", limit: 50, offset: 0 })).total).toBe(1);
});
test("a long journey is cut after six steps", async () => {
  const db = await seeded(); // then add 8 page views alternating home and project to V3
  const { visits: rows } = await listVisits(db, { range: all, limit: 1, offset: 0 });
  expect(rows[0].steps).toHaveLength(7);
  expect(rows[0].steps[6]).toBe("…");
});
test("an archived or unregistered link keeps its visits", async () => {
  const db = await seeded();
  await archiveLink(db, "acme");
  await db.insert(visits).values(visitFixture({ ref: "inconnu", startedAt: new Date("2026-12-30T15:00:00Z") }));
  const { visits: rows } = await listVisits(db, { range: all, limit: 50, offset: 0 });
  expect(rows.find((row) => row.ref === "acme")?.refLabel).toBe("Acme");
  expect(rows.find((row) => row.ref === "inconnu")?.refLabel).toBeNull();
});
test("getVisit returns the full timeline in order", async () => {
  const db = await seeded();
  const { visits: rows } = await listVisits(db, { range: all, limit: 50, offset: 0 });
  const detail = await getVisit(db, rows[2].id);
  expect(detail?.timeline.map((item) => [item.kind, item.label])).toEqual([
    ["page", "Accueil"], ["event", "Section Projets"], ["event", "Section À propos"],
    ["event", "CV FR"], ["page", "Boble"]]);
  expect(detail).toMatchObject({ browser: "Safari", browserLang: "fr-FR", landingPath: "/fr" });
});
test("getVisit returns null for an unknown or malformed id", async () => {
  const db = await seeded();
  expect(await getVisit(db, "00000000-0000-4000-8000-000000000000")).toBeNull();
  expect(await getVisit(db, "not-a-uuid")).toBeNull();
});
```

Le jeu de données fixe l'heure des événements de V1 : `section_view` work à 09:10:05, about à 09:10:20, `cv_download` à 09:10:40, puis la page `boble` à 09:11:00 ; pour V2, `section_view` à 11:30:05 et `social_click` à 11:30:20.

- [ ] **Step 2: Lancer, vérifier l'échec** — `pnpm test src/lib/admin` → FAIL.

- [ ] **Step 3: Implémenter**

- `labels.ts` : `pageLabel` prend le nom du projet dans `@/content/projects`, à défaut le `slug`. `countryName` : `Intl.DisplayNames` en français. `formatDuration` : sous 60 s `"45 s"` ; sous 1 h `"3 min"` ou `"2 min 10"` ; au-delà `"1 h 05"`. `formatWhen` : en UTC, `"14:02"` le même jour, sinon `"29 déc. 14:02"`.
- `listVisits` : par `startedAt` décroissant. `steps` : pages vues et événements dans l'ordre chronologique, sans les `section_view`, doublons consécutifs fusionnés, 6 au plus puis `"…"`. `refLabel` : libellé du lien, archivé ou non ; `null` si le code n'est pas enregistré. `durationMs` : somme des pages.
- `getVisit` : `null` si l'identifiant n'est pas un UUID, sans interroger la base. `timeline` : tout, `section_view` compris.
- `slugify` : minuscules, accents retirés (`normalize("NFD")`), toute suite d'autres caractères devient un seul tiret, 40 caractères au plus, tirets de bord retirés après la coupe.
- `createLink` : libellé rogné de 1 à 80 caractères ; code validé par `REF_PATTERN`.
- `listLinks` : liens non archivés, du plus récent au plus ancien.

- [ ] **Step 4: Vérifier** — `pnpm test && pnpm typecheck && pnpm lint` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/admin
git commit -m "Add visit listing, visit timeline, labels and personalized links"
```

---

### Task 11: Page « Vue d'ensemble »

**Files:**
- Create: `src/components/admin/period-tabs.tsx`, `stat-tiles.tsx`, `visits-chart.tsx`, `bar-list.tsx`, `visit-list.tsx`
- Modify: `src/app/backoffice/(app)/page.tsx`
- Test: `src/components/admin/overview.test.tsx`

**Interfaces:**
- Consumes: `getOverview`, `Overview`, `listVisits`, `VisitSummary`, `parsePeriod`, `periodRange`, `Period`, `labels.ts`, `requireAdmin`, `adminHref`, `getDb`.
- Produces (composants serveur sans état, réutilisés par la tâche 12) :

```tsx
export function PeriodTabs(props: { base: string; current: Period; extra?: Record<string, string> }): ReactNode;
export function StatTiles(props: { totals: Overview["totals"] }): ReactNode;
export function VisitsChart(props: { series: Overview["series"]; bucket: "hour" | "day" }): ReactNode;
export function BarList(props: { title: string; items: { label: string; value: number; display?: string }[] }): ReactNode;
export function VisitList(props: { visits: VisitSummary[]; base: string; now: Date }): ReactNode;
```

- [ ] **Step 1: Écrire les tests qui échouent**

```tsx
// overview.test.tsx — renderToStaticMarkup from "react-dom/server"
const html = (node: ReactNode) => renderToStaticMarkup(node);
test("tiles show the totals", () => {
  const out = html(<StatTiles totals={{ visitors: 128, visits: 164, pageviews: 402, avgDurationMs: 130_000, cvDownloads: 9 }} />);
  for (const text of ["Visiteurs", "128", "Visites", "164", "Pages vues", "402", "2 min 10", "CV téléchargés", "9"])
    expect(out).toContain(text);
  expect(out).toContain("une personne venue deux jours différents compte deux fois");
});
test("period tabs link to each period and mark the current one", () => {
  const out = html(<PeriodTabs base="/porte-test-123" current="30d" />);
  for (const text of ["Aujourd&#x27;hui", "7 jours", "30 jours", "Tout"]) expect(out).toContain(text);
  expect(out).toContain('href="/porte-test-123?p=today"');
  expect(out).toMatch(/aria-current="page"[^>]*>30 jours/);
  expect(out.match(/aria-current/g)).toHaveLength(1);
  expect(html(<PeriodTabs base="/x/visites" current="7d" extra={{ lien: "acme" }} />)).toContain("p=all&amp;lien=acme");
});
test("the chart draws one bar per point and describes itself", () => {
  const series = [0, 3, 1].map((visits, i) => ({ start: new Date(Date.UTC(2026, 11, 28 + i)), visits }));
  const out = html(<VisitsChart series={series} bucket="day" />);
  expect(out.match(/<rect/g)).toHaveLength(3);
  expect(out).toContain('role="img"');
  expect(out).toContain("29 déc. : 3 visites");
});
test("lists show their rows or say they are empty", () => {
  const out = html(<BarList title="Provenance" items={[{ label: "LinkedIn", value: 61 }, { label: "Direct", value: 40 }]} />);
  expect(out).toContain("LinkedIn");
  expect(out).toContain("61");
  expect(html(<BarList title="Provenance" items={[]} />)).toContain("Pas encore de données");
  expect(html(<VisitsChart series={[]} bucket="day" />)).toContain("Pas encore de données");
});
test("a visit row tells where, what, how and through which link", () => {
  const row: VisitSummary = { id: "11111111-1111-4111-8111-111111111111", startedAt: new Date("2026-12-30T14:02:00Z"),
    country: "FR", city: "Paris", device: "mobile", os: "iOS", source: "LinkedIn", ref: null, refLabel: null,
    durationMs: 180_000, steps: ["Accueil", "Boble", "CV FR"] };
  const now = new Date("2026-12-30T15:20:00Z");
  const out = html(<VisitList visits={[row]} base="/porte-test-123" now={now} />);
  for (const text of ["14:02", "Paris, FR", "iPhone", "via LinkedIn", "Accueil → Boble → CV FR", "3 min"]) expect(out).toContain(text);
  expect(out).toContain('href="/porte-test-123/visites/11111111-1111-4111-8111-111111111111"');
  expect(html(<VisitList visits={[{ ...row, ref: "acme", refLabel: "Acme" }]} base="/x" now={now} />)).toContain("lien « Acme »");
  expect(html(<VisitList visits={[{ ...row, ref: "xyz", refLabel: null }]} base="/x" now={now} />)).toContain("lien non enregistré « xyz »");
  expect(html(<VisitList visits={[{ ...row, city: null, country: null }]} base="/x" now={now} />)).toContain("Lieu inconnu");
  expect(html(<VisitList visits={[]} base="/x" now={now} />)).toContain("Pas encore de données");
});
```

- [ ] **Step 2: Lancer, vérifier l'échec** — `pnpm test src/components/admin` → FAIL.

- [ ] **Step 3: Écrire les composants**

Avant le graphique, charger le skill `dataviz`. Style : jetons du site (`bg-ink`, `bg-surface`, `border-line`, `text-muted`, `text-acid`…), utilisable sur téléphone, sans bibliothèque. `VisitsChart` : SVG, un `<rect>` par point et aucun autre, un `<title>` par barre (« 29 déc. : 3 visites », ou « 14 h : 1 visite » par heure). `PeriodTabs` : liens `?p=<période>` suivis des paires de `extra`.

- [ ] **Step 4: Écrire la page**

`(app)/page.tsx`, sous `<Suspense>` : `requireAdmin()`, période lue dans `searchParams.p`, `getOverview` puis `listVisits({ range, limit: 20, offset: 0 })`. Dans l'ordre : `PeriodTabs`, `StatTiles`, `VisitsChart`, puis des `BarList` titrés « Provenance », « Projets vus » (noms par `pageLabel("project", slug)`), « Sections de l'accueil » (valeur en pourcentage), « Clics » (`eventLabel(name, props)` où `props` vaut `{ [detailKey(name)]: detail }` quand les deux existent, `{}` sinon), « Pays et villes » (`countryName`, villes en sous-texte), « Appareils », « Systèmes », « Navigateurs », « Langues », et enfin « Dernières visites » (`VisitList`) avec le lien « Toutes les visites » vers `adminHref("/visites")`. Sans base : « Base de données non configurée. »

- [ ] **Step 5: Vérifier** — `pnpm test && pnpm typecheck && pnpm lint && pnpm build` → PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/admin "src/app/backoffice/(app)/page.tsx"
git commit -m "Build the admin overview page"
```

---

### Task 12: Pages « Visites », détail d'une visite et « Liens »

**Files:**
- Create: `src/app/backoffice/(app)/visites/page.tsx`, `src/app/backoffice/(app)/visites/[id]/page.tsx`, `src/app/backoffice/(app)/liens/page.tsx`, `src/components/admin/visit-timeline.tsx`, `link-table.tsx`, `link-form.tsx`, `copy-button.tsx`
- Modify: `src/lib/admin/actions.ts`
- Test: `src/components/admin/pages.test.tsx`

**Interfaces:**
- Consumes: tâches 8, 10 et 11 ; `site.url` de `@/content/site`.
- Produces:

```tsx
// actions.ts
export function createLinkAction(previous: FormState, formData: FormData): Promise<FormState>;
export function archiveLinkAction(formData: FormData): Promise<void>;

export function VisitTimeline(props: { visit: VisitDetail }): ReactNode;
export function LinkTable(props: { links: LinkRow[]; siteUrl: string; base: string; now: Date;
  archive: (formData: FormData) => Promise<void> }): ReactNode;
```

- [ ] **Step 1: Écrire les tests qui échouent**

```tsx
test("the timeline shows everything known and the journey in order", () => {
  const out = html(<VisitTimeline visit={detail} />); // detail: V1 from the seed, as a VisitDetail literal
  for (const text of ["Paris", "France", "iPhone", "Safari", "fr-FR", "LinkedIn", "linkedin.com", "/fr"]) expect(out).toContain(text);
  const order = ["Accueil", "Section Projets", "CV FR", "Boble"].map((label) => out.indexOf(label));
  expect(order).toEqual([...order].sort((a, b) => a - b));
  expect(out).toContain("1 min");
  expect(out).toContain("2 min");
});
test("the link table shows the address, the count and unopened links", () => {
  const links: LinkRow[] = [
    { slug: "acme", label: "Acme", createdAt: new Date("2026-12-20T10:00:00Z"), visits: 2, lastOpenedAt: new Date("2026-12-30T10:00:00Z") },
    { slug: "jamais", label: "Jamais ouvert", createdAt: new Date("2026-12-29T10:00:00Z"), visits: 0, lastOpenedAt: null }];
  const out = html(<LinkTable links={links} siteUrl="https://gedeon.example" base="/porte-test-123"
    now={new Date("2026-12-30T15:20:00Z")} archive={async () => {}} />);
  expect(out).toContain("https://gedeon.example/?ref=acme");
  expect(out).toContain('href="/porte-test-123/visites?p=all&amp;lien=acme"');
  expect(out).toContain("Jamais ouvert");
  expect(out).toContain("Pas encore ouvert");
  expect(html(<LinkTable links={[]} siteUrl="https://gedeon.example" base="/x" now={new Date()} archive={async () => {}} />))
    .toContain("Aucun lien pour l&#x27;instant");
});
```

- [ ] **Step 2: Lancer, vérifier l'échec** — `pnpm test src/components/admin` → FAIL.

- [ ] **Step 3: Écrire composants, actions et pages**

- **Actions** : chacune commence par `requireAdmin()`. `createLinkAction` lit `label` et `slug`, appelle `createLink` ; erreurs : « Donne un libellé (80 caractères au plus). », « Code : minuscules, chiffres et tirets, 40 caractères au plus. », « Ce code existe déjà. » ; succès : rafraîchir la page des liens. `archiveLinkAction` lit `slug`.
- **`liens/page.tsx`** : `LinkForm` (client, `useActionState(createLinkAction, null)` ; le code se remplit par `slugify(label)` tant qu'il n'a pas été modifié à la main) puis `LinkTable`, avec `CopyButton` (client, `navigator.clipboard.writeText`, libellé « Copier » puis « Copié ») et un bouton « Archiver » par ligne.
- **`visites/page.tsx`** : `PeriodTabs` (avec `extra` pour garder le filtre), filtre `?lien=<code>` affiché avec un lien « Retirer le filtre », `VisitList`, pagination `?page=` de 50 lignes (« Précédent », « Suivant », « 51–100 sur 164 »). Paramètres invalides : valeurs par défaut.
- **`visites/[id]/page.tsx`** : `getVisit` ; visite inconnue : « Visite introuvable » et un lien de retour, sans erreur. Sinon `VisitTimeline`.
- Chaque page : `<Suspense>`, `requireAdmin()` d'abord, `await params` / `await searchParams` à l'intérieur.

- [ ] **Step 4: Vérifier** — `pnpm test && pnpm typecheck && pnpm lint && pnpm build` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/admin src/lib/admin/actions.ts src/app/backoffice
git commit -m "Add the visits, visit detail and personalized links pages"
```

---

### Task 13: Mise en service et vérification de bout en bout

**Files:**
- Create: `vercel.json`
- Modify: `README.md`

Cette tâche a besoin de Gédéon : spec §9, étapes 1, 2, 4 et 5 (base Neon, branche `dev`, variables dans Vercel et dans `.env.local`). S'arrêter et le lui demander si `.env.local` n'existe pas.

- [ ] **Step 1: Région et documentation**

`vercel.json` : `{ "regions": ["fra1"] }` (Francfort, comme la base ; remplace l'étape 3 de la spec §9).

`README.md`, nouvelle section « Admin et suivi des visites » : ce qui est mesuré et comment (sans cookies), le nom des quatre variables (`DATABASE_URL`, `ADMIN_PATH`, `ADMIN_PASSWORD`, `APP_SECRET`) et leurs contraintes (`ADMIN_PATH` : 6 à 64 caractères, minuscules, chiffres, tirets ; `APP_SECRET` : 32 caractères au moins), `pnpm db:migrate`, `pnpm test`, les liens `?ref=`, et la règle : l'adresse de l'admin ne s'écrit nulle part dans le dépôt. Mettre à jour le bloc « Structure ».

- [ ] **Step 2: Migrer la base de développement** — `pnpm db:migrate` → les 5 tables existent sur la branche `dev`.

- [ ] **Step 3: Vérifier de bout en bout** (`pnpm build && pnpm start`, spec §10)

1. Navigation privée, `/?ref=test`, ouvrir un projet, télécharger le CV. Dans l'admin, en quelques secondes : la visite avec le lien « test » (non enregistré), le bon appareil, le parcours `Accueil → <projet> → CV FR` et des durées non nulles. Le lieu reste vide en local.
2. Créer le lien « test » dans l'admin : la visite affiche maintenant « lien « test » », et la page Liens compte 1 visite.
3. Connecté à l'admin, naviguer sur le site dans le même navigateur : aucune nouvelle visite.
4. `curl -X POST localhost:3000/api/journal -H "user-agent: Googlebot/2.1" -d '<message valide>'` → 204, rien d'enregistré.
5. `/backoffice` → 404. Six mots de passe faux : « Trop d'essais. Réessaie dans 15 minutes. »
6. Relancer avec une `DATABASE_URL` invalide : `/fr` s'affiche normalement, console du navigateur sans erreur, la route répond 204.
7. Aucun cookie, `localStorage` ni `sessionStorage` posé par les pages publiques.

- [ ] **Step 4: Comparer Lighthouse**

Construire `main` dans un worktree temporaire (`git worktree add ../portfolio-main main`), le servir sur le port 3001, la branche sur 3000. Trois passes par version sur `/fr` (`pnpm dlx lighthouse <url> --preset=desktop --quiet --output=json`), comparer les médianes. Attendu : performance à 2 points près, accessibilité, bonnes pratiques et SEO identiques. Supprimer le worktree ensuite.

- [ ] **Step 5: Chercher les fuites**

```bash
git grep -n -i -E "$(grep -E '^ADMIN_PATH=' .env.local | cut -d= -f2)" -- . ; echo "exit: $?"
git log -p main..HEAD | grep -c -i -E "$(grep -E '^ADMIN_PATH=' .env.local | cut -d= -f2)"
git grep -n -E "ADMIN_PASSWORD=|APP_SECRET=|postgres(ql)?://[^t]" -- . ':!docs' ; echo "exit: $?"
```

Attendu : aucune ligne trouvée, `exit: 1`, compteur à `0`.

- [ ] **Step 6: Vérification finale et commit**

`pnpm test && pnpm typecheck && pnpm lint && pnpm build` → PASS.

```bash
git add vercel.json README.md
git commit -m "Document the admin and pin the function region"
```

- [ ] **Step 7: Avant la mise en ligne (avec l'accord de Gédéon)**

La migration de la base de production (`pnpm db:migrate` avec la `DATABASE_URL` de production) et la mise en ligne ne font pas partie de l'exécution automatique : les proposer à Gédéon, ne rien pousser sans son accord.
