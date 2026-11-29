/** Kerangka saat pindah halaman: memberi umpan balik instan, bukan layar beku. */
export default function Loading() {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="mx-auto max-w-[880px] animate-pulse motion-reduce:animate-none"
    >
      <div className="h-3 w-16 rounded bg-line" />
      <div className="mt-3 h-8 w-52 rounded bg-line" />
      <div className="mt-3 h-3 w-72 max-w-full rounded bg-line" />

      <div className="mt-8 h-36 rounded-card border border-line bg-surface" />

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="h-28 rounded-card border border-line bg-surface" />
        <div className="h-28 rounded-card border border-line bg-surface" />
      </div>

      <span className="sr-only">Memuat halaman…</span>
    </div>
  );
}
