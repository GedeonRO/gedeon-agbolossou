"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Close, Plus } from "@/components/icons";
import type { Locale } from "@/lib/i18n";
import {
  getAt,
  listInsert,
  listMove,
  listRemove,
  setText,
  type FieldError,
  type ListShape,
  type ObjectShape,
  type Pair,
  type Path,
  type Shape,
  type TextShape,
  type Value,
} from "@/lib/content/shape";

type EditorProps = {
  shape: ObjectShape;
  value: Pair;
  onChange: (next: Pair) => void;
  errors: FieldError[];
  // Prefix of every field's id, unique on the page.
  idPrefix: string;
  // Draw only these fields of the shape, in this order.
  only?: string[];
};

type Context = Pick<EditorProps, "value" | "onChange" | "errors" | "idPrefix">;

export const FIELD =
  "block w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-fg outline-none placeholder:text-dim focus-visible:border-acid aria-[invalid=true]:border-rose";
const ICON_BUTTON =
  "grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-fg/5 hover:text-fg disabled:pointer-events-none disabled:opacity-30";

const textAt = (value: Value, path: Path): string => {
  const found = getAt(value, path);
  return typeof found === "string" ? found : "";
};
const listLength = (value: Value, path: Path): number => {
  const found = getAt(value, path);
  return Array.isArray(found) ? found.length : 0;
};

// One input for one language (or for both, when the text is shared).
function TextInput({ shape, path, lang, context, hint }: { shape: TextShape; path: Path; lang: Locale | "both"; context: Context; hint?: string }) {
  const id = [context.idPrefix, ...path, ...(lang === "both" ? [] : [lang])].join("-");
  const key = path.join(".");
  const error = context.errors.find((each) => each.path === key && each.lang === (lang === "both" ? null : lang));
  const current = textAt(lang === "en" ? context.value.en : context.value.fr, path);
  const shared = {
    id,
    value: current,
    maxLength: shape.max,
    "aria-describedby": error ? `${id}-error` : undefined,
    "aria-invalid": error ? (true as const) : undefined,
    placeholder: hint,
    onChange: (event: { target: { value: string } }) => context.onChange(setText(context.value, path, lang, event.target.value)),
  };

  return (
    <div className="min-w-0">
      {lang === "both" ? null : (
        <label htmlFor={id} className="mb-1 block font-mono text-[11px] tracking-wide text-dim">
          {lang === "fr" ? "FR" : "EN"}
        </label>
      )}
      {shape.area ? (
        <textarea {...shared} rows={3} className={`${FIELD} resize-y leading-relaxed`} />
      ) : (
        <div className="flex items-center gap-2">
          {shape.format === "color" ? (
            <span aria-hidden="true" className="size-9 shrink-0 rounded-lg border border-line-strong" style={{ background: current || "transparent" }} />
          ) : null}
          <input {...shared} type={shape.format === "url" ? "url" : "text"} spellCheck={shape.format ? false : undefined} className={FIELD} />
        </div>
      )}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-rose">
          {error.message}
        </p>
      ) : null}
    </div>
  );
}

function TextField({ shape, path, context, bare }: { shape: TextShape; path: Path; context: Context; bare?: boolean }) {
  const id = [context.idPrefix, ...path].join("-");
  if (shape.shared) {
    return (
      <div>
        {bare ? (
          <label htmlFor={id} className="sr-only">
            {shape.label}
          </label>
        ) : (
          <label htmlFor={id} className="mb-1.5 block text-sm text-muted">
            {shape.label}
          </label>
        )}
        <TextInput shape={shape} path={path} lang="both" context={context} />
      </div>
    );
  }
  return (
    <fieldset>
      <legend className={bare ? "sr-only" : "mb-1.5 text-sm text-muted"}>{shape.label}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput shape={shape} path={path} lang="fr" context={context} />
        <TextInput shape={shape} path={path} lang="en" context={context} hint={shape.enOptional ? "si différent" : undefined} />
      </div>
    </fieldset>
  );
}

function ListField({ shape, path, context }: { shape: ListShape; path: Path; context: Context }) {
  const length = listLength(context.value.fr, path);
  const key = path.join(".");
  const error = context.errors.find((each) => each.path === key && each.lang === null);
  const fixed = shape.min === shape.max;
  const change = (next: Pair) => context.onChange(next);

  return (
    <fieldset id={[context.idPrefix, ...path].join("-")}>
      <legend className="text-sm text-muted">{shape.label}</legend>
      {error ? <p className="mt-1 text-sm text-rose">{error.message}</p> : null}

      <ol className="mt-2 space-y-3">
        {Array.from({ length }, (_, index) => (
          <li key={index} className="flex gap-3 rounded-xl border border-line p-3">
            <span aria-hidden="true" className="w-5 shrink-0 pt-2 text-right font-mono text-xs text-dim">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <Field shape={shape.item} path={[...path, index]} context={context} bare />
            </div>
            <div className="flex shrink-0 flex-col">
              <button type="button" className={ICON_BUTTON} disabled={index === 0} onClick={() => change(listMove(context.value, path, index, -1))}>
                <ArrowUp />
                <span className="sr-only">Monter</span>
              </button>
              <button
                type="button"
                className={ICON_BUTTON}
                disabled={index === length - 1}
                onClick={() => change(listMove(context.value, path, index, 1))}
              >
                <ArrowDown />
                <span className="sr-only">Descendre</span>
              </button>
              {fixed ? null : (
                <button
                  type="button"
                  className={ICON_BUTTON}
                  disabled={length <= shape.min}
                  onClick={() => change(listRemove(context.value, path, index))}
                >
                  <Close />
                  <span className="sr-only">Retirer</span>
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>

      {fixed ? null : (
        <button
          type="button"
          disabled={length >= shape.max}
          onClick={() => change(listInsert(context.value, path, shape.item))}
          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-line-strong px-3 py-1.5 text-sm text-muted transition-colors hover:text-fg disabled:pointer-events-none disabled:opacity-40"
        >
          <Plus />
          Ajouter {shape.itemLabel}
        </button>
      )}
    </fieldset>
  );
}

// `bare`: the field is the whole of a list item, whose list already names it.
function Field({ shape, path, context, bare }: { shape: Shape; path: Path; context: Context; bare?: boolean }): ReactNode {
  if (shape.type === "text") return <TextField shape={shape} path={path} context={context} bare={bare} />;
  if (shape.type === "list") return <ListField shape={shape} path={path} context={context} />;
  return (
    <div className="space-y-4">
      {Object.entries(shape.fields).map(([key, field]) => (
        <Field key={key} shape={field} path={[...path, key]} context={context} />
      ))}
    </div>
  );
}

// Draws the form a shape describes: French and English side by side, lists
// that grow, shrink and reorder in both languages at once.
export function ShapeEditor({ shape, value, onChange, errors, idPrefix, only }: EditorProps) {
  const context: Context = { value, onChange, errors, idPrefix };
  const keys = only ?? Object.keys(shape.fields);
  return (
    <div className="space-y-5">
      {keys.map((key) => (shape.fields[key] ? <Field key={key} shape={shape.fields[key]} path={[key]} context={context} /> : null))}
    </div>
  );
}
