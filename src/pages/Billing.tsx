/**
 * Billing — paket saat ini, list paket, riwayat invoice.
 */
import { useEffect, useState } from 'react';
import { CreditCard, CheckCircle2, Star, Receipt } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardBody, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { PageLoader } from '../components/ui/Loading';
import { Empty } from '../components/ui/Empty';
import { formatIDR, formatDateID, formatDateTimeID, cn } from '../lib/utils';

type Plan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price_monthly: number;
  features: string;
};

type Tenant = {
  plan_type: string;
  subscription_status: string;
  subscription_expiry: string | null;
};

type Invoice = {
  id: string;
  plan_name: string;
  plan_code: string;
  amount: number;
  status: string;
  period_days: number;
  created_at: string;
  paid_at: string | null;
};

function parseFeatures(raw: string): string[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((f) => typeof f === 'string') : [];
  } catch {
    return [];
  }
}

export function Billing() {
  const { tenantId } = useAuth();
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tenantId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [tRes, pRes, iRes] = await Promise.all([
          supabase
            .from('tenants')
            .select('plan_type, subscription_status, subscription_expiry')
            .eq('id', tenantId)
            .maybeSingle(),
          supabase
            .from('billing_plans')
            .select('id, code, name, description, price_monthly, features')
            .eq('is_active', 1)
            .order('sort_order', { ascending: true }),
          supabase
            .from('invoices')
            .select('id, plan_name, plan_code, amount, status, period_days, created_at, paid_at')
            .order('created_at', { ascending: false })
            .limit(20),
        ]);
        if (cancelled) return;
        if (tRes.error) throw tRes.error;
        if (pRes.error) throw pRes.error;
        if (iRes.error) throw iRes.error;
        setTenant(tRes.data);
        setPlans(pRes.data || []);
        setInvoices(iRes.data || []);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  if (loading) return <PageLoader />;
  if (error) {
    return (
      <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const currentPlan = plans.find((p) => p.code === tenant?.plan_type);
  const isExpired = tenant?.subscription_status === 'EXPIRED';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <CreditCard size={22} className="text-brand-600" />
          Billing &amp; Paket
        </h1>
        <p className="mt-1 text-sm text-gray-500">Kelola paket langganan & riwayat pembayaran.</p>
      </div>

      {/* Current plan */}
      <Card
        className={cn(
          isExpired && 'border-red-200 bg-red-50',
          !isExpired && tenant?.subscription_status === 'ACTIVE' && 'border-green-200 bg-green-50',
        )}
      >
        <CardBody>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Paket Saat Ini
              </p>
              <p className="mt-1 text-2xl font-black text-gray-900">
                {currentPlan?.name || tenant?.plan_type || '-'}
              </p>
              {currentPlan && (
                <p className="text-sm text-gray-600">
                  {currentPlan.price_monthly === 0
                    ? 'Gratis'
                    : `${formatIDR(currentPlan.price_monthly)} / bulan`}
                </p>
              )}
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-gray-500">
                {isExpired ? 'Berakhir' : 'Aktif sampai'}
              </p>
              <p className="text-base font-bold">
                {tenant?.subscription_expiry ? formatDateID(tenant.subscription_expiry) : '-'}
              </p>
              <p
                className={cn(
                  'text-sm font-semibold',
                  isExpired ? 'text-red-600' : 'text-green-700',
                )}
              >
                {tenant?.subscription_status}
              </p>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Plan picker */}
      <div>
        <h2 className="mb-3 text-lg font-bold text-gray-900">Pilih Paket</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = plan.code === tenant?.plan_type;
            const isPopular = plan.code === 'PRO';
            const features = parseFeatures(plan.features);
            return (
              <div
                key={plan.id}
                className={cn(
                  'relative rounded-2xl border-2 p-5',
                  isCurrent && 'border-green-500 bg-green-50',
                  !isCurrent && isPopular && 'border-brand-500 shadow-lg',
                  !isCurrent && !isPopular && 'border-gray-200 bg-white',
                )}
              >
                {isPopular && !isCurrent && (
                  <div className="absolute -top-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-brand-600 px-3 py-1 text-xs font-bold text-white shadow">
                    <Star size={12} className="fill-current" />
                    Populer
                  </div>
                )}
                {isCurrent && (
                  <div className="absolute -top-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-green-600 px-3 py-1 text-xs font-bold text-white shadow">
                    <CheckCircle2 size={12} />
                    Aktif
                  </div>
                )}
                <div className="text-center">
                  <h3 className="font-bold text-gray-900">{plan.name}</h3>
                  {plan.description && (
                    <p className="mt-1 text-xs text-gray-500">{plan.description}</p>
                  )}
                  <div className="mt-3">
                    <span className="text-3xl font-black text-gray-900">
                      {plan.price_monthly === 0 ? 'Gratis' : formatIDR(plan.price_monthly)}
                    </span>
                    {plan.price_monthly > 0 && (
                      <span className="text-xs text-gray-500">/bulan</span>
                    )}
                  </div>
                </div>

                <ul className="mt-4 space-y-1.5">
                  {features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-gray-700">
                      <CheckCircle2
                        size={14}
                        className="mt-0.5 shrink-0 text-green-600"
                      />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  className="mt-5 w-full"
                  variant={isCurrent ? 'outline' : isPopular ? 'primary' : 'outline'}
                  disabled={isCurrent || plan.price_monthly === 0}
                  onClick={() => alert('Upgrade flow belum diimplement di V2 — coming soon.')}
                >
                  {isCurrent
                    ? 'Aktif Sekarang'
                    : plan.price_monthly === 0
                      ? 'Gratis'
                      : `Upgrade ke ${plan.name}`}
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Invoices */}
      <Card>
        <CardHeader>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-700">
            <Receipt size={16} />
            Riwayat Pembayaran
          </h2>
        </CardHeader>
        <CardBody className="p-0">
          {invoices.length === 0 ? (
            <Empty title="Belum ada invoice" description="Riwayat pembayaran akan muncul di sini setelah lo subscribe." />
          ) : (
            <div className="divide-y divide-gray-100">
              {invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-gray-900">{inv.plan_name}</p>
                      <StatusBadge status={inv.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {formatDateTimeID(inv.created_at)} · {inv.period_days} hari
                      {inv.paid_at && ` · Dibayar ${formatDateTimeID(inv.paid_at)}`}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-gray-900">{formatIDR(inv.amount)}</p>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const color =
    status === 'PAID'
      ? 'bg-green-100 text-green-700'
      : status === 'PENDING'
        ? 'bg-amber-100 text-amber-700'
        : 'bg-gray-100 text-gray-700';
  return (
    <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase', color)}>
      {status}
    </span>
  );
}
