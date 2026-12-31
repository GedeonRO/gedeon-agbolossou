"use client";

import { useActionState, useState } from "react";
import type { SaveState } from "@/lib/admin/content-actions";
import { slugify } from "@/lib/admin/link-code";
import { FIELD } from "./shape-editor";

type Create = (previous: SaveState | null, formData: FormData) => Promise<SaveState>;

// Starts a project: its name, and the address of its page, which follows the
// name until it is edited by hand. Everything else is filled in afterwards.
export function NewProjectForm({ siteUrl, create }: { siteUrl: string; create: Create }) {
  const [state, formAction, pending] = useActionState(create, null);
  const [name, setName] = useState("");
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  const slug = typedSlug ?? slugify(name);

  return (
    <form action={formAction} noValidate className="max-w-xl">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm text-muted">
          Nom
          <input
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-required="true"
            maxLength={60}
            className={`mt-2 ${FIELD}`}
          />
        </label>
        <label className="block text-sm text-muted">
          Adresse de sa page
          <input
            name="slug"
            value={slug}
            onChange={(event) => setTypedSlug(event.target.value)}
            aria-required="true"
            maxLength={40}
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby="project-address"
            className={`mt-2 ${FIELD}`}
          />
        </label>
      </div>

      <p id="project-address" className="mt-3 text-sm break-all text-muted">
        Sa page : <span className="text-fg">{`${siteUrl}/fr/work/${slug || "…"}`}</span>. L&apos;adresse ne change plus
        après la première publication.
      </p>

      {state && !state.ok ? (
        <p role="alert" className="mt-3 text-sm text-rose">
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-5 rounded-lg bg-acid px-5 py-2.5 font-medium text-ink transition-opacity disabled:opacity-60"
      >
        Créer le projet
      </button>
    </form>
  );
}
