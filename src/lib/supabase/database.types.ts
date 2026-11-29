import type { Role } from "@/lib/access";

/**
 * Tipe manual untuk Tahap 1 (profiles, app_settings).
 * Tabel lain menyusul per tahap, atau ganti dengan hasil
 * `npx supabase gen types typescript --project-id <ref>`.
 */
export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          name: string;
          role: Role;
          created_at: string;
        };
        Insert: {
          id: string;
          name: string;
          role?: Role;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          role?: Role;
          created_at?: string;
        };
        Relationships: [];
      };
      app_settings: {
        Row: { id: number; demo_mode: boolean };
        Insert: { id?: number; demo_mode?: boolean };
        Update: { id?: number; demo_mode?: boolean };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: { user_role: Role };
    CompositeTypes: Record<string, never>;
  };
};
