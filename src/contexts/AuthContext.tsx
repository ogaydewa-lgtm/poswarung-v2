/**
 * AuthContext — bridge antara Supabase Auth + app state.
 *
 * Provides: user, session, tenantId, role, isReady, signIn, signUp, signOut.
 * Tenant + role lookup strategy:
 *   1) Read dari JWT app_metadata kalau ada (fast, no DB).
 *   2) Fallback: query DB via helper RPCs (current_tenant_id + current_role_name).
 * Strategy ini bikin auth hook (custom_access_token_hook) optional.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

export type AppRole = 'superadmin' | 'owner' | 'cashier' | null;

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  tenantId: string | null;
  role: AppRole;
  isReady: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (args: {
    email: string;
    password: string;
    ownerName: string;
    tenantName: string;
    phone?: string;
  }) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshClaims: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readClaimsFromSession(session: Session | null): { tenantId: string | null; role: AppRole } {
  if (!session) return { tenantId: null, role: null };
  const meta = (session.user.app_metadata || {}) as Record<string, unknown>;
  const userMeta = (session.user.user_metadata || {}) as Record<string, unknown>;
  const tenantId =
    (typeof meta.tenant_id === 'string' && meta.tenant_id) ||
    (typeof userMeta.tenant_id === 'string' && userMeta.tenant_id) ||
    null;
  const roleRaw =
    (typeof meta.role === 'string' && meta.role.toLowerCase()) ||
    (typeof userMeta.role === 'string' && userMeta.role.toLowerCase()) ||
    null;
  const role: AppRole =
    roleRaw === 'superadmin' || roleRaw === 'owner' || roleRaw === 'cashier' ? roleRaw : null;
  return { tenantId, role };
}

async function fetchClaimsFromDb(): Promise<{ tenantId: string | null; role: AppRole }> {
  // Helper RPCs are SECURITY DEFINER and respect auth.uid()
  const [tenantRes, roleRes] = await Promise.all([
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase.rpc as any)('current_tenant_id'),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase.rpc as any)('current_role_name'),
  ]);
  const tenantId = typeof tenantRes.data === 'string' && tenantRes.data ? tenantRes.data : null;
  const roleRaw = typeof roleRes.data === 'string' ? roleRes.data.toLowerCase() : null;
  const role: AppRole =
    roleRaw === 'superadmin' || roleRaw === 'owner' || roleRaw === 'cashier' ? roleRaw : null;
  return { tenantId, role };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [role, setRole] = useState<AppRole>(null);
  const [isReady, setIsReady] = useState(false);

  const resolveClaims = useCallback(async (s: Session | null) => {
    if (!s) {
      setTenantId(null);
      setRole(null);
      return;
    }
    const jwt = readClaimsFromSession(s);
    // Seed from JWT immediately so UI can render
    setTenantId(jwt.tenantId);
    setRole(jwt.role);
    if (jwt.tenantId && jwt.role) return;
    // Fallback DB lookup with timeout protection
    try {
      const dbPromise = fetchClaimsFromDb();
      const timeoutPromise = new Promise<{ tenantId: null; role: AppRole }>((_, reject) =>
        setTimeout(() => reject(new Error('claims-fetch-timeout')), 5000),
      );
      const db = await Promise.race([dbPromise, timeoutPromise]);
      if (db.tenantId) setTenantId(db.tenantId);
      if (db.role) setRole(db.role);
    } catch (e) {
      console.warn('[Auth] claims fallback failed:', e);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Set isReady immediately, then resolve claims async (non-blocking)
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setSession(data.session ?? null);
      setIsReady(true);
      // Fire claims resolution async — don't block isReady
      resolveClaims(data.session ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (cancelled) return;
      setSession(newSession);
      resolveClaims(newSession);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [resolveClaims]);

  const signIn: AuthContextValue['signIn'] = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signUp: AuthContextValue['signUp'] = async ({ email, password, ownerName, tenantName, phone }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          owner_name: ownerName,
          tenant_name: tenantName,
          phone: phone ?? null,
        },
      },
    });
    if (error) return { error };
    if (!data.user) return { error: new Error('User belum kebuat. Cek email confirmation?') };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: rpcErr } = await (supabase.rpc as any)('bootstrap_tenant_for_user', {
      p_owner_name: ownerName,
      p_tenant_name: tenantName,
      p_phone: phone || null,
    });
    if (rpcErr) return { error: rpcErr };

    await supabase.auth.refreshSession();
    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const refreshClaims = async () => {
    await supabase.auth.refreshSession();
    const { data } = await supabase.auth.getSession();
    await resolveClaims(data.session ?? null);
  };

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        tenantId,
        role,
        isReady,
        signIn,
        signUp,
        signOut,
        refreshClaims,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipake di dalam <AuthProvider>');
  return ctx;
}
