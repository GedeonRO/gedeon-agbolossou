"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { ArrowDown, ArrowUp, Close, Plus, Upload } from "@/components/icons";
import type { Shot } from "@/content/projects";
import { acceptOf, fileProblem } from "@/lib/admin/uploads";
import { MEDIA_LIMITS, type ProjectMedia } from "@/lib/content/project";
import type { FieldError } from "@/lib/content/shape";
import type { Locale } from "@/lib/i18n";
import { ChoiceGroup } from "./choice-group";
import { readChosenFile, sendFile, waitingImageName } from "./send-file";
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
  // A file is on its way to the store: the lists keep their order meanwhile.
  busy?: boolean;
  // Called with 1 when a file leaves and -1 when it has arrived or failed.
  onBusy?: (delta: 1 | -1) => void;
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

// How far a file on its way to the store has got.
function Sending({ percent }: { percent: number }) {
  return (
    <span className="flex items-center gap-2 text-sm text-muted">
      <span
        role="progressbar"
        aria-label="Envoi du fichier"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="block h-1.5 w-28 overflow-hidden rounded-full bg-fg/10"
      >
        <span className="block h-full rounded-full bg-acid transition-[width] duration-200" style={{ width: `${percent}%` }} />
      </span>
      <span className="tabular-nums">{percent} %</span>
    </span>
  );
}

class Unreadable extends Error {}

// One image or one video: its file, its size as read from the file, and its
// description in both languages.
function MediaFields({
  path,
  media,
  kind,
  errorAt,
  idOf,
  onPatch,
  uploadUrl,
  onBusy,
}: {
  path: string;
  idOf: IdOf;
  media: Sized;
  kind: "image" | "video";
  errorAt: Errors;
  // `ifSrc`: apply only if the media still has this file.
  onPatch: (patch: Partial<Video>, ifSrc?: string) => void;
  uploadUrl: string | null;
  onBusy?: (delta: 1 | -1) => void;
}) {
  const [reading, setReading] = useState<"idle" | "reading" | "failed">("idle");
  const [sending, setSending] = useState<{ target: "src" | "poster"; percent: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const srcFile = useRef<HTMLInputElement>(null);
  const posterFile = useRef<HTMLInputElement>(null);
  const preview = kind === "video" ? (media as Video).poster : media.src;

  // Checks the chosen file, reads its size, sends it, then keeps its address.
  const send = async (file: File, target: "src" | "poster") => {
    if (!uploadUrl) return;
    const fileKind = target === "poster" ? "image" : kind;
    const problem = fileProblem(fileKind, file);
    if (problem) return setFailure(problem);

    setFailure(null);
    setSending({ target, percent: 0 });
    onBusy?.(1);
    try {
      const facts = await readChosenFile(file, fileKind);
      if (!facts) throw new Unreadable();
      const address = await sendFile(file, fileKind, uploadUrl, (percent) => setSending({ target, percent }));
      if (target === "poster") {
        onPatch({ poster: address });
      } else if (kind === "image") {
        onPatch({ src: address, width: facts.width, height: facts.height });
      } else {
        // The waiting image is the video's first image, sent like any image.
        // If it cannot be made or sent, the video stays and the image is asked for.
        let poster = "";
        if (facts.firstImage) {
          const image = new File([facts.firstImage], waitingImageName(file.name), { type: "image/jpeg" });
          if (!fileProblem("image", image)) poster = await sendFile(image, "image", uploadUrl).catch(() => "");
        }
        onPatch({ src: address, width: facts.width, height: facts.height, poster });
      }
      setReading("idle");
    } catch (error) {
      setFailure(error instanceof Unreadable ? "fichier illisible" : "le fichier n'est pas arrivé, réessaie dans un instant");
    } finally {
      setSending(null);
      onBusy?.(-1);
    }
  };
  const choose = (target: "src" | "poster") => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Emptied so that the same file can be chosen again.
    event.target.value = "";
    if (file) void send(file, target);
  };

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
          {uploadUrl ? (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button type="button" disabled={sending !== null} onClick={() => srcFile.current?.click()} className={QUIET_BUTTON}>
                <Upload />
                {kind === "video" ? "Envoyer une vidéo" : "Envoyer une image"}
              </button>
              <input type="file" hidden ref={srcFile} accept={acceptOf(kind)} onChange={choose("src")} />
              {sending?.target === "src" ? <Sending percent={sending.percent} /> : null}
            </div>
          ) : null}
        </div>

        {kind === "video" ? (
          <div>
            <Line
              id={idOf(`${path}.poster`)}
              label="Image d'attente, montrée avant la lecture"
              value={(media as Video).poster}
              error={errorAt(`${path}.poster`)}
              onChange={(poster) => onPatch({ poster })}
              max={500}
              placeholder="/projects/nom/demo.jpg"
            />
            {uploadUrl ? (
              <>
                <p className="mt-1 text-sm text-muted">L&apos;image d&apos;attente est tirée de la première image de la vidéo.</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <button type="button" disabled={sending !== null} onClick={() => posterFile.current?.click()} className={QUIET_BUTTON}>
                    <Upload />
                    Envoyer une autre image d&apos;attente
                  </button>
                  <input type="file" hidden ref={posterFile} accept={acceptOf("image")} onChange={choose("poster")} />
                  {sending?.target === "poster" ? <Sending percent={sending.percent} /> : null}
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        {failure ? (
          <p role="alert" className="text-sm text-rose">
            Envoi impossible : {failure}.
          </p>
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

// The images and videos of a project: what the card and the top of the page
// show, the frame around it, and the screens and previews further down.
export function MediaEditor({ value, onChange, errors, uploadUrl, idPrefix = "", busy = false, onBusy }: Props) {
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
                  uploadUrl={uploadUrl}
                  onBusy={onBusy}
                />
              </div>
              <div className="flex shrink-0 flex-col">
                <button type="button" className={ICON_BUTTON} disabled={busy || index === 0} onClick={() => move(key, index, -1)}>
                  <ArrowUp />
                  <span className="sr-only">Monter</span>
                </button>
                <button type="button" className={ICON_BUTTON} disabled={busy || index === list.length - 1} onClick={() => move(key, index, 1)}>
                  <ArrowDown />
                  <span className="sr-only">Descendre</span>
                </button>
                <button type="button" className={ICON_BUTTON} disabled={busy} onClick={() => setList(key, list.filter((_, at) => at !== index))}>
                  <Close />
                  <span className="sr-only">Retirer</span>
                </button>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" disabled={busy || list.length >= max} onClick={() => setList(key, [...list, EMPTY_SHOT])} className={`mt-3 ${QUIET_BUTTON}`}>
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
              uploadUrl={uploadUrl}
              onBusy={onBusy}
            />
            <button type="button" disabled={busy} onClick={() => onChange(without(key))} className={`mt-4 ${QUIET_BUTTON}`}>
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

      <ChoiceGroup
        id={idOf("media.display")}
        legend="Affichage principal"
        value={value.display}
        onChange={(display) => onChange({ ...value, display })}
        options={[
          { value: "screen", label: "Écran : la vidéo ou l'image de couverture, dans un cadre" },
          { value: "phones", label: "Téléphones : au moins trois écrans" },
        ]}
      />

      <div>
        <ChoiceGroup
          id={idOf("media.frame.kind")}
          legend="Cadre"
          layout="row"
          value={value.frame.kind}
          onChange={(kind) => onChange({ ...value, frame: { ...value.frame, kind } })}
          options={[
            { value: "browser", label: "Navigateur" },
            { value: "window", label: "Fenêtre" },
          ]}
        />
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
      </div>

      {single("video", "Vidéo", "Ajouter une vidéo", "Retirer la vidéo")}
      {single("cover", "Image de couverture", "Ajouter une image de couverture", "Retirer l'image de couverture")}
      {shots("phones", "Écrans de téléphone", "un écran", MEDIA_LIMITS.phones)}
      {shots("gallery", "Aperçus", "un aperçu", MEDIA_LIMITS.gallery)}
    </div>
  );
}
