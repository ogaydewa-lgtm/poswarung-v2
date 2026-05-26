import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  HandCoins,
  Wallet,
  ArrowDownRight,
  ArrowUpRight,
  Loader2,
  MessageCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, formatDateTimeID } from '../lib/utils';
import { toastSuccess, toastError } from '../lib/toast';
import { Button } from '../components/ui/Button';
import { Input, Select, FieldLabel, Textarea } from '../components/ui/Input';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { Empty } from '../components/ui/Empty';
import { PageLoader } from '../components/ui/Loading';

type Debtor = {
  id: string;
  name: string;
  phone: string | null;
  debt_balance: number;
};

type Movement = {
  id: string;
  movement_type: string;
  amount: number;
  balance_after: number;
  note: string | null;
  created_at: string;
};

type PaymentMethod = 'cash' | 'qris' | 'transfer';

export function Debts() {
  const { tenantId } = useAuth();
  const [debtors, setDebtors] = useState<Debtor[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Debtor | null>(null);

  const fetchDebtors = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('id, name, phone, debt_balance')
        .eq('is_active', 1)
        .gt('debt_balance', 0)
        .order('debt_balance', { ascending: false });
      if (error) throw error;
      setDebtors(data || []);
    } catch (e) {
      toastError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    fetchDebtors();
  }, [fetchDebtors]);

  const totals = useMemo(() => {
    return {
      sum: debtors.reduce((acc, d) => acc + (d.debt_balance || 0), 0),
      count: debtors.length,
    };
  }, [debtors]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Utang / Piutang</h1>
        <p className="text-sm text-gray-500">
          Cek siapa yg ngutang & riwayat pembayaran.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardBody>
            <p className="text-xs text-gray-500">Total Piutang</p>
            <p className="mt-1 text-xl font-bold text-amber-600">
              {formatIDR(totals.sum)}
            </p>
            <p className="mt-0.5 text-xs text-gray-500">
              {totals.count} pelanggan ngutang
            </p>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 font-semibold text-gray-900">
            <HandCoins size={16} className="text-amber-600" />
            Pelanggan Ngutang
          </div>
        </CardHeader>
        {loading ? (
          <PageLoader />
        ) : debtors.length === 0 ? (
          <div className="p-6">
            <Empty
              icon={<HandCoins size={32} />}
              title="Mantap, ga ada yg ngutang"
              description="Semua pelanggan lunas. Pertahankan."
            />
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {debtors.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-2 px-4 py-3"
              >
                <button
                  onClick={() => setSelected(d)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="font-medium text-gray-900">{d.name}</p>
                  {d.phone && (
                    <p className="text-xs text-gray-500">{d.phone}</p>
                  )}
                </button>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-sm font-semibold text-amber-800">
                    {formatIDR(d.debt_balance)}
                  </span>
                  {d.phone && (
                    <a
                      href={`https://wa.me/${(d.phone || '')
                        .replace(/\D/g, '')
                        .replace(
                          /^0/,
                          '62',
                        )}?text=${encodeURIComponent(
                        `Halo ${d.name}, mengingatkan utang sebesar ${formatIDR(d.debt_balance)} di warung. Makasih.`,
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
                      title="Ingatkan via WhatsApp"
                    >
                      <MessageCircle size={14} />
                    </a>
                  )}
                  <Button size="sm" onClick={() => setSelected(d)}>
                    Bayar
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {selected && (
        <DebtorDetailModal
          debtor={selected}
          onClose={() => setSelected(null)}
          onPaid={() => {
            setSelected(null);
            fetchDebtors();
          }}
        />
      )}
    </div>
  );
}

function DebtorDetailModal({
  debtor,
  onClose,
  onPaid,
}: {
  debtor: Debtor;
  onClose: () => void;
  onPaid: () => void;
}) {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loadingMov, setLoadingMov] = useState(true);
  const [showPay, setShowPay] = useState(false);

  const fetchMovements = useCallback(async () => {
    setLoadingMov(true);
    try {
      const { data, error } = await supabase
        .from('debt_movements')
        .select('id, movement_type, amount, balance_after, note, created_at')
        .eq('customer_id', debtor.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      setMovements(data || []);
    } catch (e) {
      toastError((e as Error).message);
    } finally {
      setLoadingMov(false);
    }
  }, [debtor.id]);

  useEffect(() => {
    fetchMovements();
  }, [fetchMovements]);

  return (
    <Modal open onClose={onClose} title={debtor.name} size="lg">
      <div className="space-y-4 p-4">
        <div className="rounded-md bg-amber-50 px-3 py-2 text-sm">
          <p className="text-xs text-amber-700">Sisa utang saat ini</p>
          <p className="text-lg font-bold text-amber-800">
            {formatIDR(debtor.debt_balance)}
          </p>
        </div>

        <div className="flex justify-end">
          <Button onClick={() => setShowPay(true)}>
            <HandCoins size={14} />
            Bayar
          </Button>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-gray-700">Riwayat Mutasi</p>
          {loadingMov ? (
            <PageLoader />
          ) : movements.length === 0 ? (
            <p className="rounded-md border border-dashed border-gray-200 bg-white p-4 text-center text-sm text-gray-500">
              Belum ada mutasi.
            </p>
          ) : (
            <div className="max-h-80 divide-y divide-gray-200 overflow-y-auto rounded-md border border-gray-200">
              {movements.map((m) => {
                const isPayment = m.movement_type === 'PAYMENT';
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-gray-700">{m.note || '-'}</p>
                      <p className="text-xs text-gray-500">
                        {formatDateTimeID(m.created_at)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={`inline-flex items-center gap-1 text-sm font-bold ${isPayment ? 'text-green-700' : 'text-amber-700'}`}
                      >
                        {isPayment ? (
                          <ArrowDownRight size={12} />
                        ) : (
                          <ArrowUpRight size={12} />
                        )}
                        {formatIDR(m.amount)}
                      </p>
                      <p className="text-[10px] text-gray-500">
                        sisa {formatIDR(m.balance_after)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {showPay && (
        <PayDebtModal
          debtor={debtor}
          onClose={() => setShowPay(false)}
          onPaid={onPaid}
        />
      )}
    </Modal>
  );
}

function PayDebtModal({
  debtor,
  onClose,
  onPaid,
}: {
  debtor: Debtor;
  onClose: () => void;
  onPaid: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const numAmount = Number(amount.replace(/\D/g, '')) || 0;

  const handleSubmit = async () => {
    setErr(null);
    if (numAmount <= 0) {
      setErr('Jumlah harus > 0');
      return;
    }
    if (numAmount > debtor.debt_balance) {
      setErr(`Maksimal ${formatIDR(debtor.debt_balance)}`);
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.rpc(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        'pay_debt' as any,
        {
          p_customer_id: debtor.id,
          p_amount: numAmount,
          p_payment_method: method,
          p_notes: note.trim() || null,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } as any,
      );
      if (error) throw error;
      toastSuccess('Pembayaran dicatat');
      onPaid();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Bayar Utang">
      <div className="space-y-3 p-4">
        <p className="text-sm text-gray-600">
          {debtor.name} — sisa utang{' '}
          <span className="font-semibold">{formatIDR(debtor.debt_balance)}</span>
        </p>

        <div>
          <FieldLabel>Jumlah Bayar (Rp)</FieldLabel>
          <Input
            inputMode="numeric"
            value={amount ? Number(amount).toLocaleString('id-ID') : ''}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
            placeholder="0"
            className="text-right text-lg font-semibold"
            autoFocus
          />
          <button
            type="button"
            onClick={() => setAmount(String(debtor.debt_balance))}
            className="mt-1 text-xs text-brand-600 hover:underline"
          >
            Lunasin semua ({formatIDR(debtor.debt_balance)})
          </button>
        </div>

        <div>
          <FieldLabel>Metode</FieldLabel>
          <Select
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
          >
            <option value="cash">Tunai (Cash)</option>
            <option value="qris">QRIS</option>
            <option value="transfer">Transfer</option>
          </Select>
        </div>

        <div>
          <FieldLabel>Catatan</FieldLabel>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Opsional"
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
          <Button onClick={handleSubmit} disabled={saving || numAmount <= 0}>
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Wallet size={14} />}
            Catat Pembayaran
          </Button>
        </div>
      </div>
    </Modal>
  );
}
