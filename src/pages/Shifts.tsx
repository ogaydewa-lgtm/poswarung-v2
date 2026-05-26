import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  ClipboardList,
  Banknote,
  LogOut,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, formatDateTimeID, cn } from '../lib/utils';
import { toastSuccess, toastError } from '../lib/toast';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel, Textarea } from '../components/ui/Input';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Loading';

type Shift = {
  id: string;
  user_id: string;
  cashier_name: string;
  start_time: string;
  end_time: string | null;
  opening_cash: number;
  closing_cash: number | null;
  cash_difference: number | null;
  total_sales: number;
  total_cash: number;
  total_qris: number;
  total_debt: number;
  total_transactions: number;
  status: string;
  notes: string | null;
};

const PAGE_SIZE = 25;

export function Shifts() {
  const { user, tenantId } = useAuth();
  const [myOpenShift, setMyOpenShift] = useState<Shift | null>(null);
  const [history, setHistory] = useState<Shift[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showOpen, setShowOpen] = useState(false);
  const [showClose, setShowClose] = useState(false);

  const fetchData = useCallback(async () => {
    if (!tenantId || !user) return;
    setLoading(true);
    try {
      const offset = page * PAGE_SIZE;
      const [openRes, histRes] = await Promise.all([
        supabase
          .from('cash_shifts')
          .select('*')
          .eq('status', 'OPEN')
          .eq('user_id', user.id)
          .order('start_time', { ascending: false })
          .limit(1),
        supabase
          .from('cash_shifts')
          .select('*', { count: 'exact' })
          .order('start_time', { ascending: false })
          .range(offset, offset + PAGE_SIZE - 1),
      ]);
      if (openRes.error) throw openRes.error;
      if (histRes.error) throw histRes.error;
      setMyOpenShift((openRes.data?.[0] as Shift | undefined) || null);
      setHistory((histRes.data || []) as Shift[]);
      setTotalCount(histRes.count || 0);
    } catch (e) {
      toastError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tenantId, user, page]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Sesi Shift</h1>
        <p className="text-sm text-gray-500">
          Kelola buka/tutup shift kasir. Penting buat lacak duit kas.
        </p>
      </div>

      {loading && !myOpenShift && history.length === 0 ? (
        <PageLoader />
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-gray-900">
                  <Clock size={16} />
                  Shift Lo
                </div>
                <span
                  className={cn(
                    'rounded-md px-2 py-0.5 text-xs font-semibold',
                    myOpenShift
                      ? 'bg-green-100 text-green-700'
                      : 'bg-gray-100 text-gray-600',
                  )}
                >
                  {myOpenShift ? 'AKTIF' : 'BELUM BUKA'}
                </span>
              </div>
            </CardHeader>
            <CardBody>
              {myOpenShift ? (
                <OpenShiftPanel
                  shift={myOpenShift}
                  onCloseClick={() => setShowClose(true)}
                />
              ) : (
                <div className="space-y-3 py-4 text-center">
                  <p className="text-sm text-gray-500">
                    Buka shift dulu sebelum mulai kasir.
                  </p>
                  <Button size="lg" onClick={() => setShowOpen(true)}>
                    <Clock size={16} />
                    Buka Shift
                  </Button>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 font-semibold text-gray-900">
                <ClipboardList size={16} />
                Riwayat Shift
              </div>
            </CardHeader>
            {history.length === 0 ? (
              <div className="px-4 py-12 text-center text-sm text-gray-500">
                Belum ada riwayat shift.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">Kasir</th>
                      <th className="px-4 py-2 text-left font-medium">Mulai</th>
                      <th className="px-4 py-2 text-left font-medium">Selesai</th>
                      <th className="px-4 py-2 text-right font-medium">Tx</th>
                      <th className="px-4 py-2 text-right font-medium">Penjualan</th>
                      <th className="px-4 py-2 text-right font-medium">Kas Awal</th>
                      <th className="px-4 py-2 text-right font-medium">Kas Akhir</th>
                      <th className="px-4 py-2 text-right font-medium">Selisih</th>
                      <th className="px-4 py-2 text-center font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {history.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-2 font-medium text-gray-900">
                          {s.cashier_name}
                        </td>
                        <td className="px-4 py-2 text-gray-500">
                          {formatDateTimeID(s.start_time)}
                        </td>
                        <td className="px-4 py-2 text-gray-500">
                          {s.end_time ? formatDateTimeID(s.end_time) : '-'}
                        </td>
                        <td className="px-4 py-2 text-right">
                          {s.total_transactions}
                        </td>
                        <td className="px-4 py-2 text-right font-medium">
                          {formatIDR(s.total_sales)}
                        </td>
                        <td className="px-4 py-2 text-right">
                          {formatIDR(s.opening_cash)}
                        </td>
                        <td className="px-4 py-2 text-right">
                          {s.closing_cash != null
                            ? formatIDR(s.closing_cash)
                            : '-'}
                        </td>
                        <td
                          className={cn(
                            'px-4 py-2 text-right font-medium',
                            s.cash_difference != null && s.cash_difference < 0
                              ? 'text-red-600'
                              : s.cash_difference != null && s.cash_difference > 0
                                ? 'text-green-700'
                                : '',
                          )}
                        >
                          {s.cash_difference != null
                            ? formatIDR(s.cash_difference)
                            : '-'}
                        </td>
                        <td className="px-4 py-2 text-center">
                          <span
                            className={cn(
                              'rounded-md px-2 py-0.5 text-xs font-semibold',
                              s.status === 'OPEN'
                                ? 'bg-green-100 text-green-700'
                                : 'bg-gray-100 text-gray-600',
                            )}
                          >
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {totalPages > 1 && (
                  <div className="flex items-center justify-between border-t border-gray-200 px-4 py-2 text-sm text-gray-600">
                    <span>
                      Hal. {page + 1} / {totalPages} · {totalCount} total
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                        disabled={page === 0}
                      >
                        <ChevronLeft size={14} />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setPage((p) => Math.min(totalPages - 1, p + 1))
                        }
                        disabled={page >= totalPages - 1}
                      >
                        <ChevronRight size={14} />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </>
      )}

      {showOpen && (
        <OpenShiftModal
          onClose={() => setShowOpen(false)}
          onOpened={() => {
            setShowOpen(false);
            fetchData();
          }}
        />
      )}

      {showClose && myOpenShift && (
        <CloseShiftModal
          shift={myOpenShift}
          onClose={() => setShowClose(false)}
          onClosed={() => {
            setShowClose(false);
            fetchData();
          }}
        />
      )}
    </div>
  );
}

function OpenShiftPanel({
  shift,
  onCloseClick,
}: {
  shift: Shift;
  onCloseClick: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <StatBox label="Kas Awal" value={formatIDR(shift.opening_cash)} />
        <StatBox label="Transaksi" value={String(shift.total_transactions)} />
        <StatBox
          label="Penjualan"
          value={formatIDR(shift.total_sales)}
          accent="text-green-700"
        />
        <StatBox label="Uang Tunai" value={formatIDR(shift.total_cash)} />
        <StatBox label="QRIS" value={formatIDR(shift.total_qris)} />
        <StatBox
          label="Utang"
          value={formatIDR(shift.total_debt)}
          accent="text-amber-700"
        />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex-1 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
          <p className="text-xs text-gray-500">Mulai shift</p>
          <p className="font-medium text-gray-900">
            {formatDateTimeID(shift.start_time)} · {shift.cashier_name}
          </p>
        </div>
        <Button variant="danger" onClick={onCloseClick}>
          <LogOut size={16} />
          Tutup Shift
        </Button>
      </div>
    </div>
  );
}

function StatBox({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="rounded-md border border-gray-200 bg-white p-3">
      <p className="text-[11px] uppercase tracking-wide text-gray-500">
        {label}
      </p>
      <p className={cn('mt-1 text-sm font-bold text-gray-900', accent)}>
        {value}
      </p>
    </div>
  );
}

function OpenShiftModal({
  onClose,
  onOpened,
}: {
  onClose: () => void;
  onOpened: () => void;
}) {
  const { user } = useAuth();
  const defaultCashier = useMemo(() => {
    const userMeta = (user?.user_metadata || {}) as Record<string, unknown>;
    if (typeof userMeta.owner_name === 'string' && userMeta.owner_name)
      return userMeta.owner_name;
    if (typeof userMeta.full_name === 'string' && userMeta.full_name)
      return userMeta.full_name;
    return user?.email || '';
  }, [user]);

  const [openingCash, setOpeningCash] = useState('');
  const [cashierName, setCashierName] = useState(defaultCashier);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErr(null);
    if (!cashierName.trim()) {
      setErr('Nama kasir wajib diisi');
      return;
    }
    const num = Number(openingCash.replace(/\D/g, '')) || 0;
    setSaving(true);
    try {
      const { error } = await supabase.rpc(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        'open_shift' as any,
        {
          p_opening_cash: num,
          p_cashier_name: cashierName.trim(),
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
      );
      if (error) throw error;
      toastSuccess('Shift dibuka');
      onOpened();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Buka Shift Baru">
      <div className="space-y-3 p-4">
        <div>
          <FieldLabel>Nama Kasir</FieldLabel>
          <Input
            value={cashierName}
            onChange={(e) => setCashierName(e.target.value)}
            placeholder="Nama kasir"
          />
        </div>
        <div>
          <FieldLabel>Kas Awal (Rp)</FieldLabel>
          <Input
            inputMode="numeric"
            value={openingCash ? Number(openingCash).toLocaleString('id-ID') : ''}
            onChange={(e) =>
              setOpeningCash(e.target.value.replace(/\D/g, ''))
            }
            placeholder="0"
            className="text-right text-lg font-semibold"
            autoFocus
          />
          <p className="mt-1 text-xs text-gray-500">
            Misal: laci kas awal Rp 100.000
          </p>
        </div>
        {err && (
          <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {err}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button onClick={handleSubmit} disabled={saving || !cashierName.trim()}>
            {saving ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Banknote size={14} />
            )}
            Mulai Shift
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function CloseShiftModal({
  shift,
  onClose,
  onClosed,
}: {
  shift: Shift;
  onClose: () => void;
  onClosed: () => void;
}) {
  const [closingCash, setClosingCash] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const expectedCash = shift.opening_cash + shift.total_cash;
  const numClosing = Number(closingCash.replace(/\D/g, '')) || 0;
  const diff = numClosing - expectedCash;

  const handleSubmit = async () => {
    setErr(null);
    setSaving(true);
    try {
      const { error } = await supabase.rpc(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        'close_shift' as any,
        {
          p_shift_id: shift.id,
          p_closing_cash: numClosing,
          p_notes: notes.trim() || null,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
      );
      if (error) throw error;
      toastSuccess('Shift ditutup');
      onClosed();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Tutup Shift">
      <div className="space-y-3 p-4">
        <div className="rounded-md border border-gray-200 bg-gray-50 p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Kas Awal</span>
            <span>{formatIDR(shift.opening_cash)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">+ Penjualan Tunai</span>
            <span>{formatIDR(shift.total_cash)}</span>
          </div>
          <div className="mt-1 flex justify-between border-t border-gray-300 pt-1 font-semibold">
            <span>Seharusnya</span>
            <span>{formatIDR(expectedCash)}</span>
          </div>
        </div>

        <div>
          <FieldLabel>Kas Akhir (Rp)</FieldLabel>
          <Input
            inputMode="numeric"
            value={closingCash ? Number(closingCash).toLocaleString('id-ID') : ''}
            onChange={(e) => setClosingCash(e.target.value.replace(/\D/g, ''))}
            placeholder="0"
            className="text-right text-lg font-semibold"
            autoFocus
          />
        </div>

        {closingCash !== '' && (
          <div
            className={cn(
              'rounded-md px-3 py-2 text-sm',
              diff === 0
                ? 'bg-gray-100 text-gray-700'
                : diff > 0
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-700',
            )}
          >
            Selisih:{' '}
            <span className="font-semibold">
              {diff > 0 ? '+' : ''}
              {formatIDR(diff)}
            </span>{' '}
            {diff === 0 ? '(pas)' : diff > 0 ? '(lebih)' : '(kurang)'}
          </div>
        )}

        <div>
          <FieldLabel>Catatan</FieldLabel>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Opsional, misal: ada koreksi receh"
            rows={2}
          />
        </div>

        {err && (
          <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {err}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button
            variant="danger"
            onClick={handleSubmit}
            disabled={saving || closingCash === ''}
          >
            {saving ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <LogOut size={14} />
            )}
            Tutup Shift Sekarang
          </Button>
        </div>
      </div>
    </Modal>
  );
}
