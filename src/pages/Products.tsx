/**
 * Products page — list, search, filter, CRUD untuk products + multi-unit.
 *
 * V2 migration dari V1 (Next.js server actions → Supabase JS direct).
 * RLS auto-filter by tenant_id pada SELECT, tapi INSERT WAJIB include tenant_id.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Package,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, cn } from '../lib/utils';
import { toastSuccess, toastError, confirmAction } from '../lib/toast';
import { Button } from '../components/ui/Button';
import { Input, Textarea, Select, FieldLabel } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Empty } from '../components/ui/Empty';
import { PageLoader, Loading } from '../components/ui/Loading';

type Category = { id: string; name: string };

type ProductUnit = {
  unit_name: string;
  conversion_to_base: number;
  sell_price: number;
  is_default: number;
};

type Product = {
  id: string;
  name: string;
  category_id: string | null;
  category_name: string | null;
  barcode: string | null;
  product_type: string;
  base_unit: string;
  cost_price: number;
  sell_price: number;
  stock_qty: number;
  min_stock: number;
  notes: string | null;
  units: ProductUnit[];
};

const PAGE_SIZE = 25;
const PRODUCT_TYPES = [
  { value: 'REGULAR', label: 'Regular (jual + stok)' },
  { value: 'STOCK_ONLY', label: 'Stock Only (gak jual langsung)' },
];

export function Products() {
  const { tenantId } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  // Debounce search input (300ms)
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadCategories = useCallback(async () => {
    if (!tenantId) return;
    const { data, error } = await supabase
      .from('product_categories')
      .select('id, name')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });
    if (error) {
      toastError(error.message);
      return;
    }
    setCategories(data || []);
  }, [tenantId]);

  const loadProducts = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setErr(null);
    try {
      // Build query — RLS auto-filters by tenant
      let query = supabase
        .from('products')
        .select(
          'id, name, category_id, barcode, product_type, base_unit, cost_price, sell_price, stock_qty, min_stock, notes, product_categories(name)',
          { count: 'exact' },
        )
        .eq('is_active', 1)
        .order('name', { ascending: true });

      if (debouncedSearch) {
        // ilike on name OR barcode
        const safe = debouncedSearch.replace(/[%,]/g, ' ');
        query = query.or(`name.ilike.%${safe}%,barcode.ilike.%${safe}%`);
      }
      if (categoryFilter !== 'ALL') {
        query = query.eq('category_id', categoryFilter);
      }

      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      query = query.range(from, to);

      const { data, error, count } = await query;
      if (error) throw error;

      const rows = (data || []) as Array<{
        id: string;
        name: string;
        category_id: string | null;
        barcode: string | null;
        product_type: string;
        base_unit: string;
        cost_price: number;
        sell_price: number;
        stock_qty: number;
        min_stock: number;
        notes: string | null;
        product_categories: { name: string } | { name: string }[] | null;
      }>;

      // Fetch units for these products
      const ids = rows.map((r) => r.id);
      let units: Array<{
        product_id: string;
        unit_name: string;
        conversion_to_base: number;
        sell_price: number;
        is_default: number;
        sort_order: number;
      }> = [];
      if (ids.length) {
        const { data: unitRows, error: uErr } = await supabase
          .from('product_units')
          .select('product_id, unit_name, conversion_to_base, sell_price, is_default, sort_order')
          .in('product_id', ids)
          .order('sort_order', { ascending: true });
        if (uErr) throw uErr;
        units = unitRows || [];
      }

      const grouped: Product[] = rows.map((p) => {
        const cat = Array.isArray(p.product_categories)
          ? p.product_categories[0] || null
          : p.product_categories;
        return {
          id: p.id,
          name: p.name,
          category_id: p.category_id,
          category_name: cat?.name || null,
          barcode: p.barcode,
          product_type: p.product_type,
          base_unit: p.base_unit,
          cost_price: p.cost_price,
          sell_price: p.sell_price,
          stock_qty: p.stock_qty,
          min_stock: p.min_stock,
          notes: p.notes,
          units: units
            .filter((u) => u.product_id === p.id)
            .map((u) => ({
              unit_name: u.unit_name,
              conversion_to_base: u.conversion_to_base,
              sell_price: u.sell_price,
              is_default: u.is_default,
            })),
        };
      });

      setProducts(grouped);
      setTotalCount(count || 0);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tenantId, debouncedSearch, categoryFilter, page]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const handleDelete = async (p: Product) => {
    const ok = await confirmAction(
      'Hapus produk?',
      `Produk "${p.name}" akan diarsipkan. Riwayat transaksi tetap aman.`,
      'Ya, hapus',
    );
    if (!ok) return;
    const { error } = await supabase
      .from('products')
      .update({ is_active: 0 })
      .eq('id', p.id);
    if (error) {
      toastError(error.message);
      return;
    }
    toastSuccess('Produk dihapus');
    void loadProducts();
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Produk & Stok</h1>
          <p className="text-sm text-gray-500">
            Kelola produk, multi-satuan (per batang/bungkus, per kg/ons), dan stok.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setShowModal(true);
          }}
        >
          <Plus size={16} /> Tambah Produk
        </Button>
      </div>

      {/* Search + filter */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <Input
            placeholder="Cari nama produk / barcode..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="sm:w-48"
        >
          <option value="ALL">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      {err && (
        <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>
      )}

      {loading ? (
        <PageLoader />
      ) : products.length === 0 ? (
        <Empty
          icon={<Package size={32} />}
          title="Belum ada produk cocok"
          description="Tambahkan produk pertama lo atau ubah filter pencarian."
          action={
            <Button
              onClick={() => {
                setEditing(null);
                setShowModal(true);
              }}
            >
              <Plus size={16} /> Tambah Produk
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Produk</th>
                  <th className="px-4 py-3 text-left font-medium">Kategori</th>
                  <th className="px-4 py-3 text-right font-medium">Harga Jual</th>
                  <th className="px-4 py-3 text-right font-medium">Stok</th>
                  <th className="px-4 py-3 text-center font-medium">Satuan</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {products.map((p) => {
                  const defaultUnit =
                    p.units.find((u) => u.is_default === 1) || p.units[0];
                  const low = p.stock_qty <= p.min_stock;
                  return (
                    <tr
                      key={p.id}
                      className="cursor-pointer hover:bg-gray-50"
                      onClick={() => {
                        setEditing(p);
                        setShowModal(true);
                      }}
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{p.name}</p>
                        {p.barcode && (
                          <p className="text-xs text-gray-500">{p.barcode}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {p.category_name || '-'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <p className="font-bold text-brand-700">
                          {formatIDR(defaultUnit?.sell_price || p.sell_price)}
                        </p>
                        <p className="text-xs text-gray-500">
                          /{defaultUnit?.unit_name || p.base_unit}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={cn(
                            'inline-block rounded-full px-2 py-0.5 text-xs font-medium',
                            low
                              ? 'bg-red-100 text-red-700'
                              : 'bg-gray-100 text-gray-700',
                          )}
                        >
                          {p.stock_qty} {p.base_unit}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs">
                          {p.units.length} satuan
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div
                          className="flex justify-end gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditing(p);
                              setShowModal(true);
                            }}
                          >
                            <Pencil size={14} />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(p)}
                            className="text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {/* Mobile cards */}
          <div className="space-y-2 md:hidden">
            {products.map((p) => {
              const defaultUnit =
                p.units.find((u) => u.is_default === 1) || p.units[0];
              const low = p.stock_qty <= p.min_stock;
              return (
                <div
                  key={p.id}
                  className="cursor-pointer rounded-lg border border-gray-200 bg-white p-3 shadow-sm"
                  onClick={() => {
                    setEditing(p);
                    setShowModal(true);
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-gray-900">{p.name}</p>
                      <p className="text-xs text-gray-500">
                        {p.category_name || 'Tanpa kategori'}
                      </p>
                      {p.barcode && (
                        <p className="text-xs text-gray-400">{p.barcode}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-brand-700">
                        {formatIDR(defaultUnit?.sell_price || p.sell_price)}
                      </p>
                      <p className="text-xs text-gray-500">
                        /{defaultUnit?.unit_name || p.base_unit}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span
                      className={cn(
                        'inline-block rounded-full px-2 py-0.5 text-xs font-medium',
                        low
                          ? 'bg-red-100 text-red-700'
                          : 'bg-gray-100 text-gray-700',
                      )}
                    >
                      Stok {p.stock_qty} {p.base_unit}
                    </span>
                    <div
                      className="flex gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(p)}
                        className="text-red-600"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-sm">
              <p className="text-gray-500">
                Halaman {page} dari {totalPages} · {totalCount} produk
              </p>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {showModal && (
        <ProductFormModal
          product={editing}
          categories={categories}
          tenantId={tenantId!}
          onClose={() => {
            setShowModal(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowModal(false);
            setEditing(null);
            void loadProducts();
          }}
        />
      )}
    </div>
  );
}

// ---------- Product form modal ----------

type UnitRow = {
  unit_name: string;
  conversion_to_base: string;
  sell_price: string;
  is_default: boolean;
};

function ProductFormModal({
  product,
  categories,
  tenantId,
  onClose,
  onSaved,
}: {
  product: Product | null;
  categories: Category[];
  tenantId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!product;
  const [name, setName] = useState(product?.name || '');
  const [categoryId, setCategoryId] = useState(product?.category_id || '');
  const [barcode, setBarcode] = useState(product?.barcode || '');
  const [productType, setProductType] = useState(product?.product_type || 'REGULAR');
  const [baseUnit, setBaseUnit] = useState(product?.base_unit || 'pcs');
  const [costPrice, setCostPrice] = useState(String(product?.cost_price ?? ''));
  const [sellPrice, setSellPrice] = useState(String(product?.sell_price ?? ''));
  const [stockQty, setStockQty] = useState(String(product?.stock_qty ?? ''));
  const [minStock, setMinStock] = useState(String(product?.min_stock ?? '5'));
  const [notes, setNotes] = useState(product?.notes || '');
  const [units, setUnits] = useState<UnitRow[]>(
    product?.units.length
      ? product.units.map((u) => ({
          unit_name: u.unit_name,
          conversion_to_base: String(u.conversion_to_base),
          sell_price: String(u.sell_price),
          is_default: u.is_default === 1,
        }))
      : [
          {
            unit_name: product?.base_unit || 'pcs',
            conversion_to_base: '1',
            sell_price: '',
            is_default: true,
          },
        ],
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Keep first unit row in sync with base_unit when fresh
  const baseUnitTouched = useRef(false);
  useEffect(() => {
    if (isEdit || baseUnitTouched.current) return;
    setUnits((u) =>
      u.map((row, i) => (i === 0 ? { ...row, unit_name: baseUnit } : row)),
    );
  }, [baseUnit, isEdit]);

  const addUnit = () =>
    setUnits((u) => [
      ...u,
      { unit_name: '', conversion_to_base: '1', sell_price: '', is_default: false },
    ]);
  const removeUnit = (idx: number) =>
    setUnits((u) => u.filter((_, i) => i !== idx));
  const setUnitField = <K extends keyof UnitRow>(
    idx: number,
    key: K,
    value: UnitRow[K],
  ) =>
    setUnits((u) => {
      const copy = u.map((r) => ({ ...r }));
      if (key === 'is_default' && value === true) {
        copy.forEach((row, i) => (row.is_default = i === idx));
      } else {
        copy[idx][key] = value;
      }
      return copy;
    });

  const handleSubmit = async () => {
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Nama produk wajib diisi');
      return;
    }
    if (!baseUnit.trim()) {
      setError('Satuan dasar wajib diisi');
      return;
    }
    const validUnits = units.filter((u) => u.unit_name.trim());
    if (!validUnits.length) {
      setError('Minimal 1 satuan jual wajib diisi');
      return;
    }
    if (!validUnits.some((u) => u.is_default)) {
      validUnits[0].is_default = true;
    }

    setSaving(true);
    try {
      const id = product?.id || 'prod_' + crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const payload = {
        id,
        tenant_id: tenantId,
        name: trimmedName,
        category_id: categoryId || null,
        barcode: barcode.trim() || null,
        product_type: productType,
        base_unit: baseUnit.trim(),
        cost_price: Number(costPrice) || 0,
        sell_price: Number(sellPrice) || 0,
        stock_qty: Number(stockQty) || 0,
        min_stock: Number(minStock) || 0,
        is_active: 1,
        notes: notes.trim() || null,
        updated_at: nowIso,
      };

      if (isEdit) {
        const { error: upErr } = await supabase
          .from('products')
          .update(payload)
          .eq('id', id);
        if (upErr) throw upErr;
      } else {
        const { error: insErr } = await supabase
          .from('products')
          .insert({ ...payload, created_at: nowIso });
        if (insErr) throw insErr;
      }

      // Delete-then-insert units (simpler than diff)
      if (isEdit) {
        const { error: delErr } = await supabase
          .from('product_units')
          .delete()
          .eq('product_id', id);
        if (delErr) throw delErr;
      }
      const unitsToInsert = validUnits.map((u, idx) => ({
        id: 'pu_' + crypto.randomUUID(),
        product_id: id,
        unit_name: u.unit_name.trim(),
        conversion_to_base: Number(u.conversion_to_base) || 1,
        sell_price: Number(u.sell_price) || 0,
        is_default: u.is_default ? 1 : 0,
        sort_order: idx,
      }));
      if (unitsToInsert.length) {
        const { error: insErr } = await supabase
          .from('product_units')
          .insert(unitsToInsert);
        if (insErr) throw insErr;
      }

      toastSuccess(isEdit ? 'Produk diupdate' : 'Produk dibuat');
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
      title={isEdit ? 'Edit Produk' : 'Tambah Produk Baru'}
      size="xl"
    >
      <div className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <FieldLabel>Nama Produk *</FieldLabel>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Rokok Surya 16"
            />
          </label>
          <label className="block">
            <FieldLabel>Kategori</FieldLabel>
            <Select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">— pilih —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </label>
          <label className="block">
            <FieldLabel>Barcode (opsional)</FieldLabel>
            <Input
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="8991002101126"
            />
          </label>
          <label className="block">
            <FieldLabel>Jenis Produk</FieldLabel>
            <Select
              value={productType}
              onChange={(e) => setProductType(e.target.value)}
            >
              {PRODUCT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </label>
          <label className="block">
            <FieldLabel>Satuan Dasar *</FieldLabel>
            <Input
              value={baseUnit}
              onChange={(e) => {
                baseUnitTouched.current = true;
                setBaseUnit(e.target.value);
              }}
              placeholder="pcs / kg / liter / batang"
            />
          </label>
          <label className="block">
            <FieldLabel>Min Stok (alert)</FieldLabel>
            <Input
              inputMode="decimal"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value.replace(/[^\d.]/g, ''))}
              placeholder="5"
            />
          </label>
          <label className="block">
            <FieldLabel>Harga Modal (Rp)</FieldLabel>
            <Input
              inputMode="numeric"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value.replace(/\D/g, ''))}
              placeholder="0"
            />
          </label>
          <label className="block">
            <FieldLabel>Harga Jual (Rp)</FieldLabel>
            <Input
              inputMode="numeric"
              value={sellPrice}
              onChange={(e) => setSellPrice(e.target.value.replace(/\D/g, ''))}
              placeholder="0"
            />
          </label>
          <label className="block">
            <FieldLabel>
              {isEdit ? 'Stok Sekarang' : 'Stok Awal'}
            </FieldLabel>
            <Input
              inputMode="decimal"
              value={stockQty}
              onChange={(e) => setStockQty(e.target.value.replace(/[^\d.]/g, ''))}
              placeholder="0"
            />
          </label>
        </div>

        <label className="block">
          <FieldLabel>Catatan (opsional)</FieldLabel>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Catatan internal, supplier, dll."
          />
        </label>

        {/* Multi-unit sub-form */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <FieldLabel className="mb-0">Satuan Jual (multi-unit)</FieldLabel>
            <Button type="button" size="sm" variant="ghost" onClick={addUnit}>
              <Plus size={12} /> Tambah Satuan
            </Button>
          </div>
          <div className="space-y-2">
            {units.map((u, idx) => (
              <div
                key={idx}
                className="rounded-md border border-gray-200 bg-gray-50 p-3"
              >
                <div className="grid gap-2 sm:grid-cols-[1.2fr_1fr_1fr_auto]">
                  <Input
                    placeholder="Nama satuan (batang/bungkus)"
                    value={u.unit_name}
                    onChange={(e) =>
                      setUnitField(idx, 'unit_name', e.target.value)
                    }
                  />
                  <Input
                    inputMode="decimal"
                    placeholder={`konversi ke ${baseUnit || 'base'}`}
                    value={u.conversion_to_base}
                    onChange={(e) =>
                      setUnitField(
                        idx,
                        'conversion_to_base',
                        e.target.value.replace(/[^\d.]/g, ''),
                      )
                    }
                  />
                  <Input
                    inputMode="numeric"
                    placeholder="Harga jual (Rp)"
                    value={u.sell_price}
                    onChange={(e) =>
                      setUnitField(
                        idx,
                        'sell_price',
                        e.target.value.replace(/\D/g, ''),
                      )
                    }
                  />
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setUnitField(idx, 'is_default', !u.is_default)}
                      className={cn(
                        'flex h-8 items-center justify-center rounded-md border px-3 text-xs font-medium',
                        u.is_default
                          ? 'border-brand-600 bg-brand-600 text-white'
                          : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50',
                      )}
                    >
                      Default
                    </button>
                    {units.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => removeUnit(idx)}
                      >
                        <X size={14} />
                      </Button>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-gray-500">
                  1 {u.unit_name || '?'} = {u.conversion_to_base || '?'}{' '}
                  {baseUnit || 'base'}
                </p>
              </div>
            ))}
          </div>
        </div>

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
