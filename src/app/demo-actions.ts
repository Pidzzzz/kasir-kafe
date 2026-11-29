"use server";

import { redirect } from "next/navigation";
import { homePath } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";

/**
 * Tombol demo di halaman depan: sekali klik masuk ke akun demo.
 * Kredensial hanya ada di environment server (DEMO_*), tidak pernah dikirim ke browser.
 */
export async function startDemo(formData: FormData) {
  const role = formData.get("role") === "owner" ? "owner" : "cashier";

  const email =
    role === "owner"
      ? process.env.DEMO_OWNER_EMAIL
      : process.env.DEMO_CASHIER_EMAIL;
  const password =
    role === "owner"
      ? process.env.DEMO_OWNER_PASSWORD
      : process.env.DEMO_CASHIER_PASSWORD;

  if (!email || !password) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect("/login");
  }

  redirect(homePath(role));
}
