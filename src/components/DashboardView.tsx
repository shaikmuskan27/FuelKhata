import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  ChevronRight,
  Copy,
  Droplets,
  Edit3,
  Filter,
  Fuel,
  PlusCircle,
  Sparkles,
  Trash2,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { formatLitres, formatRupees, getTodayISO, type Translations } from '../i18n';
import type { BunkActions, Customer, Station, TabKey, Transaction, UserRole } from '../types';
import { EditTransactionModal } from './EditTransactionModal';

export interface StaffFilterOption {
  id: string;
  name: string;
  role?: UserRole;
}

interface Props {
  station: Station;
  role: UserRole;
  currentUserName: string;
  isLocalMode: boolean;
  customers: Customer[];
  transactions: Transaction[];
  staffOptions: StaffFilterOption[];
  actions: BunkActions;
  t: Translations;
  onNavigate: (tab: TabKey) => void;
  onOpenCustomer: (customerId: string) => void;
}

export function DashboardView({
  station,
  role,
  currentUserName,
  isLocalMode,
  customers,
  transactions,
  staffOptions,
  actions,
  t,
  onNavigate,
  onOpenCustomer,
}: Props) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);
  const [voidingId, setVoidingId] = useState<string | null>(null);

  const today = getTodayISO();

  // For Owner, filter by selected staff dropdown; for Staff, transactions is already strictly their own.
  const activeTransactions = useMemo(() => {
    if (role !== 'owner' || staffFilter === 'all') return transactions;
    return transactions.filter((tx) => tx.createdBy === staffFilter);
  }, [role, staffFilter, transactions]);

  const metrics = useMemo(() => {
    const todayTx = activeTransactions.filter((tx) => tx.date === today);
    let todaySales = 0;
    let cashToday = 0;
    let upiToday = 0;

    let overallSales = 0;
    let overallCash = 0;
    let overallUpi = 0;
    let creditAdded = 0;
    let paymentsRecovered = 0;

    for (const tx of activeTransactions) {
      if (tx.type === 'sale') {
        overallSales += tx.totalAmount;
        creditAdded += tx.balance;
        if (tx.paymentMode === 'upi') overallUpi += tx.amountPaid;
        else overallCash += tx.amountPaid;
      } else if (tx.type === 'payment') {
        paymentsRecovered += tx.amountPaid;
        if (tx.paymentMode === 'upi') overallUpi += tx.amountPaid;
        else overallCash += tx.amountPaid;
      }

      if (tx.date === today) {
        if (tx.type === 'sale') {
          todaySales += tx.totalAmount;
          if (tx.paymentMode === 'upi') upiToday += tx.amountPaid;
          else cashToday += tx.amountPaid;
        } else if (tx.type === 'payment') {
          if (tx.paymentMode === 'upi') upiToday += tx.amountPaid;
          else cashToday += tx.amountPaid;
        }
      }
    }

    const scopedPending = Math.max(0, Math.round((creditAdded - paymentsRecovered) * 100) / 100);
    const stationPending = customers.reduce(
      (sum, c) => sum + (c.pendingBalance > 0 ? c.pendingBalance : 0),
      0
    );

    const pendingCustomers = [...customers]
      .filter((c) => c.pendingBalance > 0)
      .sort((a, b) => b.pendingBalance - a.pendingBalance);

    return {
      totalEntriesCount: activeTransactions.length,
      todayTx,
      todaySales,
      cashToday,
      upiToday,
      collectedToday: cashToday + upiToday,
      overallSales,
      overallCash,
      overallUpi,
      overallCollected: overallCash + overallUpi,
      creditAdded,
      scopedPending,
      stationPending,
      pendingCustomers,
    };
  }, [activeTransactions, customers, today]);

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

  async function handleVoidTx(tx: Transaction) {
    setVoidingId(tx.id);
    try {
      await actions.voidTransaction(tx);
      setConfirmVoidId(null);
    } finally {
      setVoidingId(null);
    }
  }

  const showingAllStaff = role === 'owner' && staffFilter === 'all';
  const displayedPending = showingAllStaff ? metrics.stationPending : metrics.scopedPending;

  return (
    <div className="space-y-6">
      {/* Owner Staff Filter Bar */}
      {role === 'owner' && (
        <div className="bg-white rounded-2xl border border-slate-200 px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Filter className="w-4 h-4 text-[#0B5ED7] shrink-0" />
            <span>{t.staffName}:</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              aria-label="Filter by staff"
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="flex-1 sm:flex-initial min-w-[140px] min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
            >
              <option value="all">{t.allStaff}</option>
              {staffOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.role === 'owner' ? ` (${t.roleOwner})` : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Users className="w-4 h-4 text-[#0B5ED7]" />
              <span>{t.manageStaff}</span>
            </button>
          </div>
        </div>
      )}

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
          {role === 'owner' && (
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              {t.addStock}
            </button>
          )}
        </div>
      )}

      {/* Top Primary KPI Cards — Strictly Staff-Scoped for Staff, Filterable for Owner */}
      {role === 'staff' ? (
        <section className="space-y-2">
          <p className="text-xs font-bold text-slate-500">
            {currentUserName} · {t.onlyYourEntriesNote}
          </p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-slate-600 truncate">{t.myEntries}</p>
              <p className="mt-1 text-xl sm:text-3xl font-extrabold font-num text-slate-900 truncate">
                {metrics.totalEntriesCount}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs font-num text-slate-500 truncate">
                {metrics.todayTx.length} today · {today}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-slate-600 truncate">{t.myTotalSales}</p>
              <p className="mt-1 text-xl sm:text-3xl font-extrabold font-num text-slate-900 truncate">
                {formatRupees(metrics.overallSales)}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs font-num text-slate-500 truncate">
                {t.todaySales}: {formatRupees(metrics.todaySales)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-slate-600 truncate">{t.myCollected}</p>
              <p className="mt-1 text-xl sm:text-3xl font-extrabold font-num text-emerald-700 truncate">
                {formatRupees(metrics.overallCollected)}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs font-num text-slate-500 truncate">
                {t.cash} {formatRupees(metrics.overallCash)} · {t.upi}{' '}
                {formatRupees(metrics.overallUpi)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-slate-600 truncate">{t.myPending}</p>
              <p
                className={`mt-1 text-xl sm:text-3xl font-extrabold font-num truncate ${
                  metrics.scopedPending > 0 ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                {formatRupees(metrics.scopedPending)}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs font-num text-slate-500 truncate">
                {t.creditGiven}: {formatRupees(metrics.creditAdded)}
              </p>
            </div>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-slate-600 truncate">{t.overallEntries}</p>
            <p className="mt-1 text-xl sm:text-3xl font-extrabold font-num text-slate-900 truncate">
              {metrics.totalEntriesCount}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs font-num text-slate-500 truncate">
              {metrics.todayTx.length} today · {today}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-slate-600 truncate">{t.todaySales}</p>
            <p className="mt-1 text-xl sm:text-3xl font-extrabold font-num text-slate-900 truncate">
              {formatRupees(metrics.todaySales)}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs font-num text-slate-500 truncate">
              Total: {formatRupees(metrics.overallSales)}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-slate-600 truncate">{t.collectedToday}</p>
            <p className="mt-1 text-xl sm:text-3xl font-extrabold font-num text-emerald-700 truncate">
              {formatRupees(metrics.collectedToday)}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs font-num text-slate-500 truncate">
              {t.cash} {formatRupees(metrics.cashToday)} · {t.upi} {formatRupees(metrics.upiToday)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 text-left hover:border-slate-300 transition-colors min-w-0"
          >
            <p className="text-xs sm:text-sm font-semibold text-slate-600 truncate">{t.totalPendingAll}</p>
            <p
              className={`mt-1 text-xl sm:text-3xl font-extrabold font-num truncate ${
                displayedPending > 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {formatRupees(displayedPending)}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500 truncate">
              {showingAllStaff
                ? `${metrics.pendingCustomers.length} ${t.customersCount}`
                : `${t.creditGiven}: ${formatRupees(metrics.creditAdded)}`}
            </p>
          </button>
        </section>
      )}

      {/* Big Quick Action Buttons */}
      <section className="space-y-2.5 sm:space-y-3">
        <h2 className="text-sm font-bold text-slate-600">{t.quickActions}</h2>
        <div
          className={`grid gap-2.5 sm:gap-3 ${
            role === 'owner' ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          <button
            type="button"
            onClick={() => onNavigate('entry')}
            className="min-h-[60px] sm:min-h-[68px] p-3 sm:p-4 rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 active:scale-[0.98] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 sm:gap-2.5 transition-all"
          >
            <PlusCircle className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
            <span className="leading-tight text-center">{t.navNewEntry}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="min-h-[60px] sm:min-h-[68px] p-3 sm:p-4 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-slate-900 font-bold text-sm sm:text-base flex items-center justify-center gap-2 sm:gap-2.5 transition-all"
          >
            {role === 'staff' ? (
              <Wallet className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600 shrink-0" />
            ) : (
              <Users className="w-5 h-5 sm:w-6 sm:h-6 text-[#0B5ED7] shrink-0" />
            )}
            <span className="leading-tight text-center">
              {role === 'staff' ? t.receivePayment : t.navCustomers}
            </span>
          </button>

          {role === 'owner' && (
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className="min-h-[60px] sm:min-h-[68px] p-3 sm:p-4 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-slate-900 font-bold text-sm sm:text-base flex items-center justify-center gap-2 sm:gap-2.5 transition-all"
            >
              <Truck className="w-5 h-5 sm:w-6 sm:h-6 text-amber-600 shrink-0" />
              <span className="leading-tight text-center">{t.addStock}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="min-h-[60px] sm:min-h-[68px] p-3 sm:p-4 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-slate-900 font-bold text-sm sm:text-base flex items-center justify-center gap-2 sm:gap-2.5 transition-all"
          >
            <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-700 shrink-0" />
            <span className="leading-tight text-center">{t.viewReports}</span>
          </button>
        </div>
      </section>

      {/* Shared Live Fuel Stock Available Cards */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">{t.fuelStockAvailable}</h2>
          {role === 'owner' && (
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className="text-sm font-semibold text-[#0B5ED7] hover:underline min-h-[40px] px-2 flex items-center gap-1"
            >
              <span>{t.addStock}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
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

      {/* Entries Table/List — Owner sees All Staff with Staff Name column + Edit/Delete; Staff sees ONLY their own entries */}
      {role === 'owner' ? (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900">
                  Recent Entries ({activeTransactions.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Showing entries with {t.staffName} · Owner can edit or delete
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-sm font-semibold text-[#0B5ED7] hover:underline whitespace-nowrap shrink-0"
              >
                {t.viewReports}
              </button>
            </div>

            {activeTransactions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">{t.noTransactionsYet}</div>
            ) : (
              <>
                {/* Mobile Card List (clean, zero horizontal scroll) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {activeTransactions.slice(0, 12).map((tx) => (
                    <div key={tx.id} className="px-4 py-3.5 space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenCustomer(tx.customerId)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="text-base font-bold text-slate-900 truncate">
                            {tx.customerName}
                          </p>
                        </button>
                        <div className="text-right shrink-0">
                          {tx.type === 'sale' ? (
                            <p className="text-base font-extrabold font-num text-slate-900 whitespace-nowrap">
                              {formatRupees(tx.totalAmount)}
                            </p>
                          ) : (
                            <p className="text-base font-extrabold font-num text-emerald-700 whitespace-nowrap">
                              +{formatRupees(tx.amountPaid)}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                        <span className="text-slate-600">
                          {tx.type === 'sale'
                            ? `${tx.fuelType === 'petrol' ? t.petrol : t.diesel} · ${formatLitres(
                                tx.litres,
                                t.litresShort
                              )} · ${tx.paymentMode.toUpperCase()}`
                            : `${t.paymentReceivedLabel} · ${tx.paymentMode.toUpperCase()}`}
                        </span>
                        {tx.type === 'sale' &&
                          (tx.balance > 0 ? (
                            <span className="font-num font-bold text-red-600">
                              {t.pendingLabel} {formatRupees(tx.balance)}
                            </span>
                          ) : (
                            <span className="font-semibold text-emerald-700">
                              {t.clearedLabel}
                            </span>
                          ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <p className="text-xs text-slate-500">
                          <span className="font-num">{tx.date}</span> · {t.staffName}:{' '}
                          <span className="font-semibold text-slate-700">{tx.createdByName}</span>
                        </p>

                        {confirmVoidId === tx.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={voidingId === tx.id}
                              onClick={() => void handleVoidTx(tx)}
                              className="min-h-[30px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmVoidId(null)}
                              className="min-h-[30px] px-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold"
                            >
                              {t.cancel}
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingTx(tx)}
                              className="text-xs font-semibold text-slate-500 hover:text-[#0B5ED7] flex items-center gap-1 py-1 px-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>{t.editEntry}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmVoidId(tx.id)}
                              className="text-xs font-semibold text-slate-400 hover:text-red-600 flex items-center gap-1 py-1 px-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{t.deleteEntry}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                        <th className="py-3 px-4">{t.date}</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">{t.staffName}</th>
                        <th className="py-3 px-4 text-right">{t.totalAmount}</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {activeTransactions.slice(0, 12).map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-num text-xs font-semibold text-slate-600 whitespace-nowrap">
                            {tx.date}
                          </td>
                          <td className="py-3 px-4 min-w-[140px]">
                            <button
                              type="button"
                              onClick={() => onOpenCustomer(tx.customerId)}
                              className="text-left hover:text-[#0B5ED7]"
                            >
                              <p className="font-bold text-slate-900 leading-tight">
                                {tx.customerName}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {tx.type === 'sale'
                                  ? `${tx.fuelType === 'petrol' ? t.petrol : t.diesel} · ${formatLitres(
                                      tx.litres,
                                      t.litresShort
                                    )} · ${tx.paymentMode.toUpperCase()}`
                                  : `${t.paymentReceivedLabel} · ${tx.paymentMode.toUpperCase()}`}
                              </p>
                            </button>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                            {tx.createdByName}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {tx.type === 'sale' ? (
                              <>
                                <p className="font-num font-bold text-slate-900">
                                  {formatRupees(tx.totalAmount)}
                                </p>
                                {tx.balance > 0 ? (
                                  <p className="text-xs font-num font-semibold text-red-600">
                                    {t.pendingLabel} {formatRupees(tx.balance)}
                                  </p>
                                ) : (
                                  <p className="text-xs font-semibold text-emerald-700">
                                    {t.clearedLabel}
                                  </p>
                                )}
                              </>
                            ) : (
                              <p className="font-num font-bold text-emerald-700">
                                +{formatRupees(tx.amountPaid)}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {confirmVoidId === tx.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={voidingId === tx.id}
                                  onClick={() => void handleVoidTx(tx)}
                                  className="min-h-[32px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmVoidId(null)}
                                  className="min-h-[32px] px-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold"
                                >
                                  {t.cancel}
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingTx(tx)}
                                  title={t.editEntry}
                                  className="min-h-[34px] min-w-[34px] rounded-lg text-slate-600 hover:text-[#0B5ED7] hover:bg-blue-50 inline-flex items-center justify-center"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmVoidId(tx.id)}
                                  title={t.deleteEntry}
                                  className="min-h-[34px] min-w-[34px] rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 overflow-hidden">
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
                {metrics.pendingCustomers.slice(0, 6).map((cust) => (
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
        </section>
      ) : (
        /* Staff Only: Strictly their own entries */
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {t.myEntries} ({transactions.length})
              </h2>
              <p className="text-xs text-slate-500">{t.onlyYourEntriesNote}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-sm font-semibold text-[#0B5ED7] hover:underline"
            >
              {t.viewReports}
            </button>
          </div>

          {transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">{t.noEntriesToday}</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {transactions.slice(0, 10).map((tx) => (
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
                      {tx.date} ·{' '}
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
        </section>
      )}

      {/* Owner Section: Staff Join Code (Cloud) + Optional Sample Data */}
      {role === 'owner' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {!isLocalMode && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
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
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-center"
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
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">{t.loadSampleData}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t.sampleDataHint}</p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedSample()}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60 self-start sm:self-center"
              >
                <Sparkles className="w-4 h-4" />
                <span>{seeding ? t.loading : t.loadSampleData}</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* Owner-Only Edit Entry Modal */}
      {role === 'owner' && editingTx && (
        <EditTransactionModal
          tx={editingTx}
          t={t}
          onClose={() => setEditingTx(null)}
          onSave={(updates) => actions.editTransaction(editingTx, updates)}
        />
      )}
    </div>
  );
}
