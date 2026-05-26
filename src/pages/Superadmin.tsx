/**
 * Superadmin — list semua tenants, platform stats, edit saas_config.
 * Ghost login = TODO (out of scope V2 first cut).
 */
import { useEffect, useState } from 'react';
import { ShieldAlert, Eye, Save, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel, Textarea } from '../components/ui/Input';
import { PageLoader } from '../components/ui/Loading';
import { Empty } from '../components/ui/Empty';
import { toastError, toastSuccess, confirmAction } from '../lib/toast';
import { formatIDR, formatDateID } from '../lib/utils';

type Tenant = {
  id: string;
  brand_name: string;
  owner_name: string | null;
  phone: string | null;
  plan_type: string;
  subscription_status: string;
  subscription_expiry: string | null;
  created_at: string;
};

type TenantStat = Tenant & {
  tx_count: number;
  total_revenue: number;
};

type ConfigRow = {
  key: string;
  value: string;
  description: string | null;
};

export function Superadmin() {
  const [tenants, setTenants] = useState<TenantStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [platformStats, setPlatformStats] = useState<{
    totalTenants: number;
    activeTenants: number;
    totalRevenue: number;
  }>({ totalTenants: 0, activeTenants: 0, totalRevenue: 0 });

  const [configRows, setConfigRows] = useState<ConfigRow[]>([]);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [tRes, txRes, cfgRes] = await Promise.all([
          supabase
            .from('tenants')
            .select(
              'id, brand_name, owner_name, phone, plan_type, subscription_status, subscription_expiry, created_at',
            )
            .order('created_at', { ascending: false })
            .limit(200),
          supabase
            .from('transactions')
            .select('tenant_id, total, is_void'),
          supabase
            .from('saas_config')
            .select('key, value, description')
            .order('key', { ascending: true }),
        ]);
        if (cancelled) return;
        if (tRes.error) throw tRes.error;
        if (txRes.error) throw txRes.error;
        if (cfgRes.error) throw cfgRes.error;

        // Aggregate tx stats per tenant
        const statsMap = new Map<string, { count: number; revenue: number }>();
        for (const t of txRes.data || []) {
          if (t.is_void) continue;
          if (!t.tenant_id) continue;
          const s = statsMap.get(t.tenant_id) || { count: 0, revenue: 0 };
          s.count += 1;
          s.revenue += t.total || 0;
          statsMap.set(t.tenant_id, s);
        }

        const list: TenantStat[] = (tRes.data || []).map((t) => {
          const s = statsMap.get(t.id) || { count: 0, revenue: 0 };
          return { ...t, tx_count: s.count, total_revenue: s.revenue };
        });
        setTenants(list);
        setConfigRows(cfgRes.data || []);

        // Platform stats
        const total = list.length;
        const active = list.filter((t) => t.subscription_status === 'ACTIVE').length;
        const totalRev = list.reduce((acc, t) => acc + t.total_revenue, 0);
        setPlatformStats({ totalTenants: total, activeTenants: active, totalRevenue: totalRev });
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveConfig = async (row: ConfigRow) => {
    const { error: err } = await supabase
      .from('saas_config')
      .update({ value: row.value })
      .eq('key', row.key);
    if (err) {
      toastError(err.message);
      return;
    }
    toastSuccess('Config tersimpan');
  };

  const handleAddConfig = async () => {
    if (!newKey.trim()) {
      toastError('Key wajib');
      return;
    }
    const { error: err } = await supabase
      .from('saas_config')
      .insert({ key: newKey.trim(), value: newValue });
    if (err) {
      toastError(err.message);
      return;
    }
    setConfigRows((rows) => [
      ...rows,
      { key: newKey.trim(), value: newValue, description: null },
    ]);
    setNewKey('');
    setNewValue('');
    toastSuccess('Config ditambahkan');
  };

  const handleDeleteConfig = async (key: string) => {
    const ok = await confirmAction(`Hapus config "${key}"?`);
    if (!ok) return;
    const { error: err } = await supabase.from('saas_config').delete().eq('key', key);
    if (err) {
      toastError(err.message);
      return;
    }
    setConfigRows((rows) => rows.filter((r) => r.key !== key));
    toastSuccess('Config dihapus');
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <ShieldAlert size={22} className="text-amber-500" />
          SaaS Admin
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Kelola semua warung, lihat stats platform-wide, edit config global.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <StatBox label="Total Warung" value={String(platformStats.totalTenants)} />
        <StatBox
          label="Aktif"
          value={String(platformStats.activeTenants)}
          accent="text-green-600"
        />
        <StatBox label="Revenue (platform)" value={formatIDR(platformStats.totalRevenue)} />
      </div>

      {/* Tenants table */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-gray-700">Semua Warung</h2>
        </CardHeader>
        <CardBody className="overflow-x-auto p-0">
          {tenants.length === 0 ? (
            <Empty title="Belum ada warung" />
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Warung</th>
                  <th className="px-3 py-2 text-left font-medium">Owner</th>
                  <th className="px-3 py-2 text-center font-medium">Plan</th>
                  <th className="px-3 py-2 text-center font-medium">Status</th>
                  <th className="px-3 py-2 text-left font-medium">Berakhir</th>
                  <th className="px-3 py-2 text-right font-medium">Revenue</th>
                  <th className="px-3 py-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {tenants.map((t) => (
                  <tr key={t.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2">
                      <p className="font-medium text-gray-900">{t.brand_name}</p>
                      <p className="text-[11px] text-gray-500">
                        Sejak {formatDateID(t.created_at)}
                      </p>
                    </td>
                    <td className="px-3 py-2">
                      <p className="font-medium">{t.owner_name || '-'}</p>
                      <p className="text-[11px] text-gray-500">{t.phone || '-'}</p>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span className="rounded border border-gray-200 px-2 py-0.5 text-[10px] font-semibold">
                        {t.plan_type}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span
                        className={
                          t.subscription_status === 'ACTIVE'
                            ? 'rounded bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-green-700'
                            : t.subscription_status === 'EXPIRED'
                              ? 'rounded bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700'
                              : 'rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700'
                        }
                      >
                        {t.subscription_status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-gray-500">
                      {t.subscription_expiry ? formatDateID(t.subscription_expiry) : '-'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <p className="font-semibold">{formatIDR(t.total_revenue)}</p>
                      <p className="text-[11px] text-gray-500">{t.tx_count} tx</p>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Ghost login (TODO)"
                        onClick={() =>
                          alert(
                            'Ghost login belum diimplement di V2 — perlu service_role API atau RPC khusus.',
                          )
                        }
                      >
                        <Eye size={14} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardBody>
      </Card>

      {/* SaaS Config Editor */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-gray-700">SaaS Config</h2>
        </CardHeader>
        <CardBody className="space-y-3">
          {configRows.map((row, idx) => (
            <div key={row.key} className="grid gap-2 sm:grid-cols-[200px_1fr_auto] sm:items-end">
              <div>
                <FieldLabel>Key</FieldLabel>
                <Input value={row.key} disabled />
              </div>
              <div>
                <FieldLabel>Value</FieldLabel>
                <Textarea
                  rows={1}
                  value={row.value}
                  onChange={(e) => {
                    const v = e.target.value;
                    setConfigRows((rows) => {
                      const copy = [...rows];
                      copy[idx] = { ...copy[idx], value: v };
                      return copy;
                    });
                  }}
                />
              </div>
              <div className="flex gap-1">
                <Button size="sm" onClick={() => handleSaveConfig(row)}>
                  <Save size={14} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDeleteConfig(row.key)}
                  title="Hapus"
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </div>
          ))}

          <div className="mt-2 border-t border-gray-200 pt-3">
            <FieldLabel>Tambah config baru</FieldLabel>
            <div className="grid gap-2 sm:grid-cols-[200px_1fr_auto]">
              <Input
                placeholder="key (e.g. mykey)"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
              />
              <Input
                placeholder="value"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
              />
              <Button size="sm" onClick={handleAddConfig}>
                <Plus size={14} />
                Tambah
              </Button>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function StatBox({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold text-gray-900 ${accent || ''}`}>{value}</p>
    </div>
  );
}
