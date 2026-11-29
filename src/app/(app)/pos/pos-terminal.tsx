"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { MenuCategory, MenuOption, MenuProduct } from "@/lib/menu";
import { formatRupiah } from "@/lib/money";
import type { CartLine } from "@/lib/order-preview";
import { canPay, cashChange, cartSubtotal } from "@/lib/order-preview";
import type { Approver } from "@/lib/approvers";
import { summaryLinkClass } from "@/lib/ui";
import { createOrder, type CreateOrderResult } from "./actions";

const STORAGE_KEY = "kasir-pos-cart";

type Receipt = Extract<CreateOrderResult, { ok: true }>["data"];

const ERROR_MESSAGES: Record<string, string> = {
  FORBIDDEN: "Akun ini tidak boleh membuat transaksi.",
  NO_ACTIVE_SHIFT: "Shift sudah ditutup. Buka shift baru dulu.",
  INVALID_INPUT: "Data pesanan atau diskon tidak valid. Periksa lagi.",
  ITEM_UNAVAILABLE:
    "Ada menu atau opsi yang baru dinonaktifkan. Keranjang dikosongkan, silakan ulangi.",
  PAYMENT_INSUFFICIENT: "Uang tunai kurang dari total.",
  PIN_INVALID: "PIN supervisor salah.",
  PIN_LOCKED: "Persetujuan dikunci sementara setelah 5 kali salah. Tunggu 15 menit.",
  DEMO_RESTRICTED: "Mode demo membatasi aksi ini.",
};

export function PosTerminal({
  shiftId,
  categories,
  approvers,
}: {
  shiftId: string;
  categories: MenuCategory[];
  approvers: Approver[];
}) {
  const [activeCategory, setActiveCategory] = useState(categories[0]?.id ?? "");
  const [lines, setLines] = useState<CartLine[]>([]);
  const [method, setMethod] = useState<"cash" | "qris">("cash");
  const [cash, setCash] = useState<number | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [discount, setDiscount] = useState(0);
  const [reason, setReason] = useState("");
  const [approverId, setApproverId] = useState(approvers[0]?.id ?? "");
  const [pin, setPin] = useState("");
  const [picker, setPicker] = useState<MenuProduct | null>(null);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const dialogRef = useRef<HTMLDialogElement>(null);
  const hydrated = useRef(false);
  const router = useRouter();

  const subtotal = cartSubtotal(lines);
  const total = Math.max(0, subtotal - discount);
  const productCount = lines.reduce((sum, line) => sum + line.qty, 0);
  const activeProducts =
    categories.find((category) => category.id === activeCategory)?.products ?? [];

  const pickerGroups = useMemo(() => groupOptions(picker?.options ?? []), [picker]);
  const pickedOptions = useMemo(() => {
    if (!picker) return [];
    return Object.values(picked)
      .map((id) => picker.options.find((option) => option.id === id))
      .filter((option): option is MenuOption => Boolean(option));
  }, [picker, picked]);
  const pickerPrice =
    (picker?.price ?? 0) +
    pickedOptions.reduce((sum, option) => sum + option.extraPrice, 0);

  /* eslint-disable react-hooks/set-state-in-effect -- sessionStorage hanya bisa dibaca setelah mount */
  useEffect(() => {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    hydrated.current = true;
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as {
        lines?: CartLine[];
        method?: "cash" | "qris";
        cash?: number | null;
        requestId?: string | null;
      };
      if (Array.isArray(saved.lines) && saved.lines.length > 0) {
        setLines(saved.lines);
        setNotice("Keranjang dari sesi sebelumnya dipulihkan.");
      }
      if (saved.method === "cash" || saved.method === "qris") setMethod(saved.method);
      if (typeof saved.cash === "number") setCash(saved.cash);
      if (typeof saved.requestId === "string") setRequestId(saved.requestId);
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!hydrated.current) return;
    if (lines.length === 0 && !requestId) {
      sessionStorage.removeItem(STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ lines, method, cash, requestId }),
    );
  }, [lines, method, cash, requestId]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (picker && !dialog.open) dialog.showModal();
    if (!picker && dialog.open) dialog.close();
  }, [picker]);

  function addLine(product: MenuProduct, options: MenuOption[]) {
    const key = `${product.id}|${options
      .map((option) => option.id)
      .sort()
      .join(",")}`;
    const unitPrice =
      product.price + options.reduce((sum, option) => sum + option.extraPrice, 0);

    setLines((previous) => {
      const existing = previous.find((line) => line.key === key);
      if (existing) {
        return previous.map((line) =>
          line.key === key ? { ...line, qty: line.qty + 1 } : line,
        );
      }
      return [
        ...previous,
        {
          key,
          productId: product.id,
          name: product.name,
          unitPrice,
          qty: 1,
          options: options.map((option) => ({
            id: option.id,
            group: option.groupName,
            name: option.name,
            extraPrice: option.extraPrice,
          })),
        },
      ];
    });
    setPicker(null);
    setPicked({});
  }

  function changeQty(key: string, delta: number) {
    setLines((previous) =>
      previous
        .map((line) =>
          line.key === key ? { ...line, qty: line.qty + delta } : line,
        )
        .filter((line) => line.qty > 0),
    );
  }

  async function pay() {
    if (lines.length === 0 || pending) return;

    if (discount > 0 && (!reason.trim() || !approverId || pin.length !== 6)) {
      setError("Diskon butuh alasan, penyetuju, dan PIN 6 digit.");
      return;
    }
    if (discount > subtotal) {
      setError("Diskon melebihi subtotal.");
      return;
    }

    const id = requestId ?? crypto.randomUUID();
    if (!requestId) setRequestId(id);

    setPending(true);
    setError(null);
    setNotice(null);

    try {
      const result = await createOrder({
        requestId: id,
        shiftId,
        items: lines.map((line) => ({
          productId: line.productId,
          qty: line.qty,
          optionIds: line.options.map((option) => option.id),
        })),
        method,
        cashReceived: method === "cash" ? cash : null,
        discount,
        approverId: discount > 0 ? approverId : null,
        pin: discount > 0 ? pin : null,
        reason: discount > 0 ? reason.trim() : null,
      });

      if (!result.ok) {
        setError(ERROR_MESSAGES[result.code] ?? "Transaksi gagal. Coba lagi.");
        if (result.code === "ITEM_UNAVAILABLE") {
          setLines([]);
          setRequestId(null);
        }
        return;
      }

      setReceipt(result.data);
      setLines([]);
      setCash(null);
      setMethod("cash");
      setDiscount(0);
      setReason("");
      setPin("");
      setRequestId(null);
      setFrozen(false);
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      setFrozen(true);
      setError(
        "Koneksi terputus. Keranjang dibekukan — kirim ulang dengan ID yang sama, jangan input ulang.",
      );
    } finally {
      setPending(false);
    }
  }

  if (receipt) {
    return (
      <div className="mx-auto max-w-[520px]">
        <div className="rounded-card border border-line bg-surface p-6 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Transaksi tersimpan
          </p>
          <p className="mt-4 text-[12px] uppercase tracking-[0.12em] text-muted">
            Nomor antrean
          </p>
          <p className="tnum font-display text-[64px] leading-none tracking-tight">
            {String(receipt.queueNo).padStart(2, "0")}
          </p>

          <dl className="mt-6 space-y-2 border-t border-line pt-4 text-left text-[14px]">
            <Row label="Total" value={formatRupiah(receipt.total)} />
            <Row
              label="Pembayaran"
              value={receipt.paymentMethod === "cash" ? "Tunai" : "QRIS"}
            />
            {receipt.paymentMethod === "cash" ? (
              <Row
                label="Kembalian"
                value={formatRupiah(receipt.change ?? 0)}
                strong
              />
            ) : null}
          </dl>

          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              // Segarkan ringkasan shift di header setelah kasir menutup struk.
              router.refresh();
            }}
            className="mt-6 h-11 w-full rounded-control bg-accent text-[14px] font-medium text-white transition-colors hover:bg-accent-deep active:scale-[0.99]"
          >
            Transaksi baru
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="min-w-0">
        <div className="flex gap-1 overflow-x-auto pb-1">
          {categories.map((category) => {
            const active = category.id === activeCategory;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => setActiveCategory(category.id)}
                aria-pressed={active}
                className={`h-9 shrink-0 rounded-control px-3 text-[13px] transition-colors ${
                  active
                    ? "bg-accent text-white"
                    : "border border-line text-muted hover:bg-inset hover:text-ink"
                }`}
              >
                {category.name}
              </button>
            );
          })}
        </div>

        {activeProducts.length === 0 ? (
          <p className="mt-4 rounded-card border border-dashed border-line-strong px-4 py-8 text-center text-[13px] text-muted">
            Belum ada produk aktif di kategori ini.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {activeProducts.map((product) => (
              <button
                key={product.id}
                type="button"
                disabled={frozen}
                onClick={() =>
                  product.options.length > 0
                    ? (setPicked({}), setPicker(product))
                    : addLine(product, [])
                }
                className="flex min-h-[84px] flex-col justify-between rounded-card border border-line bg-surface p-3 text-left transition-colors hover:border-line-strong hover:bg-canvas disabled:opacity-60"
              >
                <span className="text-[14px] leading-5">{product.name}</span>
                <span className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="tnum font-mono text-[12.5px] text-muted">
                    {formatRupiah(product.price)}
                  </span>
                  {product.options.length > 0 ? (
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                      {product.options.length} opsi
                    </span>
                  ) : null}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <aside className="rounded-card border border-line bg-surface">
        <div className="flex items-baseline justify-between border-b border-line px-4 py-3">
          <h2 className="text-[14px] font-medium">Pesanan</h2>
          <span className="tnum font-mono text-[12px] text-muted">
            {productCount} item
          </span>
        </div>

        <div className="max-h-[40vh] overflow-y-auto">
          {lines.length === 0 ? (
            <p className="px-4 py-8 text-center text-[13px] text-muted">
              Ketuk menu untuk menambah pesanan.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {lines.map((line) => (
                <li key={line.key} className="px-4 py-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13.5px] leading-5">{line.name}</p>
                      {line.options.length > 0 ? (
                        <p className="mt-0.5 text-[11.5px] leading-4 text-muted">
                          {line.options.map((option) => option.name).join(" · ")}
                        </p>
                      ) : null}
                    </div>
                    <span className="tnum shrink-0 font-mono text-[12.5px]">
                      {formatRupiah(line.unitPrice * line.qty)}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center gap-1.5">
                    <QtyButton
                      label={`Kurangi ${line.name}`}
                      disabled={frozen}
                      onClick={() => changeQty(line.key, -1)}
                    >
                      −
                    </QtyButton>
                    <span className="tnum w-6 text-center font-mono text-[12px]">
                      {line.qty}
                    </span>
                    <QtyButton
                      label={`Tambah ${line.name}`}
                      disabled={frozen}
                      onClick={() => changeQty(line.key, 1)}
                    >
                      +
                    </QtyButton>
                    <button
                      type="button"
                      disabled={frozen}
                      onClick={() =>
                        setLines((previous) =>
                          previous.filter((item) => item.key !== line.key),
                        )
                      }
                      className="ml-auto text-[11px] text-muted underline-offset-2 hover:text-danger hover:underline disabled:opacity-60"
                    >
                      Hapus
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-line px-4 py-3">
          <dl className="space-y-1 text-[13px]">
            <div className="flex items-baseline justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd className="tnum font-mono">{formatRupiah(subtotal)}</dd>
            </div>
            {discount > 0 ? (
              <div className="flex items-baseline justify-between text-accent-deep">
                <dt>Diskon</dt>
                <dd className="tnum font-mono">−{formatRupiah(discount)}</dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-2 flex items-baseline justify-between border-t border-line pt-2">
            <span className="text-[13px] text-muted">Total</span>
            <span className="tnum font-mono text-[18px]">{formatRupiah(total)}</span>
          </div>

          <details className="group mt-2">
            <summary className={summaryLinkClass}>
              <Chevron />
              Diskon
              {discount > 0 ? (
                <span className="tnum font-mono">· {formatRupiah(discount)}</span>
              ) : null}
            </summary>

            <div className="mt-2 space-y-2 rounded-control border border-line bg-canvas p-2.5">
              <div>
                <label
                  htmlFor="discount-amount"
                  className="block text-[11px] font-medium text-muted"
                >
                  Nominal diskon
                </label>
                <input
                  id="discount-amount"
                  inputMode="numeric"
                  disabled={frozen}
                  value={discount === 0 ? "" : discount.toLocaleString("id-ID")}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, "");
                    setDiscount(digits === "" ? 0 : Number(digits));
                  }}
                  placeholder="0"
                  className="tnum mt-1 h-9 w-full rounded-control border border-line bg-surface px-2.5 font-mono text-[13px]"
                />
                <div className="mt-1.5 flex gap-1">
                  {[1000, 2000, 5000].map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      disabled={frozen}
                      onClick={() => setDiscount(amount)}
                      className="h-7 rounded-control border border-line px-2 font-mono text-[11px] text-muted transition-colors hover:bg-inset hover:text-ink disabled:opacity-50"
                    >
                      {formatRupiah(amount)}
                    </button>
                  ))}
                </div>
              </div>

              <input
                aria-label="Alasan diskon"
                disabled={frozen || discount === 0}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={200}
                placeholder="Alasan diskon"
                className="h-9 w-full rounded-control border border-line bg-surface px-2.5 text-[12.5px] disabled:opacity-50"
              />

              <select
                aria-label="Penyetuju"
                disabled={frozen || discount === 0}
                value={approverId}
                onChange={(event) => setApproverId(event.target.value)}
                className="h-9 w-full rounded-control border border-line bg-surface px-2 text-[12.5px] disabled:opacity-50"
              >
                {approvers.map((approver) => (
                  <option key={approver.id} value={approver.id}>
                    {approver.name}
                  </option>
                ))}
              </select>

              <input
                aria-label="PIN supervisor"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                disabled={frozen || discount === 0}
                value={pin}
                onChange={(event) =>
                  setPin(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="PIN 6 digit"
                className="tnum h-9 w-full rounded-control border border-line bg-surface px-2.5 font-mono text-[13px] tracking-[0.3em] placeholder:tracking-normal disabled:opacity-50"
              />
            </div>
          </details>

          <div className="mt-3 grid grid-cols-2 gap-1 rounded-control border border-line p-1">
            {(["cash", "qris"] as const).map((option) => (
              <button
                key={option}
                type="button"
                disabled={frozen}
                onClick={() => setMethod(option)}
                aria-pressed={method === option}
                className={`h-8 rounded-[6px] text-[12.5px] transition-colors ${
                  method === option
                    ? "bg-accent-wash font-medium text-accent-deep"
                    : "text-muted hover:text-ink"
                }`}
              >
                {option === "cash" ? "Tunai" : "QRIS"}
              </button>
            ))}
          </div>

          {method === "cash" ? (
            <div className="mt-3">
              <label
                htmlFor="cash-received"
                className="block text-[12px] font-medium text-muted"
              >
                Uang diterima
              </label>
              <input
                id="cash-received"
                inputMode="numeric"
                disabled={frozen}
                value={cash === null ? "" : cash.toLocaleString("id-ID")}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, "");
                  setCash(digits === "" ? null : Number(digits));
                }}
                placeholder="0"
                className="tnum mt-1 h-11 w-full rounded-control border border-line bg-inset px-3 font-mono text-[15px]"
              />

              <div className="mt-2 flex flex-wrap gap-1.5">
                <QuickCash onClick={() => setCash(total)} disabled={frozen}>
                  Uang pas
                </QuickCash>
                {[50000, 100000].map((amount) => (
                  <QuickCash
                    key={amount}
                    onClick={() => setCash(amount)}
                    disabled={frozen}
                  >
                    {formatRupiah(amount)}
                  </QuickCash>
                ))}
              </div>

              <div className="mt-2 flex items-baseline justify-between text-[13px]">
                <span className="text-muted">Kembalian</span>
                <span className="tnum font-mono">
                  {formatRupiah(cashChange(total, cash ?? 0))}
                </span>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-[12px] leading-5 text-muted">
              Catat setelah memeriksa pembayaran masuk di aplikasi QRIS.
            </p>
          )}

          {notice ? (
            <p className="mt-3 rounded-control border border-line bg-accent-wash px-3 py-2 text-[12px] leading-5 text-accent-deep">
              {notice}
            </p>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="mt-3 rounded-control border border-danger/25 bg-danger-wash px-3 py-2 text-[12px] leading-5 text-danger"
            >
              {error}
            </p>
          ) : null}

          <button
            type="button"
            onClick={pay}
            disabled={pending || !canPay(total, method, cash)}
            className="mt-3 h-12 w-full rounded-control bg-accent text-[14px] font-medium text-white transition-colors hover:bg-accent-deep active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending
              ? "Menyimpan…"
              : frozen
                ? "Kirim ulang"
                : `Bayar ${formatRupiah(total)}`}
          </button>
        </div>
      </aside>

      <dialog
        ref={dialogRef}
        onClose={() => setPicker(null)}
        className="m-auto w-[min(92vw,420px)] rounded-card border border-line bg-surface p-0 backdrop:bg-ink/40"
      >
        {picker ? (
          <div className="p-5">
            <h2 className="font-display text-[22px] leading-tight tracking-tight">
              {picker.name}
            </h2>
            <p className="mt-1 text-[12px] text-muted">
              Pilih maksimal satu per grup, boleh kosong.
            </p>

            <div className="mt-4 space-y-4">
              {pickerGroups.map((group) => (
                <fieldset key={group.name}>
                  <legend className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                    {group.name}
                  </legend>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {group.options.map((option) => {
                      const selected = picked[group.name] === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            setPicked((previous) => {
                              const next = { ...previous };
                              if (next[group.name] === option.id) {
                                delete next[group.name];
                              } else {
                                next[group.name] = option.id;
                              }
                              return next;
                            })
                          }
                          className={`h-9 rounded-control border px-3 text-[12.5px] transition-colors ${
                            selected
                              ? "border-accent bg-accent-wash text-accent-deep"
                              : "border-line text-muted hover:bg-inset hover:text-ink"
                          }`}
                        >
                          {option.name}
                          {option.extraPrice > 0
                            ? ` +${formatRupiah(option.extraPrice)}`
                            : ""}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setPicker(null)}
                className="h-11 flex-1 rounded-control border border-line text-[13px] text-muted transition-colors hover:bg-inset"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => addLine(picker, pickedOptions)}
                className="h-11 flex-[2] rounded-control bg-accent text-[13px] font-medium text-white transition-colors hover:bg-accent-deep"
              >
                Tambah · {formatRupiah(pickerPrice)}
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}

function Chevron() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden
      className="size-3 shrink-0 transition-transform group-open:rotate-90"
    >
      <path
        d="M6 3.5 10.5 8 6 12.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function groupOptions(options: MenuOption[]) {  const groups = new Map<string, MenuOption[]>();
  for (const option of options) {
    const list = groups.get(option.groupName) ?? [];
    list.push(option);
    groups.set(option.groupName, list);
  }
  return Array.from(groups, ([name, list]) => ({ name, options: list }));
}

function QtyButton({
  children,
  label,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex size-7 items-center justify-center rounded-control border border-line text-[13px] text-muted transition-colors hover:bg-inset hover:text-ink disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function QuickCash({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="h-8 rounded-control border border-line px-2.5 font-mono text-[11.5px] text-muted transition-colors hover:bg-inset hover:text-ink disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function Row({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className={`tnum font-mono ${strong ? "text-[16px]" : ""}`}>{value}</dd>
    </div>
  );
}
