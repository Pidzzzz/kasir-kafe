"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { cleanText, isUuid, parseRupiah } from "@/lib/menu-input";
import { getDemoMode } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

const MENU = "/menu";

function fail(message: string): never {
  redirect(`${MENU}?error=${encodeURIComponent(message)}`);
}

function done(message: string): never {
  revalidatePath(MENU);
  redirect(`${MENU}?ok=${encodeURIComponent(message)}`);
}

async function guard() {
  const session = await getSession();
  if (session?.viewer?.role !== "owner") redirect("/login");
  if (await getDemoMode()) {
    fail("Mode demo: menu dikunci oleh pemilik proyek.");
  }
}

function dbFail(error: { code?: string } | null): never {
  if (error?.code === "42501") {
    fail("Ditolak database: menu terkunci atau akun ini bukan owner.");
  }
  fail("Gagal menyimpan ke database. Coba lagi.");
}

function requireId(formData: FormData): string {
  const id = formData.get("id");
  if (!isUuid(id)) fail("Data tidak valid. Muat ulang halaman.");
  return id;
}

export async function createCategory(formData: FormData) {
  await guard();
  const name = cleanText(formData.get("name"));
  if (!name) fail("Nama kategori wajib diisi, maksimal 60 karakter.");

  const supabase = await createClient();
  const { error } = await supabase.from("categories").insert({ name });
  if (error) dbFail(error);
  done(`Kategori "${name}" ditambahkan.`);
}

export async function updateCategory(formData: FormData) {
  await guard();
  const id = requireId(formData);
  const name = cleanText(formData.get("name"));
  if (!name) fail("Nama kategori wajib diisi, maksimal 60 karakter.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .update({ name })
    .eq("id", id)
    .select("id");
  if (error) dbFail(error);
  if (!data?.length) fail("Kategori tidak ditemukan atau tidak boleh diubah.");
  done("Nama kategori diperbarui.");
}

export async function setCategoryActive(formData: FormData) {
  await guard();
  const id = requireId(formData);
  const isActive = formData.get("is_active") === "true";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .update({ is_active: isActive })
    .eq("id", id)
    .select("id");
  if (error) dbFail(error);
  if (!data?.length) fail("Kategori tidak ditemukan atau tidak boleh diubah.");
  done(isActive ? "Kategori diaktifkan." : "Kategori dinonaktifkan.");
}

export async function createProduct(formData: FormData) {
  await guard();
  const categoryId = formData.get("category_id");
  if (!isUuid(categoryId)) fail("Kategori tidak valid. Muat ulang halaman.");
  const name = cleanText(formData.get("name"));
  const price = parseRupiah(formData.get("price"));
  if (!name) fail("Nama produk wajib diisi, maksimal 60 karakter.");
  if (price === null) fail("Harga harus angka rupiah, contoh 25000.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .insert({ category_id: categoryId, name, price });
  if (error) dbFail(error);
  done(`Produk "${name}" ditambahkan.`);
}

export async function updateProduct(formData: FormData) {
  await guard();
  const id = requireId(formData);
  const name = cleanText(formData.get("name"));
  const price = parseRupiah(formData.get("price"));
  if (!name) fail("Nama produk wajib diisi, maksimal 60 karakter.");
  if (price === null) fail("Harga harus angka rupiah, contoh 25000.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .update({ name, price })
    .eq("id", id)
    .select("id");
  if (error) dbFail(error);
  if (!data?.length) fail("Produk tidak ditemukan atau tidak boleh diubah.");
  done("Produk diperbarui.");
}

export async function setProductActive(formData: FormData) {
  await guard();
  const id = requireId(formData);
  const isActive = formData.get("is_active") === "true";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .update({ is_active: isActive })
    .eq("id", id)
    .select("id");
  if (error) dbFail(error);
  if (!data?.length) fail("Produk tidak ditemukan atau tidak boleh diubah.");
  done(isActive ? "Produk diaktifkan." : "Produk dinonaktifkan.");
}

function readExtraPrice(formData: FormData): number | null {
  const raw = formData.get("extra_price");
  if (typeof raw !== "string" || raw.trim() === "") return 0;
  return parseRupiah(raw);
}

export async function createOption(formData: FormData) {
  await guard();
  const productId = formData.get("product_id");
  if (!isUuid(productId)) fail("Produk tidak valid. Muat ulang halaman.");
  const groupName = cleanText(formData.get("group_name"));
  const name = cleanText(formData.get("name"));
  const extraPrice = readExtraPrice(formData);
  if (!groupName) fail("Nama grup opsi wajib diisi, misalnya Gula atau Es.");
  if (!name) fail("Nama opsi wajib diisi.");
  if (extraPrice === null) fail("Tambahan harga harus angka rupiah, contoh 5000.");

  const supabase = await createClient();
  const { error } = await supabase.from("product_options").insert({
    product_id: productId,
    group_name: groupName,
    name,
    extra_price: extraPrice,
  });
  if (error) dbFail(error);
  done(`Opsi "${name}" ditambahkan.`);
}

export async function updateOption(formData: FormData) {
  await guard();
  const id = requireId(formData);
  const groupName = cleanText(formData.get("group_name"));
  const name = cleanText(formData.get("name"));
  const extraPrice = readExtraPrice(formData);
  if (!groupName) fail("Nama grup opsi wajib diisi, misalnya Gula atau Es.");
  if (!name) fail("Nama opsi wajib diisi.");
  if (extraPrice === null) fail("Tambahan harga harus angka rupiah, contoh 5000.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_options")
    .update({ group_name: groupName, name, extra_price: extraPrice })
    .eq("id", id)
    .select("id");
  if (error) dbFail(error);
  if (!data?.length) fail("Opsi tidak ditemukan atau tidak boleh diubah.");
  done("Opsi diperbarui.");
}

export async function setOptionActive(formData: FormData) {
  await guard();
  const id = requireId(formData);
  const isActive = formData.get("is_active") === "true";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_options")
    .update({ is_active: isActive })
    .eq("id", id)
    .select("id");
  if (error) dbFail(error);
  if (!data?.length) fail("Opsi tidak ditemukan atau tidak boleh diubah.");
  done(isActive ? "Opsi diaktifkan." : "Opsi dinonaktifkan.");
}
