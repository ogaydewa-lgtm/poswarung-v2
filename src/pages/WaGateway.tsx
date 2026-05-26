/**
 * WaGateway — connection status + outbox + test send.
 * Status & gateway URL stored di saas_config; messages di wa_outbox.
 */
import { useEffect, useState } from 'react';
import { MessageCircle, Save, Send, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel, Textarea } from '../components/ui/Input';
import { PageLoader } from '../components/ui/Loading';
import { Empty } from '../components/ui/Empty';
import { toastError, toastSuccess } from '../lib/toast';
import { formatDateTimeID, cn } from '../lib/utils';

type Outbox = {
  id: string;
  to_number: string;
  message: string;
  status: string;
  error: string | null;
  sent_at: string | null;
  created_at: string;
};

function genId(): string {
  return `wamo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function WaGateway() {
  const { tenantId, role } = useAuth();
  const isSuperadmin = role === 'superadmin';

  const [outbox, setOutbox] = useState<Outbox[]>([]);
  const [waUrl, setWaUrl] = useState('');
  const [waToken, setWaToken] = useState('');
  const [loading, setLoading] = useState(true);

  const [testTo, setTestTo] = useState('');
  const [testMsg, setTestMsg] = useState('Test pesan dari POS Warung Madura.');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const [savingCfg, setSavingCfg] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [oRes, cRes] = await Promise.all([
        supabase
          .from('wa_outbox')
          .select('id, to_number, message, status, error, sent_at, created_at')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('saas_config')
          .select('key, value')
          .in('key', ['wa_gateway_url', 'wa_gateway_token']),
      ]);
      if (oRes.error) throw oRes.error;
      if (cRes.error) throw cRes.error;
      setOutbox(oRes.data || []);
      for (const c of cRes.data || []) {
        if (c.key === 'wa_gateway_url') setWaUrl(c.value || '');
        if (c.key === 'wa_gateway_token') setWaToken(c.value || '');
      }
    } catch (e) {
      toastError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSaveConfig = async () => {
    if (!isSuperadmin) {
      toastError('Cuma superadmin yg bisa edit config WA gateway');
      return;
    }
    setSavingCfg(true);
    try {
      const { error: e1 } = await supabase
        .from('saas_config')
        .upsert({ key: 'wa_gateway_url', value: waUrl }, { onConflict: 'key' });
      if (e1) throw e1;
      const { error: e2 } = await supabase
        .from('saas_config')
        .upsert({ key: 'wa_gateway_token', value: waToken }, { onConflict: 'key' });
      if (e2) throw e2;
      toastSuccess('Konfigurasi tersimpan');
    } catch (e) {
      toastError((e as Error).message);
    } finally {
      setSavingCfg(false);
    }
  };

  const handleTest = async () => {
    setTestResult(null);
    if (!tenantId) return;
    if (!testTo.trim()) {
      setTestResult('No HP wajib');
      return;
    }
    setTesting(true);
    const { error } = await supabase.from('wa_outbox').insert({
      id: genId(),
      tenant_id: tenantId,
      to_number: testTo.trim(),
      message: testMsg,
      status: 'QUEUED',
    });
    setTesting(false);
    if (error) {
      setTestResult(`Error: ${error.message}`);
      toastError(error.message);
      return;
    }
    setTestResult('Pesan masuk antrian wa_outbox. Worker bakal ngirim.');
    toastSuccess('Test pesan diantri');
    void load();
  };

  if (loading) return <PageLoader />;

  const configured = !!(waUrl && waToken);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <MessageCircle size={22} className="text-green-600" />
          WA Gateway
        </h1>
        <p className="mt-1 text-sm text-gray-500">Status koneksi & outbox WhatsApp.</p>
      </div>

      {/* Status */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-700">Status Gateway</h2>
            <span
              className={cn(
                'rounded px-2 py-0.5 text-[10px] font-semibold uppercase',
                configured
                  ? 'bg-green-100 text-green-700'
                  : 'bg-amber-100 text-amber-700',
              )}
            >
              {configured ? 'Configured' : 'Belum lengkap'}
            </span>
          </div>
        </CardHeader>
        <CardBody className="space-y-3">
          <div>
            <FieldLabel>Gateway URL</FieldLabel>
            <Input
              value={waUrl}
              onChange={(e) => setWaUrl(e.target.value)}
              disabled={!isSuperadmin}
              placeholder="https://..."
            />
          </div>
          <div>
            <FieldLabel>Gateway Token</FieldLabel>
            <Input
              type="password"
              value={waToken}
              onChange={(e) => setWaToken(e.target.value)}
              disabled={!isSuperadmin}
            />
          </div>
          {isSuperadmin ? (
            <Button onClick={handleSaveConfig} disabled={savingCfg}>
              <Save size={14} />
              {savingCfg ? 'Menyimpan…' : 'Simpan Config'}
            </Button>
          ) : (
            <p className="text-xs text-gray-500">Cuma superadmin yg bisa edit konfigurasi.</p>
          )}
        </CardBody>
      </Card>

      {/* Test send */}
      <Card>
        <CardHeader>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <Send size={14} />
            Test Kirim
          </h2>
        </CardHeader>
        <CardBody className="space-y-3">
          <div>
            <FieldLabel>Nomor Tujuan (62812xxxx)</FieldLabel>
            <Input value={testTo} onChange={(e) => setTestTo(e.target.value)} />
          </div>
          <div>
            <FieldLabel>Pesan</FieldLabel>
            <Textarea
              rows={3}
              value={testMsg}
              onChange={(e) => setTestMsg(e.target.value)}
            />
          </div>
          {testResult && (
            <div
              className={cn(
                'rounded-md border p-2 text-sm',
                testResult.startsWith('Error')
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-green-200 bg-green-50 text-green-700',
              )}
            >
              {testResult}
            </div>
          )}
          <Button onClick={handleTest} disabled={testing}>
            <Send size={14} />
            {testing ? 'Mengantri…' : 'Antri Test Pesan'}
          </Button>
        </CardBody>
      </Card>

      {/* Outbox */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-gray-700">Outbox (terbaru 50)</h2>
        </CardHeader>
        <CardBody className="p-0">
          {outbox.length === 0 ? (
            <Empty title="Outbox kosong" description="Belum ada pesan dikirim." />
          ) : (
            <div className="divide-y divide-gray-100">
              {outbox.map((m) => (
                <div key={m.id} className="px-4 py-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-gray-900">{m.to_number}</p>
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase',
                        m.status === 'SENT'
                          ? 'bg-green-100 text-green-700'
                          : m.status === 'FAILED'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-700',
                      )}
                    >
                      {m.status}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-gray-600">{m.message}</p>
                  <p className="mt-1 text-[11px] text-gray-500">
                    {formatDateTimeID(m.created_at)}
                    {m.sent_at && ` · Sent ${formatDateTimeID(m.sent_at)}`}
                  </p>
                  {m.error && (
                    <p className="mt-1 flex items-start gap-1 text-[11px] text-red-600">
                      <AlertCircle size={12} className="mt-0.5 shrink-0" />
                      {m.error}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
