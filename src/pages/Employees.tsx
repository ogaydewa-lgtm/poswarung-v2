/**
 * Employees — kelola karyawan warung.
 * MVP: bisa add/edit/toggle. Full invite flow (create new auth user) = TODO,
 * karena butuh service_role / RPC khusus yg belum ada di V2.
 */
import { useEffect, useState } from 'react';
import { Plus, Pencil, Power, AlertCircle, Save } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardBody } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Loading';
import { Empty } from '../components/ui/Empty';
import { toastError, toastSuccess, confirmAction } from '../lib/toast';

type Employee = {
  id: string;
  name: string;
  phone: string | null;
  role_name: string;
  permissions: string;
  is_active: number;
  user_id: string | null;
};

const ALL_PERMISSIONS = [
  { id: 'pos', label: 'Kasir / POS' },
  { id: 'products', label: 'Produk & Stok' },
  { id: 'customers', label: 'Pelanggan' },
  { id: 'fuel', label: 'Bensin' },
  { id: 'lpg', label: 'LPG' },
  { id: 'expenses', label: 'Pengeluaran' },
  { id: 'shifts', label: 'Shift' },
  { id: 'reports', label: 'Laporan' },
];

function parsePermissions(raw: string): string[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

function genId(): string {
  return `emp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function Employees() {
  const { tenantId } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('employees')
      .select('id, name, phone, role_name, permissions, is_active, user_id')
      .order('created_at', { ascending: true });
    if (error) {
      toastError(error.message);
    }
    setEmployees(data || []);
    setLoading(false);
  };

  useEffect(() => {
    if (!tenantId) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  const handleToggleActive = async (emp: Employee) => {
    const next = emp.is_active ? 0 : 1;
    const ok =
      emp.is_active === 1
        ? await confirmAction(`Nonaktifkan ${emp.name}?`, 'Karyawan ga akan bisa akses lagi.')
        : true;
    if (!ok) return;
    const { error } = await supabase
      .from('employees')
      .update({ is_active: next })
      .eq('id', emp.id);
    if (error) {
      toastError(error.message);
      return;
    }
    toastSuccess(next ? 'Karyawan aktif' : 'Karyawan nonaktif');
    void load();
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tim &amp; Akses</h1>
          <p className="mt-1 text-sm text-gray-500">Atur karyawan kasir & izin per orang.</p>
        </div>
        <Button onClick={() => setShowAdd(true)}>
          <Plus size={16} />
          Tambah Karyawan
        </Button>
      </div>

      <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
        <p className="font-semibold">Catatan MVP V2</p>
        <p className="mt-0.5">
          Full "invite" flow (bikin user auth baru + add ke tenant ini) butuh service_role API.
          Sementara, lo bisa tambah record karyawan tanpa login access (user_id = null), atau
          kasih tau calon karyawan untuk daftar sendiri lalu link manual lewat user_id di
          backend.
        </p>
      </div>

      {employees.length === 0 ? (
        <Empty
          title="Belum ada karyawan"
          description="Tambah kasir lain biar bisa share shift."
          action={
            <Button onClick={() => setShowAdd(true)}>
              <Plus size={16} />
              Tambah Karyawan
            </Button>
          }
        />
      ) : (
        <Card>
          <CardBody className="p-0">
            <div className="divide-y divide-gray-100">
              {employees.map((e) => {
                const perms = parsePermissions(e.permissions);
                return (
                  <div
                    key={e.id}
                    className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-gray-900">{e.name}</p>
                        <span
                          className={
                            e.is_active
                              ? 'rounded bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-green-700'
                              : 'rounded bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600'
                          }
                        >
                          {e.is_active ? 'AKTIF' : 'NONAKTIF'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {e.role_name}
                        {e.phone && ` · ${e.phone}`}
                        {!e.user_id && ' · belum link login'}
                      </p>
                      <p className="mt-1 text-[11px] text-gray-500">
                        Izin: {perms.length > 0 ? perms.join(', ') : '-'}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(e)}>
                        <Pencil size={14} />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleToggleActive(e)}>
                        <Power size={14} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardBody>
        </Card>
      )}

      {(showAdd || editing) && (
        <EmployeeFormModal
          employee={editing}
          onClose={() => {
            setShowAdd(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowAdd(false);
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function EmployeeFormModal({
  employee,
  onClose,
  onSaved,
}: {
  employee: Employee | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { tenantId } = useAuth();
  const [name, setName] = useState(employee?.name || '');
  const [phone, setPhone] = useState(employee?.phone || '');
  const [roleName, setRoleName] = useState(employee?.role_name || 'Kasir');
  const [permissions, setPermissions] = useState<string[]>(
    employee ? parsePermissions(employee.permissions) : ['pos', 'customers'],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const togglePerm = (id: string) =>
    setPermissions((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const handleSubmit = async () => {
    setError(null);
    if (!name.trim()) {
      setError('Nama wajib');
      return;
    }
    if (!tenantId) {
      setError('Tenant ga ada');
      return;
    }
    setSaving(true);
    const permsJson = JSON.stringify(permissions);
    if (employee) {
      const { error: err } = await supabase
        .from('employees')
        .update({
          name: name.trim(),
          phone: phone.trim() || null,
          role_name: roleName.trim() || 'Kasir',
          permissions: permsJson,
        })
        .eq('id', employee.id);
      setSaving(false);
      if (err) {
        setError(err.message);
        toastError(err.message);
        return;
      }
      toastSuccess('Karyawan tersimpan');
      onSaved();
    } else {
      const { error: err } = await supabase.from('employees').insert({
        id: genId(),
        tenant_id: tenantId,
        name: name.trim(),
        phone: phone.trim() || null,
        role_name: roleName.trim() || 'Kasir',
        permissions: permsJson,
        is_active: 1,
        user_id: null,
      });
      setSaving(false);
      if (err) {
        setError(err.message);
        toastError(err.message);
        return;
      }
      toastSuccess('Karyawan ditambahkan');
      onSaved();
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={employee ? 'Edit Karyawan' : 'Tambah Karyawan'}
      size="lg"
    >
      <div className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel>Nama *</FieldLabel>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <FieldLabel>No HP</FieldLabel>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <FieldLabel>Role</FieldLabel>
            <Input
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="Kasir / Asisten"
            />
          </div>
        </div>

        <div>
          <FieldLabel>Izin Akses</FieldLabel>
          <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {ALL_PERMISSIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => togglePerm(p.id)}
                className={
                  permissions.includes(p.id)
                    ? 'rounded-md border border-brand-500 bg-brand-50 px-2 py-1.5 text-xs font-medium text-brand-700'
                    : 'rounded-md border border-gray-200 px-2 py-1.5 text-xs font-medium text-gray-700'
                }
              >
                {p.label}
              </button>
            ))}
          </div>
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
