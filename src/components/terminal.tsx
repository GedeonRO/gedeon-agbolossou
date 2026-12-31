"use client";

import { useReducedMotion } from "motion/react";
import { Fragment, useEffect, useState } from "react";
import type { Dictionary } from "@/content/dictionary";

type TerminalProps = { t: Dictionary["terminal"] };

const START_MS = 900;
const TYPE_MS = 55;
const PAUSE_MS = 500;

// Types each command, then prints its output, like a short shell session.
export function Terminal({ t }: TerminalProps) {
  const reduce = useReducedMotion();
  const total = t.lines.reduce((sum, line) => sum + line.cmd.length, 0);
  // Number of command characters typed so far, across all lines.
  const [typed, setTyped] = useState(0);

  useEffect(() => {
    if (reduce || typed >= total) return;
    // Pause longer when the previous command has just finished.
    let offset = 0;
    const atLineStart = t.lines.some((line) => (offset += line.cmd.length) === typed);
    const delay = typed === 0 ? START_MS : atLineStart ? PAUSE_MS : TYPE_MS;
    const timer = setTimeout(() => setTyped((n) => n + 1), delay);
    return () => clearTimeout(timer);
  }, [typed, total, reduce, t.lines]);

  const shown = reduce ? total : typed;
  // Offset of each command's first character in the typed stream.
  const starts = t.lines.map((_, i) => t.lines.slice(0, i).reduce((sum, line) => sum + line.cmd.length, 0));

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-ink-2/80 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.9)] backdrop-blur-xl">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span className="size-3 rounded-full bg-[#ff5f57]" />
        <span className="size-3 rounded-full bg-[#febc2e]" />
        <span className="size-3 rounded-full bg-[#28c840]" />
        <span className="ml-3 font-mono text-xs text-dim">{t.title}</span>
      </div>
      <div className="min-h-[15.5rem] space-y-3 p-5 font-mono text-[13px] leading-relaxed sm:text-sm" aria-hidden="true">
        {t.lines.map((line, index) => {
          // A line appears once every line before it has been typed in full.
          const progress = shown - starts[index];
          if (progress < 0) return null;
          const visible = Math.min(progress, line.cmd.length);
          const done = progress >= line.cmd.length;
          const last = index === t.lines.length - 1;
          return (
            <div key={index}>
              <Prompt>
                {line.cmd.slice(0, visible)}
                {done ? null : <Cursor />}
              </Prompt>
              {done
                ? line.out.map((out, row) => (
                    <p key={row} className="text-muted">
                      {out.split(/\s+/).map((token, i) => (
                        <Fragment key={i}>
                          <span className="whitespace-nowrap">{token}</span>{" "}
                        </Fragment>
                      ))}
                    </p>
                  ))
                : null}
              {done && last ? (
                <div className="mt-3">
                  <Prompt>
                    <Cursor />
                  </Prompt>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {/* The animation is decorative; screen readers get the content once. */}
      <div className="sr-only">
        {t.lines.map((line, index) => (
          <p key={index}>
            {line.cmd}: {line.out.join(" ")}
          </p>
        ))}
      </div>
    </div>
  );
}

function Prompt({ children }: { children: React.ReactNode }) {
  return (
    <p>
      <span className="text-acid">~/gedeon</span>
      <span className="text-dim"> $ </span>
      <span className="text-fg">{children}</span>
    </p>
  );
}

function Cursor() {
  return <span className="ml-0.5 inline-block h-[1.1em] w-[0.55em] translate-y-[0.2em] animate-blink bg-acid" />;
}
