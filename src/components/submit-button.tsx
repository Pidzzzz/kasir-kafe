"use client";

import { useFormStatus } from "react-dom";

type Props = {
  children: React.ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "quiet" | "danger-quiet";
  className?: string;
};

const styles = {
  primary:
    "flex h-10 items-center justify-center rounded-control bg-accent px-3 text-[13px] font-medium text-white transition-colors hover:bg-accent-deep disabled:opacity-60",
  quiet:
    "flex h-8 items-center justify-center rounded-control border border-line px-2.5 text-[12px] text-muted transition-colors hover:bg-inset hover:text-ink disabled:opacity-60",
  "danger-quiet":
    "flex h-8 items-center justify-center rounded-control border border-line px-2.5 text-[12px] text-muted transition-colors hover:border-danger/30 hover:bg-danger-wash hover:text-danger disabled:opacity-60",
};

export function SubmitButton({
  children,
  pendingLabel = "Menyimpan…",
  variant = "primary",
  className = "",
}: Props) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={`${styles[variant]} ${className}`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
