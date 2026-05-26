import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, todayISO } from '../lib/utils';

type Stats = {
  productCount: number;
  customerCount: number;
  todaySales: number;
  todayTxCount: number;
};

export function Dashboard() {
  const { tenantId } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        const today = todayISO();
        // Parallel queries via PostgREST — 1 round-trip each via fetch, but RLS auto-filters by tenant_id
        const [prodRes, custRes, txRes] = await Promise.all([
          supabase.from('products').select('id', { count: 'exact', head: true }).eq('is_active', 1),
          supabase.from('customers').select('id', { count: 'exact', head: true }).eq('is_active', 1),
          supabase
            .from('transactions')
            .select('total')
            .eq('is_void', 0)
            .gte('created_at', `${today}T00:00:00+07:00`)
            .lt('created_at', `${today}T23:59:59+07:00`),
        ]);
        if (cancelled) return;
        if (prodRes.error) throw prodRes.error;
        if (custRes.error) throw custRes.error;
        if (txRes.error) throw txRes.error;
        const txRows = txRes.data || [];
        setStats({
          productCount: prodRes.count ?? 0,
          customerCount: custRes.count ?? 0,
          todaySales: txRows.reduce((acc, t) => acc + (t.total || 0), 0),
          todayTxCount: txRows.length,
        });
      } catch (e) {
        if (!cancelled) setErr((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold text-gray-900">Dashboard</h1>
      {loading && <p className="text-gray-500">Memuat…</p>}
      {err && (
        <div className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>
      )}
      {stats && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard label="Penjualan Hari Ini" value={formatIDR(stats.todaySales)} />
          <StatCard label="Transaksi Hari Ini" value={String(stats.todayTxCount)} />
          <StatCard label="Total Produk" value={String(stats.productCount)} />
          <StatCard label="Total Pelanggan" value={String(stats.customerCount)} />
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="mt-1 text-lg font-bold text-gray-900">{value}</div>
    </div>
  );
}
