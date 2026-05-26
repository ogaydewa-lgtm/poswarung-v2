/**
 * Broadcast WA — list broadcasts, templates, create simple broadcast.
 * Actual WA sending = worker picks from wa_outbox (out of scope V2 first cut).
 */
import { useEffect, useState } from 'react';
import {
  Megaphone,
  Send,
  Plus,
  Pencil,
  Trash2,
  AlertCircle,
  Save,
  Users as UsersIcon,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel, Textarea } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Loading';
import { Empty } from '../components/ui/Empty';
import { toastError, toastSuccess, confirmAction } from '../lib/toast';
import { formatDateTimeID, cn } from '../lib/utils';

type Broadcast = {
  id: string;
  message_body: string;
  target_type: string;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  status: string;
  created_at: string;
  completed_at: string | null;
};

type Template = {
  id: string;
  name: string;
  message_body: string;
};

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  debt_balance: number;
};

type Tab = 'history' | 'templates' | 'compose';
type TargetType = 'ALL' | 'HAS_DEBT' | 'NO_DEBT';

function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function renderMessage(tpl: string, vars: { name?: string; debt?: number; warung?: string }) {
  return tpl
    .replaceAll('{nama}', vars.name || '')
    .replaceAll('{sisa_utang}', String(vars.debt ?? 0))
    .replaceAll('{nama_warung}', vars.warung || '');
}

export function Broadcast() {
  const { tenantId, user } = useAuth();
  const [tab, setTab] = useState<Tab>('history');
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [tenantBrand, setTenantBrand] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      const [bRes, tRes, cRes, tenRes] = await Promise.all([
        supabase
          .from('broadcasts')
          .select(
            'id, message_body, target_type, total_recipients, sent_count, failed_count, status, created_at, completed_at',
          )
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('broadcast_templates')
          .select('id, name, message_body')
          .order('name', { ascending: true }),
        supabase
          .from('customers')
          .select('id, name, phone, debt_balance')
          .eq('is_active', 1)
          .order('name', { ascending: true })
          .limit(500),
        supabase
          .from('tenants')
          .select('brand_name')
          .eq('id', tenantId)
          .maybeSingle(),
      ]);
      if (bRes.error) throw bRes.error;
      if (tRes.error) throw tRes.error;
      if (cRes.error) throw cRes.error;
      setBroadcasts(bRes.data || []);
      setTemplates(tRes.data || []);
      setCustomers(cRes.data || []);
      setTenantBrand(tenRes.data?.brand_name || 'Warung');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <Megaphone size={22} className="text-brand-600" />
          Broadcast WA
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Kirim pesan ke banyak pelanggan: promo, reminder utang, dll.
        </p>
      </div>

      <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
        Pesan masuk antrian <code>wa_outbox</code>. Worker WA gateway yg ngirim ke nomor
        pelanggan (perlu setup di SaaS Admin / WA Gateway).
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-gray-200">
        {(['history', 'templates', 'compose'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'border-b-2 px-3 py-2 text-sm font-medium transition-colors',
              tab === t
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-gray-500 hover:text-gray-900',
            )}
          >
            {t === 'history' ? 'Riwayat' : t === 'templates' ? 'Template' : 'Buat Broadcast'}
          </button>
        ))}
      </div>

      {tab === 'history' && <HistoryTab broadcasts={broadcasts} />}
      {tab === 'templates' && (
        <TemplatesTab
          templates={templates}
          onChanged={() => {
            void load();
          }}
        />
      )}
      {tab === 'compose' && (
        <ComposeTab
          templates={templates}
          customers={customers}
          tenantBrand={tenantBrand}
          createdByName={user?.email || null}
          onSent={() => {
            setTab('history');
            void load();
          }}
        />
      )}
    </div>
  );
}

function HistoryTab({ broadcasts }: { broadcasts: Broadcast[] }) {
  if (broadcasts.length === 0) {
    return <Empty title="Belum ada broadcast" description="Buat broadcast lewat tab Compose." />;
  }
  return (
    <Card>
      <CardBody className="p-0">
        <div className="divide-y divide-gray-100">
          {broadcasts.map((b) => (
            <div key={b.id} className="px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-gray-900">
                      Target: {b.target_type}
                    </p>
                    <span
                      className={
                        b.status === 'DONE' || b.status === 'COMPLETED'
                          ? 'rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-semibold text-green-700'
                          : b.status === 'FAILED'
                            ? 'rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700'
                            : 'rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700'
                      }
                    >
                      {b.status}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">{b.message_body}</p>
                  <p className="mt-1 text-[11px] text-gray-500">
                    {formatDateTimeID(b.created_at)} · {b.total_recipients} penerima · sent{' '}
                    {b.sent_count}/failed {b.failed_count}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardBody>
    </Card>
  );
}

function TemplatesTab({
  templates,
  onChanged,
}: {
  templates: Template[];
  onChanged: () => void;
}) {
  const { tenantId } = useAuth();
  const [editing, setEditing] = useState<Template | null>(null);
  const [show, setShow] = useState(false);

  const handleDelete = async (id: string) => {
    const ok = await confirmAction('Hapus template?');
    if (!ok) return;
    const { error } = await supabase.from('broadcast_templates').delete().eq('id', id);
    if (error) {
      toastError(error.message);
      return;
    }
    toastSuccess('Template dihapus');
    onChanged();
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button onClick={() => setShow(true)}>
          <Plus size={16} />
          Tambah Template
        </Button>
      </div>

      {templates.length === 0 ? (
        <Empty
          title="Belum ada template"
          description="Bikin template buat pesan yg sering dipake."
        />
      ) : (
        <Card>
          <CardBody className="p-0">
            <div className="divide-y divide-gray-100">
              {templates.map((t) => (
                <div key={t.id} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-gray-900">{t.name}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">
                        {t.message_body}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(t)}>
                        <Pencil size={14} />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(t.id)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {(show || editing) && (
        <TemplateFormModal
          template={editing}
          tenantId={tenantId}
          onClose={() => {
            setShow(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShow(false);
            setEditing(null);
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function TemplateFormModal({
  template,
  tenantId,
  onClose,
  onSaved,
}: {
  template: Template | null;
  tenantId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(template?.name || '');
  const [body, setBody] = useState(template?.message_body || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!name.trim() || !body.trim()) {
      setError('Nama & pesan wajib');
      return;
    }
    if (!tenantId) return;
    setSaving(true);
    if (template) {
      const { error: err } = await supabase
        .from('broadcast_templates')
        .update({ name: name.trim(), message_body: body })
        .eq('id', template.id);
      setSaving(false);
      if (err) {
        setError(err.message);
        return;
      }
    } else {
      const { error: err } = await supabase.from('broadcast_templates').insert({
        id: genId('btpl'),
        tenant_id: tenantId,
        name: name.trim(),
        message_body: body,
      });
      setSaving(false);
      if (err) {
        setError(err.message);
        return;
      }
    }
    toastSuccess('Template tersimpan');
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title={template ? 'Edit Template' : 'Tambah Template'} size="lg">
      <div className="space-y-3 p-4">
        <div>
          <FieldLabel>Nama Template</FieldLabel>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <FieldLabel>Isi Pesan</FieldLabel>
          <Textarea
            rows={6}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Halo {nama}, dari {nama_warung}: ..."
          />
          <p className="mt-1 text-xs text-gray-500">
            Variabel: <code>{'{nama}'}</code>, <code>{'{sisa_utang}'}</code>,{' '}
            <code>{'{nama_warung}'}</code>
          </p>
        </div>
        {error && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div className="flex justify-end gap-2 border-t border-gray-200 pt-3">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            <Save size={14} />
            {saving ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ComposeTab({
  templates,
  customers,
  tenantBrand,
  createdByName,
  onSent,
}: {
  templates: Template[];
  customers: Customer[];
  tenantBrand: string;
  createdByName: string | null;
  onSent: () => void;
}) {
  const { tenantId, user } = useAuth();
  const [message, setMessage] = useState('Halo {nama}, dari {nama_warung}: ada promo nih!');
  const [targetType, setTargetType] = useState<TargetType>('ALL');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = customers.filter((c) => {
    if (!c.phone) return false;
    if (targetType === 'HAS_DEBT') return (c.debt_balance || 0) > 0;
    if (targetType === 'NO_DEBT') return (c.debt_balance || 0) <= 0;
    return true;
  });

  const handleSend = async () => {
    setError(null);
    if (!tenantId) return;
    if (!message.trim()) {
      setError('Pesan wajib');
      return;
    }
    if (filtered.length === 0) {
      setError('Ga ada penerima yg cocok');
      return;
    }
    const ok = await confirmAction(
      `Kirim broadcast ke ${filtered.length} pelanggan?`,
      'Pesan masuk antrian wa_outbox; worker yg ngirim.',
    );
    if (!ok) return;
    setSending(true);
    const broadcastId = genId('bcst');

    try {
      // 1) Insert broadcast row
      const { error: bErr } = await supabase.from('broadcasts').insert({
        id: broadcastId,
        tenant_id: tenantId,
        message_body: message,
        target_type: targetType,
        total_recipients: filtered.length,
        sent_count: 0,
        failed_count: 0,
        status: 'QUEUED',
        created_by_user_id: user?.id || null,
        created_by_name: createdByName,
      });
      if (bErr) throw bErr;

      // 2) Build recipients + outbox rows
      const recipientRows = filtered.map((c) => {
        const personal = renderMessage(message, {
          name: c.name,
          debt: c.debt_balance,
          warung: tenantBrand,
        });
        return {
          id: genId('brec'),
          broadcast_id: broadcastId,
          customer_id: c.id,
          customer_name: c.name,
          to_number: c.phone!,
          message: personal,
          status: 'QUEUED',
        };
      });

      const outboxRows = recipientRows.map((r) => ({
        id: genId('wamo'),
        tenant_id: tenantId,
        to_number: r.to_number,
        message: r.message,
        status: 'QUEUED',
      }));

      // 3) Bulk insert (in chunks of 100 to be safe)
      const chunk = <T,>(arr: T[], n: number) => {
        const out: T[][] = [];
        for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
        return out;
      };
      for (const c of chunk(recipientRows, 100)) {
        const { error: rErr } = await supabase.from('broadcast_recipients').insert(c);
        if (rErr) throw rErr;
      }
      for (const c of chunk(outboxRows, 100)) {
        const { error: oErr } = await supabase.from('wa_outbox').insert(c);
        if (oErr) throw oErr;
      }

      toastSuccess(`Broadcast antri ke ${filtered.length} pelanggan`);
      onSent();
    } catch (e) {
      setError((e as Error).message);
      toastError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-gray-700">Pesan</h2>
        </CardHeader>
        <CardBody className="space-y-3">
          <div>
            <FieldLabel>Isi Pesan</FieldLabel>
            <Textarea
              rows={8}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <p className="mt-1 text-xs text-gray-500">
              Variabel: <code>{'{nama}'}</code>, <code>{'{sisa_utang}'}</code>,{' '}
              <code>{'{nama_warung}'}</code>
            </p>
          </div>

          {templates.length > 0 && (
            <div>
              <FieldLabel>Pakai Template</FieldLabel>
              <div className="flex flex-wrap gap-1.5">
                {templates.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMessage(t.message_body)}
                    className="rounded-md border border-gray-200 bg-white px-2 py-1 text-xs hover:bg-gray-50"
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <UsersIcon size={14} />
            Penerima
          </h2>
        </CardHeader>
        <CardBody className="space-y-3">
          <div>
            <FieldLabel>Target</FieldLabel>
            <select
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm"
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as TargetType)}
            >
              <option value="ALL">Semua pelanggan</option>
              <option value="HAS_DEBT">Yg punya utang</option>
              <option value="NO_DEBT">Yg lunas / no utang</option>
            </select>
          </div>
          <div className="rounded-md bg-gray-50 px-3 py-2 text-sm">
            <p className="text-gray-500">Akan dikirim ke:</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{filtered.length}</p>
            <p className="text-xs text-gray-500">pelanggan dengan no HP terdaftar</p>
          </div>
          <Button className="w-full" onClick={handleSend} disabled={sending}>
            <Send size={14} />
            {sending ? 'Mengantri…' : 'Kirim Broadcast'}
          </Button>
        </CardBody>
      </Card>
    </div>
  );
}
