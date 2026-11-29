import { createClient } from "./supabase/server";

export type MenuOption = {
  id: string;
  groupName: string;
  name: string;
  extraPrice: number;
  isActive: boolean;
};

export type MenuProduct = {
  id: string;
  categoryId: string;
  name: string;
  price: number;
  isActive: boolean;
  options: MenuOption[];
};

export type MenuCategory = {
  id: string;
  name: string;
  isActive: boolean;
  products: MenuProduct[];
};

/** RLS menentukan apa yang terlihat: owner semua, kasir hanya yang aktif. */
export async function getMenu(): Promise<MenuCategory[]> {
  const supabase = await createClient();

  const [categories, products, options] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, is_active")
      .order("name", { ascending: true }),
    supabase
      .from("products")
      .select("id, category_id, name, price, is_active")
      .order("name", { ascending: true }),
    supabase
      .from("product_options")
      .select("id, product_id, group_name, name, extra_price, is_active")
      .order("group_name", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  if (categories.error || products.error || options.error) {
    throw new Error("Gagal memuat menu dari database.");
  }

  const optionsByProduct = new Map<string, MenuOption[]>();
  for (const row of options.data ?? []) {
    const list = optionsByProduct.get(row.product_id) ?? [];
    list.push({
      id: row.id,
      groupName: row.group_name,
      name: row.name,
      extraPrice: row.extra_price,
      isActive: row.is_active,
    });
    optionsByProduct.set(row.product_id, list);
  }

  const productsByCategory = new Map<string, MenuProduct[]>();
  for (const row of products.data ?? []) {
    const list = productsByCategory.get(row.category_id) ?? [];
    list.push({
      id: row.id,
      categoryId: row.category_id,
      name: row.name,
      price: row.price,
      isActive: row.is_active,
      options: optionsByProduct.get(row.id) ?? [],
    });
    productsByCategory.set(row.category_id, list);
  }

  return (categories.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    isActive: row.is_active,
    products: productsByCategory.get(row.id) ?? [],
  }));
}
