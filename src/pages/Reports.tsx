/**
 * Reports page — omzet, profit, top produk, customer dengan utang.
 *
 * Date range presets (hari ini / kemarin / minggu ini / bulan ini) + custom.
 * Chart pakai recharts BarChart.
 *
 * Query: ambil transactions + transaction_items dalam rentang, agregat di JS.
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, ShoppingBag, TrendingUp, TrendingDown, Receipt, Users } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, formatDateID, todayISO } from '../lib/utils';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { FieldLabel } from '../components/ui/Input';
import { PageLoader } from '../components/ui/Loading';
import { Empty } from '../components/ui/Empty';

type TxRow = {
  id: string;
  total: number;
  subtotal: number;
  discount: number;
  payment_method: string;
  payment_status: string;
  created_at: string;
  transaction_items: {
    qty_in_base: number;
    product_name: string;
    subtotal: number;
  }[];
};

type DebtCustomer = {
  id: string;
  name: string;
  debt_balance: number;
};

type Preset = 'today' | 'yesterday' | 'week' | 'month' | 'custom';

function rangeForPreset(preset: Preset): { from: string; to: string } {
  // Use Asia/Jakarta day as anchor via todayISO()
  const todayStr = todayISO();
  const d = new Date(todayStr + 'T00:00:00');
  if (preset === 'today') {
    return { from: todayStr, to: todayStr };
  }
  if (preset === 'yesterday') {
    const y = new Date(d);
    y.setDate(d.getDate() - 1);
    const ys = y.toISOString().slice(0, 10);
    return { from: ys, to: ys };
  }
  if (preset === 'week') {
    const start = new Date(d);
    start.setDate(d.getDate() - 6);
    return { from: start.toISOString().slice(0, 10), to: todayStr };
  }
  if (preset === 'month') {
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    return { from: start.toISOString().slice(0, 10), to: todayStr };
  }
  // custom fallback
  return { from: todayStr, to: todayStr };
}

export function Reports() {
  const { tenantId } = useAuth();
  const [preset, setPreset] = useState<Preset>('week');
  const initial = rangeForPreset('week');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [txs, setTxs] = useState<TxRow[]>([]);
  const [debtors, setDebtors] = useState<DebtCustomer[]>([]);

  const applyPreset = (p: Preset) => {
    setPreset(p);
    if (p === 'custom') return;
    const r = rangeForPreset(p);
    setFrom(r.from);
    setTo(r.to);
  };

  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        // Convert local YYYY-MM-DD to Asia/Jakarta day boundary
        const startISO = `${from}T00:00:00+07:00`;
        const endISO = `${to}T23:59:59+07:00`;

        const [txRes, debtorRes] = await Promise.all([
          supabase
            .from('transactions')
            .select(
              'id, total, subtotal, discount, payment_method, payment_status, created_at, transaction_items(qty_in_base, product_name, subtotal)',
            )
            .eq('is_void', 0)
            .gte('created_at', startISO)
            .lte('created_at', endISO)
            .order('created_at', { ascending: true }),
          supabase
            .from('customers')
            .select('id, name, debt_balance')
            .eq('is_active', 1)
            .gt('debt_balance', 0)
            .order('debt_balance', { ascending: false })
            .limit(5),
        ]);
        if (cancelled) return;
        if (txRes.error) throw txRes.error;
        if (debtorRes.error) throw debtorRes.error;
        setTxs((txRes.data || []) as TxRow[]);
        setDebtors((debtorRes.data || []) as DebtCustomer[]);
      } catch (e) {
        if (!cancelled) setErr((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tenantId, from, to]);

  const stats = useMemo(() => {
    const totalSales = txs.reduce((acc, t) => acc + (t.total || 0), 0);
    const totalTx = txs.length;
    const cashAmt = txs
      .filter((t) => t.payment_method === 'CASH')
      .reduce((a, t) => a + (t.total || 0), 0);
    const qrisAmt = txs
      .filter((t) => t.payment_method === 'QRIS')
      .reduce((a, t) => a + (t.total || 0), 0);
    const debtAmt = txs
      .filter((t) => t.payment_status === 'DEBT' || t.payment_status === 'PARTIAL')
      .reduce((a, t) => a + (t.total || 0), 0);
    const avg = totalTx > 0 ? Math.round(totalSales / totalTx) : 0;
    return { totalSales, totalTx, cashAmt, qrisAmt, debtAmt, avg };
  }, [txs]);

  const dailyChart = useMemo(() => {
    // group by date (YYYY-MM-DD WIB)
    const map = new Map<string, number>();
    for (const t of txs) {
      // created_at is ISO UTC; convert ke WIB
      const d = new Date(t.created_at);
      const wibDay = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
      map.set(wibDay, (map.get(wibDay) || 0) + (t.total || 0));
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([d, total]) => ({
        label: formatDateID(d + 'T00:00:00'),
        total,
      }));
  }, [txs]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { qty: number; revenue: number }>();
    for (const t of txs) {
      for (const item of t.transaction_items || []) {
        const cur = map.get(item.product_name) || { qty: 0, revenue: 0 };
        cur.qty += item.qty_in_base || 0;
        cur.revenue += item.subtotal || 0;
        map.set(item.product_name, cur);
      }
    }
    return Array.from(map.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);
  }, [txs]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Laporan</h1>
        <p className="text-sm text-gray-500">Omzet, transaksi, produk terlaris.</p>
      </div>

      {/* Preset buttons */}
      <div className="flex flex-wrap gap-2">
        {([
          ['today', 'Hari ini'],
          ['yesterday', 'Kemarin'],
          ['week', 'Minggu ini'],
          ['month', 'Bulan ini'],
          ['custom', 'Kustom'],
        ] as [Preset, string][]).map(([k, label]) => (
          <button
            key={k}
            onClick={() => applyPreset(k)}
            className={
              preset === k
                ? 'rounded-md bg-brand-600 px-3 py-1.5 text-sm font-medium text-white'
                : 'rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50'
            }
          >
            {label}
          </button>
        ))}
      </div>

      {/* Date range */}
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <FieldLabel>Dari</FieldLabel>
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPreset('custom');
            }}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm"
          />
        </div>
        <div>
          <FieldLabel>Sampai</FieldLabel>
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPreset('custom');
            }}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm"
          />
        </div>
      </div>

      {err && (
        <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>
      )}

      {loading ? (
        <PageLoader />
      ) : (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Total Penjualan" value={formatIDR(stats.totalSales)} accent="text-emerald-600" icon={<ShoppingBag size={16} />} />
            <StatCard label="Total Transaksi" value={String(stats.totalTx)} icon={<Receipt size={16} />} />
            <StatCard label="Cash" value={formatIDR(stats.cashAmt)} accent="text-gray-700" icon={<TrendingUp size={16} />} />
            <StatCard label="QRIS" value={formatIDR(stats.qrisAmt)} accent="text-blue-600" icon={<TrendingUp size={16} />} />
            <StatCard label="Utang/Partial" value={formatIDR(stats.debtAmt)} accent="text-amber-600" icon={<TrendingDown size={16} />} />
            <StatCard label="Avg per Tx" value={formatIDR(stats.avg)} icon={<BarChart3 size={16} />} />
          </div>

          {/* Chart */}
          <Card>
            <CardHeader>
              <h2 className="text-base font-semibold text-gray-900">Penjualan per Hari</h2>
            </CardHeader>
            <CardBody>
              {dailyChart.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-500">Belum ada data di rentang ini.</p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyChart} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                      <Tooltip formatter={(v) => formatIDR(Number(v))} />
                      <Bar dataKey="total" fill="#16a34a" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardBody>
          </Card>

          {/* Top products */}
          <Card>
            <CardHeader>
              <h2 className="text-base font-semibold text-gray-900">Top 10 Produk Terjual</h2>
            </CardHeader>
            <CardBody className="p-0">
              {topProducts.length === 0 ? (
                <div className="p-4">
                  <Empty title="Belum ada produk terjual" />
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">#</th>
                      <th className="px-4 py-2 text-left font-medium">Nama</th>
                      <th className="px-4 py-2 text-right font-medium">Qty</th>
                      <th className="px-4 py-2 text-right font-medium">Omzet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {topProducts.map((p, i) => (
                      <tr key={p.name}>
                        <td className="px-4 py-2 text-gray-500">{i + 1}</td>
                        <td className="px-4 py-2 font-medium">{p.name}</td>
                        <td className="px-4 py-2 text-right">{p.qty}</td>
                        <td className="px-4 py-2 text-right font-semibold">{formatIDR(p.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardBody>
          </Card>

          {/* Top debtors */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-gray-900">Pelanggan dengan Utang Terbesar</h2>
                <Link to="/customers" className="text-xs text-brand-700 hover:underline">
                  Lihat semua
                </Link>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {debtors.length === 0 ? (
                <div className="p-4">
                  <Empty icon={<Users size={28} />} title="Tidak ada utang aktif" />
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">Nama</th>
                      <th className="px-4 py-2 text-right font-medium">Sisa Utang</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {debtors.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-2 font-medium">{c.name}</td>
                        <td className="px-4 py-2 text-right font-semibold text-amber-700">
                          {formatIDR(c.debt_balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
  icon,
}: {
  label: string;
  value: string;
  accent?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>{label}</span>
        {icon}
      </div>
      <div className={`mt-1 text-lg font-bold ${accent || 'text-gray-900'}`}>{value}</div>
    </div>
  );
}
