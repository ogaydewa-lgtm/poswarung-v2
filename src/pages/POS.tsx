/**
 * Kasir (POS) — halaman utama transaksi.
 *
 * Flow:
 *   1. Cek setup: butuh open shift + minimal 1 produk → kalo ga, tampilkan gate.
 *   2. Load data parallel: products + units + categories + fuel_tanks + lpg_inventory + open shift.
 *   3. UI 2-kolom (desktop) / stack (mobile): kiri grid produk + filter, kanan keranjang.
 *   4. Side-action: Jual Bensin / Jual LPG via modal.
 *   5. Checkout via RPC `process_checkout` (atomic, idempotent via clientTxId).
 *
 * RLS auto-filter by tenant_id — kita ga perlu pass tenant_id ke SELECT.
 * Untuk RPC sensitive (process_checkout), tenant_id resolved server-side dari JWT.
 */

import { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Receipt,
  Banknote,
  QrCode,
  CreditCard,
  HandCoins,
  Loader2,
  Clock,
  X,
  CheckCircle2,
  Fuel,
  Flame,
  AlertCircle,
  Printer,
  ShoppingCart,
  Package,
  UserPlus,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, cn } from '../lib/utils';
import { toastError, toastSuccess } from '../lib/toast';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel } from '../components/ui/Input';
import { Card, CardHeader } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Empty } from '../components/ui/Empty';
import { PageLoader, Loading } from '../components/ui/Loading';

// =================================================================
// TYPES
// =================================================================

type Category = { id: string; name: string };

type ProductUnit = {
  unitName: string;
  conversionToBase: number;
  sellPrice: number;
  isDefault: boolean;
  sortOrder: number;
};

type ProductWithUnits = {
  id: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  barcode: string | null;
  baseUnit: string;
  sellPrice: number;
  stockQty: number;
  units: ProductUnit[];
};

type FuelTankForPos = {
  id: string;
  name: string;
  currentVolume: number;
  capacityLiter: number;
  sellPerLiter: number;
};

type LpgForPos = {
  id: string;
  size: string;
  fullQty: number;
  emptyQty: number;
  sellPerRefill: number;
  depositAmount: number;
};

type OpenShift = {
  id: string;
  cashierName: string;
  startTime: string;
};

type CustomerLite = {
  id: string;
  name: string;
  phone: string | null;
  debt_balance: number;
};

type CartLine =
  | {
      key: string;
      itemType: 'PRODUCT';
      productId: string;
      productName: string;
      unitName: string;
      conversionToBase: number;
      unitPrice: number;
      qty: number;
      stockQty: number;
    }
  | {
      key: string;
      itemType: 'FUEL';
      fuelTankId: string;
      productName: string;
      unitName: 'liter';
      unitPrice: number;
      qty: number;
      stockQty: number;
    }
  | {
      key: string;
      itemType: 'LPG_REFILL' | 'LPG_DEPOSIT';
      lpgId: string;
      productName: string;
      unitName: 'tabung';
      unitPrice: number;
      qty: number;
      stockQty: number;
    };

type PaymentMethod = 'CASH' | 'QRIS' | 'TRANSFER' | 'DEBT' | 'MIXED';

type CheckoutSuccess = {
  ok: true;
  transactionId: string;
  invoiceNo: string;
  total: number;
  changeAmount: number;
  debtAmount: number;
};

type CheckoutFailure = {
  ok: false;
  error: string;
};

type CheckoutResultUi = CheckoutSuccess | CheckoutFailure;

// Minimal shape returned by process_checkout RPC (untyped in generated types).
type ProcessCheckoutResponse = {
  transaction_id: string;
  invoice_no: string;
  total: number;
  change_amount: number;
  debt_amount: number;
  idempotent?: boolean;
};

// =================================================================
// PAGE
// =================================================================

export function POS() {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Loading state for initial bulk fetch.
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  // Data
  const [products, setProducts] = useState<ProductWithUnits[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [fuelTanks, setFuelTanks] = useState<FuelTankForPos[]>([]);
  const [lpgItems, setLpgItems] = useState<LpgForPos[]>([]);
  const [shift, setShift] = useState<OpenShift | null>(null);

  // UI state
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [paidAmount, setPaidAmount] = useState<string>('');
  const [notes, setNotes] = useState('');

  // Customer selection (debounced search inside payment modal)
  const [customer, setCustomer] = useState<CustomerLite | null>(null);

  // Modal toggles
  const [unitPickerProduct, setUnitPickerProduct] = useState<ProductWithUnits | null>(null);
  const [showFuelDialog, setShowFuelDialog] = useState(false);
  const [showLpgDialog, setShowLpgDialog] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [resultDialog, setResultDialog] = useState<CheckoutResultUi | null>(null);
  const [showOpenShift, setShowOpenShift] = useState(false);

  // Mutation state
  const [submitting, setSubmitting] = useState(false);

  // ---------------------------------------------------------------
  // Initial fetch
  // ---------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadErr(null);
      try {
        const [
          productsRes,
          unitsRes,
          categoriesRes,
          fuelRes,
          lpgRes,
          shiftRes,
        ] = await Promise.all([
          supabase
            .from('products')
            .select('id, name, category_id, barcode, base_unit, sell_price, stock_qty')
            .eq('is_active', 1)
            .order('name'),
          supabase
            .from('product_units')
            .select('id, product_id, unit_name, conversion_to_base, sell_price, is_default, sort_order'),
          supabase.from('product_categories').select('id, name').order('sort_order'),
          supabase
            .from('fuel_tanks')
            .select('id, name, current_volume, capacity_liter, sell_per_liter')
            .eq('is_active', 1)
            .order('name'),
          supabase
            .from('lpg_inventory')
            .select('id, size, full_qty, empty_qty, sell_per_refill, deposit_amount')
            .eq('is_active', 1)
            .order('size'),
          supabase
            .from('cash_shifts')
            .select('id, cashier_name, start_time')
            .eq('status', 'OPEN')
            .maybeSingle(),
        ]);

        if (cancelled) return;

        if (productsRes.error) throw productsRes.error;
        if (unitsRes.error) throw unitsRes.error;
        if (categoriesRes.error) throw categoriesRes.error;
        if (fuelRes.error) throw fuelRes.error;
        if (lpgRes.error) throw lpgRes.error;
        if (shiftRes.error) throw shiftRes.error;

        const categoryNameById = new Map(
          (categoriesRes.data || []).map((c) => [c.id, c.name]),
        );

        const unitsByProduct = new Map<string, ProductUnit[]>();
        for (const u of unitsRes.data || []) {
          if (!unitsByProduct.has(u.product_id)) unitsByProduct.set(u.product_id, []);
          unitsByProduct.get(u.product_id)!.push({
            unitName: u.unit_name,
            conversionToBase: u.conversion_to_base,
            sellPrice: u.sell_price,
            isDefault: u.is_default === 1,
            sortOrder: u.sort_order,
          });
        }
        for (const [, list] of unitsByProduct) {
          list.sort((a, b) => a.sortOrder - b.sortOrder);
        }

        const pwu: ProductWithUnits[] = (productsRes.data || []).map((p) => {
          let units = unitsByProduct.get(p.id) || [];
          if (units.length === 0) {
            units = [
              {
                unitName: p.base_unit,
                conversionToBase: 1,
                sellPrice: p.sell_price,
                isDefault: true,
                sortOrder: 0,
              },
            ];
          }
          return {
            id: p.id,
            name: p.name,
            categoryId: p.category_id,
            categoryName: p.category_id ? categoryNameById.get(p.category_id) || null : null,
            barcode: p.barcode,
            baseUnit: p.base_unit,
            sellPrice: p.sell_price,
            stockQty: p.stock_qty,
            units,
          };
        });

        const tanks: FuelTankForPos[] = (fuelRes.data || []).map((t) => ({
          id: t.id,
          name: t.name,
          currentVolume: t.current_volume,
          capacityLiter: t.capacity_liter,
          sellPerLiter: t.sell_per_liter,
        }));

        const lpg: LpgForPos[] = (lpgRes.data || []).map((l) => ({
          id: l.id,
          size: l.size,
          fullQty: l.full_qty,
          emptyQty: l.empty_qty,
          sellPerRefill: l.sell_per_refill,
          depositAmount: l.deposit_amount,
        }));

        setProducts(pwu);
        setCategories(categoriesRes.data || []);
        setFuelTanks(tanks);
        setLpgItems(lpg);
        setShift(
          shiftRes.data
            ? {
                id: shiftRes.data.id,
                cashierName: shiftRes.data.cashier_name,
                startTime: shiftRes.data.start_time,
              }
            : null,
        );
      } catch (e) {
        if (!cancelled) setLoadErr((e as Error).message || 'Gagal memuat data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ---------------------------------------------------------------
  // Derived totals
  // ---------------------------------------------------------------
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'ALL' && p.categoryId !== selectedCategory) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q);
    });
  }, [products, search, selectedCategory]);

  const subtotal = cart.reduce((acc, l) => acc + l.qty * l.unitPrice, 0);
  const total = subtotal;
  const paidNum = Number(paidAmount.replace(/[^\d]/g, '')) || 0;
  const change = paymentMethod === 'CASH' || paymentMethod === 'MIXED' ? Math.max(0, paidNum - total) : 0;
  const debtAmount =
    paymentMethod === 'DEBT'
      ? total
      : paymentMethod === 'MIXED'
        ? Math.max(0, total - paidNum)
        : 0;

  const canSubmit =
    cart.length > 0 &&
    (paymentMethod === 'CASH'
      ? paidNum >= total
      : paymentMethod === 'DEBT'
        ? !!customer
        : paymentMethod === 'MIXED'
          ? !!customer
          : true);

  // ---------------------------------------------------------------
  // Cart mutators
  // ---------------------------------------------------------------
  const addProductToCart = (product: ProductWithUnits, unit: ProductUnit) => {
    const key = `product:${product.id}:${unit.unitName}`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const next = [...prev];
        const line = next[idx];
        if (line.itemType !== 'PRODUCT') return prev;
        const proposedQtyBase = (line.qty + 1) * line.conversionToBase;
        if (proposedQtyBase > product.stockQty) {
          toastError(`Stok ${product.name} ga cukup`);
          return prev;
        }
        next[idx] = { ...line, qty: line.qty + 1 };
        return next;
      }
      if (unit.conversionToBase > product.stockQty) {
        toastError(`Stok ${product.name} ga cukup`);
        return prev;
      }
      return [
        ...prev,
        {
          key,
          itemType: 'PRODUCT',
          productId: product.id,
          productName: product.name,
          unitName: unit.unitName,
          conversionToBase: unit.conversionToBase,
          unitPrice: unit.sellPrice,
          qty: 1,
          stockQty: product.stockQty,
        },
      ];
    });
  };

  const addFuelToCart = (tank: FuelTankForPos, liter: number, unitPrice: number) => {
    if (liter <= 0 || liter > tank.currentVolume) return;
    const key = `fuel:${tank.id}:${unitPrice}`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const next = [...prev];
        const line = next[idx];
        if (line.itemType !== 'FUEL') return prev;
        const newQty = line.qty + liter;
        if (newQty > tank.currentVolume) return prev;
        next[idx] = { ...line, qty: newQty };
        return next;
      }
      return [
        ...prev,
        {
          key,
          itemType: 'FUEL',
          fuelTankId: tank.id,
          productName: `Bensin ${tank.name}`,
          unitName: 'liter',
          unitPrice,
          qty: liter,
          stockQty: tank.currentVolume,
        },
      ];
    });
  };

  const addLpgToCart = (
    lpg: LpgForPos,
    mode: 'LPG_REFILL' | 'LPG_DEPOSIT',
    qty: number,
    unitPrice: number,
  ) => {
    if (qty <= 0 || qty > lpg.fullQty) return;
    const key = `${mode}:${lpg.id}:${unitPrice}`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const next = [...prev];
        const line = next[idx];
        if (line.itemType !== mode) return prev;
        const newQty = line.qty + qty;
        if (newQty > lpg.fullQty) return prev;
        next[idx] = { ...line, qty: newQty };
        return next;
      }
      return [
        ...prev,
        {
          key,
          itemType: mode,
          lpgId: lpg.id,
          productName: `LPG ${lpg.size} ${mode === 'LPG_REFILL' ? '(refill)' : '(+tabung baru)'}`,
          unitName: 'tabung',
          unitPrice,
          qty,
          stockQty: lpg.fullQty,
        },
      ];
    });
  };

  const handleProductClick = (product: ProductWithUnits) => {
    if (product.units.length === 1) {
      addProductToCart(product, product.units[0]);
    } else {
      setUnitPickerProduct(product);
    }
  };

  const updateQty = (idx: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      const line = next[idx];
      const newQty = line.qty + delta;
      if (newQty <= 0) return next.filter((_, i) => i !== idx);
      if (line.itemType === 'PRODUCT') {
        if (newQty * line.conversionToBase > line.stockQty) return prev;
      } else {
        if (newQty > line.stockQty) return prev;
      }
      next[idx] = { ...line, qty: newQty } as CartLine;
      return next;
    });
  };

  const removeLine = (idx: number) => setCart((prev) => prev.filter((_, i) => i !== idx));

  const clearCart = () => {
    setCart([]);
    setPaidAmount('');
    setCustomer(null);
    setNotes('');
    setPaymentMethod('CASH');
  };

  // ---------------------------------------------------------------
  // Checkout
  // ---------------------------------------------------------------
  const handleCheckout = async () => {
    if (!shift) {
      toastError('Buka shift dulu sebelum checkout');
      return;
    }
    if (!canSubmit) return;

    setSubmitting(true);
    const clientTxId = crypto.randomUUID();
    const cashierName =
      (user?.user_metadata?.owner_name as string | undefined) || user?.email || 'Kasir';

    const items = cart.map((l) => ({
      item_type: l.itemType,
      qty: l.qty,
      unit_price: l.unitPrice,
      unit_name: l.unitName,
      discount: 0,
      product_id: l.itemType === 'PRODUCT' ? l.productId : null,
      fuel_tank_id: l.itemType === 'FUEL' ? l.fuelTankId : null,
      lpg_id:
        l.itemType === 'LPG_REFILL' || l.itemType === 'LPG_DEPOSIT' ? l.lpgId : null,
    }));

    try {
      // process_checkout belum di-generate ke types — cast supabase ke any biar TS senang.
      // Returns scalar JSON object per RPC contract.
      const { data, error } = await (
        supabase.rpc as unknown as (
          fn: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: ProcessCheckoutResponse | null; error: { message: string } | null }>
      )('process_checkout', {
        p_shift_id: shift.id,
        p_customer_id: customer?.id || null,
        p_payment_method: paymentMethod,
        p_paid_amount: paidNum,
        p_discount: 0,
        p_notes: notes || null,
        p_client_tx_id: clientTxId,
        p_cashier_name: cashierName,
        p_items: items,
      });

      if (error) throw new Error(error.message);
      if (!data) throw new Error('Server ga balikin data transaksi');

      const result: CheckoutSuccess = {
        ok: true,
        transactionId: data.transaction_id,
        invoiceNo: data.invoice_no,
        total: data.total,
        changeAmount: data.change_amount,
        debtAmount: data.debt_amount,
      };
      setResultDialog(result);
      setShowPayment(false);
      clearCart();
      // Refresh product stocks so next sale validates against fresh stock.
      void refreshStocks();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal checkout';
      setResultDialog({ ok: false, error: msg });
      toastError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Light refresh — only re-pulls stock-sensitive tables.
  const refreshStocks = async () => {
    try {
      const [pRes, fRes, lRes] = await Promise.all([
        supabase
          .from('products')
          .select('id, stock_qty')
          .eq('is_active', 1),
        supabase
          .from('fuel_tanks')
          .select('id, current_volume')
          .eq('is_active', 1),
        supabase
          .from('lpg_inventory')
          .select('id, full_qty, empty_qty')
          .eq('is_active', 1),
      ]);
      if (pRes.data) {
        const map = new Map(pRes.data.map((r) => [r.id, r.stock_qty]));
        setProducts((prev) =>
          prev.map((p) => (map.has(p.id) ? { ...p, stockQty: map.get(p.id) as number } : p)),
        );
      }
      if (fRes.data) {
        const map = new Map(fRes.data.map((r) => [r.id, r.current_volume]));
        setFuelTanks((prev) =>
          prev.map((t) =>
            map.has(t.id) ? { ...t, currentVolume: map.get(t.id) as number } : t,
          ),
        );
      }
      if (lRes.data) {
        const map = new Map(lRes.data.map((r) => [r.id, { full: r.full_qty, empty: r.empty_qty }]));
        setLpgItems((prev) =>
          prev.map((l) => {
            const m = map.get(l.id);
            return m ? { ...l, fullQty: m.full, emptyQty: m.empty } : l;
          }),
        );
      }
    } catch {
      // Soft-fail: stock display might be stale, will re-sync on next reload.
    }
  };

  // ---------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------
  if (loading) return <PageLoader />;

  if (loadErr) {
    return (
      <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Gagal load: {loadErr}
      </div>
    );
  }

  // Setup gate: butuh produk
  if (products.length === 0) {
    return (
      <Empty
        icon={<Package size={32} />}
        title="Belum ada produk"
        description="Tambahin produk dulu di menu Produk biar bisa mulai jualan."
        action={
          <Link to="/products">
            <Button variant="primary">Ke Halaman Produk</Button>
          </Link>
        }
      />
    );
  }

  // Setup gate: butuh open shift
  if (!shift) {
    return (
      <div className="space-y-3">
        <Empty
          icon={<Clock size={32} />}
          title="Buka shift dulu"
          description="Sebelum mulai jualan, buka shift dulu biar kas masuk ke-track. Kamu bisa buka di sini, atau lewat menu Shift."
          action={
            <Button variant="primary" onClick={() => setShowOpenShift(true)}>
              Buka Shift Sekarang
            </Button>
          }
        />
        <OpenShiftModal
          open={showOpenShift}
          onClose={() => setShowOpenShift(false)}
          onOpened={(s) => {
            setShift(s);
            setShowOpenShift(false);
            toastSuccess('Shift dibuka. Selamat jualan!');
          }}
          defaultCashier={
            (user?.user_metadata?.owner_name as string | undefined) || user?.email || 'Kasir'
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900 lg:text-2xl">Kasir</h1>
          <p className="text-xs text-gray-500 lg:text-sm">
            Tap produk / bensin / LPG → atur qty → checkout.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-1 text-xs font-medium text-brand-700">
          <Clock size={12} />
          Shift Buka
        </span>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr,420px]">
        {/* LEFT: Product grid */}
        <div className="space-y-3">
          {/* Quick actions: Bensin & LPG */}
          {(fuelTanks.length > 0 || lpgItems.length > 0) && (
            <div className="grid grid-cols-2 gap-2">
              {fuelTanks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowFuelDialog(true)}
                  className="flex items-center gap-3 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2.5 text-left hover:bg-orange-100"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-orange-500 text-white">
                    <Fuel size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-orange-900">Jual Bensin</p>
                    <p className="text-[11px] text-orange-700">{fuelTanks.length} tangki</p>
                  </div>
                </button>
              )}
              {lpgItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowLpgDialog(true)}
                  className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-left hover:bg-amber-100"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-amber-500 text-white">
                    <Flame size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-amber-900">Jual LPG</p>
                    <p className="text-[11px] text-amber-700">{lpgItems.length} ukuran</p>
                  </div>
                </button>
              )}
            </div>
          )}

          {/* Search + category filter */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <Input
                placeholder="Cari produk / barcode..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm shadow-sm sm:w-48"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Product grid */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.length === 0 ? (
              <div className="col-span-full rounded-md border border-dashed border-gray-300 bg-white py-12 text-center text-sm text-gray-500">
                Tidak ada produk cocok.
              </div>
            ) : (
              filteredProducts.map((p) => {
                const defaultUnit = p.units.find((u) => u.isDefault) || p.units[0];
                const outOfStock = p.stockQty <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleProductClick(p)}
                    disabled={outOfStock}
                    className={cn(
                      'flex flex-col rounded-lg border border-gray-200 bg-white p-2.5 text-left transition-colors',
                      outOfStock
                        ? 'cursor-not-allowed opacity-50'
                        : 'hover:border-brand-500/40 hover:shadow-sm',
                    )}
                  >
                    <div className="min-h-[2.5rem]">
                      <p className="line-clamp-2 text-sm font-semibold leading-tight text-gray-900">
                        {p.name}
                      </p>
                      {p.categoryName && (
                        <p className="mt-0.5 text-[10px] text-gray-500">{p.categoryName}</p>
                      )}
                    </div>
                    <div className="mt-2 flex items-end justify-between gap-1">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-brand-700">
                          {formatIDR(defaultUnit.sellPrice)}
                        </p>
                        <p className="text-[10px] text-gray-500">/{defaultUnit.unitName}</p>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium',
                          outOfStock
                            ? 'bg-red-100 text-red-700'
                            : 'border border-gray-200 text-gray-600',
                        )}
                      >
                        {p.stockQty} {p.baseUnit}
                      </span>
                    </div>
                    {p.units.length > 1 && (
                      <p className="mt-1 text-[10px] text-gray-500">+{p.units.length - 1} satuan</p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT: Cart */}
        <Card className="flex flex-col lg:sticky lg:top-0 lg:max-h-[calc(100vh-7rem)]">
          <CardHeader className="px-3 py-2.5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-gray-500">
                  Keranjang
                </p>
                <p className="text-base font-bold text-gray-900">{cart.length} item</p>
              </div>
              {cart.length > 0 && (
                <Button variant="ghost" size="sm" onClick={clearCart}>
                  <Trash2 size={14} />
                  Reset
                </Button>
              )}
            </div>
          </CardHeader>

          <div className="flex-1 overflow-y-auto">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center text-sm text-gray-500">
                <ShoppingCart size={28} className="mb-2 text-gray-300" />
                <p>Keranjang kosong.</p>
                <p className="text-xs">Tap produk / bensin / LPG buat mulai.</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {cart.map((line, idx) => {
                  const icon =
                    line.itemType === 'FUEL' ? (
                      <Fuel size={13} className="text-orange-500" />
                    ) : line.itemType === 'LPG_REFILL' || line.itemType === 'LPG_DEPOSIT' ? (
                      <Flame size={13} className="text-amber-500" />
                    ) : null;
                  return (
                    <div key={line.key} className="px-3 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 flex items-center gap-1 text-sm font-medium leading-tight text-gray-900">
                            {icon}
                            {line.productName}
                          </p>
                          <p className="mt-0.5 text-xs text-gray-500">
                            {formatIDR(line.unitPrice)} / {line.unitName}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeLine(idx)}
                          className="text-gray-400 hover:text-red-600"
                          aria-label="Hapus item"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center gap-1 rounded-md border border-gray-200">
                          <button
                            type="button"
                            onClick={() => updateQty(idx, -1)}
                            className="flex h-7 w-7 items-center justify-center hover:bg-gray-100"
                          >
                            <Minus size={12} />
                          </button>
                          <span className="min-w-[2.5rem] px-1 text-center text-sm font-medium">
                            {line.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(idx, +1)}
                            className="flex h-7 w-7 items-center justify-center hover:bg-gray-100"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                        <p className="text-sm font-bold text-gray-900">
                          {formatIDR(line.qty * line.unitPrice)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-gray-200 bg-gray-50 p-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-500">Subtotal</span>
              <span className="font-medium text-gray-900">{formatIDR(subtotal)}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-lg font-bold">
              <span className="text-gray-900">Total</span>
              <span className="text-brand-700">{formatIDR(total)}</span>
            </div>
            <Button
              size="lg"
              className="mt-3 w-full"
              disabled={cart.length === 0}
              onClick={() => setShowPayment(true)}
            >
              <Receipt size={16} />
              Bayar Sekarang
            </Button>
          </div>
        </Card>
      </div>

      {/* Unit picker */}
      <Modal
        open={!!unitPickerProduct}
        onClose={() => setUnitPickerProduct(null)}
        title={unitPickerProduct?.name || ''}
        size="md"
      >
        <div className="p-4">
          <p className="mb-2 text-sm text-gray-500">Pilih satuan jual:</p>
          <div className="grid grid-cols-2 gap-2">
            {unitPickerProduct?.units.map((u) => (
              <button
                key={u.unitName}
                type="button"
                onClick={() => {
                  addProductToCart(unitPickerProduct, u);
                  setUnitPickerProduct(null);
                }}
                className="rounded-lg border border-gray-200 p-3 text-left hover:border-brand-500/40 hover:bg-brand-50"
              >
                <p className="text-sm font-semibold text-gray-900">{u.unitName}</p>
                <p className="text-xs text-gray-500">
                  {u.conversionToBase} {unitPickerProduct?.baseUnit}
                </p>
                <p className="mt-1 font-bold text-brand-700">{formatIDR(u.sellPrice)}</p>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* Fuel dialog */}
      <FuelDialog
        open={showFuelDialog}
        tanks={fuelTanks}
        onClose={() => setShowFuelDialog(false)}
        onAdd={(t, l, p) => {
          addFuelToCart(t, l, p);
          setShowFuelDialog(false);
        }}
      />

      {/* LPG dialog */}
      <LpgDialog
        open={showLpgDialog}
        items={lpgItems}
        onClose={() => setShowLpgDialog(false)}
        onAdd={(l, mode, qty, p) => {
          addLpgToCart(l, mode, qty, p);
          setShowLpgDialog(false);
        }}
      />

      {/* Payment modal */}
      <Modal
        open={showPayment}
        onClose={() => !submitting && setShowPayment(false)}
        title="Pembayaran"
        size="md"
      >
        <div className="space-y-4 p-4">
          <p className="text-sm text-gray-600">
            Total: <b className="text-gray-900">{formatIDR(total)}</b>
          </p>

          {/* Method */}
          <div>
            <FieldLabel>Metode Bayar</FieldLabel>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'CASH', label: 'Tunai', icon: Banknote },
                  { id: 'QRIS', label: 'QRIS', icon: QrCode },
                  { id: 'TRANSFER', label: 'Transfer', icon: CreditCard },
                  { id: 'DEBT', label: 'Utang', icon: HandCoins },
                  { id: 'MIXED', label: 'Tunai + Utang', icon: HandCoins },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={cn(
                    'flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium',
                    paymentMethod === m.id
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-gray-200 text-gray-700 hover:border-gray-300',
                  )}
                >
                  <m.icon size={16} />
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Paid amount (cash / mixed) */}
          {(paymentMethod === 'CASH' || paymentMethod === 'MIXED') && (
            <div>
              <FieldLabel>Uang Diterima</FieldLabel>
              <Input
                inputMode="numeric"
                type="text"
                value={paidAmount ? Number(paidAmount).toLocaleString('id-ID') : ''}
                onChange={(e) => setPaidAmount(e.target.value.replace(/\D/g, ''))}
                placeholder="0"
                className="text-right text-base font-semibold"
              />
              <div className="mt-2 flex flex-wrap gap-1">
                {[10000, 20000, 50000, 100000]
                  .filter((a) => a >= total)
                  .slice(0, 3)
                  .map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setPaidAmount(String(a))}
                      className="rounded border border-gray-200 px-2 py-1 text-xs hover:bg-gray-50"
                    >
                      {formatIDR(a)}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => setPaidAmount(String(total))}
                  className="rounded border border-brand-500/40 bg-brand-50 px-2 py-1 text-xs text-brand-700"
                >
                  Uang Pas
                </button>
              </div>
              {paymentMethod === 'CASH' && paidNum >= total && total > 0 && (
                <p className="mt-2 rounded-md bg-green-50 px-3 py-1.5 text-sm font-medium text-green-700">
                  Kembalian: <b>{formatIDR(change)}</b>
                </p>
              )}
              {paymentMethod === 'CASH' && paidNum > 0 && paidNum < total && (
                <p className="mt-2 rounded-md bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700">
                  Kurang: <b>{formatIDR(total - paidNum)}</b>
                </p>
              )}
            </div>
          )}

          {/* Customer (debt / mixed) */}
          {(paymentMethod === 'DEBT' || paymentMethod === 'MIXED') && (
            <div>
              <FieldLabel>Pelanggan (utang ke siapa?)</FieldLabel>
              <CustomerSearch selected={customer} onSelect={setCustomer} />
              {debtAmount > 0 && (
                <p className="mt-2 rounded-md bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-700">
                  Akan dicatat utang: <b>{formatIDR(debtAmount)}</b>
                </p>
              )}
            </div>
          )}

          {/* Notes */}
          <div>
            <FieldLabel>Catatan (opsional)</FieldLabel>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Misal: titip warung sebelah"
            />
          </div>

          <Button
            size="lg"
            className="w-full"
            disabled={!canSubmit || submitting}
            onClick={handleCheckout}
          >
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
            {submitting ? 'Memproses...' : `Bayar ${formatIDR(total)}`}
          </Button>
        </div>
      </Modal>

      {/* Result dialog */}
      <Modal
        open={!!resultDialog}
        onClose={() => setResultDialog(null)}
        title={resultDialog?.ok ? 'Transaksi Berhasil' : 'Gagal Checkout'}
        size="md"
      >
        {resultDialog?.ok ? (
          <div className="p-4">
            <div className="mb-3 flex flex-col items-center">
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-green-600">
                <CheckCircle2 size={28} />
              </div>
              <p className="text-sm text-gray-600">
                Invoice: <b className="text-gray-900">{resultDialog.invoiceNo}</b>
              </p>
            </div>
            <div className="space-y-1.5 rounded-md border border-gray-200 bg-gray-50 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Total</span>
                <span className="font-semibold text-gray-900">{formatIDR(resultDialog.total)}</span>
              </div>
              {resultDialog.changeAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Kembalian</span>
                  <span className="font-semibold text-green-700">
                    {formatIDR(resultDialog.changeAmount)}
                  </span>
                </div>
              )}
              {resultDialog.debtAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Dicatat Utang</span>
                  <span className="font-semibold text-amber-700">
                    {formatIDR(resultDialog.debtAmount)}
                  </span>
                </div>
              )}
            </div>
            <div className="mt-3 flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => navigate(`/receipt/${resultDialog.transactionId}`)}
              >
                <Printer size={14} />
                Cetak Struk
              </Button>
              <Button className="flex-1" onClick={() => setResultDialog(null)}>
                OK, Lanjut
              </Button>
            </div>
          </div>
        ) : resultDialog ? (
          <div className="p-4">
            <div className="mb-3 flex flex-col items-center">
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
                <AlertCircle size={28} />
              </div>
              <p className="text-sm text-gray-700">{resultDialog.error}</p>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setResultDialog(null)}
            >
              Tutup
            </Button>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

// =================================================================
// OPEN SHIFT MODAL
// =================================================================

function OpenShiftModal({
  open,
  onClose,
  onOpened,
  defaultCashier,
}: {
  open: boolean;
  onClose: () => void;
  onOpened: (s: OpenShift) => void;
  defaultCashier: string;
}) {
  const [cashierName, setCashierName] = useState(defaultCashier);
  const [openingCash, setOpeningCash] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Sync defaultCashier when prop changes (and field still untouched).
  useEffect(() => {
    setCashierName(defaultCashier);
  }, [defaultCashier]);

  const handleOpen = async () => {
    setErr(null);
    const opening = Number(openingCash.replace(/[^\d]/g, '')) || 0;
    if (!cashierName.trim()) {
      setErr('Nama kasir wajib diisi');
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await (
        supabase.rpc as unknown as (
          fn: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: { shift_id: string } | null; error: { message: string } | null }>
      )('open_shift', {
        p_opening_cash: opening,
        p_cashier_name: cashierName.trim(),
      });
      if (error) throw new Error(error.message);
      if (!data) throw new Error('RPC ga balikin shift_id');

      // Fetch shift back so we have start_time displayable.
      const { data: shiftRow, error: e2 } = await supabase
        .from('cash_shifts')
        .select('id, cashier_name, start_time')
        .eq('id', data.shift_id)
        .maybeSingle();
      if (e2) throw e2;
      if (!shiftRow) throw new Error('Shift baru ga ketemu');

      onOpened({
        id: shiftRow.id,
        cashierName: shiftRow.cashier_name,
        startTime: shiftRow.start_time,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal buka shift';
      setErr(msg);
      toastError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={() => !submitting && onClose()} title="Buka Shift" size="md">
      <div className="space-y-3 p-4">
        <div>
          <FieldLabel>Nama Kasir</FieldLabel>
          <Input
            value={cashierName}
            onChange={(e) => setCashierName(e.target.value)}
            placeholder="Nama lo"
          />
        </div>
        <div>
          <FieldLabel>Uang Kas Awal</FieldLabel>
          <Input
            inputMode="numeric"
            value={openingCash ? Number(openingCash).toLocaleString('id-ID') : ''}
            onChange={(e) => setOpeningCash(e.target.value.replace(/\D/g, ''))}
            placeholder="0"
            className="text-right font-semibold"
          />
          <p className="mt-1 text-[11px] text-gray-500">
            Uang receh di laci sekarang. Boleh 0 kalau ga ada.
          </p>
        </div>
        {err && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{err}</span>
          </div>
        )}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button className="flex-1" onClick={handleOpen} disabled={submitting}>
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <Clock size={16} />}
            Buka Shift
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// =================================================================
// FUEL DIALOG
// =================================================================

function FuelDialog({
  open,
  tanks,
  onClose,
  onAdd,
}: {
  open: boolean;
  tanks: FuelTankForPos[];
  onClose: () => void;
  onAdd: (tank: FuelTankForPos, liter: number, unitPrice: number) => void;
}) {
  const [tankId, setTankId] = useState<string>('');
  const [liter, setLiter] = useState('');
  const [price, setPrice] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Sync default tank when dialog opens.
  useEffect(() => {
    if (open && tanks.length > 0 && !tanks.find((t) => t.id === tankId)) {
      setTankId(tanks[0].id);
    }
    if (!open) {
      setError(null);
    }
  }, [open, tanks, tankId]);

  const selected = tanks.find((t) => t.id === tankId);
  const effectivePrice = price ? Number(price) : selected?.sellPerLiter || 0;
  const literNum = Number(liter) || 0;

  const handleAdd = () => {
    setError(null);
    if (!selected) return setError('Pilih tangki');
    if (literNum <= 0) return setError('Liter harus > 0');
    if (literNum > selected.currentVolume) {
      return setError(`Volume kurang. Sisa ${selected.currentVolume.toFixed(2)} L`);
    }
    onAdd(selected, literNum, effectivePrice);
    setLiter('');
    setPrice('');
  };

  return (
    <Modal open={open} onClose={onClose} title="Jual Bensin" size="md">
      <div className="space-y-3 p-4">
        <div>
          <FieldLabel>Tangki</FieldLabel>
          <select
            value={tankId}
            onChange={(e) => {
              setTankId(e.target.value);
              setPrice('');
            }}
            className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm shadow-sm"
          >
            {tanks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} — sisa {t.currentVolume.toFixed(2)} L · {formatIDR(t.sellPerLiter)}/L
              </option>
            ))}
          </select>
        </div>
        <div>
          <FieldLabel>Liter Dijual</FieldLabel>
          <Input
            inputMode="decimal"
            value={liter}
            onChange={(e) => setLiter(e.target.value.replace(/[^\d.]/g, ''))}
            placeholder="1.5"
          />
        </div>
        <div>
          <FieldLabel>
            Harga per Liter (Rp) — default {selected ? formatIDR(selected.sellPerLiter) : '-'}
          </FieldLabel>
          <Input
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
            placeholder={String(selected?.sellPerLiter || '')}
          />
        </div>
        <div className="rounded-md border border-brand-200 bg-brand-50 px-3 py-2 text-sm">
          <span className="text-gray-600">Subtotal: </span>
          <span className="font-bold text-brand-700">
            {formatIDR(literNum * effectivePrice)}
          </span>
        </div>
        {error && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Batal
          </Button>
          <Button className="flex-1" onClick={handleAdd} disabled={!selected || literNum <= 0}>
            <Plus size={14} />
            Masukkan
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// =================================================================
// LPG DIALOG
// =================================================================

function LpgDialog({
  open,
  items,
  onClose,
  onAdd,
}: {
  open: boolean;
  items: LpgForPos[];
  onClose: () => void;
  onAdd: (
    lpg: LpgForPos,
    mode: 'LPG_REFILL' | 'LPG_DEPOSIT',
    qty: number,
    unitPrice: number,
  ) => void;
}) {
  const [lpgId, setLpgId] = useState<string>('');
  const [mode, setMode] = useState<'LPG_REFILL' | 'LPG_DEPOSIT'>('LPG_REFILL');
  const [qty, setQty] = useState('1');
  const [price, setPrice] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && items.length > 0 && !items.find((l) => l.id === lpgId)) {
      setLpgId(items[0].id);
    }
    if (!open) {
      setError(null);
    }
  }, [open, items, lpgId]);

  const selected = items.find((l) => l.id === lpgId);
  const defaultPrice = selected
    ? mode === 'LPG_REFILL'
      ? selected.sellPerRefill
      : selected.sellPerRefill + selected.depositAmount
    : 0;
  const effectivePrice = price ? Number(price) : defaultPrice;
  const qtyNum = Number(qty) || 0;

  const handleAdd = () => {
    setError(null);
    if (!selected) return setError('Pilih LPG');
    if (qtyNum <= 0) return setError('Qty harus > 0');
    if (qtyNum > selected.fullQty) {
      return setError(`Stok isi kurang. Sisa ${selected.fullQty} tabung`);
    }
    onAdd(selected, mode, qtyNum, effectivePrice);
    setQty('1');
    setPrice('');
  };

  return (
    <Modal open={open} onClose={onClose} title="Jual LPG" size="md">
      <div className="space-y-3 p-4">
        <div>
          <FieldLabel>Ukuran LPG</FieldLabel>
          <select
            value={lpgId}
            onChange={(e) => {
              setLpgId(e.target.value);
              setPrice('');
            }}
            className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm shadow-sm"
          >
            {items.map((l) => (
              <option key={l.id} value={l.id}>
                LPG {l.size} — isi {l.fullQty}, kosong {l.emptyQty}
              </option>
            ))}
          </select>
        </div>
        <div>
          <FieldLabel>Mode Jual</FieldLabel>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('LPG_REFILL');
                setPrice('');
              }}
              className={cn(
                'rounded-md border px-3 py-2 text-xs font-medium',
                mode === 'LPG_REFILL'
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'border-gray-200 text-gray-700',
              )}
            >
              Refill (tukar tabung)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('LPG_DEPOSIT');
                setPrice('');
              }}
              className={cn(
                'rounded-md border px-3 py-2 text-xs font-medium',
                mode === 'LPG_DEPOSIT'
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'border-gray-200 text-gray-700',
              )}
            >
              + Tabung Baru
            </button>
          </div>
          <p className="mt-1 text-[11px] text-gray-500">
            {mode === 'LPG_REFILL'
              ? 'Pelanggan tukar tabung kosong. Stok isi turun, kosong nambah.'
              : 'Pelanggan beli tabung baru sekalian. Stok isi turun (tabung jadi miliknya).'}
          </p>
        </div>
        <div>
          <FieldLabel>Jumlah Tabung</FieldLabel>
          <Input
            inputMode="numeric"
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))}
          />
        </div>
        <div>
          <FieldLabel>
            Harga per Tabung — default {selected ? formatIDR(defaultPrice) : '-'}
          </FieldLabel>
          <Input
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
            placeholder={String(defaultPrice)}
          />
        </div>
        <div className="rounded-md border border-brand-200 bg-brand-50 px-3 py-2 text-sm">
          <span className="text-gray-600">Subtotal: </span>
          <span className="font-bold text-brand-700">
            {formatIDR(qtyNum * effectivePrice)}
          </span>
        </div>
        {error && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Batal
          </Button>
          <Button className="flex-1" onClick={handleAdd} disabled={!selected || qtyNum <= 0}>
            <Plus size={14} />
            Masukkan
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// =================================================================
// CUSTOMER SEARCH
// =================================================================

function CustomerSearch({
  selected,
  onSelect,
}: {
  selected: CustomerLite | null;
  onSelect: (c: CustomerLite | null) => void;
}) {
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<CustomerLite[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  // Debounced search.
  useEffect(() => {
    if (!open) return;
    const t = term.trim();
    if (t.length === 0) {
      // List recent customers when input empty
      setLoading(true);
      const ctrl = new AbortController();
      let cancelled = false;
      (async () => {
        const { data, error } = await supabase
          .from('customers')
          .select('id, name, phone, debt_balance')
          .eq('is_active', 1)
          .order('name')
          .limit(20)
          .abortSignal(ctrl.signal);
        if (cancelled) return;
        setLoading(false);
        if (error) return;
        setResults(data || []);
      })();
      return () => {
        cancelled = true;
        ctrl.abort();
      };
    }
    setLoading(true);
    const handle = setTimeout(async () => {
      const { data, error } = await supabase
        .from('customers')
        .select('id, name, phone, debt_balance')
        .eq('is_active', 1)
        .ilike('name', `%${t}%`)
        .limit(20);
      setLoading(false);
      if (error) {
        toastError(error.message);
        return;
      }
      setResults(data || []);
    }, 250);
    return () => clearTimeout(handle);
  }, [term, open]);

  if (selected) {
    return (
      <div className="flex items-center justify-between rounded-md border border-brand-200 bg-brand-50 px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-gray-900">{selected.name}</p>
          <p className="text-xs text-gray-500">
            {selected.phone || 'No HP -'}
            {selected.debt_balance > 0 && (
              <span className="ml-2 text-amber-700">
                utang {formatIDR(selected.debt_balance)}
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="text-gray-400 hover:text-red-600"
          aria-label="Hapus pelanggan"
        >
          <X size={14} />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="relative">
        <Search
          size={14}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <Input
          placeholder="Cari nama pelanggan..."
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onFocus={() => setOpen(true)}
          className="pl-9"
        />
      </div>
      {open && (
        <div className="mt-1 max-h-60 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex items-center justify-center py-4">
              <Loading size={16} />
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-4 text-center text-sm text-gray-500">
              <UserPlus size={20} className="mx-auto mb-1 text-gray-300" />
              Pelanggan ga ketemu.{' '}
              <Link to="/customers" className="text-brand-700 underline">
                Tambahin
              </Link>
              ?
            </div>
          ) : (
            results.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onSelect(c);
                  setOpen(false);
                  setTerm('');
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-gray-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900">{c.name}</p>
                  <p className="text-xs text-gray-500">{c.phone || 'No HP -'}</p>
                </div>
                {c.debt_balance > 0 && (
                  <span className="ml-2 shrink-0 rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                    {formatIDR(c.debt_balance)}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
