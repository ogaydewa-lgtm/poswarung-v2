/**
 * Expenses page — pengeluaran operasional warung.
 *
 * Filter: rentang tanggal + kategori.
 * Schema: expenses(id, tenant_id, user_id, category, description, amount, payment_method, created_at, shift_id)
 *   — tidak ada kolom expense_date/notes, jadi pakai created_at untuk tanggal.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Wallet, Plus, Trash2, Loader2, AlertCircle, Pencil } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, formatDateTimeID, todayISO } from '../lib/utils';
import { toastError, toastSuccess, confirmAction } from '../lib/toast';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Empty } from '../components/ui/Empty';
import { PageLoader } from '../components/ui/Loading';

type Expense = {
  id: string;
  category: string;
  description: string;
  amount: number;
  payment_method: string;
  created_at: string;
};

const CATEGORIES = [
  'OPERASIONAL',
  'BELANJA STOK',
  'LISTRIK',
  'AIR',
  'TRANSPORT',
  'GAJI',
  'LAIN-LAIN',
];

const PAYMENT_METHODS = ['CASH', 'TRANSFER', 'QRIS'];

function firstDayOfMonth(): string {
  const t = new Date(todayISO() + 'T00:00:00');
  return new Date(t.getFullYear(), t.getMonth(), 1).toISOString().slice(0, 10);
}

export function Expenses() {
  const { tenantId, user } = useAuth();
  const [from, setFrom] = useState(firstDayOfMonth());
  const [to, setTo] = useState(todayISO());
  const [category, setCategory] = useState('ALL');
  const [rows, setRows] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);

  const fetchData = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setErr(null);
    try {
      const startISO = `${from}T00:00:00+07:00`;
      const endISO = `${to}T23:59:59+07:00`;
      let q = supabase
        .from('expenses')
        .select('id, category, description, amount, payment_method, created_at')
        .gte('created_at', startISO)
        .lte('created_at', endISO)
        .order('created_at', { ascending: false });
      if (category !== 'ALL') q = q.eq('category', category);
      const { data, error } = await q;
      if (error) throw error;
      setRows((data || []) as Expense[]);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tenantId, from, to, category]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const summary = useMemo(() => {
    const total = rows.reduce((a, e) => a + (e.amount || 0), 0);
    const byCategory = new Map<string, number>();
    for (const e of rows) {
      byCategory.set(e.category, (byCategory.get(e.category) || 0) + e.amount);
    }
    return { total, byCategory: Array.from(byCategory.entries()) };
  }, [rows]);

  const handleDelete = async (e: Expense) => {
    const ok = await confirmAction('Hapus pengeluaran?', `${e.description} · ${formatIDR(e.amount)}`);
    if (!ok) return;
    try {
      const { error } = await supabase.from('expenses').delete().eq('id', e.id);
      if (error) throw error;
      toastSuccess('Pengeluaran dihapus');
      fetchData();
    } catch (err2) {
      toastError((err2 as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pengeluaran</h1>
          <p className="text-sm text-gray-500">Catat biaya operasional warung.</p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus size={14} />
          Tambah Pengeluaran
        </Button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <FieldLabel>Dari</FieldLabel>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm"
          />
        </div>
        <div>
          <FieldLabel>Sampai</FieldLabel>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm"
          />
        </div>
        <div>
          <FieldLabel>Kategori</FieldLabel>
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="ALL">Semua</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {err && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>}

      {/* Summary */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
          <div className="text-xs text-gray-500">Total Pengeluaran</div>
          <div className="mt-1 text-2xl font-bold text-red-600">{formatIDR(summary.total)}</div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
          <div className="text-xs text-gray-500">Jumlah Entri</div>
          <div className="mt-1 text-2xl font-bold text-gray-900">{rows.length}</div>
        </div>
      </div>

      {/* Per-category breakdown */}
      {summary.byCategory.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-gray-900">Per Kategori</h2>
          </CardHeader>
          <CardBody className="p-0">
            <div className="divide-y divide-gray-100">
              {summary.byCategory
                .sort((a, b) => b[1] - a[1])
                .map(([cat, amt]) => (
                  <div key={cat} className="flex items-center justify-between px-4 py-2">
                    <span className="text-sm text-gray-700">{cat}</span>
                    <span className="text-sm font-semibold">{formatIDR(amt)}</span>
                  </div>
                ))}
            </div>
          </CardBody>
        </Card>
      )}

      {/* List */}
      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-gray-900">
            Daftar Pengeluaran ({from} → {to})
          </h2>
        </CardHeader>
        <CardBody className="p-0">
          {loading ? (
            <PageLoader />
          ) : rows.length === 0 ? (
            <div className="p-6">
              <Empty
                icon={<Wallet size={28} />}
                title="Belum ada pengeluaran"
                description="Catat biaya kecil seperti gas/listrik/belanja stok biar profit akurat."
              />
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {rows.map((e) => (
                <div key={e.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-gray-900">{e.description}</p>
                    <p className="text-xs text-gray-500">{formatDateTimeID(e.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-gray-300 px-1.5 py-0.5 text-[10px] font-medium text-gray-700">
                      {e.category}
                    </span>
                    <span className="rounded border border-gray-300 px-1.5 py-0.5 text-[10px] font-medium text-gray-700">
                      {e.payment_method}
                    </span>
                    <span className="font-bold text-red-600">{formatIDR(e.amount)}</span>
                    <button
                      onClick={() => setEditing(e)}
                      className="rounded p-1 text-gray-500 hover:bg-gray-100"
                      title="Edit"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(e)}
                      className="rounded p-1 text-red-600 hover:bg-red-50"
                      title="Hapus"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {(showForm || editing) && (
        <ExpenseFormModal
          expense={editing}
          tenantId={tenantId}
          userId={user?.id || null}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowForm(false);
            setEditing(null);
            fetchData();
          }}
        />
      )}
    </div>
  );
}

function ExpenseFormModal({
  expense,
  tenantId,
  userId,
  onClose,
  onSaved,
}: {
  expense: Expense | null;
  tenantId: string | null;
  userId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [category, setCategory] = useState(expense?.category || 'OPERASIONAL');
  const [description, setDescription] = useState(expense?.description || '');
  const [amount, setAmount] = useState(expense?.amount ? String(expense.amount) : '');
  const [paymentMethod, setPaymentMethod] = useState(expense?.payment_method || 'CASH');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErr(null);
    const a = Number(amount.replace(/\D/g, '')) || 0;
    if (!description.trim()) return setErr('Deskripsi wajib');
    if (a <= 0) return setErr('Jumlah harus > 0');
    if (!tenantId) return setErr('Tenant tidak ditemukan');
    setSaving(true);
    try {
      const payload = {
        category,
        description: description.trim(),
        amount: a,
        payment_method: paymentMethod,
      };
      if (expense) {
        const { error } = await supabase.from('expenses').update(payload).eq('id', expense.id);
        if (error) throw error;
      } else {
        const id = 'exp_' + crypto.randomUUID();
        const { error } = await supabase.from('expenses').insert({
          id,
          tenant_id: tenantId,
          user_id: userId,
          ...payload,
        });
        if (error) throw error;
      }
      toastSuccess(expense ? 'Pengeluaran diupdate' : 'Pengeluaran disimpan');
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
      toastError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={expense ? 'Edit Pengeluaran' : 'Tambah Pengeluaran'}>
      <div className="space-y-3 p-4">
        <div>
          <FieldLabel>Kategori</FieldLabel>
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <FieldLabel>Deskripsi</FieldLabel>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Misal: Beli stok gula 5 karung"
          />
        </div>
        <div>
          <FieldLabel>Jumlah (Rp)</FieldLabel>
          <Input
            inputMode="numeric"
            value={amount ? Number(amount.replace(/\D/g, '')).toLocaleString('id-ID') : ''}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
            placeholder="0"
            className="text-right text-lg font-semibold"
          />
        </div>
        <div>
          <FieldLabel>Bayar dari</FieldLabel>
          <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
            {PAYMENT_METHODS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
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
