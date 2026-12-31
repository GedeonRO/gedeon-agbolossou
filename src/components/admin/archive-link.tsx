"use client";

import { useEffect, useId, useRef, useState } from "react";

// Archiving cannot be undone from here, so it asks twice. The confirmation
// floats over the list: opening it moves nothing. Escape or a click elsewhere
// closes it.
export function ArchiveLink({ slug, archive }: { slug: string; archive: (formData: FormData) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const panel = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      opener.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={root} className="relative text-sm">
      <button
        ref={opener}
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((now) => !now)}
        className="rounded-md px-3 py-1.5 text-muted transition-colors hover:text-fg aria-expanded:bg-fg/5 aria-expanded:text-fg"
      >
        Archiver
      </button>
      <form
        id={panel}
        hidden={!open}
        action={archive}
        className="absolute left-0 z-10 mt-2 w-60 rounded-lg border border-line-strong bg-surface p-4 lg:right-0 lg:left-auto"
      >
        <input type="hidden" name="slug" value={slug} />
        <p className="text-muted">Le lien quitte cette liste. Ses visites restent, et son code ne pourra plus resservir.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="submit"
            className="rounded-md border border-rose/50 px-3 py-1.5 text-rose transition-colors hover:bg-rose/10"
          >
            Confirmer l&apos;archivage
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              opener.current?.focus();
            }}
            className="rounded-md px-3 py-1.5 text-muted transition-colors hover:text-fg"
          >
            Annuler
          </button>
        </div>
      </form>
    </div>
  );
}
