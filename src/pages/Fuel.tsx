/**
 * Fuel page — manage fuel_tanks + record refill (REFILL), pakai movement_type 'REFILL'.
 *
 * Tabs: Tangki (list + actions) | Riwayat (fuel_movements).
 * RLS auto-filter by tenant_id; INSERT explicit tenant_id.
 */

import { useCallback, useEffect, useState } from 'react';
import {
  Fuel as FuelIcon,
  Plus,
  ArrowDownRight,
  History,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatIDR, formatDateTimeID } from '../lib/utils';
import { toastError, toastSuccess } from '../lib/toast';
import { Card, CardHeader, CardBody } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, FieldLabel, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Empty } from '../components/ui/Empty';
import { PageLoader } from '../components/ui/Loading';

type Tank = {
  id: string;
  name: string;
  capacity_liter: number;
  current_volume: number;
  cost_per_liter: number;
  sell_per_liter: number;
  is_active: number;
};

type Movement = {
  id: string;
  tank_id: string;
  movement_type: string;
  liter: number;
  cost_per_liter: number | null;
  sell_per_liter: number | null;
  total_amount: number | null;
  volume_after: number;
  note: string | null;
  created_at: string;
  tank?: { name: string } | null;
};

type Tab = 'tanks' | 'history';

export function Fuel() {
  const { tenantId, user } = useAuth();
  const [tab, setTab] = useState<Tab>('tanks');
  const [tanks, setTanks] = useState<Tank[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Tank | null>(null);
  const [refilling, setRefilling] = useState<Tank | null>(null);
  const [moveFilter, setMoveFilter] = useState<'ALL' | 'REFILL' | 'SALE'>('ALL');

  const fetchData = useCallback(async () => {
    if (!tenantId) return;
    setLoading(true);
    setErr(null);
    try {
      const [tankRes, mvRes] = await Promise.all([
        supabase
          .from('fuel_tanks')
          .select('id, name, capacity_liter, current_volume, cost_per_liter, sell_per_liter, is_active')
          .eq('is_active', 1)
          .order('name'),
        supabase
          .from('fuel_movements')
          .select(
            'id, tank_id, movement_type, liter, cost_per_liter, sell_per_liter, total_amount, volume_after, note, created_at, tank:fuel_tanks(name)',
          )
          .order('created_at', { ascending: false })
          .limit(50),
      ]);
      if (tankRes.error) throw tankRes.error;
      if (mvRes.error) throw mvRes.error;
      setTanks((tankRes.data || []) as Tank[]);
      setMovements((mvRes.data || []) as unknown as Movement[]);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredMovements =
    moveFilter === 'ALL' ? movements : movements.filter((m) => m.movement_type === moveFilter);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Bensin Eceran</h1>
          <p className="text-sm text-gray-500">Tangki, refill, dan riwayat mutasi.</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus size={14} />
          Tambah Tangki
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {[
          ['tanks', 'Tangki'],
          ['history', 'Riwayat'],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k as Tab)}
            className={
              tab === k
                ? 'border-b-2 border-brand-600 px-3 py-2 text-sm font-medium text-brand-700'
                : 'border-b-2 border-transparent px-3 py-2 text-sm text-gray-600 hover:text-gray-900'
            }
          >
            {label}
          </button>
        ))}
      </div>

      {err && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</div>}

      {loading ? (
        <PageLoader />
      ) : tab === 'tanks' ? (
        tanks.length === 0 ? (
          <Empty
            icon={<FuelIcon size={28} />}
            title="Belum ada tangki bensin"
            description="Tambahkan tangki buat mulai catat penjualan eceran."
            action={
              <Button onClick={() => setShowCreate(true)}>
                <Plus size={14} />
                Tambah Tangki
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tanks.map((t) => {
              const pct = t.capacity_liter > 0 ? (t.current_volume / t.capacity_liter) * 100 : 0;
              const low = pct < 20;
              return (
                <Card key={t.id}>
                  <CardBody>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-700">
                          <FuelIcon size={16} />
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">{t.name}</p>
                          <p className="text-xs text-gray-500">
                            Jual {formatIDR(t.sell_per_liter)}/L
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setEditing(t)}
                        className="text-xs text-gray-500 hover:text-gray-900"
                      >
                        Edit
                      </button>
                    </div>
                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-500">Volume</span>
                        <span className="font-bold">
                          {t.current_volume.toFixed(2)} / {t.capacity_liter} L
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                        <div
                          className={`h-full rounded-full ${low ? 'bg-red-500' : 'bg-brand-600'}`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-gray-500">{pct.toFixed(1)}% terisi</p>
                    </div>
                    <div className="mt-3">
                      <Button variant="outline" size="sm" onClick={() => setRefilling(t)}>
                        <ArrowDownRight size={13} />
                        Refill Tangki
                      </Button>
                    </div>
                  </CardBody>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-base font-semibold text-gray-900">
                <History size={16} />
                Riwayat Mutasi
              </h2>
              <Select
                value={moveFilter}
                onChange={(e) => setMoveFilter(e.target.value as 'ALL' | 'REFILL' | 'SALE')}
                className="w-32"
              >
                <option value="ALL">Semua</option>
                <option value="REFILL">Refill</option>
                <option value="SALE">Jual</option>
              </Select>
            </div>
          </CardHeader>
          <CardBody className="p-0">
            {filteredMovements.length === 0 ? (
              <div className="p-4">
                <Empty title="Belum ada mutasi" />
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {filteredMovements.map((m) => (
                  <div key={m.id} className="flex items-center justify-between px-4 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {m.tank?.name || '-'}{' '}
                        <span className="text-xs text-gray-500">({m.movement_type})</span>
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatDateTimeID(m.created_at)} {m.note ? `· ${m.note}` : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={
                          m.movement_type === 'SALE'
                            ? 'text-sm font-bold text-emerald-600'
                            : 'text-sm font-bold text-brand-700'
                        }
                      >
                        {m.liter.toFixed(2)} L
                      </p>
                      {m.total_amount != null && (
                        <p className="text-[11px] text-gray-500">{formatIDR(m.total_amount)}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {(showCreate || editing) && (
        <TankFormModal
          tank={editing}
          tenantId={tenantId}
          onClose={() => {
            setShowCreate(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowCreate(false);
            setEditing(null);
            fetchData();
          }}
        />
      )}

      {refilling && (
        <RefillModal
          tank={refilling}
          tenantId={tenantId}
          userId={user?.id || null}
          onClose={() => setRefilling(null)}
          onSaved={() => {
            setRefilling(null);
            fetchData();
          }}
        />
      )}
    </div>
  );
}

function TankFormModal({
  tank,
  tenantId,
  onClose,
  onSaved,
}: {
  tank: Tank | null;
  tenantId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(tank?.name || '');
  const [capacity, setCapacity] = useState(String(tank?.capacity_liter || ''));
  const [volume, setVolume] = useState(String(tank?.current_volume ?? ''));
  const [cost, setCost] = useState(String(tank?.cost_per_liter || ''));
  const [sell, setSell] = useState(String(tank?.sell_per_liter || ''));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErr(null);
    if (!name.trim()) return setErr('Nama tangki wajib');
    if (!tenantId) return setErr('Tenant tidak ditemukan');
    setSaving(true);
    try {
      const cap = Number(capacity) || 0;
      const vol = volume === '' ? 0 : Number(volume);
      const c = Number(cost) || 0;
      const s = Number(sell) || 0;
      if (cap <= 0) throw new Error('Kapasitas harus > 0');
      if (tank) {
        const { error } = await supabase
          .from('fuel_tanks')
          .update({
            name: name.trim(),
            capacity_liter: cap,
            current_volume: vol,
            cost_per_liter: c,
            sell_per_liter: s,
            updated_at: new Date().toISOString(),
          })
          .eq('id', tank.id);
        if (error) throw error;
      } else {
        const id = 'ft_' + crypto.randomUUID();
        const { error } = await supabase.from('fuel_tanks').insert({
          id,
          tenant_id: tenantId,
          name: name.trim(),
          capacity_liter: cap,
          current_volume: vol,
          cost_per_liter: c,
          sell_per_liter: s,
        });
        if (error) throw error;
      }
      toastSuccess(tank ? 'Tangki diupdate' : 'Tangki ditambah');
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
      toastError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={tank ? 'Edit Tangki' : 'Tambah Tangki'}>
      <div className="space-y-3 p-4">
        <div>
          <FieldLabel>Nama / Jenis Bensin</FieldLabel>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Pertalite / Pertamax / Solar"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel>Kapasitas (L)</FieldLabel>
            <Input
              inputMode="decimal"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value.replace(/[^\d.]/g, ''))}
              placeholder="200"
            />
          </div>
          <div>
            <FieldLabel>Volume Awal (L)</FieldLabel>
            <Input
              inputMode="decimal"
              value={volume}
              onChange={(e) => setVolume(e.target.value.replace(/[^\d.]/g, ''))}
              placeholder="0"
            />
          </div>
          <div>
            <FieldLabel>Modal/L (Rp)</FieldLabel>
            <Input
              inputMode="numeric"
              value={cost}
              onChange={(e) => setCost(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <div>
            <FieldLabel>Jual/L (Rp)</FieldLabel>
            <Input
              inputMode="numeric"
              value={sell}
              onChange={(e) => setSell(e.target.value.replace(/\D/g, ''))}
            />
          </div>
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

function RefillModal({
  tank,
  tenantId,
  userId,
  onClose,
  onSaved,
}: {
  tank: Tank;
  tenantId: string | null;
  userId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [liter, setLiter] = useState('');
  const [cost, setCost] = useState(String(tank.cost_per_liter || ''));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const l = Number(liter) || 0;
  const c = Number(cost) || 0;
  const total = l * c;

  const handleSubmit = async () => {
    setErr(null);
    if (l <= 0) return setErr('Liter harus > 0');
    if (!tenantId) return setErr('Tenant tidak ditemukan');
    setSaving(true);
    try {
      // re-read current volume to avoid race
      const { data: tankNow, error: e0 } = await supabase
        .from('fuel_tanks')
        .select('current_volume, capacity_liter')
        .eq('id', tank.id)
        .single();
      if (e0) throw e0;
      const newVol = Math.min(
        (tankNow?.capacity_liter ?? tank.capacity_liter) || tank.capacity_liter,
        (tankNow?.current_volume ?? 0) + l,
      );

      // 1) update tank
      const { error: e1 } = await supabase
        .from('fuel_tanks')
        .update({
          current_volume: newVol,
          cost_per_liter: c,
          updated_at: new Date().toISOString(),
        })
        .eq('id', tank.id);
      if (e1) throw e1;

      // 2) insert movement
      const { error: e2 } = await supabase.from('fuel_movements').insert({
        id: 'fm_' + crypto.randomUUID(),
        tenant_id: tenantId,
        tank_id: tank.id,
        movement_type: 'REFILL',
        liter: l,
        cost_per_liter: c,
        total_amount: total,
        volume_after: newVol,
        reference_type: 'manual',
        note: note || null,
        user_id: userId,
      });
      if (e2) throw e2;

      toastSuccess(`Refill ${l.toFixed(2)} L tercatat`);
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
      toastError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`Refill ${tank.name}`}>
      <div className="space-y-3 p-4">
        <p className="text-xs text-gray-500">
          Volume sekarang: {tank.current_volume.toFixed(2)} / {tank.capacity_liter} L
        </p>
        <div>
          <FieldLabel>Liter Diisi</FieldLabel>
          <Input
            inputMode="decimal"
            value={liter}
            onChange={(e) => setLiter(e.target.value.replace(/[^\d.]/g, ''))}
            placeholder="20"
          />
        </div>
        <div>
          <FieldLabel>Modal per Liter (Rp)</FieldLabel>
          <Input
            inputMode="numeric"
            value={cost}
            onChange={(e) => setCost(e.target.value.replace(/\D/g, ''))}
            placeholder="10000"
          />
        </div>
        <div className="rounded-md border border-brand-200 bg-brand-50 px-3 py-2 text-sm">
          <span className="text-gray-500">Total: </span>
          <span className="font-bold text-brand-700">{formatIDR(total)}</span>
        </div>
        <div>
          <FieldLabel>Catatan</FieldLabel>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" />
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
            <ArrowDownRight size={14} />
            Catat Refill
          </Button>
        </div>
      </div>
    </Modal>
  );
}
