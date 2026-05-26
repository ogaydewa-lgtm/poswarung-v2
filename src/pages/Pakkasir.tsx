/**
 * Pakkasir — config webhook URL (superadmin only).
 */
import { useEffect, useState } from 'react';
import { CreditCard, Save, Zap, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel } from '../components/ui/Input';
import { PageLoader } from '../components/ui/Loading';
import { toastError, toastSuccess } from '../lib/toast';
import { cn } from '../lib/utils';

const CFG_KEY = 'pakkasir.webhook_url';

export function Pakkasir() {
  const [url, setUrl] = useState('');
  const [original, setOriginal] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    msg: string;
  } | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('saas_config')
        .select('value')
        .eq('key', CFG_KEY)
        .maybeSingle();
      if (error) {
        toastError(error.message);
      } else if (data) {
        setUrl(data.value || '');
        setOriginal(data.value || '');
      }
      setLoading(false);
    })();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase
      .from('saas_config')
      .upsert(
        { key: CFG_KEY, value: url, description: 'Pak Kasir QRIS webhook URL' },
        { onConflict: 'key' },
      );
    setSaving(false);
    if (error) {
      toastError(error.message);
      return;
    }
    setOriginal(url);
    toastSuccess('Webhook URL tersimpan');
  };

  const handleTest = async () => {
    setTestResult(null);
    if (!url.trim()) {
      setTestResult({ ok: false, msg: 'URL kosong' });
      return;
    }
    setTesting(true);
    try {
      const res = await fetch(url, { method: 'GET' });
      setTestResult({
        ok: res.ok,
        msg: `HTTP ${res.status} ${res.statusText || ''}`,
      });
    } catch (e) {
      setTestResult({ ok: false, msg: (e as Error).message });
    } finally {
      setTesting(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <CreditCard size={22} className="text-brand-600" />
          Pak Kasir (QRIS)
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Konfigurasi webhook URL Pak Kasir untuk pembayaran QRIS billing SaaS.
        </p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-gray-700">Konfigurasi Webhook</h2>
        </CardHeader>
        <CardBody className="space-y-3">
          <div>
            <FieldLabel>Webhook URL</FieldLabel>
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://api.pakkasir.com/webhook"
            />
            <p className="mt-1 text-xs text-gray-500">
              URL yg dipanggil saat pembayaran QRIS sukses.
            </p>
          </div>

          {original && (
            <div className="rounded-md border border-gray-200 bg-gray-50 p-2 text-xs">
              <p className="text-gray-500">Current URL (saved):</p>
              <p className="mt-0.5 break-all font-mono text-gray-900">{original}</p>
            </div>
          )}

          {testResult && (
            <div
              className={cn(
                'flex items-start gap-2 rounded-md border p-2 text-sm',
                testResult.ok
                  ? 'border-green-200 bg-green-50 text-green-700'
                  : 'border-red-200 bg-red-50 text-red-700',
              )}
            >
              {!testResult.ok && <AlertCircle size={14} className="mt-0.5 shrink-0" />}
              <span>Test result: {testResult.msg}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button onClick={handleSave} disabled={saving}>
              <Save size={14} />
              {saving ? 'Menyimpan…' : 'Simpan'}
            </Button>
            <Button variant="outline" onClick={handleTest} disabled={testing || !url.trim()}>
              <Zap size={14} />
              {testing ? 'Testing…' : 'Test Webhook (GET)'}
            </Button>
          </div>
        </CardBody>
      </Card>

      <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-700">
        <p className="font-semibold">Note</p>
        <p className="mt-0.5">
          Konfigurasi penuh Pak Kasir (API key, slug, secret) ada di table{' '}
          <code>saas_config</code> dengan key lain (<code>pakkasir_api_key</code>,{' '}
          <code>pakkasir_slug</code>, dll). Edit via halaman SaaS Admin atau SQL langsung.
        </p>
      </div>
    </div>
  );
}
