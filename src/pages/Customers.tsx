import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Users,
  Phone,
  HandCoins,
  Loader2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, cn } from '../lib/utils';
import { toastSuccess, toastError, confirmAction } from '../lib/toast';
import { Button } from '../components/ui/Button';
import { Input, Textarea, FieldLabel } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Empty } from '../components/ui/Empty';
import { PageLoader } from '../components/ui/Loading';

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  debt_balance: number;
  is_active: number;
};

export function Customers() {
  const { tenantId } = useAuth();
  const [list, setList] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [onlyDebt, setOnlyDebt] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchList = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      let q = supabase
        .from('customers')
        .select('id, name, phone, address, notes, debt_balance, is_active')
        .eq('is_active', 1)
        .order('name', { ascending: true })
        .limit(200);
      if (search) {
        q = q.or(`name.ilike.%${search}%,phone.ilike.%${search}%`);
      }
      if (onlyDebt) q = q.gt('debt_balance', 0);
      const { data, error } = await q;
      if (error) throw error;
      setList(data || []);
    } catch (e) {
      toastError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tenantId, search, onlyDebt]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleDelete = async (c: Customer) => {
    const ok = await confirmAction(
      'Hapus pelanggan?',
      c.debt_balance > 0
        ? `${c.name} masih punya utang ${formatIDR(c.debt_balance)}. Yakin di-arsipkan?`
        : `${c.name} akan di-arsipkan.`,
      'Ya, hapus',
    );
    if (!ok) return;
    const { error } = await supabase
      .from('customers')
      .update({ is_active: 0 })
      .eq('id', c.id);
    if (error) {
      toastError(error.message);
      return;
    }
    toastSuccess('Pelanggan dihapus');
    fetchList();
  };

  const totalDebt = useMemo(
    () => list.reduce((acc, c) => acc + (c.debt_balance || 0), 0),
    [list],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pelanggan</h1>
          <p className="text-sm text-gray-500">
            Data langganan + saldo utang per pelanggan.
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus size={16} />
          Tambah Pelanggan
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari nama / nomor HP..."
            className="pl-9"
          />
        </div>
        <label className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm">
          <input
            type="checkbox"
            checked={onlyDebt}
            onChange={(e) => setOnlyDebt(e.target.checked)}
          />
          Yg punya utang
        </label>
      </div>

      {onlyDebt && list.length > 0 && (
        <div className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Total piutang ({list.length} pelanggan):{' '}
          <span className="font-semibold">{formatIDR(totalDebt)}</span>
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : list.length === 0 ? (
        <Empty
          icon={<Users size={32} />}
          title="Belum ada pelanggan"
          description="Pelanggan akan otomatis muncul kalau lo catat utang. Atau bisa tambah manual."
          action={
            <Button onClick={() => setShowCreate(true)}>
              <Plus size={16} />
              Tambah
            </Button>
          }
        />
      ) : (
        <Card>
          <div className="divide-y divide-gray-200">
            {list.map((c) => (
              <div
                key={c.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <button
                  onClick={() => setEditing(c)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="font-medium text-gray-900">{c.name}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    {c.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone size={12} />
                        {c.phone}
                      </span>
                    )}
                    {c.address && <span>· {c.address}</span>}
                  </div>
                </button>
                <div className="flex items-center gap-2">
                  {c.debt_balance > 0 ? (
                    <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                      Utang {formatIDR(c.debt_balance)}
                    </span>
                  ) : (
                    <span className="rounded-md border border-gray-300 px-2 py-0.5 text-xs text-gray-500">
                      Lunas
                    </span>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditing(c)}
                    aria-label="Edit"
                  >
                    <Pencil size={14} />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(c)}
                    aria-label="Hapus"
                    className="text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {(showCreate || editing) && (
        <CustomerFormModal
          customer={editing}
          onClose={() => {
            setShowCreate(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowCreate(false);
            setEditing(null);
            fetchList();
          }}
        />
      )}
    </div>
  );
}

function CustomerFormModal({
  customer,
  onClose,
  onSaved,
}: {
  customer: Customer | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { tenantId } = useAuth();
  const [name, setName] = useState(customer?.name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [address, setAddress] = useState(customer?.address || '');
  const [notes, setNotes] = useState(customer?.notes || '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const isEdit = !!customer;

  const handleSubmit = async () => {
    setErr(null);
    if (!name.trim()) {
      setErr('Nama wajib diisi');
      return;
    }
    if (!tenantId) {
      setErr('Tenant ID belum siap. Coba refresh.');
      return;
    }
    setSaving(true);
    try {
      if (isEdit && customer) {
        const { error } = await supabase
          .from('customers')
          .update({
            name: name.trim(),
            phone: phone.trim() || null,
            address: address.trim() || null,
            notes: notes.trim() || null,
          })
          .eq('id', customer.id);
        if (error) throw error;
        toastSuccess('Pelanggan disimpan');
      } else {
        const id = 'cust_' + crypto.randomUUID();
        const { error } = await supabase.from('customers').insert({
          id,
          tenant_id: tenantId,
          name: name.trim(),
          phone: phone.trim() || null,
          address: address.trim() || null,
          notes: notes.trim() || null,
          debt_balance: 0,
          is_active: 1,
        });
        if (error) throw error;
        toastSuccess('Pelanggan ditambah');
      }
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? 'Edit Pelanggan' : 'Tambah Pelanggan'}
    >
      <div className="space-y-3 p-4">
        <div>
          <FieldLabel>Nama *</FieldLabel>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Bu Aminah"
            autoFocus
          />
        </div>
        <div>
          <FieldLabel>No. HP</FieldLabel>
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="08123456789"
            inputMode="tel"
          />
        </div>
        <div>
          <FieldLabel>Alamat</FieldLabel>
          <Input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Jl. xxx"
          />
        </div>
        <div>
          <FieldLabel>Catatan</FieldLabel>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Misal: tetangga, langganan setor mingguan"
            rows={2}
          />
        </div>
        {isEdit && customer && customer.debt_balance > 0 && (
          <div className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <HandCoins size={14} className="mr-1 inline" />
            Saldo utang saat ini:{' '}
            <span className="font-semibold">
              {formatIDR(customer.debt_balance)}
            </span>
          </div>
        )}
        {err && (
          <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {err}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={saving || !name.trim()}
            className={cn(saving && 'opacity-70')}
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : null}
            Simpan
          </Button>
        </div>
      </div>
    </Modal>
  );
}
