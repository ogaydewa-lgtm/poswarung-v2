/**
 * Calendar (Kalender Omzet) — monthly heatmap, click day → detail modal.
 * Compute today di WIB biar konsisten.
 */
import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Receipt, Frown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardBody } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { PageLoader } from '../components/ui/Loading';
import { formatIDR, formatDateTimeID, cn } from '../lib/utils';

const WEEKDAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTH_LABELS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

type TxRow = {
  id: string;
  invoice_no: string;
  total: number;
  payment_method: string;
  created_at: string;
};

type DailyAgg = {
  date: string;
  total: number;
  count: number;
};

function todayWIB(): { yyyy: number; mm: number; dd: number; str: string } {
  const str = new Date().toLocaleString('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const [yyyy, mm, dd] = str.split('-').map((n) => parseInt(n, 10));
  return { yyyy, mm, dd, str };
}

function monthBounds(year: number, month: number) {
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  // first day of next month
  const next = new Date(year, month, 1);
  const end = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`;
  return { start, end };
}

export function Calendar() {
  const { tenantId } = useAuth();
  const today = todayWIB();

  const [year, setYear] = useState(today.yyyy);
  const [month, setMonth] = useState(today.mm); // 1-12

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aggMap, setAggMap] = useState<Map<string, DailyAgg>>(new Map());

  // Modal state
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dayTx, setDayTx] = useState<TxRow[] | null>(null);
  const [dayLoading, setDayLoading] = useState(false);

  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { start, end } = monthBounds(year, month);
        // Fetch all transactions in month (RLS filter by tenant)
        const { data, error: err } = await supabase
          .from('transactions')
          .select('total, created_at')
          .eq('is_void', 0)
          .gte('created_at', `${start}T00:00:00+07:00`)
          .lt('created_at', `${end}T00:00:00+07:00`)
          .order('created_at', { ascending: true });
        if (cancelled) return;
        if (err) throw err;
        const map = new Map<string, DailyAgg>();
        for (const r of data || []) {
          // bucket by WIB date
          const dateStr = new Date(r.created_at).toLocaleString('en-CA', {
            timeZone: 'Asia/Jakarta',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          });
          const cur = map.get(dateStr) || { date: dateStr, total: 0, count: 0 };
          cur.total += r.total || 0;
          cur.count += 1;
          map.set(dateStr, cur);
        }
        setAggMap(map);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tenantId, year, month]);

  const daysInMonth = useMemo(() => new Date(year, month, 0).getDate(), [year, month]);
  const firstDayOfWeek = useMemo(() => new Date(year, month - 1, 1).getDay(), [year, month]);

  const maxValue = useMemo(() => {
    let m = 0;
    for (const v of aggMap.values()) if (v.total > m) m = v.total;
    return m;
  }, [aggMap]);

  const totalMonth = useMemo(() => {
    let t = 0;
    let c = 0;
    for (const v of aggMap.values()) {
      t += v.total;
      c += v.count;
    }
    return { t, c };
  }, [aggMap]);

  const cells: Array<{ date: string; day: number; isCurrentMonth: boolean }> = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push({ date: '', day: 0, isCurrentMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ date, day: d, isCurrentMonth: true });
  }
  while (cells.length < 42) cells.push({ date: '', day: 0, isCurrentMonth: false });

  const intensityClass = (v: number) => {
    if (v <= 0) return 'bg-white';
    const pct = maxValue > 0 ? v / maxValue : 0;
    if (pct < 0.2) return 'bg-brand-50';
    if (pct < 0.4) return 'bg-brand-100';
    if (pct < 0.6) return 'bg-brand-200';
    if (pct < 0.8) return 'bg-brand-400 text-white';
    return 'bg-brand-600 text-white';
  };

  const goPrev = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else setMonth((m) => m - 1);
  };
  const goNext = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else setMonth((m) => m + 1);
  };
  const goToday = () => {
    setYear(today.yyyy);
    setMonth(today.mm);
  };

  const openDay = async (date: string) => {
    setSelectedDate(date);
    setDayTx(null);
    setDayLoading(true);
    const { data, error: err } = await supabase
      .from('transactions')
      .select('id, invoice_no, total, payment_method, created_at')
      .eq('is_void', 0)
      .gte('created_at', `${date}T00:00:00+07:00`)
      .lt('created_at', `${date}T23:59:59+07:00`)
      .order('created_at', { ascending: false });
    setDayLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setDayTx(data || []);
  };

  if (loading && aggMap.size === 0) return <PageLoader />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <CalendarDays size={22} className="text-brand-600" />
            Kalender Omzet
          </h1>
          <p className="mt-1 text-sm text-gray-500">Heatmap omzet harian. Klik tanggal buat detail.</p>
        </div>
      </div>

      {/* Month navigator */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={goPrev} aria-label="Previous month">
            <ChevronLeft size={16} />
          </Button>
          <h2 className="min-w-[160px] text-center text-lg font-semibold text-gray-900">
            {MONTH_LABELS[month - 1]} {year}
          </h2>
          <Button variant="outline" size="sm" onClick={goNext} aria-label="Next month">
            <ChevronRight size={16} />
          </Button>
        </div>
        <Button variant="outline" size="sm" onClick={goToday}>
          <CalendarDays size={14} />
          Hari Ini
        </Button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <SummaryCard label="Omzet Bulan Ini" value={formatIDR(totalMonth.t)} />
        <SummaryCard label="Total Transaksi" value={String(totalMonth.c)} />
        <SummaryCard
          label="Rata-rata / Tx"
          value={totalMonth.c > 0 ? formatIDR(totalMonth.t / totalMonth.c) : '-'}
        />
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Calendar grid */}
      <Card>
        <CardBody>
          <div className="mb-2 grid grid-cols-7 gap-1.5">
            {WEEKDAY_LABELS.map((w, i) => (
              <div
                key={w}
                className={cn(
                  'py-1 text-center text-[11px] font-semibold uppercase',
                  i === 0 || i === 6 ? 'text-red-500' : 'text-gray-500',
                )}
              >
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((c, idx) => {
              if (!c.isCurrentMonth) {
                return <div key={idx} className="aspect-square" />;
              }
              const row = aggMap.get(c.date);
              const value = row?.total || 0;
              const isToday = c.date === today.str;
              return (
                <button
                  key={c.date}
                  type="button"
                  onClick={() => openDay(c.date)}
                  className={cn(
                    'aspect-square rounded-md border border-gray-200 p-1.5 text-left transition-all',
                    'flex flex-col justify-between hover:ring-2 hover:ring-brand-300',
                    intensityClass(value),
                    isToday && 'ring-2 ring-brand-600',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{c.day}</span>
                    {isToday && <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />}
                  </div>
                  {value > 0 ? (
                    <div className="text-[9px] font-bold leading-tight">
                      {(value / 1000).toFixed(0)}k
                      <br />
                      {row?.count}tx
                    </div>
                  ) : (
                    <span className="text-[9px] text-gray-400">-</span>
                  )}
                </button>
              );
            })}
          </div>
        </CardBody>
      </Card>

      {/* Day detail modal */}
      <Modal
        open={!!selectedDate}
        onClose={() => setSelectedDate(null)}
        title={selectedDate ? `Detail ${selectedDate}` : ''}
        size="lg"
      >
        <div className="p-4">
          {dayLoading && <p className="text-sm text-gray-500">Memuat…</p>}
          {!dayLoading && dayTx && dayTx.length === 0 && (
            <div className="py-8 text-center">
              <Frown size={32} className="mx-auto text-gray-300" />
              <p className="mt-2 text-sm text-gray-500">Ga ada transaksi tanggal ini.</p>
            </div>
          )}
          {!dayLoading && dayTx && dayTx.length > 0 && (
            <div className="space-y-3">
              <div className="rounded-md bg-gray-50 px-3 py-2 text-sm">
                <span className="text-gray-500">Total: </span>
                <span className="font-bold text-gray-900">
                  {formatIDR(dayTx.reduce((a, t) => a + (t.total || 0), 0))}
                </span>
                <span className="ml-3 text-gray-500">{dayTx.length} transaksi</span>
              </div>
              <div className="divide-y divide-gray-100 rounded-md border border-gray-200">
                {dayTx.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-medium text-gray-900">
                        <Receipt size={14} className="text-gray-400" />
                        {tx.invoice_no}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {formatDateTimeID(tx.created_at)} · {tx.payment_method}
                      </p>
                    </div>
                    <p className="font-bold text-gray-900">{formatIDR(tx.total)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-1 text-lg font-bold text-gray-900">{value}</p>
    </div>
  );
}
