"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import {
  deleteDraftAction,
  discardDraftAction,
  publishProjectAction,
  saveDraftAction,
  setHiddenAction,
  type ProjectSaveState,
} from "@/lib/admin/content-actions";
import {
  errorLabel,
  errorTarget,
  PROJECT_FIELD_PREFIX,
  PROJECT_SHAPE,
  sameContent,
  type ProjectForm as ProjectFormValue,
} from "@/lib/content/project";
import type { FieldError } from "@/lib/content/shape";
import type { ProjectStatus } from "@/lib/content/store";
import { MediaEditor } from "./media-editor";
import { StatusMark, statusLabel } from "./project-list";
import { useLeaveWarning } from "./section-form";
import { FIELD, ShapeEditor } from "./shape-editor";

type Props = {
  slug: string;
  // The stored draft.
  initial: ProjectFormValue;
  status: ProjectStatus;
  // The admin's public address, which only the server knows.
  base: string;
  uploadUrl: string | null;
};

type Notice = { kind: "done" | "failed"; text: string } | null;

// The first seven parts of the form; the eighth is the media.
const PARTS: { title: string; fields: string[] }[] = [
  { title: "Identité", fields: ["name", "year", "kind", "role", "status", "accentA", "accentB"] },
  { title: "Textes", fields: ["tagline", "summary", "context"] },
  { title: "Ce que j'ai construit", fields: ["built"] },
  { title: "Points techniques", fields: ["highlights"] },
  { title: "Chiffres", fields: ["metrics"] },
  { title: "Stack", fields: ["stack"] },
  { title: "Liens", fields: ["links"] },
];

const MAIN = "rounded-lg bg-acid px-5 py-2 text-sm font-medium text-ink transition-opacity disabled:opacity-40";
const QUIET =
  "rounded-lg border border-line-strong px-4 py-2 text-sm text-muted transition-colors hover:text-fg disabled:pointer-events-none disabled:opacity-40";
const RISKY = `${QUIET} border-rose/60 text-rose hover:text-rose`;
const PART_TITLE = "font-display text-xl font-semibold tracking-tight";

// Opens the draft as the site would show it. A draft that was changed has to
// be saved first: the link then says so itself, on hover or keyboard focus.
export function PreviewLink({ href, blocked }: { href: string; blocked: boolean }) {
  const note = useId();
  if (!blocked) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={QUIET}>
        Aperçu
      </a>
    );
  }
  return (
    <a role="link" aria-disabled="true" aria-describedby={note} tabIndex={0} className="tip-host cursor-not-allowed rounded-lg">
      <span className={`${QUIET} opacity-40`}>Aperçu</span>
      <span id={note} role="tooltip" className="tip bottom-full left-0 mb-2">
        Enregistre d&apos;abord le brouillon
      </span>
    </a>
  );
}

// A project's draft: its texts in both languages, its media, and what can be
// done with it. Saving never changes the site; publishing does.
export function ProjectForm({ slug, initial, status, base, uploadUrl }: Props) {
  const [text, setText] = useState(initial.text);
  const [media, setMedia] = useState(initial.media);
  const [address, setAddress] = useState(slug);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirming, setConfirming] = useState<"discard" | "delete" | null>(null);
  const [pending, startTransition] = useTransition();
  const summary = useRef<HTMLDivElement>(null);
  // The admin keeps the page that was just left in the document, hidden, so
  // two projects' forms can be there together: each gets ids of its own.
  const uid = useId();
  const addressId = `${uid}project-address`;

  const edited = !sameContent(text, saved.text) || !sameContent(media, saved.media);
  const moved = address !== slug;
  const dirty = edited || moved;
  // Files on their way to the store: saving waits for their addresses.
  const [sending, setSending] = useState(0);
  const busy = sending > 0;
  useLeaveWarning(dirty || busy);

  // The server sent the draft again (after a save, cleaned up): it becomes the
  // reference, and replaces what is on screen unless that is being edited.
  const [seen, setSeen] = useState(initial);
  if (!sameContent(seen, initial)) {
    setSeen(initial);
    setSaved(initial);
    if (!edited) {
      setText(initial.text);
      setMedia(initial.media);
    }
  }

  // What is missing was just listed: bring the list into view.
  const [listed, setListed] = useState(0);
  useEffect(() => {
    if (listed > 0) summary.current?.focus();
  }, [listed]);

  const editing = () => {
    setNotice(null);
    setConfirming(null);
  };

  const settle = (result: ProjectSaveState, sent: ProjectFormValue, done: string) => {
    if (result.ok) {
      setSaved(sent);
      setErrors([]);
      setNotice({ kind: "done", text: done });
      return;
    }
    if (result.saved) setSaved(sent);
    setErrors(result.errors ?? []);
    setNotice({ kind: "failed", text: result.saved ? `Brouillon enregistré. ${result.message}` : result.message });
    if (result.errors?.length) setListed((count) => count + 1);
  };

  const save = () => {
    const sent = { text, media };
    startTransition(async () => {
      settle(await saveDraftAction(slug, sent, moved ? address : undefined), sent, "Brouillon enregistré");
    });
  };
  const publish = () => {
    const sent = { text, media };
    startTransition(async () => {
      settle(await publishProjectAction(slug, sent), sent, status.state === "hidden" ? "Publié. Le projet reste masqué." : "Publié");
    });
  };
  const discard = () => {
    setConfirming(null);
    startTransition(async () => {
      const result = await discardDraftAction(slug);
      if (result.ok) {
        // The published version arrives with the refreshed page.
        setText(saved.text);
        setMedia(saved.media);
        setErrors([]);
        setNotice({ kind: "done", text: "Modifications annulées" });
      } else {
        setNotice({ kind: "failed", text: result.message });
      }
    });
  };

  const textErrors = errors.filter((each) => !each.path.startsWith("media"));
  const mediaErrors = errors.filter((each) => each.path.startsWith("media"));
  const name = (text.fr as { name?: unknown }).name;
  const previewHref = `${base}/projets/${slug}/apercu`;

  return (
    <div>
      <Link href={`${base}/projets`} className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
        Tous les projets
      </Link>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
        {typeof name === "string" && name ? name : "Projet sans nom"}
      </h1>
      <p className="mt-2 flex items-center gap-2 text-sm">
        <StatusMark state={status.state} />
        {statusLabel(status)}
      </p>
      {status.state === "hidden" ? (
        <p className="mt-3 max-w-prose text-sm text-muted">Ce projet est masqué : publier ne le remet pas en ligne.</p>
      ) : null}

      {errors.length ? (
        <div ref={summary} tabIndex={-1} role="alert" className="mt-8 rounded-xl border border-rose/50 p-4 outline-none">
          <p className="font-medium">{notice?.kind === "failed" ? notice.text : "Certains champs sont à corriger."}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {errors.map((each) => (
              <li key={`${each.path}:${each.lang}:${each.message}`}>
                <a href={`#${uid}${errorTarget(each)}`} className="underline underline-offset-4 hover:text-rose">
                  {errorLabel(each)}
                </a>
                <span className="text-muted"> : {each.message}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-10 space-y-14">
        {PARTS.map((part, index) => (
          <section key={part.title}>
            <h2 className={PART_TITLE}>{part.title}</h2>
            <div className="mt-5 space-y-5">
              {index === 0 ? (
                <div className="max-w-md">
                  <label htmlFor={addressId} className="mb-1.5 block text-sm text-muted">
                    Adresse de sa page
                  </label>
                  <input
                    id={addressId}
                    value={address}
                    onChange={(event) => {
                      setAddress(event.target.value);
                      editing();
                    }}
                    disabled={status.state !== "draft"}
                    maxLength={40}
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-describedby={`${addressId}-note`}
                    className={`${FIELD} disabled:opacity-60`}
                  />
                  <p id={`${addressId}-note`} className="mt-1 text-sm text-muted">
                    {status.state !== "draft"
                      ? "Fixe depuis la première publication : des liens et des visites la portent."
                      : moved
                        ? "Enregistre le brouillon pour appliquer la nouvelle adresse."
                        : "Modifiable jusqu'à la première publication."}
                  </p>
                </div>
              ) : null}
              <ShapeEditor
                shape={PROJECT_SHAPE}
                value={text}
                onChange={(next) => {
                  setText(next);
                  editing();
                }}
                errors={textErrors}
                idPrefix={`${uid}${PROJECT_FIELD_PREFIX}`}
                only={part.fields}
              />
            </div>
          </section>
        ))}

        <section>
          <h2 className={PART_TITLE}>Médias</h2>
          <div className="mt-5">
            <MediaEditor
              value={media}
              onChange={(next) => {
                setMedia(next);
                editing();
              }}
              errors={mediaErrors}
              uploadUrl={uploadUrl}
              idPrefix={uid}
              busy={busy}
              onBusy={(delta) => setSending((count) => count + delta)}
            />
          </div>
        </section>
      </div>

      {/* Always within reach on a long form. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-12 flex flex-wrap items-center gap-3 border-t border-line bg-ink/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <button type="button" onClick={save} disabled={!dirty || pending || busy} className={MAIN}>
          Enregistrer le brouillon
        </button>
        <PreviewLink href={previewHref} blocked={dirty} />
        <button type="button" onClick={publish} disabled={pending || busy || moved || (!status.changed && !edited && status.state !== "draft")} className={QUIET}>
          Publier
        </button>
        <p role="status" className={`text-sm ${notice?.kind === "failed" ? "text-rose" : "text-muted"}`}>
          {notice?.text}
        </p>
      </div>

      <section className="mt-10 border-t border-line pt-6">
        <h2 className="text-sm font-medium">Autres actions</h2>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {status.changed && confirming !== "discard" ? (
            <button type="button" onClick={() => setConfirming("discard")} disabled={pending} className={QUIET}>
              Annuler les modifications
            </button>
          ) : null}
          {confirming === "discard" ? (
            <>
              <button type="button" onClick={discard} disabled={pending} className={RISKY}>
                Confirmer : reprendre la version publiée
              </button>
              <button type="button" onClick={() => setConfirming(null)} className={QUIET}>
                Garder mes modifications
              </button>
            </>
          ) : null}

          {status.state === "draft" ? null : (
            <form action={setHiddenAction}>
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="hidden" value={status.state === "online" ? "1" : "0"} />
              <button type="submit" className={QUIET}>
                {status.state === "online" ? "Masquer" : "Remettre en ligne"}
              </button>
            </form>
          )}

          {status.state === "draft" && confirming !== "delete" ? (
            <button type="button" onClick={() => setConfirming("delete")} className={QUIET}>
              Supprimer ce brouillon
            </button>
          ) : null}
          {confirming === "delete" ? (
            <form action={deleteDraftAction} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="slug" value={slug} />
              <button type="submit" className={RISKY}>
                Confirmer la suppression
              </button>
              <button type="button" onClick={() => setConfirming(null)} className={QUIET}>
                Garder le brouillon
              </button>
            </form>
          ) : null}
        </div>
      </section>
    </div>
  );
}
