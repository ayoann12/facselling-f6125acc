export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      amad_city_stock: {
        Row: {
          city_id: string
          color: string
          id: string
          product_type: string
          quantity: number
          size: string
          updated_at: string
        }
        Insert: {
          city_id: string
          color: string
          id?: string
          product_type: string
          quantity?: number
          size: string
          updated_at?: string
        }
        Update: {
          city_id?: string
          color?: string
          id?: string
          product_type?: string
          quantity?: number
          size?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "amad_city_stock_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "amad_city_stock_product_type_color_fkey"
            columns: ["product_type", "color"]
            isOneToOne: false
            referencedRelation: "amad_product_variants"
            referencedColumns: ["product_type", "color"]
          },
        ]
      }
      amad_settings: {
        Row: {
          is_enabled: boolean
          setting_key: string
          updated_at: string
        }
        Insert: {
          is_enabled: boolean
          setting_key: string
          updated_at?: string
        }
        Update: {
          is_enabled?: boolean
          setting_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      amad_order_items: {
        Row: {
          color: string
          id: string
          order_id: string
          product_type: string
          quantity: number
          size: string
          stock_sources: Json
          unit_price: number
        }
        Insert: {
          color: string
          id?: string
          order_id: string
          product_type: string
          quantity: number
          size: string
          stock_sources?: Json
          unit_price: number
        }
        Update: {
          color?: string
          id?: string
          order_id?: string
          product_type?: string
          quantity?: number
          size?: string
          stock_sources?: Json
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "amad_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "amad_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      amad_orders: {
        Row: {
          city_id: string
          created_at: string
          customer_name: string
          id: string
          is_preorder: boolean
          status: string
          total: number
          updated_at: string
        }
        Insert: {
          city_id: string
          created_at?: string
          customer_name: string
          id?: string
          is_preorder?: boolean
          status?: string
          total?: number
          updated_at?: string
        }
        Update: {
          city_id?: string
          created_at?: string
          customer_name?: string
          id?: string
          is_preorder?: boolean
          status?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "amad_orders_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      amad_product_prices: {
        Row: {
          price: number
          product_type: string
          updated_at: string
        }
        Insert: {
          price?: number
          product_type: string
          updated_at?: string
        }
        Update: {
          price?: number
          product_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      amad_product_variants: {
        Row: {
          color: string
          created_at: string
          id: string
          image_url: string | null
          is_active: boolean
          product_type: string
          updated_at: string
        }
        Insert: {
          color: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          product_type: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          product_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      cities: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      city_stock: {
        Row: {
          city_id: string
          color: Database["public"]["Enums"]["product_color"]
          id: string
          quantity: number
          size: Database["public"]["Enums"]["product_size"]
          type: Database["public"]["Enums"]["product_type"]
          updated_at: string
        }
        Insert: {
          city_id: string
          color: Database["public"]["Enums"]["product_color"]
          id?: string
          quantity?: number
          size: Database["public"]["Enums"]["product_size"]
          type: Database["public"]["Enums"]["product_type"]
          updated_at?: string
        }
        Update: {
          city_id?: string
          color?: Database["public"]["Enums"]["product_color"]
          id?: string
          quantity?: number
          size?: Database["public"]["Enums"]["product_size"]
          type?: Database["public"]["Enums"]["product_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "city_stock_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          color: Database["public"]["Enums"]["product_color"]
          id: string
          order_id: string
          quantity: number
          size: Database["public"]["Enums"]["product_size"]
          stock_sources: Json
          type: Database["public"]["Enums"]["product_type"]
          unit_price: number
        }
        Insert: {
          color: Database["public"]["Enums"]["product_color"]
          id?: string
          order_id: string
          quantity: number
          size: Database["public"]["Enums"]["product_size"]
          stock_sources?: Json
          type: Database["public"]["Enums"]["product_type"]
          unit_price: number
        }
        Update: {
          color?: Database["public"]["Enums"]["product_color"]
          id?: string
          order_id?: string
          quantity?: number
          size?: Database["public"]["Enums"]["product_size"]
          stock_sources?: Json
          type?: Database["public"]["Enums"]["product_type"]
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          city_id: string
          created_at: string
          customer_name: string
          id: string
          is_preorder: boolean
          status: Database["public"]["Enums"]["order_status"]
          total: number
          updated_at: string
        }
        Insert: {
          city_id: string
          created_at?: string
          customer_name: string
          id?: string
          is_preorder?: boolean
          status?: Database["public"]["Enums"]["order_status"]
          total?: number
          updated_at?: string
        }
        Update: {
          city_id?: string
          created_at?: string
          customer_name?: string
          id?: string
          is_preorder?: boolean
          status?: Database["public"]["Enums"]["order_status"]
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          color: Database["public"]["Enums"]["product_color"]
          image_url: string | null
          type: Database["public"]["Enums"]["product_type"]
          updated_at: string
        }
        Insert: {
          color: Database["public"]["Enums"]["product_color"]
          image_url?: string | null
          type: Database["public"]["Enums"]["product_type"]
          updated_at?: string
        }
        Update: {
          color?: Database["public"]["Enums"]["product_color"]
          image_url?: string | null
          type?: Database["public"]["Enums"]["product_type"]
          updated_at?: string
        }
        Relationships: []
      }
      product_prices: {
        Row: {
          price: number
          type: Database["public"]["Enums"]["product_type"]
          updated_at: string
        }
        Insert: {
          price?: number
          type: Database["public"]["Enums"]["product_type"]
          updated_at?: string
        }
        Update: {
          price?: number
          type?: Database["public"]["Enums"]["product_type"]
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
        }
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vendor_cities: {
        Row: {
          city_id: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          city_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          city_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendor_cities_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      amad_can_manage_city: { Args: { _city_id: string }; Returns: boolean }
      amad_cancel_order: { Args: { _order_id: string }; Returns: undefined }
      amad_confirm_preorder: { Args: { _order_id: string }; Returns: undefined }
      amad_mark_delivered: { Args: { _order_id: string }; Returns: undefined }
      amad_mark_paid: { Args: { _order_id: string }; Returns: undefined }
      amad_place_order: {
        Args: { _city_id: string; _customer_name: string; _items: Json }
        Returns: string
      }
      amad_place_preorder: {
        Args: { _city_id: string; _customer_name: string; _items: Json }
        Returns: string
      }
      cancel_order: { Args: { _order_id: string }; Returns: undefined }
      confirm_preorder: { Args: { _order_id: string }; Returns: undefined }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      mark_delivered: { Args: { _order_id: string }; Returns: undefined }
      mark_paid: { Args: { _order_id: string }; Returns: undefined }
      place_order: {
        Args: { _city_id: string; _customer_name: string; _items: Json }
        Returns: string
      }
      place_preorder: {
        Args: { _city_id: string; _customer_name: string; _items: Json }
        Returns: string
      }
      vendor_has_city: {
        Args: { _city_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "supervisor" | "vendor"
      order_status: "pending" | "paid" | "delivered" | "cancelled"
      product_color: "white" | "black" | "yellow" | "blue" | "none"
      product_size:
        | "S"
        | "M"
        | "L"
        | "XL"
        | "XXL"
        | "1-2"
        | "3-4"
        | "5-6"
        | "7-8"
        | "9-11"
        | "unique"
      product_type:
        | "polo"
        | "tshirt"
        | "kid_tshirt"
        | "tote_bag"
        | "cap"
        | "agenda"
        | "crewneck_sweatshirt"
        | "hooded_sweatshirt"
        | "pin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "supervisor", "vendor"],
      order_status: ["pending", "paid", "delivered", "cancelled"],
      product_color: ["white", "black", "yellow", "blue", "none"],
      product_size: [
        "S",
        "M",
        "L",
        "XL",
        "XXL",
        "1-2",
        "3-4",
        "5-6",
        "7-8",
        "9-11",
        "unique",
      ],
      product_type: [
        "polo",
        "tshirt",
        "kid_tshirt",
        "tote_bag",
        "cap",
        "agenda",
        "crewneck_sweatshirt",
        "hooded_sweatshirt",
        "pin",
      ],
    },
  },
} as const
