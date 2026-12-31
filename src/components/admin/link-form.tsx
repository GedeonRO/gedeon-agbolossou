"use client";

import { useActionState, useState } from "react";
import { createLinkAction, type LinkFormState } from "@/lib/admin/actions";
import { linkUrl, slugify } from "@/lib/admin/link-code";

const fieldClass =
  "mt-2 block w-full rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-fg outline-none focus-visible:border-acid";

// Creates a personalized link. The code follows the label until it is edited by hand.
export function LinkForm({ siteUrl }: { siteUrl: string }) {
  const [state, formAction, pending] = useActionState(createLinkAction, null);
  const [label, setLabel] = useState("");
  const [typedCode, setTypedCode] = useState<string | null>(null);

  // A link was created: the form is ready for the next one. After an error, what was typed stays.
  const [handled, setHandled] = useState<LinkFormState>(null);
  if (state !== handled) {
    setHandled(state);
    if (state && "created" in state) {
      setLabel("");
      setTypedCode(null);
    }
  }
  const code = typedCode ?? slugify(label);

  return (
    <form action={formAction} noValidate className="max-w-xl">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm text-muted">
          Pour qui
          <input
            name="label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            aria-required="true"
            maxLength={80}
            placeholder="Acme, candidature développeur"
            className={fieldClass}
          />
        </label>
        <label className="block text-sm text-muted">
          Code dans l&apos;adresse
          <input
            name="slug"
            value={code}
            onChange={(event) => setTypedCode(event.target.value)}
            aria-required="true"
            maxLength={40}
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby="link-address"
            className={fieldClass}
          />
        </label>
      </div>

      <p id="link-address" className="mt-3 text-sm break-all text-muted">
        Adresse à envoyer : <span className="text-fg">{linkUrl(siteUrl, code || "…")}</span>
      </p>

      {state && "error" in state ? (
        <p role="alert" className="mt-3 text-sm text-rose">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-5 rounded-lg bg-acid px-5 py-2.5 font-medium text-ink transition-opacity disabled:opacity-60"
      >
        Créer le lien
      </button>
    </form>
  );
}
