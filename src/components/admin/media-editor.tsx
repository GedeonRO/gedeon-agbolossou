"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Close, Plus } from "@/components/icons";
import type { Shot } from "@/content/projects";
import { MEDIA_LIMITS, type ProjectMedia } from "@/lib/content/project";
import type { FieldError } from "@/lib/content/shape";
import type { Locale } from "@/lib/i18n";
import { FIELD } from "./shape-editor";

type Video = NonNullable<ProjectMedia["video"]>;
type Sized = Shot | Video;
type Size = { width: number; height: number };
type ListKey = "phones" | "gallery";

type Change = ProjectMedia | ((current: ProjectMedia) => ProjectMedia);

type Props = {
  value: ProjectMedia;
  // Like a state setter: the next value, or how to get it from the current one.
  onChange: (next: Change) => void;
  errors: FieldError[];
  // Where files are sent; null while no storage is configured.
  uploadUrl: string | null;
  // Put before every id, when the page may hold more than one editor.
  idPrefix?: string;
};

const NO_ALT = { fr: "", en: "" };
const EMPTY_SHOT: Shot = { src: "", width: 0, height: 0, alt: NO_ALT };
const EMPTY_VIDEO: Video = { src: "", poster: "", width: 0, height: 0, alt: NO_ALT };

const ICON_BUTTON =
  "grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-fg/5 hover:text-fg disabled:pointer-events-none disabled:opacity-30";
const QUIET_BUTTON =
  "inline-flex items-center gap-2 rounded-lg border border-line-strong px-3 py-1.5 text-sm text-muted transition-colors hover:text-fg disabled:pointer-events-none disabled:opacity-40";
const LEGEND = "text-sm font-medium";
const SMALL_LABEL = "mb-1 block text-sm text-muted";

// "media.phones.0.alt" -> "media-phones-0-alt"
type IdOf = (path: string, lang?: Locale) => string;
const idsWith =
  (prefix: string): IdOf =>
  (path, lang) =>
    prefix + path.split(".").join("-") + (lang ? `-${lang}` : "");
const showable = (src: string) => src.startsWith("/") || src.startsWith("https://");

// Loads the file in the browser to learn its size. Null when it cannot be read.
function measure(src: string, kind: "image" | "video"): Promise<Size | null> {
  return new Promise((resolve) => {
    if (kind === "image") {
      const image = new Image();
      image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = () => resolve(null);
      image.src = src;
    } else {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => resolve({ width: video.videoWidth, height: video.videoHeight });
      video.onerror = () => resolve(null);
      video.src = src;
    }
  });
}

type Errors = (path: string, lang?: Locale | null) => FieldError | undefined;

function Problem({ id, error }: { id?: string; error: FieldError | undefined }) {
  return error ? (
    <p id={id} className="mt-1 text-sm text-rose">
      {error.message}
    </p>
  ) : null;
}

// A text field of one media, with its error under it.
function Line({
  id,
  label,
  value,
  error,
  onChange,
  onBlur,
  max,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  error: FieldError | undefined;
  onChange: (text: string) => void;
  onBlur?: () => void;
  max: number;
  placeholder?: string;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={SMALL_LABEL}>
        {label}
      </label>
      <input
        id={id}
        value={value}
        maxLength={max}
        placeholder={placeholder}
        spellCheck={label === "FR" || label === "EN" ? undefined : false}
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        className={FIELD}
      />
      <Problem id={`${id}-error`} error={error} />
    </div>
  );
}

// One image or one video: its file, its size as read from the file, and its
// description in both languages.
function MediaFields({
  path,
  media,
  kind,
  errorAt,
  idOf,
  onPatch,
}: {
  path: string;
  idOf: IdOf;
  media: Sized;
  kind: "image" | "video";
  errorAt: Errors;
  // `ifSrc`: apply only if the media still has this file.
  onPatch: (patch: Partial<Video>, ifSrc?: string) => void;
}) {
  const [reading, setReading] = useState<"idle" | "reading" | "failed">("idle");
  const preview = kind === "video" ? (media as Video).poster : media.src;

  const readSize = () => {
    const src = media.src.trim();
    if (!showable(src)) return;
    setReading("reading");
    const read = media.src;
    measure(src, kind).then((size) => {
      setReading(size ? "idle" : "failed");
      // The size belongs to the file that was read: if the address changed
      // while it loaded, the answer is dropped.
      onPatch(size ?? { width: 0, height: 0 }, read);
    });
  };

  return (
    <div id={idOf(path)} className="flex gap-4">
      <span
        aria-hidden="true"
        className="hidden size-16 shrink-0 rounded-lg border border-line bg-fg/5 bg-cover bg-center sm:block"
        style={showable(preview) ? { backgroundImage: `url(${JSON.stringify(preview)})` } : undefined}
      />
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <Line
            id={idOf(`${path}.src`)}
            label={kind === "video" ? "Fichier de la vidéo" : "Fichier"}
            value={media.src}
            error={errorAt(`${path}.src`)}
            // Another file: the size read from the previous one no longer holds.
            onChange={(src) => onPatch({ src, width: 0, height: 0 })}
            onBlur={readSize}
            max={500}
            placeholder={kind === "video" ? "/projects/nom/demo.mp4" : "/projects/nom/image.jpg"}
          />
          <p className="mt-1 text-sm text-muted">
            {media.width > 0 && media.height > 0
              ? `${media.width} × ${media.height} px`
              : reading === "reading"
                ? "Lecture du fichier…"
                : reading === "failed"
                  ? "Fichier introuvable ou illisible"
                  : "Dimensions inconnues"}
          </p>
          <Problem error={errorAt(path)} />
        </div>

        {kind === "video" ? (
          <Line
            id={idOf(`${path}.poster`)}
            label="Image d'attente, montrée avant la lecture"
            value={(media as Video).poster}
            error={errorAt(`${path}.poster`)}
            onChange={(poster) => onPatch({ poster })}
            max={500}
            placeholder="/projects/nom/demo.jpg"
          />
        ) : null}

        <fieldset>
          <legend className={SMALL_LABEL}>Description, lue par les lecteurs d&apos;écran</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["fr", "en"] as const).map((lang) => (
              <Line
                key={lang}
                id={idOf(`${path}.alt`, lang)}
                label={lang === "fr" ? "FR" : "EN"}
                value={media.alt[lang]}
                error={errorAt(`${path}.alt`, lang)}
                onChange={(text) => onPatch({ alt: { ...media.alt, [lang]: text } })}
                max={200}
              />
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}

function Choice({
  name,
  value,
  current,
  onChoose,
  children,
}: {
  name: string;
  value: string;
  current: string;
  onChoose: () => void;
  children: ReactNode;
}) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="radio" name={name} value={value} checked={current === value} onChange={onChoose} className="mt-1 accent-acid" />
      <span>{children}</span>
    </label>
  );
}

// The images and videos of a project: what the card and the top of the page
// show, the frame around it, and the screens and previews further down.
export function MediaEditor({ value, onChange, errors, uploadUrl, idPrefix = "" }: Props) {
  const idOf = idsWith(idPrefix);
  const errorAt: Errors = (path, lang = null) => errors.find((each) => each.path === path && each.lang === lang);

  // A file's size arrives after it has loaded, when the form may have changed:
  // every change to one media starts from the form as it is then.
  const applies = (media: Sized | undefined, ifSrc?: string): media is Sized =>
    media !== undefined && (ifSrc === undefined || media.src === ifSrc);
  const patchOne = (key: "cover" | "video") => (patch: Partial<Video>, ifSrc?: string) =>
    onChange((current) => {
      const media = current[key];
      return applies(media, ifSrc) ? { ...current, [key]: { ...media, ...patch } } : current;
    });
  const patchListed = (key: ListKey, index: number) => (patch: Partial<Video>, ifSrc?: string) =>
    onChange((current) => {
      const list = current[key] ?? [];
      return applies(list[index], ifSrc)
        ? { ...current, [key]: list.map((each, at) => (at === index ? { ...each, ...patch } : each)) }
        : current;
    });

  const without = (key: "cover" | "video" | ListKey) => {
    const next = { ...value };
    delete next[key];
    return next;
  };
  const setList = (key: ListKey, list: Shot[]) => onChange(list.length ? { ...value, [key]: list } : without(key));
  const move = (key: ListKey, index: number, delta: -1 | 1) => {
    const list = [...(value[key] ?? [])];
    [list[index], list[index + delta]] = [list[index + delta], list[index]];
    setList(key, list);
  };

  const shots = (key: ListKey, title: string, itemLabel: string, max: number) => {
    const list = value[key] ?? [];
    const path = `media.${key}`;
    return (
      <fieldset id={idOf(path)}>
        <legend className={LEGEND}>{title}</legend>
        <Problem error={errorAt(path)} />
        <ol className="mt-3 space-y-3">
          {list.map((shot, index) => (
            <li key={index} className="flex gap-3 rounded-xl border border-line p-3">
              <span aria-hidden="true" className="w-5 shrink-0 pt-2 text-right font-mono text-xs text-dim">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <MediaFields
                  path={`${path}.${index}`}
                  media={shot}
                  kind="image"
                  errorAt={errorAt}
                  idOf={idOf}
                  onPatch={patchListed(key, index)}
                />
              </div>
              <div className="flex shrink-0 flex-col">
                <button type="button" className={ICON_BUTTON} disabled={index === 0} onClick={() => move(key, index, -1)}>
                  <ArrowUp />
                  <span className="sr-only">Monter</span>
                </button>
                <button type="button" className={ICON_BUTTON} disabled={index === list.length - 1} onClick={() => move(key, index, 1)}>
                  <ArrowDown />
                  <span className="sr-only">Descendre</span>
                </button>
                <button type="button" className={ICON_BUTTON} onClick={() => setList(key, list.filter((_, at) => at !== index))}>
                  <Close />
                  <span className="sr-only">Retirer</span>
                </button>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" disabled={list.length >= max} onClick={() => setList(key, [...list, EMPTY_SHOT])} className={`mt-3 ${QUIET_BUTTON}`}>
          <Plus />
          Ajouter {itemLabel}
        </button>
      </fieldset>
    );
  };

  const single = (key: "cover" | "video", title: string, add: string, remove: string) => {
    const media = value[key];
    const path = `media.${key}`;
    return (
      <section>
        <h3 className={LEGEND}>{title}</h3>
        {media ? (
          <div className="mt-3 rounded-xl border border-line p-3">
            <MediaFields
              path={path}
              media={media}
              kind={key === "video" ? "video" : "image"}
              errorAt={errorAt}
              idOf={idOf}
              onPatch={patchOne(key)}
            />
            <button type="button" onClick={() => onChange(without(key))} className={`mt-4 ${QUIET_BUTTON}`}>
              {remove}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onChange({ ...value, [key]: key === "video" ? EMPTY_VIDEO : EMPTY_SHOT })}
            className={`mt-3 ${QUIET_BUTTON}`}
          >
            <Plus />
            {add}
          </button>
        )}
      </section>
    );
  };

  return (
    <div id={idOf("media")} className="space-y-8">
      {uploadUrl ? null : (
        <p className="max-w-prose text-sm text-muted">
          Stockage des fichiers non configuré : indique l&apos;adresse d&apos;un fichier du site.
        </p>
      )}
      <Problem error={errorAt("media")} />

      <fieldset>
        <legend className={LEGEND}>Affichage principal</legend>
        <div className="mt-3 space-y-2">
          <Choice name={`${idPrefix}media-display`} value="screen" current={value.display} onChoose={() => onChange({ ...value, display: "screen" })}>
            Écran : la vidéo ou l&apos;image de couverture, dans un cadre
          </Choice>
          <Choice name={`${idPrefix}media-display`} value="phones" current={value.display} onChoose={() => onChange({ ...value, display: "phones" })}>
            Téléphones : au moins trois écrans
          </Choice>
        </div>
      </fieldset>

      <fieldset>
        <legend className={LEGEND}>Cadre</legend>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          <Choice
            name={`${idPrefix}media-frame`}
            value="browser"
            current={value.frame.kind}
            onChoose={() => onChange({ ...value, frame: { ...value.frame, kind: "browser" } })}
          >
            Navigateur
          </Choice>
          <Choice
            name={`${idPrefix}media-frame`}
            value="window"
            current={value.frame.kind}
            onChoose={() => onChange({ ...value, frame: { ...value.frame, kind: "window" } })}
          >
            Fenêtre
          </Choice>
        </div>
        <div className="mt-3 max-w-sm">
          <Line
            id={idOf("media.frame.label")}
            label="Libellé du cadre"
            value={value.frame.label}
            error={errorAt("media.frame.label")}
            onChange={(label) => onChange({ ...value, frame: { ...value.frame, label } })}
            max={60}
            placeholder="monprojet.com"
          />
        </div>
      </fieldset>

      {single("video", "Vidéo", "Ajouter une vidéo", "Retirer la vidéo")}
      {single("cover", "Image de couverture", "Ajouter une image de couverture", "Retirer l'image de couverture")}
      {shots("phones", "Écrans de téléphone", "un écran", MEDIA_LIMITS.phones)}
      {shots("gallery", "Aperçus", "un aperçu", MEDIA_LIMITS.gallery)}
    </div>
  );
}
