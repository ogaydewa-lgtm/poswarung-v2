/**
 * Categories page — simple CRUD untuk product_categories.
 *
 * Schema: product_categories tidak punya is_active column, jadi pakai hard delete
 * setelah cek tidak ada products yang masih pakai kategorinya.
 */

import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Tag, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { toastSuccess, toastError, confirmAction } from '../lib/toast';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Empty } from '../components/ui/Empty';
import { PageLoader, Loading } from '../components/ui/Loading';

type CategoryRow = {
  id: string;
  name: string;
  sort_order: number;
  product_count: number;
};

export function Categories() {
  const { tenantId } = useAuth();
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);

  const load = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setErr(null);
    try {
      const [catRes, prodRes] = await Promise.all([
        supabase
          .from('product_categories')
          .select('id, name, sort_order')
          .order('sort_order', { ascending: true })
          .order('name', { ascending: true }),
        supabase
          .from('products')
          .select('category_id')
          .eq('is_active', 1),
      ]);
      if (catRes.error) throw catRes.error;
      if (prodRes.error) throw prodRes.error;

      const counts = new Map<string, number>();
      for (const p of prodRes.data || []) {
        if (p.category_id) counts.set(p.category_id, (counts.get(p.category_id) || 0) + 1);
      }
      setRows(
        (catRes.data || []).map((c) => ({
          ...c,
          product_count: counts.get(c.id) || 0,
        })),
      );
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDelete = async (cat: CategoryRow) => {
    if (cat.product_count > 0) {
      toastError(
        `Kategori "${cat.name}" masih dipakai ${cat.product_count} produk. Pindahkan dulu produknya.`,
      );
      return;
    }
    const ok = await confirmAction(
      'Hapus kategori?',
      `Kategori "${cat.name}" akan dihapus permanen.`,
      'Ya, hapus',
    );
    if (!ok) return;
    const { error } = await supabase
      .from('product_categories')
      .delete()
      .eq('id', cat.id);
    if (error) {
      toastError(error.message);
      return;
    }
    toastSuccess('Kategori dihapus');
    void load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Kategori Produk</h1>
          <p className="text-sm text-gray-500">
            Atur kategori biar produk lebih rapi (Rokok, Sembako, Minuman, dll.).
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setShowModal(true);
          }}
        >
          <Plus size={16} /> Tambah Kategori
        </Button>
      </div>

      {err && (
        <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>
      )}

      {loading ? (
        <PageLoader />
      ) : rows.length === 0 ? (
        <Empty
          icon={<Tag size={32} />}
          title="Belum ada kategori"
          description="Tambahkan kategori pertama biar produk gampang dikelompokin."
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setShowModal(true);
              }}
            >
              <Plus size={16} /> Tambah Kategori
            </Button>
          }
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Nama</th>
                <th className="px-4 py-3 text-center font-medium">Urutan</th>
                <th className="px-4 py-3 text-center font-medium">Jumlah Produk</th>
                <th className="px-4 py-3 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {rows.map((cat) => (
                <tr key={cat.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{cat.name}</td>
                  <td className="px-4 py-3 text-center text-gray-500">
                    {cat.sort_order}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs">
                      {cat.product_count} produk
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditing(cat);
                          setShowModal(true);
                        }}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(cat)}
                        className="text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {showModal && (
        <CategoryFormModal
          category={editing}
          tenantId={tenantId!}
          onClose={() => {
            setShowModal(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowModal(false);
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function CategoryFormModal({
  category,
  tenantId,
  onClose,
  onSaved,
}: {
  category: CategoryRow | null;
  tenantId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!category;
  const [name, setName] = useState(category?.name || '');
  const [sortOrder, setSortOrder] = useState(String(category?.sort_order ?? '0'));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Nama kategori wajib diisi');
      return;
    }
    setSaving(true);
    try {
      const sortNum = Number(sortOrder) || 0;
      if (isEdit) {
        const { error: upErr } = await supabase
          .from('product_categories')
          .update({ name: trimmedName, sort_order: sortNum })
          .eq('id', category!.id);
        if (upErr) throw upErr;
      } else {
        const id = 'cat_' + crypto.randomUUID();
        const { error: insErr } = await supabase
          .from('product_categories')
          .insert({
            id,
            tenant_id: tenantId,
            name: trimmedName,
            sort_order: sortNum,
          });
        if (insErr) throw insErr;
      }
      toastSuccess(isEdit ? 'Kategori diupdate' : 'Kategori dibuat');
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? 'Edit Kategori' : 'Tambah Kategori'}
      size="sm"
    >
      <div className="space-y-3 p-4">
        <label className="block">
          <FieldLabel>Nama Kategori *</FieldLabel>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Rokok / Sembako / Minuman"
            autoFocus
          />
        </label>
        <label className="block">
          <FieldLabel>Urutan (sort order)</FieldLabel>
          <Input
            inputMode="numeric"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value.replace(/[^\d-]/g, ''))}
            placeholder="0"
          />
          <p className="mt-1 text-xs text-gray-500">
            Angka kecil tampil duluan. 0 = paling atas.
          </p>
        </label>

        {error && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t border-gray-200 bg-gray-50 px-4 py-3">
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Batal
        </Button>
        <Button onClick={handleSubmit} disabled={saving}>
          {saving ? <Loading size={14} /> : <CheckCircle2 size={14} />} Simpan
        </Button>
      </div>
    </Modal>
  );
}
