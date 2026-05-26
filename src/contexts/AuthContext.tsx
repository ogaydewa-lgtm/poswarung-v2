/**
 * AuthContext — bridge antara Supabase Auth + app state.
 *
 * Provides: user, session, tenantId, role, isReady, signIn, signUp, signOut.
 * Reads tenant_id + role dari JWT app_metadata (di-set saat register via bootstrap RPC).
 */

import {
  createContext,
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

function readClaims(session: Session | null): { tenantId: string | null; role: AppRole } {
  if (!session) return { tenantId: null, role: null };
  const meta = (session.user.app_metadata || {}) as Record<string, unknown>;
  const userMeta = (session.user.user_metadata || {}) as Record<string, unknown>;
  const tenantId =
    (typeof meta.tenant_id === 'string' && meta.tenant_id) ||
    (typeof userMeta.tenant_id === 'string' && userMeta.tenant_id) ||
    null;
  const roleRaw =
    (typeof meta.role === 'string' && meta.role) ||
    (typeof userMeta.role === 'string' && userMeta.role) ||
    null;
  const role: AppRole =
    roleRaw === 'superadmin' || roleRaw === 'owner' || roleRaw === 'cashier' ? roleRaw : null;
  return { tenantId, role };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Initial session check
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      setIsReady(true);
    });
    // Subscribe to auth changes (login, logout, token refresh)
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const { tenantId, role } = readClaims(session);

  const signIn: AuthContextValue['signIn'] = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signUp: AuthContextValue['signUp'] = async ({ email, password, ownerName, tenantName, phone }) => {
    // 1) Create auth user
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

    // 2) Bootstrap tenant via RPC (creates tenant + employees row + seeds categories)
    const { error: rpcErr } = await supabase.rpc('bootstrap_tenant_for_user', {
      p_owner_name: ownerName,
      p_tenant_name: tenantName,
      p_phone: phone || undefined,
    });
    if (rpcErr) return { error: rpcErr };

    // 3) Refresh session so app_metadata claims are loaded
    await supabase.auth.refreshSession();
    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const refreshClaims = async () => {
    await supabase.auth.refreshSession();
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
