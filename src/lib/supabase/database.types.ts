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
      shifts: {
        Row: {
          id: string;
          cashier_id: string;
          opened_at: string;
          counted_at: string | null;
          closed_at: string | null;
          opening_cash: number;
          expected_cash: number | null;
          actual_cash: number | null;
          difference: number | null;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          cashier_id: string;
          opened_at?: string;
          counted_at?: string | null;
          closed_at?: string | null;
          opening_cash: number;
          expected_cash?: number | null;
          actual_cash?: number | null;
          difference?: number | null;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          cashier_id?: string;
          opened_at?: string;
          counted_at?: string | null;
          closed_at?: string | null;
          opening_cash?: number;
          expected_cash?: number | null;
          actual_cash?: number | null;
          difference?: number | null;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_shift_id_fkey";
            columns: ["id"];
            isOneRelation: false;
            referencedRelation: "orders";
            referencedColumns: ["shift_id"];
          },
        ];
      };
      orders: {
        Row: {
          id: string;
          request_id: string;
          shift_id: string;
          queue_no: number;
          subtotal: number;
          discount: number;
          total: number;
          payment_method: "cash" | "qris";
          cash_received: number | null;
          change: number | null;
          status: "paid" | "void";
          created_at: string;
        };
        Insert: {
          id?: string;
          request_id: string;
          shift_id: string;
          queue_no: number;
          subtotal: number;
          discount?: number;
          total: number;
          payment_method: "cash" | "qris";
          cash_received?: number | null;
          change?: number | null;
          status?: "paid" | "void";
          created_at?: string;
        };
        Update: {
          id?: string;
          request_id?: string;
          shift_id?: string;
          queue_no?: number;
          subtotal?: number;
          discount?: number;
          total?: number;
          payment_method?: "cash" | "qris";
          cash_received?: number | null;
          change?: number | null;
          status?: "paid" | "void";
          created_at?: string;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string;
          product_name: string;
          unit_price: number;
          qty: number;
          options: Json;
        };
        Insert: {
          id?: string;
          order_id: string;
          product_id: string;
          product_name: string;
          unit_price: number;
          qty: number;
          options?: Json;
        };
        Update: {
          id?: string;
          order_id?: string;
          product_id?: string;
          product_name?: string;
          unit_price?: number;
          qty?: number;
          options?: Json;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          order_id: string;
          action: "discount" | "void";
          actor_id: string;
          approver_id: string;
          reason: string;
          amount: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          action: "discount" | "void";
          actor_id: string;
          approver_id: string;
          reason: string;
          amount: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          action?: "discount" | "void";
          actor_id?: string;
          approver_id?: string;
          reason?: string;
          amount?: number;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      open_shift: {
        Args: { p_opening_cash: number };
        Returns: Json;
      };
      create_order: {
        Args: {
          p_request_id: string;
          p_shift_id: string;
          p_items: Json;
          p_payment_method: string;
          p_cash_received: number | null;
          p_discount: number;
          p_approver_id: string | null;
          p_pin: string | null;
          p_reason: string | null;
        };
        Returns: Json;
      };
      void_order: {
        Args: {
          p_order_id: string;
          p_approver_id: string;
          p_pin: string;
          p_reason: string;
        };
        Returns: Json;
      };
      close_shift: {
        Args: {
          p_shift_id: string;
          p_actual_cash: number | null;
          p_note: string | null;
        };
        Returns: Json;
      };
      set_pin: {
        Args: { p_current_pin: string | null; p_new_pin: string };
        Returns: Json;
      };
      list_approvers: {
        Args: Record<string, never>;
        Returns: Json;
      };
    };
    Enums: {
      user_role: Role;
      payment_method: "cash" | "qris";
      order_status: "paid" | "void";
      audit_action: "discount" | "void";
    };
    CompositeTypes: Record<string, never>;
  };
};

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json }
  | Json[];
