/**
 * Transactions page — riwayat transaksi dgn filter + pagination.
 *
 * Row click → detail modal (items + actions: Cetak Struk, Void).
 * Void via RPC `void_transaction(p_transaction_id, p_reason)`. Owner/superadmin only.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Receipt, Search, Printer, Ban, ChevronLeft, ChevronRight } from 'lucide-react';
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

type Tx = {
  id: string;
  invoice_no: string;
  total: number;
  subtotal: number;
  discount: number;
  paid_amount: number;
  change_amount: number;
  payment_method: string;
  payment_status: string;
  cashier_name: string | null;
  notes: string | null;
  is_void: number;
  void_reason: string | null;
  voided_at: string | null;
  created_at: string;
  customer: { id: string; name: string } | null;
  items: {
    id: string;
    product_name: string;
    unit_name: string;
    qty: number;
    qty_in_base: number;
    unit_price: number;
    discount: number;
    subtotal: number;
  }[];
};

const PAGE_SIZE = 25;

export function Transactions() {
  const { tenantId, role } = useAuth();
  const canVoid = role === 'owner' || role === 'superadmin';

  const [from, setFrom] = useState(todayISO());
  const [to, setTo] = useState(todayISO());
  const [status, setStatus] = useState<'ALL' | 'PAID' | 'DEBT' | 'PARTIAL'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<Tx[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [selected, setSelected] = useState<Tx | null>(null);

  const fetchData = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setErr(null);
    try {
      const startISO = `${from}T00:00:00+07:00`;
      const endISO = `${to}T23:59:59+07:00`;

      let q = supabase
        .from('transactions')
        .select(
          'id, invoice_no, total, subtotal, discount, paid_amount, change_amount, payment_method, payment_status, cashier_name, notes, is_void, void_reason, voided_at, created_at, customer:customers(id, name), items:transaction_items(id, product_name, unit_name, qty, qty_in_base, unit_price, discount, subtotal)',
          { count: 'exact' },
        )
        .gte('created_at', startISO)
        .lte('created_at', endISO)
        .order('created_at', { ascending: false });

      if (status !== 'ALL') q = q.eq('payment_status', status);
      if (search.trim()) {
        // search invoice_no — exact-ish via ilike
        q = q.ilike('invoice_no', `%${search.trim()}%`);
      }

      const offset = (page - 1) * PAGE_SIZE;
      q = q.range(offset, offset + PAGE_SIZE - 1);

      const { data, error, count: c } = await q;
      if (error) throw error;
      setRows((data || []) as unknown as Tx[]);
      setCount(c ?? 0);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tenantId, from, to, status, search, page]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Riwayat Transaksi</h1>
        <p className="text-sm text-gray-500">List semua transaksi.</p>
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <FieldLabel>Dari</FieldLabel>
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm"
          />
        </div>
        <div>
          <FieldLabel>Sampai</FieldLabel>
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm"
          />
        </div>
        <div>
          <FieldLabel>Status</FieldLabel>
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as 'ALL' | 'PAID' | 'DEBT' | 'PARTIAL');
              setPage(1);
            }}
          >
            <option value="ALL">Semua</option>
            <option value="PAID">Lunas</option>
            <option value="DEBT">Utang</option>
            <option value="PARTIAL">Sebagian</option>
          </Select>
        </div>
        <div>
          <FieldLabel>Cari Invoice</FieldLabel>
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-2 text-gray-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="INV-XXXXX"
              className="pl-8"
            />
          </div>
        </div>
      </div>

      {err && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-900">
              {count} transaksi · page {page}/{totalPages}
            </h2>
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} />
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardBody className="p-0">
          {loading ? (
            <PageLoader />
          ) : rows.length === 0 ? (
            <div className="p-6">
              <Empty icon={<Receipt size={28} />} title="Belum ada transaksi" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium">Invoice</th>
                    <th className="px-4 py-2 text-left font-medium">Waktu</th>
                    <th className="px-4 py-2 text-left font-medium">Kasir / Customer</th>
                    <th className="px-4 py-2 text-center font-medium">Metode</th>
                    <th className="px-4 py-2 text-center font-medium">Status</th>
                    <th className="px-4 py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {rows.map((t) => (
                    <tr
                      key={t.id}
                      className="cursor-pointer hover:bg-gray-50"
                      onClick={() => setSelected(t)}
                    >
                      <td className="px-4 py-2 font-mono text-xs">
                        {t.invoice_no}
                        {t.is_void === 1 && (
                          <span className="ml-1 rounded bg-red-100 px-1 py-0.5 text-[10px] font-semibold text-red-700">
                            VOID
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-gray-500">{formatDateTimeID(t.created_at)}</td>
                      <td className="px-4 py-2">
                        <div className="font-medium text-gray-900">{t.cashier_name || '-'}</div>
                        {t.customer && (
                          <div className="text-xs text-gray-500">→ {t.customer.name}</div>
                        )}
                      </td>
                      <td className="px-4 py-2 text-center">
                        <span className="rounded border border-gray-300 px-1.5 py-0.5 text-[10px] font-medium">
                          {t.payment_method}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-center">
                        <StatusBadge status={t.payment_status} />
                      </td>
                      <td className="px-4 py-2 text-right font-semibold">{formatIDR(t.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>

      {selected && (
        <TxDetailModal
          tx={selected}
          canVoid={canVoid}
          onClose={() => setSelected(null)}
          onVoided={() => {
            setSelected(null);
            fetchData();
          }}
        />
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cfg: Record<string, string> = {
    PAID: 'bg-emerald-100 text-emerald-700',
    DEBT: 'bg-amber-100 text-amber-700',
    PARTIAL: 'bg-blue-100 text-blue-700',
  };
  const cls = cfg[status] || 'bg-gray-100 text-gray-700';
  return (
    <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${cls}`}>{status}</span>
  );
}

function TxDetailModal({
  tx,
  canVoid,
  onClose,
  onVoided,
}: {
  tx: Tx;
  canVoid: boolean;
  onClose: () => void;
  onVoided: () => void;
}) {
  const [voiding, setVoiding] = useState(false);
  const [showVoidForm, setShowVoidForm] = useState(false);
  const [reason, setReason] = useState('');

  const itemsTotal = useMemo(
    () => tx.items.reduce((a, i) => a + (i.subtotal || 0), 0),
    [tx.items],
  );

  const handlePrint = () => {
    // Simple browser print of a struk-style HTML
    const w = window.open('', '_blank', 'width=320,height=600');
    if (!w) {
      toastError('Browser blokir popup. Izinkan dulu.');
      return;
    }
    const lines = tx.items
      .map(
        (i) => `
        <tr>
          <td>${escapeHtml(i.product_name)}<br/><span style="color:#666;font-size:11px">${i.qty} ${escapeHtml(i.unit_name)} × ${formatIDR(i.unit_price)}</span></td>
          <td style="text-align:right">${formatIDR(i.subtotal)}</td>
        </tr>
      `,
      )
      .join('');
    w.document.write(`
      <html><head><title>Struk ${tx.invoice_no}</title>
      <style>
        body { font-family: monospace; padding: 8px; font-size: 12px; }
        h2 { text-align:center; margin: 2px 0; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 4px 0; vertical-align: top; }
        .total { border-top: 1px dashed #999; padding-top: 6px; margin-top: 6px; font-weight: bold; }
      </style></head>
      <body>
        <h2>POS Warung</h2>
        <p style="text-align:center; margin: 2px 0">${tx.invoice_no}</p>
        <p style="text-align:center; margin: 2px 0 8px">${formatDateTimeID(tx.created_at)}</p>
        <p>Kasir: ${escapeHtml(tx.cashier_name || '-')}</p>
        ${tx.customer ? `<p>Customer: ${escapeHtml(tx.customer.name)}</p>` : ''}
        <hr/>
        <table>${lines}</table>
        <div class="total">
          <div style="display:flex;justify-content:space-between"><span>Subtotal</span><span>${formatIDR(tx.subtotal)}</span></div>
          <div style="display:flex;justify-content:space-between"><span>Diskon</span><span>-${formatIDR(tx.discount)}</span></div>
          <div style="display:flex;justify-content:space-between"><span>Total</span><span>${formatIDR(tx.total)}</span></div>
          <div style="display:flex;justify-content:space-between"><span>Bayar (${tx.payment_method})</span><span>${formatIDR(tx.paid_amount)}</span></div>
          <div style="display:flex;justify-content:space-between"><span>Kembali</span><span>${formatIDR(tx.change_amount)}</span></div>
        </div>
        <p style="text-align:center; margin-top: 12px">Terima kasih</p>
      </body></html>
    `);
    w.document.close();
    setTimeout(() => {
      w.print();
    }, 100);
  };

  const handleVoid = async () => {
    if (!reason.trim()) {
      toastError('Alasan void wajib diisi');
      return;
    }
    const ok = await confirmAction('Void transaksi ini?', `${tx.invoice_no} · ${formatIDR(tx.total)}`);
    if (!ok) return;
    setVoiding(true);
    try {
      // void_transaction RPC: not in generated types — use raw rpc cast
      const { error } = await (supabase.rpc as unknown as (
        fn: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: unknown; error: { message: string } | null }>)('void_transaction', {
        p_transaction_id: tx.id,
        p_reason: reason.trim(),
      });
      if (error) throw new Error(error.message);
      toastSuccess('Transaksi di-void');
      onVoided();
    } catch (e) {
      toastError((e as Error).message);
    } finally {
      setVoiding(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`Detail ${tx.invoice_no}`} size="lg">
      <div className="space-y-3 p-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-xs text-gray-500">Waktu</div>
            <div className="font-medium">{formatDateTimeID(tx.created_at)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Kasir</div>
            <div className="font-medium">{tx.cashier_name || '-'}</div>
          </div>
          {tx.customer && (
            <div className="col-span-2">
              <div className="text-xs text-gray-500">Customer</div>
              <div className="font-medium">{tx.customer.name}</div>
            </div>
          )}
          <div>
            <div className="text-xs text-gray-500">Metode</div>
            <div className="font-medium">{tx.payment_method}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">Status</div>
            <StatusBadge status={tx.payment_status} />
          </div>
        </div>

        {tx.is_void === 1 && (
          <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            <strong>VOID</strong> {tx.voided_at && `· ${formatDateTimeID(tx.voided_at)}`}
            {tx.void_reason && <div className="mt-1 text-xs">Alasan: {tx.void_reason}</div>}
          </div>
        )}

        {/* Items */}
        <div className="overflow-x-auto rounded-md border border-gray-200">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Produk</th>
                <th className="px-3 py-2 text-right font-medium">Qty</th>
                <th className="px-3 py-2 text-right font-medium">Harga</th>
                <th className="px-3 py-2 text-right font-medium">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {tx.items.map((i) => (
                <tr key={i.id}>
                  <td className="px-3 py-2">{i.product_name}</td>
                  <td className="px-3 py-2 text-right">
                    {i.qty} {i.unit_name}
                  </td>
                  <td className="px-3 py-2 text-right">{formatIDR(i.unit_price)}</td>
                  <td className="px-3 py-2 text-right font-semibold">{formatIDR(i.subtotal)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-gray-200 bg-gray-50 text-sm">
              <tr>
                <td colSpan={3} className="px-3 py-2 text-right text-gray-500">
                  Subtotal item
                </td>
                <td className="px-3 py-2 text-right font-semibold">{formatIDR(itemsTotal)}</td>
              </tr>
              <tr>
                <td colSpan={3} className="px-3 py-2 text-right text-gray-500">
                  Diskon
                </td>
                <td className="px-3 py-2 text-right font-semibold text-amber-700">
                  -{formatIDR(tx.discount)}
                </td>
              </tr>
              <tr>
                <td colSpan={3} className="px-3 py-2 text-right font-semibold">
                  Total
                </td>
                <td className="px-3 py-2 text-right text-base font-bold">
                  {formatIDR(tx.total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {tx.notes && (
          <div className="rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-600">
            <strong>Catatan:</strong> {tx.notes}
          </div>
        )}

        {/* Actions */}
        {!showVoidForm ? (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Button variant="outline" onClick={handlePrint}>
              <Printer size={14} />
              Cetak Struk
            </Button>
            {canVoid && tx.is_void === 0 && (
              <Button variant="danger" onClick={() => setShowVoidForm(true)}>
                <Ban size={14} />
                Void
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-3">
            <div>
              <FieldLabel>Alasan void</FieldLabel>
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Misal: salah input"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowVoidForm(false);
                  setReason('');
                }}
                disabled={voiding}
              >
                Batal
              </Button>
              <Button variant="danger" onClick={handleVoid} disabled={voiding || !reason.trim()}>
                {voiding ? 'Memvoid…' : 'Konfirmasi Void'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
