import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import type { MenuCategory, MenuProduct } from "@/lib/menu";
import { getMenu } from "@/lib/menu";
import { formatRupiah } from "@/lib/money";
import { getDemoMode } from "@/lib/settings";
import {
  inputClass,
  labelClass,
  summaryButtonClass,
  summaryQuietClass,
} from "@/lib/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  createCategory,
  createOption,
  createProduct,
  setCategoryActive,
  setOptionActive,
  setProductActive,
  updateCategory,
  updateOption,
  updateProduct,
} from "./actions";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireRole("owner");

  const [demoMode, categories, params] = await Promise.all([
    getDemoMode(),
    getMenu(),
    searchParams,
  ]);

  const productCount = categories.reduce(
    (total, category) => total + category.products.length,
    0,
  );
  const optionCount = categories.reduce(
    (total, category) =>
      total +
      category.products.reduce(
        (sum, product) => sum + product.options.length,
        0,
      ),
    0,
  );

  return (
    <div className="mx-auto max-w-[880px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Owner
          </p>
          <h1 className="mt-2 font-display text-[30px] leading-[1.15] tracking-tight md:text-[34px]">
            Kelola menu
          </h1>
          <p className="mt-2 max-w-[54ch] text-[14px] leading-6 text-muted">
            Menu tidak dihapus, hanya dinonaktifkan, supaya riwayat transaksi
            tetap utuh.
          </p>
        </div>

        {demoMode ? null : (
          <details className="relative">
            <summary className={summaryButtonClass}>Tambah kategori</summary>
            <form
              action={createCategory}
              className="mt-2 flex items-end gap-2 rounded-card border border-line bg-surface p-3"
            >
              <div className="w-[220px]">
                <label htmlFor="new-category" className={labelClass}>
                  Nama kategori
                </label>
                <input
                  id="new-category"
                  name="name"
                  required
                  maxLength={60}
                  placeholder="Kopi"
                  className={inputClass}
                />
              </div>
              <SubmitButton>Simpan</SubmitButton>
            </form>
          </details>
        )}
      </div>

      <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
        {categories.length} kategori · {productCount} produk · {optionCount} opsi
      </p>

      {params.ok ? <Notice tone="ok">{params.ok}</Notice> : null}
      {params.error ? <Notice tone="error">{params.error}</Notice> : null}
      {demoMode ? (
        <Notice tone="demo">
          Mode demo: menu dikunci. Perubahan hanya bisa dilakukan setelah
          pemilik proyek mematikan <span className="font-mono">demo_mode</span>.
        </Notice>
      ) : null}

      <div className="mt-6 space-y-4">
        {categories.length === 0 ? (
          <p className="rounded-card border border-dashed border-line-strong bg-surface px-5 py-8 text-center text-[14px] text-muted">
            Menu masih kosong. Tambahkan kategori pertama di atas.
          </p>
        ) : (
          categories.map((category) => (
            <CategoryCard
              key={category.id}
              category={category}
              demoMode={demoMode}
            />
          ))
        )}
      </div>
    </div>
  );
}

function CategoryCard({
  category,
  demoMode,
}: {
  category: MenuCategory;
  demoMode: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-card border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 md:px-5">
        <div className="flex min-w-0 items-baseline gap-3">
          <h2 className="truncate text-[15px] font-medium">{category.name}</h2>
          <span className="shrink-0 text-[12px] text-muted">
            {category.products.length} produk
          </span>
          {category.isActive ? null : (
            <span className="shrink-0 rounded-full border border-line px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
              Nonaktif
            </span>
          )}
        </div>

        {demoMode ? null : (
          <div className="flex items-center gap-1.5">
            <details>
              <summary className={summaryQuietClass}>Ubah</summary>
              <form
                action={updateCategory}
                className="mt-2 flex items-end gap-2 rounded-card border border-line bg-canvas p-3"
              >
                <input type="hidden" name="id" value={category.id} />
                <input
                  aria-label="Nama kategori"
                  name="name"
                  required
                  maxLength={60}
                  defaultValue={category.name}
                  className={`${inputClass} w-[220px]`}
                />
                <SubmitButton variant="quiet">Simpan</SubmitButton>
              </form>
            </details>

            <form action={setCategoryActive}>
              <input type="hidden" name="id" value={category.id} />
              <input
                type="hidden"
                name="is_active"
                value={String(!category.isActive)}
              />
              <SubmitButton variant="quiet" pendingLabel="…">
                {category.isActive ? "Nonaktifkan" : "Aktifkan"}
              </SubmitButton>
            </form>
          </div>
        )}
      </header>

      <ul>
        {category.products.length === 0 ? (
          <li className="px-4 py-4 text-[13px] text-muted md:px-5">
            Belum ada produk di kategori ini.
          </li>
        ) : (
          category.products.map((product) => (
            <ProductRow key={product.id} product={product} demoMode={demoMode} />
          ))
        )}
      </ul>

      {demoMode ? null : (
        <div className="border-t border-line px-4 py-3 md:px-5">
          <details>
            <summary className={summaryQuietClass}>+ Tambah produk</summary>
            <form
              action={createProduct}
              className="mt-2 flex flex-wrap items-end gap-2 rounded-card border border-line bg-canvas p-3"
            >
              <input type="hidden" name="category_id" value={category.id} />
              <div className="w-[220px]">
                <label
                  htmlFor={`product-name-${category.id}`}
                  className={labelClass}
                >
                  Nama produk
                </label>
                <input
                  id={`product-name-${category.id}`}
                  name="name"
                  required
                  maxLength={60}
                  placeholder="Kopi Susu Gula Aren"
                  className={inputClass}
                />
              </div>
              <div className="w-[140px]">
                <label
                  htmlFor={`product-price-${category.id}`}
                  className={labelClass}
                >
                  Harga
                </label>
                <input
                  id={`product-price-${category.id}`}
                  name="price"
                  required
                  inputMode="numeric"
                  placeholder="25000"
                  className={inputClass}
                />
              </div>
              <SubmitButton>Simpan</SubmitButton>
            </form>
          </details>
        </div>
      )}
    </section>
  );
}

function ProductRow({
  product,
  demoMode,
}: {
  product: MenuProduct;
  demoMode: boolean;
}) {
  const activeOptions = product.options.filter((option) => option.isActive);
  const hiddenOptions = product.options.length - activeOptions.length;

  return (
    <li className="border-t border-line px-4 py-3 first:border-t-0 md:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-2 text-[14px]">
            <span className={product.isActive ? "" : "text-muted line-through"}>
              {product.name}
            </span>
            <span className="tnum font-mono text-[13px] text-muted">
              {formatRupiah(product.price)}
            </span>
            {product.isActive ? null : (
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                Nonaktif
              </span>
            )}
          </p>
          {activeOptions.length > 0 ? (
            <p className="mt-1 max-w-[60ch] text-[12px] leading-5 text-muted">
              {optionSummary(activeOptions)}
              {hiddenOptions > 0 ? ` · +${hiddenOptions} nonaktif` : ""}
            </p>
          ) : null}
        </div>

        {demoMode ? null : (
          <div className="flex items-center gap-1.5">
            <details>
              <summary className={summaryQuietClass}>Ubah</summary>
              <form
                action={updateProduct}
                className="mt-2 flex flex-wrap items-end gap-2 rounded-card border border-line bg-canvas p-3"
              >
                <input type="hidden" name="id" value={product.id} />
                <input
                  aria-label="Nama produk"
                  name="name"
                  required
                  maxLength={60}
                  defaultValue={product.name}
                  className={`${inputClass} w-[220px]`}
                />
                <input
                  aria-label="Harga"
                  name="price"
                  required
                  inputMode="numeric"
                  defaultValue={product.price.toLocaleString("id-ID")}
                  className={`${inputClass} w-[140px]`}
                />
                <SubmitButton variant="quiet">Simpan</SubmitButton>
              </form>
            </details>

            <form action={setProductActive}>
              <input type="hidden" name="id" value={product.id} />
              <input
                type="hidden"
                name="is_active"
                value={String(!product.isActive)}
              />
              <SubmitButton variant="quiet" pendingLabel="…">
                {product.isActive ? "Nonaktifkan" : "Aktifkan"}
              </SubmitButton>
            </form>
          </div>
        )}
      </div>

      <OptionManager product={product} demoMode={demoMode} />
    </li>
  );
}

function OptionManager({
  product,
  demoMode,
}: {
  product: MenuProduct;
  demoMode: boolean;
}) {
  return (
    <details className="mt-2">
      <summary className={summaryQuietClass}>
        Kelola opsi ({product.options.length})
      </summary>

      {product.options.length > 0 ? (
        <ul className="mt-2 divide-y divide-line rounded-card border border-line">
          {product.options.map((option) => (
            <li
              key={option.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
            >
              <p className="text-[13px]">
                <span className="text-muted">{option.groupName} · </span>
                <span
                  className={option.isActive ? "" : "text-muted line-through"}
                >
                  {option.name}
                </span>
                {option.extraPrice > 0 ? (
                  <span className="tnum ml-2 font-mono text-[12px] text-muted">
                    +{formatRupiah(option.extraPrice)}
                  </span>
                ) : null}
              </p>

              {demoMode ? null : (
                <div className="flex items-center gap-1.5">
                  <details>
                    <summary className={summaryQuietClass}>Ubah</summary>
                    <form
                      action={updateOption}
                      className="mt-2 flex flex-wrap items-end gap-2 rounded-card border border-line bg-canvas p-3"
                    >
                      <input type="hidden" name="id" value={option.id} />
                      <input
                        aria-label="Grup opsi"
                        name="group_name"
                        required
                        maxLength={60}
                        defaultValue={option.groupName}
                        className={`${inputClass} w-[140px]`}
                      />
                      <input
                        aria-label="Nama opsi"
                        name="name"
                        required
                        maxLength={60}
                        defaultValue={option.name}
                        className={`${inputClass} w-[160px]`}
                      />
                      <input
                        aria-label="Tambahan harga"
                        name="extra_price"
                        inputMode="numeric"
                        defaultValue={option.extraPrice.toLocaleString("id-ID")}
                        className={`${inputClass} w-[120px]`}
                      />
                      <SubmitButton variant="quiet">Simpan</SubmitButton>
                    </form>
                  </details>

                  <form action={setOptionActive}>
                    <input type="hidden" name="id" value={option.id} />
                    <input
                      type="hidden"
                      name="is_active"
                      value={String(!option.isActive)}
                    />
                    <SubmitButton variant="quiet" pendingLabel="…">
                      {option.isActive ? "Nonaktifkan" : "Aktifkan"}
                    </SubmitButton>
                  </form>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {demoMode ? (
        <p className="mt-2 text-[12px] text-muted">
          Opsi dikunci selama mode demo.
        </p>
      ) : (
        <details className="mt-2">
          <summary className={summaryQuietClass}>+ Tambah opsi</summary>
          <form
            action={createOption}
            className="mt-2 flex flex-wrap items-end gap-2 rounded-card border border-line bg-surface p-3"
          >
            <input type="hidden" name="product_id" value={product.id} />
            <input
              aria-label="Grup opsi"
              name="group_name"
              required
              maxLength={60}
              placeholder="Gula"
              className={`${inputClass} w-[140px]`}
            />
            <input
              aria-label="Nama opsi"
              name="name"
              required
              maxLength={60}
              placeholder="Less sugar"
              className={`${inputClass} w-[160px]`}
            />
            <input
              aria-label="Tambahan harga"
              name="extra_price"
              inputMode="numeric"
              placeholder="0"
              className={`${inputClass} w-[120px]`}
            />
            <SubmitButton variant="quiet">Simpan</SubmitButton>
          </form>
        </details>
      )}
    </details>
  );
}

function optionSummary(options: MenuProduct["options"]) {
  const groups = new Map<string, string[]>();
  for (const option of options) {
    const names = groups.get(option.groupName) ?? [];
    names.push(option.name);
    groups.set(option.groupName, names);
  }
  return Array.from(groups, ([group, names]) => `${group}: ${names.join(", ")}`).join(
    " · ",
  );
}

function Notice({
  tone,
  children,
}: {
  tone: "ok" | "error" | "demo";
  children: React.ReactNode;
}) {
  const styles = {
    ok: "border-ok/25 bg-ok/5 text-ok",
    error: "border-danger/25 bg-danger-wash text-danger",
    demo: "border-line bg-accent-wash text-accent-deep",
  } as const;

  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`mt-4 rounded-control border px-3 py-2 text-[13px] leading-6 ${styles[tone]}`}
    >
      {children}
    </p>
  );
}
