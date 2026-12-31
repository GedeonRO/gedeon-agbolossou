"use client";

import { useActionState, useState, type FormEvent } from "react";
import { login } from "@/lib/admin/actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, null);
  // An empty password is not sent: the form says so itself, in place of the
  // browser's bubble, and no attempt is spent on it.
  const [empty, setEmpty] = useState(false);
  const check = (event: FormEvent<HTMLFormElement>) => {
    const missing = !new FormData(event.currentTarget).get("password");
    setEmpty(missing);
    if (missing) event.preventDefault();
  };
  const error = empty ? "Saisis ton mot de passe." : state?.error;

  return (
    <form action={formAction} onSubmit={check} noValidate className="w-full max-w-sm">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Admin</h1>

      <label htmlFor="password" className="mt-8 block text-sm text-muted">
        Mot de passe
      </label>
      <input
        id="password"
        name="password"
        type="password"
        aria-required="true"
        aria-invalid={error ? true : undefined}
        autoFocus
        autoComplete="current-password"
        aria-describedby={error ? "login-error" : undefined}
        className="mt-2 block w-full rounded-lg border border-line-strong bg-surface px-4 py-3 text-fg outline-none focus-visible:border-acid"
      />

      {error ? (
        <p id="login-error" role="alert" className="mt-3 text-sm text-rose">
          {error}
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
