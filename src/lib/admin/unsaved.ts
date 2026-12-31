// Which forms of the admin hold text that was not saved, and whether a click
// would leave them behind. The admin keeps a page that was left in memory for
// a while, then drops it: without a question, typed text could vanish.

const listeners = new Set<() => void>();
let held = 0;

const tell = () => listeners.forEach((listener) => listener());

// A form calls this while it shows unsaved text, and the returned function
// when it no longer does.
export function holdUnsaved(): () => void {
  let released = false;
  held += 1;
  if (held === 1) tell();
  return () => {
    if (released) return;
    released = true;
    held -= 1;
    if (held === 0) tell();
  };
}

export const anyUnsaved = (): boolean => held > 0;

export function subscribeUnsaved(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export type LinkClick = {
  href: string | null;
  target: string | null;
  download: boolean;
  button: number;
  // A modifier key was down (new tab, new window, download).
  modified: boolean;
  defaultPrevented: boolean;
};

// Where a click on a link takes the admin to another page of the site, in
// this tab; null when the page stays (same page, a place in it, another tab)
// or when the browser asks its own question (another site).
export function inAppLeave(click: LinkClick, current: string): string | null {
  if (click.href === null || click.defaultPrevented || click.button !== 0 || click.modified || click.download) return null;
  if (click.target && click.target !== "_self") return null;
  let to: URL;
  const from = new URL(current);
  try {
    to = new URL(click.href, from);
  } catch {
    return null;
  }
  if (to.origin !== from.origin) return null;
  if (to.pathname === from.pathname && to.search === from.search) return null;
  return to.pathname + to.search + to.hash;
}
