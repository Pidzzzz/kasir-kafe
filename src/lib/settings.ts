import { cache } from "react";
import { createClient } from "./supabase/server";

export const getDemoMode = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("demo_mode")
    .eq("id", 1)
    .maybeSingle();

  return data?.demo_mode ?? false;
});
