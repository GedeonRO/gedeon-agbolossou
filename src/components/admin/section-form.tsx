"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { ChevronDown } from "@/components/icons";
import { resetSectionAction, saveSectionAction } from "@/lib/admin/content-actions";
import type { SectionKey } from "@/lib/content/sections";
import type { FieldError, ObjectShape, Pair } from "@/lib/content/shape";
import { ShapeEditor } from "./shape-editor";

type Props = {
  sectionKey: SectionKey;
  title: string;
  shape: ObjectShape;
  // What the site shows now, and what the code says.
  initial: Pair;
  defaults: Pair;
  // The site shows a text saved here, not the code's.
  edited: boolean;
};

type Notice = { kind: "done" | "failed"; text: string } | null;

const same = (a: Pair, b: Pair) => JSON.stringify(a) === JSON.stringify(b);

// Asks before the page is left with texts that were not saved.
export function useLeaveWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
}

// One part of the home page: its texts in both languages, saved together and
// online at once.
export function SectionForm({ sectionKey, title, shape, initial, defaults, edited }: Props) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  // The admin keeps the page that was just left in the document, hidden, so
  // this form can be there twice: each copy gets ids of its own.
  const uid = useId();
  // Closed on arrival: nine sections fit on one screen.
  const [open, setOpen] = useState(false);
  const panel = `${uid}${sectionKey}-panel`;

  // The server sent the texts again (after a save, cleaned up): they become
  // the reference, and replace what is on screen unless it is being edited.
  const [seen, setSeen] = useState(initial);
  if (!same(seen, initial)) {
    setSeen(initial);
    if (same(value, saved)) setValue(initial);
    setSaved(initial);
  }

  const dirty = !same(value, saved);
  useLeaveWarning(dirty);

  const change = (next: Pair) => {
    setValue(next);
    setNotice(null);
    setConfirming(false);
  };

  const save = () => {
    const sent = value;
    startTransition(async () => {
      const result = await saveSectionAction(sectionKey, sent);
      if (result.ok) {
        setSaved(sent);
        setErrors([]);
        setNotice({ kind: "done", text: "Enregistré" });
      } else {
        setErrors(result.errors ?? []);
        setNotice({ kind: "failed", text: result.message });
      }
    });
  };

  const reset = () => {
    setConfirming(false);
    startTransition(async () => {
      const result = await resetSectionAction(sectionKey);
      if (result.ok) {
        setValue(defaults);
        setSaved(defaults);
        setErrors([]);
        setNotice({ kind: "done", text: "Texte d'origine rétabli" });
      } else {
        setNotice({ kind: "failed", text: result.message });
      }
    });
  };

  const quiet = "rounded-lg border border-line-strong px-4 py-2 text-sm text-muted transition-colors hover:text-fg disabled:opacity-40";

  return (
    <section className="border-b border-line">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen((now) => !now)}
          className="group flex w-full items-center gap-4 py-4 text-left"
        >
          <span className="font-medium">{title}</span>
          <span className={`ml-auto text-sm font-normal ${dirty ? "text-fg" : "text-muted"}`}>
            {dirty ? "Modifications non enregistrées" : edited ? "Modifié" : "Texte d'origine"}
          </span>
          <ChevronDown className="shrink-0 text-muted transition-transform group-aria-expanded:rotate-180" />
        </button>
      </h2>

      <div id={panel} hidden={!open} className="pt-2 pb-8">
        <ShapeEditor shape={shape} value={value} onChange={change} errors={errors} idPrefix={`${uid}${sectionKey}`} />

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={!dirty || pending}
            className="rounded-lg bg-acid px-5 py-2 text-sm font-medium text-ink transition-opacity disabled:opacity-40"
          >
            Enregistrer
          </button>
          {edited && !confirming ? (
            <button type="button" onClick={() => setConfirming(true)} disabled={pending} className={quiet}>
              Revenir au texte d&apos;origine
            </button>
          ) : null}
          {confirming ? (
            <>
              <button type="button" onClick={reset} disabled={pending} className={`${quiet} border-rose text-rose hover:text-rose`}>
                Confirmer : effacer mes modifications
              </button>
              <button type="button" onClick={() => setConfirming(false)} className={quiet}>
                Annuler
              </button>
            </>
          ) : null}
          <p role="status" className={`text-sm ${notice?.kind === "failed" ? "text-rose" : "text-muted"}`}>
            {notice?.text}
          </p>
        </div>
      </div>
    </section>
  );
}
