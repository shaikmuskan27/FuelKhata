import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  ChevronRight,
  Copy,
  Droplets,
  Fuel,
  PlusCircle,
  Sparkles,
  Truck,
  Users,
} from 'lucide-react';
import { formatLitres, formatRupees, getTodayISO, type Translations } from '../i18n';
import type { BunkActions, Customer, Station, TabKey, Transaction, UserRole } from '../types';

interface Props {
  station: Station;
  role: UserRole;
  isLocalMode: boolean;
  customers: Customer[];
  transactions: Transaction[];
  actions: BunkActions;
  t: Translations;
  onNavigate: (tab: TabKey) => void;
  onOpenCustomer: (customerId: string) => void;
}

export function DashboardView({
  station,
  role,
  isLocalMode,
  customers,
  transactions,
  actions,
  t,
  onNavigate,
  onOpenCustomer,
}: Props) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const today = getTodayISO();

  const metrics = useMemo(() => {
    const todayTx = transactions.filter((tx) => tx.date === today);
    let todaySales = 0;
    let cashToday = 0;
    let upiToday = 0;

    for (const tx of todayTx) {
      if (tx.type === 'sale') {
        todaySales += tx.totalAmount;
        if (tx.paymentMode === 'upi') upiToday += tx.amountPaid;
        else cashToday += tx.amountPaid;
      } else if (tx.type === 'payment') {
        if (tx.paymentMode === 'upi') upiToday += tx.amountPaid;
        else cashToday += tx.amountPaid;
      }
    }

    const totalPending = customers.reduce(
      (sum, c) => sum + (c.pendingBalance > 0 ? c.pendingBalance : 0),
      0
    );

    const pendingCustomers = [...customers]
      .filter((c) => c.pendingBalance > 0)
      .sort((a, b) => b.pendingBalance - a.pendingBalance);

    return {
      todayTx,
      todaySales,
      cashToday,
      upiToday,
      collectedToday: cashToday + upiToday,
      totalPending,
      pendingCustomers,
    };
  }, [customers, transactions, today]);

  const petrolLow = station.petrolStock <= station.lowStockThreshold;
  const dieselLow = station.dieselStock <= station.lowStockThreshold;
  const petrolPct = Math.max(
    0,
    Math.min(100, Math.round((station.petrolStock / Math.max(1, station.petrolCapacity)) * 100))
  );
  const dieselPct = Math.max(
    0,
    Math.min(100, Math.round((station.dieselStock / Math.max(1, station.dieselCapacity)) * 100))
  );

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(station.inviteCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  }

  async function handleSeedSample() {
    setSeeding(true);
    try {
      await actions.seedSample();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Low Stock Urgent Banner */}
      {(petrolLow || dieselLow) && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-base font-bold text-red-800">{t.lowStockWarning}</p>
              <p className="text-sm text-red-700 mt-0.5">
                {petrolLow &&
                  `${t.petrol}: ${formatLitres(station.petrolStock, t.litresShort)}`}
                {petrolLow && dieselLow ? ' · ' : ''}
                {dieselLow &&
                  `${t.diesel}: ${formatLitres(station.dieselStock, t.litresShort)}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('stock')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {t.addStock}
          </button>
        </div>
      )}

      {/* Top 3 Primary KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-sm font-semibold text-slate-600">{t.todaySales}</p>
          <p className="mt-2 text-3xl font-extrabold font-num text-slate-900">
            {formatRupees(metrics.todaySales)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.todayTx.length} {t.entriesCount} · {today}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-sm font-semibold text-slate-600">{t.collectedToday}</p>
          <p className="mt-2 text-3xl font-extrabold font-num text-emerald-700">
            {formatRupees(metrics.collectedToday)}
          </p>
          <p className="mt-1 text-xs font-num text-slate-500">
            {t.cash} {formatRupees(metrics.cashToday)} · {t.upi} {formatRupees(metrics.upiToday)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('customers')}
          className="bg-white rounded-2xl border border-slate-200 p-5 text-left hover:border-slate-300 transition-colors"
        >
          <p className="text-sm font-semibold text-slate-600">{t.totalPendingAll}</p>
          <p
            className={`mt-2 text-3xl font-extrabold font-num ${
              metrics.totalPending > 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {formatRupees(metrics.totalPending)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.pendingCustomers.length} {t.customersCount}
          </p>
        </button>
      </section>

      {/* Big Quick Action Buttons */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-slate-600">{t.quickActions}</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('entry')}
            className="min-h-[68px] p-4 rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 active:scale-[0.98] text-white font-bold text-base flex items-center justify-center gap-2.5 transition-all"
          >
            <PlusCircle className="w-6 h-6 shrink-0" />
            <span className="whitespace-nowrap">{t.navNewEntry}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="min-h-[68px] p-4 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-slate-900 font-bold text-base flex items-center justify-center gap-2.5 transition-all"
          >
            <Users className="w-6 h-6 text-[#0B5ED7] shrink-0" />
            <span className="whitespace-nowrap">{t.navCustomers}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('stock')}
            className="min-h-[68px] p-4 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-slate-900 font-bold text-base flex items-center justify-center gap-2.5 transition-all"
          >
            <Truck className="w-6 h-6 text-amber-600 shrink-0" />
            <span className="whitespace-nowrap">{t.addStock}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="min-h-[68px] p-4 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-slate-900 font-bold text-base flex items-center justify-center gap-2.5 transition-all"
          >
            <BarChart3 className="w-6 h-6 text-emerald-700 shrink-0" />
            <span className="whitespace-nowrap">{t.viewReports}</span>
          </button>
        </div>
      </section>

      {/* Fuel Stock Available Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">{t.fuelStockAvailable}</h2>
          <button
            type="button"
            onClick={() => onNavigate('stock')}
            className="text-sm font-semibold text-[#0B5ED7] hover:underline min-h-[40px] px-2 flex items-center gap-1"
          >
            <span>{t.addStock}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Fuel className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{t.petrol}</h3>
                  <p className="text-xs text-slate-500 font-num">
                    {formatRupees(station.petrolRate)} / {t.litresShort}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p
                  className={`text-2xl font-extrabold font-num ${
                    petrolLow ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {formatLitres(station.petrolStock, t.litresShort)}
                </p>
                <p
                  className={`text-xs font-semibold ${
                    petrolLow ? 'text-red-600' : 'text-slate-500'
                  }`}
                >
                  {petrolLow ? t.lowStockWarning : `${petrolPct}% · ${t.stockHealthy}`}
                </p>
              </div>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  petrolLow ? 'bg-red-600' : 'bg-emerald-600'
                }`}
                style={{ width: `${petrolPct}%` }}
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                  <Droplets className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{t.diesel}</h3>
                  <p className="text-xs text-slate-500 font-num">
                    {formatRupees(station.dieselRate)} / {t.litresShort}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p
                  className={`text-2xl font-extrabold font-num ${
                    dieselLow ? 'text-red-600' : 'text-amber-700'
                  }`}
                >
                  {formatLitres(station.dieselStock, t.litresShort)}
                </p>
                <p
                  className={`text-xs font-semibold ${
                    dieselLow ? 'text-red-600' : 'text-slate-500'
                  }`}
                >
                  {dieselLow ? t.lowStockWarning : `${dieselPct}% · ${t.stockHealthy}`}
                </p>
              </div>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  dieselLow ? 'bg-red-600' : 'bg-amber-600'
                }`}
                style={{ width: `${dieselPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Two-column Activity & Pending Customers */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">{t.topPendingCustomers}</h2>
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="text-sm font-semibold text-[#0B5ED7] hover:underline"
            >
              {t.allCustomers}
            </button>
          </div>
          {metrics.pendingCustomers.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">{t.noPendingCustomers}</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.pendingCustomers.slice(0, 5).map((cust) => (
                <button
                  key={cust.id}
                  type="button"
                  onClick={() => onOpenCustomer(cust.id)}
                  className="w-full min-h-[64px] px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-left"
                >
                  <div className="min-w-0">
                    <p className="text-base font-bold text-slate-900 truncate">{cust.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {[cust.vehicleNo, cust.phone].filter(Boolean).join(' · ') || t.pendingLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-lg font-extrabold font-num text-red-600">
                      {formatRupees(cust.pendingBalance)}
                    </span>
                    <ChevronRight className="w-5 h-5 text-slate-400" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">{t.recentToday}</h2>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-sm font-semibold text-[#0B5ED7] hover:underline"
            >
              {t.viewReports}
            </button>
          </div>
          {metrics.todayTx.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">{t.noEntriesToday}</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.todayTx.slice(0, 5).map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onOpenCustomer(tx.customerId)}
                  className="w-full min-h-[64px] px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-left"
                >
                  <div className="min-w-0">
                    <p className="text-base font-bold text-slate-900 truncate">
                      {tx.customerName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {tx.type === 'sale'
                        ? `${tx.fuelType === 'petrol' ? t.petrol : t.diesel} · ${formatLitres(
                            tx.litres,
                            t.litresShort
                          )} · ${tx.paymentMode.toUpperCase()}`
                        : `${t.paymentReceivedLabel} · ${tx.paymentMode.toUpperCase()}`}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {tx.type === 'sale' ? (
                      <>
                        <p className="text-base font-bold font-num text-slate-900">
                          {formatRupees(tx.totalAmount)}
                        </p>
                        {tx.balance > 0 ? (
                          <p className="text-xs font-semibold font-num text-red-600">
                            {t.pendingLabel} {formatRupees(tx.balance)}
                          </p>
                        ) : (
                          <p className="text-xs font-semibold text-emerald-700">{t.clearedLabel}</p>
                        )}
                      </>
                    ) : (
                      <p className="text-base font-bold font-num text-emerald-700">
                        +{formatRupees(tx.amountPaid)}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Owner Section: Staff Join Code (Cloud) + Optional Sample Data */}
      {role === 'owner' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {!isLocalMode && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">{t.bunkCodeTitle}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t.shareWithStaff}</p>
                <p className="mt-2 text-2xl font-extrabold font-num tracking-widest text-[#0B5ED7]">
                  {station.inviteCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700" />
                    <span>{t.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>{t.copyCode}</span>
                  </>
                )}
              </button>
            </div>
          )}

          {!station.seededSample && customers.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">{t.loadSampleData}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t.sampleDataHint}</p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedSample()}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>{seeding ? t.loading : t.loadSampleData}</span>
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
