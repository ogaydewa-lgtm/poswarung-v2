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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action: string
          created_at: string
          details: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          ip_address: string | null
          tenant_id: string | null
          user_email: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          details?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id: string
          ip_address?: string | null
          tenant_id?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: string | null
          tenant_id?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_plans: {
        Row: {
          code: string
          description: string | null
          features: string
          id: string
          is_active: number
          name: string
          price_monthly: number
          sort_order: number
        }
        Insert: {
          code: string
          description?: string | null
          features?: string
          id: string
          is_active?: number
          name: string
          price_monthly?: number
          sort_order?: number
        }
        Update: {
          code?: string
          description?: string | null
          features?: string
          id?: string
          is_active?: number
          name?: string
          price_monthly?: number
          sort_order?: number
        }
        Relationships: []
      }
      broadcast_recipients: {
        Row: {
          broadcast_id: string
          customer_id: string | null
          customer_name: string | null
          error: string | null
          id: string
          message: string
          sent_at: string | null
          status: string
          to_number: string
        }
        Insert: {
          broadcast_id: string
          customer_id?: string | null
          customer_name?: string | null
          error?: string | null
          id: string
          message: string
          sent_at?: string | null
          status?: string
          to_number: string
        }
        Update: {
          broadcast_id?: string
          customer_id?: string | null
          customer_name?: string | null
          error?: string | null
          id?: string
          message?: string
          sent_at?: string | null
          status?: string
          to_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_recipients_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "broadcasts"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_schedules: {
        Row: {
          created_at: string
          created_by_user_id: string | null
          id: string
          is_active: number
          last_run_at: string | null
          message_body: string
          name: string
          next_run_at: string
          run_at: string
          schedule_type: string
          target_filter: string | null
          target_type: string
          tenant_id: string
          updated_at: string
          weekday: number | null
        }
        Insert: {
          created_at?: string
          created_by_user_id?: string | null
          id: string
          is_active?: number
          last_run_at?: string | null
          message_body: string
          name: string
          next_run_at: string
          run_at: string
          schedule_type?: string
          target_filter?: string | null
          target_type?: string
          tenant_id: string
          updated_at?: string
          weekday?: number | null
        }
        Update: {
          created_at?: string
          created_by_user_id?: string | null
          id?: string
          is_active?: number
          last_run_at?: string | null
          message_body?: string
          name?: string
          next_run_at?: string
          run_at?: string
          schedule_type?: string
          target_filter?: string | null
          target_type?: string
          tenant_id?: string
          updated_at?: string
          weekday?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_schedules_created_by_user_id_fkey"
            columns: ["created_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcast_schedules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_templates: {
        Row: {
          created_at: string
          id: string
          message_body: string
          name: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id: string
          message_body: string
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          message_body?: string
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcasts: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by_name: string | null
          created_by_user_id: string | null
          failed_count: number
          id: string
          message_body: string
          schedule_id: string | null
          sent_count: number
          status: string
          target_filter: string | null
          target_type: string
          tenant_id: string
          total_recipients: number
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by_name?: string | null
          created_by_user_id?: string | null
          failed_count?: number
          id: string
          message_body: string
          schedule_id?: string | null
          sent_count?: number
          status?: string
          target_filter?: string | null
          target_type?: string
          tenant_id: string
          total_recipients?: number
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by_name?: string | null
          created_by_user_id?: string | null
          failed_count?: number
          id?: string
          message_body?: string
          schedule_id?: string | null
          sent_count?: number
          status?: string
          target_filter?: string | null
          target_type?: string
          tenant_id?: string
          total_recipients?: number
        }
        Relationships: [
          {
            foreignKeyName: "broadcasts_created_by_user_id_fkey"
            columns: ["created_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcasts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_shifts: {
        Row: {
          cash_difference: number | null
          cashier_name: string
          closing_cash: number | null
          created_at: string
          end_time: string | null
          expected_cash: number | null
          id: string
          notes: string | null
          opening_cash: number
          start_time: string
          status: string
          tenant_id: string
          total_cash: number
          total_debt: number
          total_qris: number
          total_sales: number
          total_transactions: number
          user_id: string
        }
        Insert: {
          cash_difference?: number | null
          cashier_name: string
          closing_cash?: number | null
          created_at?: string
          end_time?: string | null
          expected_cash?: number | null
          id: string
          notes?: string | null
          opening_cash?: number
          start_time?: string
          status?: string
          tenant_id: string
          total_cash?: number
          total_debt?: number
          total_qris?: number
          total_sales?: number
          total_transactions?: number
          user_id: string
        }
        Update: {
          cash_difference?: number | null
          cashier_name?: string
          closing_cash?: number | null
          created_at?: string
          end_time?: string | null
          expected_cash?: number | null
          id?: string
          notes?: string | null
          opening_cash?: number
          start_time?: string
          status?: string
          tenant_id?: string
          total_cash?: number
          total_debt?: number
          total_qris?: number
          total_sales?: number
          total_transactions?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_shifts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_shifts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          created_at: string
          debt_balance: number
          id: string
          is_active: number
          name: string
          notes: string | null
          phone: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          debt_balance?: number
          id: string
          is_active?: number
          name: string
          notes?: string | null
          phone?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          debt_balance?: number
          id?: string
          is_active?: number
          name?: string
          notes?: string | null
          phone?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      debt_movements: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          customer_id: string
          id: string
          movement_type: string
          note: string | null
          reference_id: string | null
          reference_type: string | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          customer_id: string
          id: string
          movement_type: string
          note?: string | null
          reference_id?: string | null
          reference_type?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          customer_id?: string
          id?: string
          movement_type?: string
          note?: string | null
          reference_id?: string | null
          reference_type?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "debt_movements_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debt_movements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      employees: {
        Row: {
          created_at: string
          id: string
          is_active: number
          name: string
          permissions: string
          phone: string | null
          role_name: string
          tenant_id: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id: string
          is_active?: number
          name: string
          permissions?: string
          phone?: string | null
          role_name?: string
          tenant_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: number
          name?: string
          permissions?: string
          phone?: string | null
          role_name?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          description: string
          id: string
          payment_method: string
          shift_id: string | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          amount: number
          category?: string
          created_at?: string
          description: string
          id: string
          payment_method?: string
          shift_id?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          description?: string
          id?: string
          payment_method?: string
          shift_id?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "cash_shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      fuel_movements: {
        Row: {
          cost_per_liter: number | null
          created_at: string
          id: string
          liter: number
          movement_type: string
          note: string | null
          reference_id: string | null
          reference_type: string | null
          sell_per_liter: number | null
          tank_id: string
          tenant_id: string
          total_amount: number | null
          user_id: string | null
          volume_after: number
        }
        Insert: {
          cost_per_liter?: number | null
          created_at?: string
          id: string
          liter: number
          movement_type: string
          note?: string | null
          reference_id?: string | null
          reference_type?: string | null
          sell_per_liter?: number | null
          tank_id: string
          tenant_id: string
          total_amount?: number | null
          user_id?: string | null
          volume_after: number
        }
        Update: {
          cost_per_liter?: number | null
          created_at?: string
          id?: string
          liter?: number
          movement_type?: string
          note?: string | null
          reference_id?: string | null
          reference_type?: string | null
          sell_per_liter?: number | null
          tank_id?: string
          tenant_id?: string
          total_amount?: number | null
          user_id?: string | null
          volume_after?: number
        }
        Relationships: [
          {
            foreignKeyName: "fuel_movements_tank_id_fkey"
            columns: ["tank_id"]
            isOneToOne: false
            referencedRelation: "fuel_tanks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fuel_movements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fuel_tanks: {
        Row: {
          capacity_liter: number
          cost_per_liter: number
          created_at: string
          current_volume: number
          id: string
          is_active: number
          name: string
          sell_per_liter: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          capacity_liter?: number
          cost_per_liter?: number
          created_at?: string
          current_volume?: number
          id: string
          is_active?: number
          name: string
          sell_per_liter?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          capacity_liter?: number
          cost_per_liter?: number
          created_at?: string
          current_volume?: number
          id?: string
          is_active?: number
          name?: string
          sell_per_liter?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fuel_tanks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount: number
          created_at: string
          created_by_user_id: string | null
          expires_at: string | null
          external_payment_id: string | null
          id: string
          notes: string | null
          paid_at: string | null
          payment_method: string | null
          period_days: number
          plan_code: string
          plan_id: string | null
          plan_name: string
          qris_data: string | null
          status: string
          tenant_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by_user_id?: string | null
          expires_at?: string | null
          external_payment_id?: string | null
          id: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: string | null
          period_days?: number
          plan_code: string
          plan_id?: string | null
          plan_name: string
          qris_data?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by_user_id?: string | null
          expires_at?: string | null
          external_payment_id?: string | null
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: string | null
          period_days?: number
          plan_code?: string
          plan_id?: string | null
          plan_name?: string
          qris_data?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_created_by_user_id_fkey"
            columns: ["created_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lpg_inventory: {
        Row: {
          cost_per_refill: number
          created_at: string
          deposit_amount: number
          empty_qty: number
          full_qty: number
          id: string
          is_active: number
          sell_per_refill: number
          size: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          cost_per_refill?: number
          created_at?: string
          deposit_amount?: number
          empty_qty?: number
          full_qty?: number
          id: string
          is_active?: number
          sell_per_refill?: number
          size: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          cost_per_refill?: number
          created_at?: string
          deposit_amount?: number
          empty_qty?: number
          full_qty?: number
          id?: string
          is_active?: number
          sell_per_refill?: number
          size?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lpg_inventory_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lpg_movements: {
        Row: {
          amount: number | null
          created_at: string
          empty_after: number
          empty_change: number
          full_after: number
          full_change: number
          id: string
          lpg_id: string
          movement_type: string
          note: string | null
          reference_id: string | null
          reference_type: string | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          amount?: number | null
          created_at?: string
          empty_after: number
          empty_change?: number
          full_after: number
          full_change?: number
          id: string
          lpg_id: string
          movement_type: string
          note?: string | null
          reference_id?: string | null
          reference_type?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string
          empty_after?: number
          empty_change?: number
          full_after?: number
          full_change?: number
          id?: string
          lpg_id?: string
          movement_type?: string
          note?: string | null
          reference_id?: string | null
          reference_type?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lpg_movements_lpg_id_fkey"
            columns: ["lpg_id"]
            isOneToOne: false
            referencedRelation: "lpg_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lpg_movements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          created_at: string
          id: string
          name: string
          sort_order: number
          tenant_id: string
        }
        Insert: {
          created_at?: string
          id: string
          name: string
          sort_order?: number
          tenant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_categories_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_units: {
        Row: {
          conversion_to_base: number
          id: string
          is_default: number
          product_id: string
          sell_price: number
          sort_order: number
          unit_name: string
        }
        Insert: {
          conversion_to_base?: number
          id: string
          is_default?: number
          product_id: string
          sell_price?: number
          sort_order?: number
          unit_name: string
        }
        Update: {
          conversion_to_base?: number
          id?: string
          is_default?: number
          product_id?: string
          sell_price?: number
          sort_order?: number
          unit_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_units_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          barcode: string | null
          base_unit: string
          category_id: string | null
          cost_price: number
          created_at: string
          id: string
          is_active: number
          min_stock: number
          name: string
          notes: string | null
          product_type: string
          sell_price: number
          stock_qty: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          barcode?: string | null
          base_unit?: string
          category_id?: string | null
          cost_price?: number
          created_at?: string
          id: string
          is_active?: number
          min_stock?: number
          name: string
          notes?: string | null
          product_type?: string
          sell_price?: number
          stock_qty?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          base_unit?: string
          category_id?: string | null
          cost_price?: number
          created_at?: string
          id?: string
          is_active?: number
          min_stock?: number
          name?: string
          notes?: string | null
          product_type?: string
          sell_price?: number
          stock_qty?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_config: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          value?: string
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          id: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          created_at: string
          id: string
          movement_type: string
          note: string | null
          product_id: string
          qty_after: number
          qty_change: number
          reference_id: string | null
          reference_type: string | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id: string
          movement_type: string
          note?: string | null
          product_id: string
          qty_after: number
          qty_change: number
          reference_id?: string | null
          reference_type?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          movement_type?: string
          note?: string | null
          product_id?: string
          qty_after?: number
          qty_change?: number
          reference_id?: string | null
          reference_type?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      superadmin_ghost_sessions: {
        Row: {
          created_at: string
          superadmin_user_id: string
          target_tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          superadmin_user_id: string
          target_tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          superadmin_user_id?: string
          target_tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "superadmin_ghost_sessions_superadmin_user_id_fkey"
            columns: ["superadmin_user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "superadmin_ghost_sessions_target_tenant_id_fkey"
            columns: ["target_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          address: string | null
          brand_name: string
          created_at: string
          id: string
          logo_url: string | null
          onboarded_at: string | null
          owner_name: string | null
          owner_user_id: string
          phone: string | null
          plan_type: string
          receipt_auto_print: number
          receipt_footer: string | null
          receipt_header_note: string | null
          receipt_show_logo: number
          receipt_width: string | null
          subscription_expiry: string | null
          subscription_status: string
          updated_at: string
          wa_connected_at: string | null
          wa_device_id: string | null
          wa_device_status: string
          wa_phone_number: string | null
          wa_qr_data: string | null
          wa_qr_issued_at: string | null
        }
        Insert: {
          address?: string | null
          brand_name: string
          created_at?: string
          id: string
          logo_url?: string | null
          onboarded_at?: string | null
          owner_name?: string | null
          owner_user_id: string
          phone?: string | null
          plan_type?: string
          receipt_auto_print?: number
          receipt_footer?: string | null
          receipt_header_note?: string | null
          receipt_show_logo?: number
          receipt_width?: string | null
          subscription_expiry?: string | null
          subscription_status?: string
          updated_at?: string
          wa_connected_at?: string | null
          wa_device_id?: string | null
          wa_device_status?: string
          wa_phone_number?: string | null
          wa_qr_data?: string | null
          wa_qr_issued_at?: string | null
        }
        Update: {
          address?: string | null
          brand_name?: string
          created_at?: string
          id?: string
          logo_url?: string | null
          onboarded_at?: string | null
          owner_name?: string | null
          owner_user_id?: string
          phone?: string | null
          plan_type?: string
          receipt_auto_print?: number
          receipt_footer?: string | null
          receipt_header_note?: string | null
          receipt_show_logo?: number
          receipt_width?: string | null
          subscription_expiry?: string | null
          subscription_status?: string
          updated_at?: string
          wa_connected_at?: string | null
          wa_device_id?: string | null
          wa_device_status?: string
          wa_phone_number?: string | null
          wa_qr_data?: string | null
          wa_qr_issued_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenants_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      transaction_items: {
        Row: {
          discount: number
          fuel_tank_id: string | null
          id: string
          item_type: string
          lpg_id: string | null
          product_id: string | null
          product_name: string
          qty: number
          qty_in_base: number
          subtotal: number
          transaction_id: string
          unit_name: string
          unit_price: number
        }
        Insert: {
          discount?: number
          fuel_tank_id?: string | null
          id: string
          item_type?: string
          lpg_id?: string | null
          product_id?: string | null
          product_name: string
          qty: number
          qty_in_base: number
          subtotal: number
          transaction_id: string
          unit_name?: string
          unit_price: number
        }
        Update: {
          discount?: number
          fuel_tank_id?: string | null
          id?: string
          item_type?: string
          lpg_id?: string | null
          product_id?: string | null
          product_name?: string
          qty?: number
          qty_in_base?: number
          subtotal?: number
          transaction_id?: string
          unit_name?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "transaction_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transaction_items_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          cashier_name: string | null
          cashier_user_id: string | null
          change_amount: number
          client_tx_id: string | null
          created_at: string
          customer_id: string | null
          discount: number
          id: string
          invoice_no: string
          is_void: number
          notes: string | null
          paid_amount: number
          payment_method: string
          payment_status: string
          shift_id: string | null
          subtotal: number
          tenant_id: string
          total: number
          void_reason: string | null
          voided_at: string | null
        }
        Insert: {
          cashier_name?: string | null
          cashier_user_id?: string | null
          change_amount?: number
          client_tx_id?: string | null
          created_at?: string
          customer_id?: string | null
          discount?: number
          id: string
          invoice_no: string
          is_void?: number
          notes?: string | null
          paid_amount?: number
          payment_method?: string
          payment_status?: string
          shift_id?: string | null
          subtotal?: number
          tenant_id: string
          total?: number
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          cashier_name?: string | null
          cashier_user_id?: string | null
          change_amount?: number
          client_tx_id?: string | null
          created_at?: string
          customer_id?: string | null
          discount?: number
          id?: string
          invoice_no?: string
          is_void?: number
          notes?: string | null
          paid_amount?: number
          payment_method?: string
          payment_status?: string
          shift_id?: string | null
          subtotal?: number
          tenant_id?: string
          total?: number
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_cashier_user_id_fkey"
            columns: ["cashier_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "cash_shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          password_hash: string
          phone: string | null
          role: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          full_name?: string
          id: string
          password_hash: string
          phone?: string | null
          role?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          password_hash?: string
          phone?: string | null
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      wa_outbox: {
        Row: {
          created_at: string
          error: string | null
          id: string
          message: string
          sent_at: string | null
          status: string
          tenant_id: string
          to_number: string
        }
        Insert: {
          created_at?: string
          error?: string | null
          id: string
          message: string
          sent_at?: string | null
          status?: string
          tenant_id: string
          to_number: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          message?: string
          sent_at?: string | null
          status?: string
          tenant_id?: string
          to_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_outbox_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bootstrap_tenant_for_user: {
        Args: { p_owner_name: string; p_phone?: string; p_tenant_name: string }
        Returns: Json
      }
      current_role_name: { Args: never; Returns: string }
      current_tenant_id: { Args: never; Returns: string }
      is_owner_or_above: { Args: never; Returns: boolean }
      is_superadmin: { Args: never; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

