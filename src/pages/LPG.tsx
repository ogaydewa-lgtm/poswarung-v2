/**
 * LPG page — manage lpg_inventory + record restock (REFILL_IN movement).
 *
 * Tabs: Inventory | Riwayat.
 * RLS auto-filter by tenant_id; INSERT explicit tenant_id.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  Flame,
  Plus,
  History,
  Loader2,
  AlertCircle,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, formatDateTimeID } from '../lib/utils';
import { toastError, toastSuccess } from '../lib/toast';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Empty } from '../components/ui/Empty';
import { PageLoader } from '../components/ui/Loading';

type Lpg = {
  id: string;
  size: string;
  full_qty: number;
  empty_qty: number;
  cost_per_refill: number;
  sell_per_refill: number;
  deposit_amount: number;
  is_active: number;
};

type Mv = {
  id: string;
  lpg_id: string;
  movement_type: string;
  full_change: number;
  empty_change: number;
  full_after: number;
  empty_after: number;
  amount: number | null;
  note: string | null;
  created_at: string;
  lpg?: { size: string } | null;
};

const TYPE_LABEL: Record<string, string> = {
  REFILL_IN: 'Refill dari agen',
  SALE_REFILL: 'Jual isi',
  SALE_DEPOSIT: 'Jual + tabung',
  EMPTY_RETURN: 'Terima kosong',
  ADJUST: 'Adjustment',
};

type Tab = 'inv' | 'history';

export function LPG() {
  const { tenantId, user } = useAuth();
  const [tab, setTab] = useState<Tab>('inv');
  const [items, setItems] = useState<Lpg[]>([]);
  const [movements, setMovements] = useState<Mv[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Lpg | null>(null);
  const [restock, setRestock] = useState<Lpg | null>(null);
  const [moveFilter, setMoveFilter] = useState<string>('ALL');

  const fetchData = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setErr(null);
    try {
      const [invRes, mvRes] = await Promise.all([
        supabase
          .from('lpg_inventory')
          .select(
            'id, size, full_qty, empty_qty, cost_per_refill, sell_per_refill, deposit_amount, is_active',
          )
          .eq('is_active', 1)
          .order('size'),
        supabase
          .from('lpg_movements')
          .select(
            'id, lpg_id, movement_type, full_change, empty_change, full_after, empty_after, amount, note, created_at, lpg:lpg_inventory(size)',
          )
          .order('created_at', { ascending: false })
          .limit(50),
      ]);
      if (invRes.error) throw invRes.error;
      if (mvRes.error) throw mvRes.error;
      setItems((invRes.data || []) as Lpg[]);
      setMovements((mvRes.data || []) as unknown as Mv[]);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredMv =
    moveFilter === 'ALL' ? movements : movements.filter((m) => m.movement_type === moveFilter);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gas LPG</h1>
          <p className="text-sm text-gray-500">Stok isi/kosong + deposit tabung.</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus size={14} />
          Tambah Ukuran
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {[
          ['inv', 'Inventory'],
          ['history', 'Riwayat'],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k as Tab)}
            className={
              tab === k
                ? 'border-b-2 border-brand-600 px-3 py-2 text-sm font-medium text-brand-700'
                : 'border-b-2 border-transparent px-3 py-2 text-sm text-gray-600 hover:text-gray-900'
            }
          >
            {label}
          </button>
        ))}
      </div>

      {err && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>}

      {loading ? (
        <PageLoader />
      ) : tab === 'inv' ? (
        items.length === 0 ? (
          <Empty
            icon={<Flame size={28} />}
            title="Belum ada inventory LPG"
            description="Tambahkan ukuran 3kg / 12kg untuk mulai tracking."
            action={
              <Button onClick={() => setShowCreate(true)}>
                <Plus size={14} />
                Tambah Ukuran
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((i) => (
              <Card key={i.id}>
                <CardBody>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-amber-100 text-amber-700">
                        <Flame size={16} />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">LPG {i.size}</p>
                        <p className="text-xs text-gray-500">
                          Jual {formatIDR(i.sell_per_refill)} / Deposit {formatIDR(i.deposit_amount)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setEditing(i)}
                      className="text-xs text-gray-500 hover:text-gray-900"
                    >
                      Edit
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-md border border-emerald-200 bg-emerald-50 py-2">
                      <p className="text-[11px] uppercase text-gray-500">Isi</p>
                      <p className="text-xl font-bold text-emerald-700">{i.full_qty}</p>
                    </div>
                    <div className="rounded-md border border-gray-200 bg-gray-50 py-2">
                      <p className="text-[11px] uppercase text-gray-500">Kosong</p>
                      <p className="text-xl font-bold text-gray-900">{i.empty_qty}</p>
                    </div>
                  </div>
                  <div className="mt-3">
                    <Button variant="outline" size="sm" onClick={() => setRestock(i)}>
                      <Plus size={13} />
                      Restock dari agen
                    </Button>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        )
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-base font-semibold text-gray-900">
                <History size={16} />
                Riwayat Mutasi
              </h2>
              <Select
                value={moveFilter}
                onChange={(e) => setMoveFilter(e.target.value)}
                className="w-44"
              >
                <option value="ALL">Semua</option>
                <option value="REFILL_IN">Refill dari agen</option>
                <option value="SALE_REFILL">Jual isi</option>
                <option value="SALE_DEPOSIT">Jual + tabung</option>
                <option value="EMPTY_RETURN">Terima kosong</option>
              </Select>
            </div>
          </CardHeader>
          <CardBody className="p-0">
            {filteredMv.length === 0 ? (
              <div className="p-4">
                <Empty title="Belum ada mutasi" />
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {filteredMv.map((m) => (
                  <div key={m.id} className="flex items-center justify-between px-4 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-gray-900">LPG {m.lpg?.size || '-'}</p>
                      <p className="text-xs text-gray-500">
                        {TYPE_LABEL[m.movement_type] || m.movement_type} ·{' '}
                        {formatDateTimeID(m.created_at)}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p
                        className={
                          m.full_change > 0
                            ? 'flex items-center justify-end gap-1 font-bold text-emerald-600'
                            : m.full_change < 0
                              ? 'flex items-center justify-end gap-1 font-bold text-red-600'
                              : 'flex items-center justify-end gap-1 font-bold text-gray-500'
                        }
                      >
                        {m.full_change > 0 ? (
                          <ArrowUp size={12} />
                        ) : m.full_change < 0 ? (
                          <ArrowDown size={12} />
                        ) : null}
                        Isi {m.full_change >= 0 ? '+' : ''}
                        {m.full_change}
                      </p>
                      <p className="text-gray-500">
                        → Isi {m.full_after}, Kosong {m.empty_after}
                      </p>
                      {m.amount != null && <p className="font-medium">{formatIDR(m.amount)}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {(showCreate || editing) && (
        <LpgFormModal
          item={editing}
          tenantId={tenantId}
          onClose={() => {
            setShowCreate(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowCreate(false);
            setEditing(null);
            fetchData();
          }}
        />
      )}

      {restock && (
        <RestockModal
          item={restock}
          tenantId={tenantId}
          userId={user?.id || null}
          onClose={() => setRestock(null)}
          onSaved={() => {
            setRestock(null);
            fetchData();
          }}
        />
      )}
    </div>
  );
}

function LpgFormModal({
  item,
  tenantId,
  onClose,
  onSaved,
}: {
  item: Lpg | null;
  tenantId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [size, setSize] = useState(item?.size || '');
  const [full, setFull] = useState(String(item?.full_qty ?? ''));
  const [empty, setEmpty] = useState(String(item?.empty_qty ?? ''));
  const [cost, setCost] = useState(String(item?.cost_per_refill || ''));
  const [sell, setSell] = useState(String(item?.sell_per_refill || ''));
  const [deposit, setDeposit] = useState(String(item?.deposit_amount || ''));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErr(null);
    if (!size.trim()) return setErr('Ukuran wajib');
    if (!tenantId) return setErr('Tenant tidak ditemukan');
    setSaving(true);
    try {
      const payload = {
        size: size.trim(),
        full_qty: Number(full) || 0,
        empty_qty: Number(empty) || 0,
        cost_per_refill: Number(cost) || 0,
        sell_per_refill: Number(sell) || 0,
        deposit_amount: Number(deposit) || 0,
      };
      if (item) {
        const { error } = await supabase
          .from('lpg_inventory')
          .update({ ...payload, updated_at: new Date().toISOString() })
          .eq('id', item.id);
        if (error) throw error;
      } else {
        const id = 'lpg_' + crypto.randomUUID();
        const { error } = await supabase
          .from('lpg_inventory')
          .insert({ id, tenant_id: tenantId, ...payload });
        if (error) throw error;
      }
      toastSuccess(item ? 'LPG diupdate' : 'LPG ditambah');
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
      toastError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={item ? 'Edit LPG' : 'Tambah Ukuran LPG'}>
      <div className="space-y-3 p-4">
        <div>
          <FieldLabel>Ukuran</FieldLabel>
          <Input
            value={size}
            onChange={(e) => setSize(e.target.value)}
            placeholder="3kg / 5.5kg / 12kg"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel>Stok Isi</FieldLabel>
            <Input
              inputMode="numeric"
              value={full}
              onChange={(e) => setFull(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <div>
            <FieldLabel>Stok Kosong</FieldLabel>
            <Input
              inputMode="numeric"
              value={empty}
              onChange={(e) => setEmpty(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <div>
            <FieldLabel>Modal Refill (Rp)</FieldLabel>
            <Input
              inputMode="numeric"
              value={cost}
              onChange={(e) => setCost(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <div>
            <FieldLabel>Jual Refill (Rp)</FieldLabel>
            <Input
              inputMode="numeric"
              value={sell}
              onChange={(e) => setSell(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <div className="col-span-2">
            <FieldLabel>Deposit Tabung Baru (Rp)</FieldLabel>
            <Input
              inputMode="numeric"
              value={deposit}
              onChange={(e) => setDeposit(e.target.value.replace(/\D/g, ''))}
            />
          </div>
        </div>
        {err && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{err}</span>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving && <Loader2 size={14} className="animate-spin" />}
            Simpan
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function RestockModal({
  item,
  tenantId,
  userId,
  onClose,
  onSaved,
}: {
  item: Lpg;
  tenantId: string | null;
  userId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [qty, setQty] = useState('1');
  const [cost, setCost] = useState(String(item.cost_per_refill || ''));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const q = Number(qty) || 0;
  const c = Number(cost) || 0;
  const total = q * c;

  const handleSubmit = async () => {
    setErr(null);
    if (q <= 0) return setErr('Jumlah harus > 0');
    if (!tenantId) return setErr('Tenant tidak ditemukan');
    setSaving(true);
    try {
      // re-read current qty
      const { data: now, error: e0 } = await supabase
        .from('lpg_inventory')
        .select('full_qty, empty_qty')
        .eq('id', item.id)
        .single();
      if (e0) throw e0;
      // REFILL_IN: full +q, empty -q (tuker tabung kosong ke agen)
      const curFull = now?.full_qty ?? item.full_qty;
      const curEmpty = now?.empty_qty ?? item.empty_qty;
      if (curEmpty < q) throw new Error(`Tabung kosong kurang (sisa ${curEmpty})`);
      const fullAfter = curFull + q;
      const emptyAfter = curEmpty - q;

      // 1) update inventory
      const { error: e1 } = await supabase
        .from('lpg_inventory')
        .update({
          full_qty: fullAfter,
          empty_qty: emptyAfter,
          updated_at: new Date().toISOString(),
        })
        .eq('id', item.id);
      if (e1) throw e1;

      // 2) insert movement
      const { error: e2 } = await supabase.from('lpg_movements').insert({
        id: 'lm_' + crypto.randomUUID(),
        tenant_id: tenantId,
        lpg_id: item.id,
        movement_type: 'REFILL_IN',
        full_change: q,
        empty_change: -q,
        full_after: fullAfter,
        empty_after: emptyAfter,
        amount: total > 0 ? total : null,
        reference_type: 'manual',
        note: note || null,
        user_id: userId,
      });
      if (e2) throw e2;

      toastSuccess(`Restock ${q} tabung tercatat`);
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
      toastError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`Restock LPG ${item.size}`}>
      <div className="space-y-3 p-4">
        <p className="text-xs text-gray-500">
          Isi {item.full_qty} · Kosong {item.empty_qty} (tuker kosong ke agen)
        </p>
        <div>
          <FieldLabel>Jumlah Tabung</FieldLabel>
          <Input
            inputMode="numeric"
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <div>
          <FieldLabel>Modal per Tabung (Rp)</FieldLabel>
          <Input
            inputMode="numeric"
            value={cost}
            onChange={(e) => setCost(e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <div className="rounded-md border border-brand-200 bg-brand-50 px-3 py-2 text-sm">
          <span className="text-gray-500">Total: </span>
          <span className="font-bold text-brand-700">{formatIDR(total)}</span>
        </div>
        <div>
          <FieldLabel>Catatan</FieldLabel>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" />
        </div>
        {err && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{err}</span>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving && <Loader2 size={14} className="animate-spin" />}
            <Plus size={14} />
            Catat Restock
          </Button>
        </div>
      </div>
    </Modal>
  );
}
