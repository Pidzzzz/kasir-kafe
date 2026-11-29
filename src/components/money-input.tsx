"use client";

import { useState } from "react";
import { formatAmountInput } from "@/lib/money";

type Props = {
  id?: string;
  name: string;
  defaultValue?: string | number;
  placeholder?: string;
  required?: boolean;
  className?: string;
  ariaLabel?: string;
};

/** Kolom nominal rupiah: menampilkan titik ribuan, mengirim "1.200.000" (parser membuang titik). */
export function MoneyInput({
  id,
  name,
  defaultValue = "",
  placeholder,
  required = false,
  className = "",
  ariaLabel,
}: Props) {
  const [value, setValue] = useState(() =>
    formatAmountInput(String(defaultValue)),
  );

  return (
    <input
      id={id}
      name={name}
      inputMode="numeric"
      autoComplete="off"
      required={required}
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => setValue(formatAmountInput(event.target.value))}
      placeholder={placeholder}
      className={`tnum font-mono ${className}`}
    />
  );
}
