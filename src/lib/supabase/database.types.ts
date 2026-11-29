import type { Role } from "@/lib/access";

/**
 * Tipe manual untuk tahap yang sudah dikerjakan.
 * Bisa diganti hasil `npx supabase gen types typescript --project-id <ref>`.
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
      categories: {
        Row: {
          id: string;
          name: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          category_id: string;
          name: string;
          price: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          category_id: string;
          name: string;
          price: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string;
          name?: string;
          price?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      product_options: {
        Row: {
          id: string;
          product_id: string;
          group_name: string;
          name: string;
          extra_price: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          group_name: string;
          name: string;
          extra_price?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          group_name?: string;
          name?: string;
          extra_price?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: { user_role: Role };
    CompositeTypes: Record<string, never>;
  };
};
