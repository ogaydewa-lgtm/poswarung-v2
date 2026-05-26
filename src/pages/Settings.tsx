/**
 * Settings — kelola identitas warung + lihat info paket.
 * Owner/superadmin only bisa edit; cashier read-only.
 */
import { useEffect, useState } from 'react';
import { Save, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel, Textarea } from '../components/ui/Input';
import { PageLoader } from '../components/ui/Loading';
import { toastError } from '../lib/toast';
import { formatDateID } from '../lib/utils';

type Tenant = {
  id: string;
  brand_name: string;
  owner_name: string | null;
  phone: string | null;
  address: string | null;
  plan_type: string;
  subscription_status: string;
  subscription_expiry: string | null;
};

type Plan = {
  code: string;
  name: string;
  price_monthly: number;
};

export function Settings() {
  const { tenantId, user, role } = useAuth();
  const canEdit = role === 'owner' || role === 'superadmin';

  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // form
  const [brandName, setBrandName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const tRes = await supabase
          .from('tenants')
          .select('id, brand_name, owner_name, phone, address, plan_type, subscription_status, subscription_expiry')
          .eq('id', tenantId)
          .maybeSingle();
        if (cancelled) return;
        if (tRes.error) throw tRes.error;
        const t = tRes.data;
        if (!t) {
          setError('Warung ga ketemu.');
          return;
        }
        setTenant(t);
        setBrandName(t.brand_name);
        setOwnerName(t.owner_name || '');
        setPhone(t.phone || '');
        setAddress(t.address || '');

        // lookup plan by code
        const pRes = await supabase
          .from('billing_plans')
          .select('code, name, price_monthly')
          .eq('code', t.plan_type)
          .maybeSingle();
        if (!cancelled && pRes.data) setPlan(pRes.data);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  const handleSave = async () => {
    if (!tenantId || !canEdit) return;
    setSaving(true);
    setError(null);
    setSuccess(false);
    const { error: upErr } = await supabase
      .from('tenants')
      .update({
        brand_name: brandName.trim() || 'Warung',
        owner_name: ownerName.trim() || null,
        phone: phone.trim() || null,
        address: address.trim() || null,
      })
      .eq('id', tenantId);
    setSaving(false);
    if (upErr) {
      setError(upErr.message);
      toastError(upErr.message);
      return;
    }
    setSuccess(true);
    setTimeout(() => setSuccess(false), 2500);
  };

  if (loading) return <PageLoader />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Pengaturan</h1>
        <p className="mt-1 text-sm text-gray-500">Atur identitas warung lo & cek status paket.</p>
      </div>

      {/* Info akun */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-gray-700">Info Akun</h2>
        </CardHeader>
        <CardBody className="space-y-1.5 text-sm">
          <Row label="Email" value={user?.email || '-'} />
          <Row label="Role" value={role || '-'} />
          <Row label="Paket" value={plan?.name || tenant?.plan_type || '-'} />
          <Row label="Status" value={tenant?.subscription_status || '-'} />
          <Row
            label="Berakhir"
            value={tenant?.subscription_expiry ? formatDateID(tenant.subscription_expiry) : '-'}
          />
        </CardBody>
      </Card>

      {/* Identitas warung */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-gray-700">Identitas Warung</h2>
        </CardHeader>
        <CardBody>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FieldLabel>Nama Warung</FieldLabel>
              <Input
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                disabled={!canEdit}
                placeholder="Warung Pak Madura"
              />
            </div>
            <div>
              <FieldLabel>Nama Pemilik</FieldLabel>
              <Input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                disabled={!canEdit}
              />
            </div>
            <div>
              <FieldLabel>No. HP / WA</FieldLabel>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={!canEdit}
                placeholder="62812xxxxx"
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Alamat</FieldLabel>
              <Textarea
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                disabled={!canEdit}
                rows={3}
              />
            </div>
          </div>
        </CardBody>
      </Card>

      {!canEdit && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
          Cuma owner yg bisa edit pengaturan warung.
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-md border border-green-200 bg-green-50 p-2 text-sm text-green-700">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          <span>Pengaturan tersimpan.</span>
        </div>
      )}

      {canEdit && (
        <Button onClick={handleSave} disabled={saving}>
          <Save size={16} />
          {saving ? 'Menyimpan…' : 'Simpan Pengaturan'}
        </Button>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-gray-100 py-1.5 last:border-0">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium text-gray-900">{value}</span>
    </div>
  );
}
