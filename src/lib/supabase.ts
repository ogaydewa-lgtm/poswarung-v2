/**
 * Supabase client (browser).
 *
 * Pakai anon key (public, aman karena RLS aktif di semua tables).
 * Multi-tenant filtering via auth.jwt() → app_metadata.tenant_id.
 *
 * Pattern dari aplikasi kost (Vite+React+Supabase) — single client instance,
 * auth.persistSession ON biar refresh halaman ga logout.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    'Supabase env belum di-set. Cek .env.local: VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY',
  );
}

export const supabase: SupabaseClient<Database> = createClient<Database>(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
    db: {
      schema: 'public',
    },
    global: {
      headers: { 'x-client-info': 'poswarung-web-v2' },
    },
  },
);
