"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);

  return (
    <form action={formAction} className="mt-8 space-y-5" noValidate>
      <div className="space-y-2">
        <label
          htmlFor="email"
          className="block text-[13px] font-medium text-muted"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          disabled={pending}
          className="h-11 w-full rounded-control border border-line bg-inset px-3 text-[15px] text-ink placeholder:text-muted/60 disabled:opacity-60"
          placeholder="kasir@kafe.test"
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="password"
          className="block text-[13px] font-medium text-muted"
        >
          Kata sandi
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={pending}
          className="h-11 w-full rounded-control border border-line bg-inset px-3 text-[15px] text-ink disabled:opacity-60"
        />
      </div>

      {state.error ? (
        <p
          role="alert"
          className="rounded-control border border-danger/20 bg-danger-wash px-3 py-2 text-[13px] leading-6 text-danger"
        >
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="h-11 w-full rounded-control bg-accent text-[14px] font-medium text-surface transition-colors hover:bg-accent-deep active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Memeriksa…" : "Masuk"}
      </button>
    </form>
  );
}
