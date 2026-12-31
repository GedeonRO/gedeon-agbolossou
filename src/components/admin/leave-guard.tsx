"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { anyUnsaved, holdUnsaved, inAppLeave, subscribeUnsaved } from "@/lib/admin/unsaved";

// A form calls this with `true` while it shows text that was not saved. The
// browser then asks before the tab is closed or reloaded, and <LeaveGuard>
// asks before a link of the admin is followed.
export function useLeaveWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const release = holdUnsaved();
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      release();
      window.removeEventListener("beforeunload", warn);
    };
  }, [active]);
}

const serverSide = () => false;

// Rendered once in the admin's frame. While a form holds unsaved text, a click
// on a link to another page of the admin is held back and asked about, in a
// box drawn by the site.
export function LeaveGuard() {
  const active = useSyncExternalStore(subscribeUnsaved, anyUnsaved, serverSide);
  const [destination, setDestination] = useState<string | null>(null);
  const router = useRouter();
  const stay = useRef<HTMLButtonElement>(null);
  const title = useId();
  const text = useId();

  useEffect(() => {
    if (!active) return;
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link) return;
      const to = inAppLeave(
        {
          href: link.getAttribute("href"),
          target: link.getAttribute("target"),
          download: link.hasAttribute("download"),
          button: event.button,
          modified: event.metaKey || event.ctrlKey || event.shiftKey || event.altKey,
          defaultPrevented: event.defaultPrevented,
        },
        window.location.href,
      );
      if (to === null) return;
      // Before the link's own handler, which would navigate.
      event.preventDefault();
      event.stopPropagation();
      setDestination(to);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [active]);

  useEffect(() => {
    if (destination === null) return;
    stay.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDestination(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [destination]);

  if (destination === null) return null;

  const leave = () => {
    setDestination(null);
    router.push(destination);
  };

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-ink/70 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={title}
        aria-describedby={text}
        className="w-full max-w-sm rounded-xl border border-line-strong bg-surface p-5"
      >
        <h2 id={title} className="font-medium">
          Quitter sans enregistrer ?
        </h2>
        <p id={text} className="mt-2 text-sm text-muted">
          Des modifications ne sont pas enregistrées sur cette page. En la quittant, tu peux les perdre.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={leave}
            className="rounded-lg border border-line-strong px-4 py-2 text-sm text-muted transition-colors hover:text-fg"
          >
            Quitter sans enregistrer
          </button>
          <button
            ref={stay}
            type="button"
            onClick={() => setDestination(null)}
            className="rounded-lg bg-acid px-4 py-2 text-sm font-medium text-ink"
          >
            Rester sur la page
          </button>
        </div>
      </div>
    </div>
  );
}
