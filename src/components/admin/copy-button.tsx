"use client";

import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The browser refused access to the clipboard: the address stays visible to copy by hand.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-live="polite"
      className="min-w-18 rounded-md border border-line-strong px-3 py-1.5 text-sm transition-colors hover:bg-white/5"
    >
      {copied ? "Copié" : "Copier"}
    </button>
  );
}
