"use client";

import { useActionState } from "react";
import { login } from "@/lib/admin/actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, null);

  return (
    <form action={formAction} className="w-full max-w-sm">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Admin</h1>

      <label htmlFor="password" className="mt-8 block text-sm text-muted">
        Mot de passe
      </label>
      <input
        id="password"
        name="password"
        type="password"
        required
        autoFocus
        autoComplete="current-password"
        aria-describedby={state ? "login-error" : undefined}
        className="mt-2 block w-full rounded-lg border border-line-strong bg-surface px-4 py-3 text-fg outline-none focus-visible:border-acid"
      />

      {state ? (
        <p id="login-error" role="alert" className="mt-3 text-sm text-rose">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-6 w-full rounded-lg bg-acid px-4 py-3 font-medium text-ink transition-opacity disabled:opacity-60"
      >
        Se connecter
      </button>
    </form>
  );
}
