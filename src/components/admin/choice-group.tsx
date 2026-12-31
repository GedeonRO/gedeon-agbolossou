"use client";

import type { KeyboardEvent, ReactNode } from "react";

// Where the keyboard takes the choice: the arrows go round the options, Home
// and End go to the ends. Null for a key that does not move it.
export function nextChoice<T extends string>(values: readonly T[], current: T, key: string): T | null {
  const at = Math.max(values.indexOf(current), 0);
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return values[(at + 1) % values.length];
    case "ArrowLeft":
    case "ArrowUp":
      return values[(at - 1 + values.length) % values.length];
    case "Home":
      return values[0];
    case "End":
      return values[values.length - 1];
    default:
      return null;
  }
}

// One choice among a few, drawn by the site: a set of options that behaves
// like radio buttons (one Tab stop, the arrows move the choice).
export function ChoiceGroup<T extends string>({
  id,
  legend,
  value,
  options,
  onChange,
  layout = "column",
}: {
  id: string;
  legend: string;
  value: T;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  layout?: "column" | "row";
}) {
  const values = options.map((option) => option.value);
  // Tab stops on the chosen option, or on the first when none is.
  const stop = values.includes(value) ? value : values[0];

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = nextChoice(values, stop, event.key);
    if (next === null) return;
    event.preventDefault();
    onChange(next);
    const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    buttons?.[values.indexOf(next)]?.focus();
  };

  return (
    <div id={id} role="radiogroup" aria-labelledby={`${id}-legend`}>
      <p id={`${id}-legend`} className="text-sm font-medium">
        {legend}
      </p>
      <div className={`mt-3 flex gap-2 ${layout === "column" ? "flex-col items-start" : "flex-wrap"}`}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={option.value === stop ? 0 : -1}
              onClick={() => onChange(option.value)}
              onKeyDown={onKeyDown}
              className="group flex items-start gap-2.5 rounded-lg border border-line px-3 py-2 text-left text-sm text-muted transition-colors hover:text-fg aria-checked:border-line-strong aria-checked:bg-fg/5 aria-checked:text-fg"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-line-strong transition-colors group-aria-checked:border-acid"
              >
                <span className="size-2 rounded-full bg-acid opacity-0 transition-opacity group-aria-checked:opacity-100" />
              </span>
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
