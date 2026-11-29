type StagePageProps = {
  eyebrow: string;
  title: string;
  lead: string;
  items: string[];
};

/** Isi jujur untuk halaman yang alurnya menyusul di tahap berikutnya. */
export function StagePage({ eyebrow, title, lead, items }: StagePageProps) {
  return (
    <div className="mx-auto max-w-[720px]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        {eyebrow}
      </p>
      <h1 className="mt-2 font-display text-[30px] leading-[1.15] tracking-tight md:text-[34px]">
        {title}
      </h1>
      <p className="mt-3 max-w-[54ch] text-[15px] leading-7 text-muted">
        {lead}
      </p>

      <section className="mt-8 rounded-card border border-line bg-surface p-5 md:p-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[15px] font-medium">Belum tersedia di Tahap 1</h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            Fondasi
          </span>
        </div>
        <p className="mt-2 text-[13px] leading-6 text-muted">
          Tahap 1 menyiapkan skema, RLS, login, dan peran. Yang akan datang di
          halaman ini:
        </p>
        <ol className="mt-4 space-y-3">
          {items.map((item, index) => (
            <li
              key={item}
              className="flex gap-3 text-[14px] leading-6 text-ink/80"
            >
              <span className="tnum mt-px w-5 shrink-0 font-mono text-[12px] text-line-strong">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
