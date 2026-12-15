import { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  Filter,
  Printer,
  Trash2,
  Users,
} from 'lucide-react';
import {
  formatLitres,
  formatRupees,
  getCurrentMonthISO,
  getTodayISO,
  type Translations,
} from '../i18n';
import type { BunkActions, Customer, Station, StockLog, Transaction, UserRole } from '../types';
import type { StaffFilterOption } from './DashboardView';
import { EditTransactionModal } from './EditTransactionModal';

interface Props {
  station: Station;
  role: UserRole;
  currentUserName: string;
  customers: Customer[];
  transactions: Transaction[];
  stockLogs: StockLog[];
  staffOptions: StaffFilterOption[];
  actions: BunkActions;
  t: Translations;
  onOpenCustomer: (customerId: string) => void;
}

interface SummaryTotals {
  entriesCount: number;
  petrolLitres: number;
  petrolAmount: number;
  dieselLitres: number;
  dieselAmount: number;
  totalLitres: number;
  totalSales: number;
  cashCollected: number;
  upiCollected: number;
  totalCollected: number;
  creditAdded: number;
  paymentsRecovered: number;
  netPending: number;
  stockPetrolAdded: number;
  stockDieselAdded: number;
}

interface StaffBreakdownRow {
  staffId: string;
  staffName: string;
  entriesCount: number;
  petrolLitres: number;
  dieselLitres: number;
  totalLitres: number;
  totalSales: number;
  collected: number;
  pending: number;
}

function getYesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function summarize(txs: Transaction[], logs: StockLog[]): SummaryTotals {
  const out: SummaryTotals = {
    entriesCount: txs.length,
    petrolLitres: 0,
    petrolAmount: 0,
    dieselLitres: 0,
    dieselAmount: 0,
    totalLitres: 0,
    totalSales: 0,
    cashCollected: 0,
    upiCollected: 0,
    totalCollected: 0,
    creditAdded: 0,
    paymentsRecovered: 0,
    netPending: 0,
    stockPetrolAdded: 0,
    stockDieselAdded: 0,
  };

  for (const tx of txs) {
    if (tx.type === 'sale') {
      out.totalSales += tx.totalAmount;
      out.creditAdded += tx.balance;
      if (tx.fuelType === 'petrol') {
        out.petrolLitres += tx.litres;
        out.petrolAmount += tx.totalAmount;
      } else if (tx.fuelType === 'diesel') {
        out.dieselLitres += tx.litres;
        out.dieselAmount += tx.totalAmount;
      }
      if (tx.paymentMode === 'cash') out.cashCollected += tx.amountPaid;
      else if (tx.paymentMode === 'upi') out.upiCollected += tx.amountPaid;
      else if (tx.amountPaid > 0) out.cashCollected += tx.amountPaid;
    } else if (tx.type === 'payment') {
      out.paymentsRecovered += tx.amountPaid;
      if (tx.paymentMode === 'upi') out.upiCollected += tx.amountPaid;
      else out.cashCollected += tx.amountPaid;
    }
  }

  for (const log of logs) {
    if (log.fuelType === 'petrol') out.stockPetrolAdded += log.litres;
    else out.stockDieselAdded += log.litres;
  }

  out.totalLitres = out.petrolLitres + out.dieselLitres;
  out.totalCollected = out.cashCollected + out.upiCollected;
  out.netPending = Math.max(0, Math.round((out.creditAdded - out.paymentsRecovered) * 100) / 100);

  return out;
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReportsView({
  station,
  role,
  currentUserName,
  customers,
  transactions,
  stockLogs,
  staffOptions,
  actions,
  t,
  onOpenCustomer,
}: Props) {
  const [subTab, setSubTab] = useState<'daily' | 'monthly' | 'staff' | 'pending'>('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [staffScope, setStaffScope] = useState<'all' | 'daily' | 'monthly'>('all');
  const [copied, setCopied] = useState(false);

  // Owner-only Edit & Delete state
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);
  const [voidingId, setVoidingId] = useState<string | null>(null);

  const todayISO = getTodayISO();
  const yesterdayISO = getYesterdayISO();

  // Enforce strict tab access for Staff (never allow Owner-only tabs even via state)
  const activeTab: 'daily' | 'monthly' | 'staff' | 'pending' =
    role === 'owner' ? subTab : subTab === 'monthly' ? 'monthly' : 'daily';

  const effectiveStaffFilter = role === 'owner' ? staffFilter : 'all';

  const filteredTxBase = useMemo(() => {
    if (effectiveStaffFilter === 'all') return transactions;
    return transactions.filter((tx) => tx.createdBy === effectiveStaffFilter);
  }, [transactions, effectiveStaffFilter]);

  const filteredLogsBase = useMemo(() => {
    if (effectiveStaffFilter === 'all') return stockLogs;
    return stockLogs.filter((l) => l.createdBy === effectiveStaffFilter);
  }, [stockLogs, effectiveStaffFilter]);

  const dailyData = useMemo(() => {
    const txs = filteredTxBase.filter((tx) => tx.date === selectedDate);
    const logs = filteredLogsBase.filter((l) => l.date === selectedDate);
    return { txs, logs, totals: summarize(txs, logs) };
  }, [filteredTxBase, filteredLogsBase, selectedDate]);

  const monthlyData = useMemo(() => {
    const txs = filteredTxBase.filter((tx) => tx.date.startsWith(selectedMonth));
    const logs = filteredLogsBase.filter((l) => l.date.startsWith(selectedMonth));
    const byDayMap = new Map<
      string,
      {
        date: string;
        count: number;
        petrolL: number;
        dieselL: number;
        sales: number;
        collected: number;
      }
    >();

    for (const tx of txs) {
      const cur = byDayMap.get(tx.date) || {
        date: tx.date,
        count: 0,
        petrolL: 0,
        dieselL: 0,
        sales: 0,
        collected: 0,
      };
      cur.count += 1;
      if (tx.type === 'sale') {
        cur.sales += tx.totalAmount;
        cur.collected += tx.amountPaid;
        if (tx.fuelType === 'petrol') cur.petrolL += tx.litres;
        if (tx.fuelType === 'diesel') cur.dieselL += tx.litres;
      } else {
        cur.collected += tx.amountPaid;
      }
      byDayMap.set(tx.date, cur);
    }

    const byDay = Array.from(byDayMap.values()).sort((a, b) => b.date.localeCompare(a.date));
    return { txs, logs, totals: summarize(txs, logs), byDay };
  }, [filteredTxBase, filteredLogsBase, selectedMonth]);

  // Owner Individual Staff Breakdown Report
  const staffBreakdown = useMemo(() => {
    if (role !== 'owner') return { rows: [] as StaffBreakdownRow[], overall: summarize([], []) };
    const scopedTxs =
      staffScope === 'daily'
        ? transactions.filter((tx) => tx.date === selectedDate)
        : staffScope === 'monthly'
          ? transactions.filter((tx) => tx.date.startsWith(selectedMonth))
          : transactions;

    const map = new Map<
      string,
      {
        staffId: string;
        staffName: string;
        entriesCount: number;
        petrolLitres: number;
        dieselLitres: number;
        totalSales: number;
        collected: number;
        creditAdded: number;
        paymentsRecovered: number;
      }
    >();

    // Pre-seed known staff accounts so even staff with 0 entries appear
    for (const opt of staffOptions) {
      map.set(opt.id, {
        staffId: opt.id,
        staffName: opt.name,
        entriesCount: 0,
        petrolLitres: 0,
        dieselLitres: 0,
        totalSales: 0,
        collected: 0,
        creditAdded: 0,
        paymentsRecovered: 0,
      });
    }

    for (const tx of scopedTxs) {
      const cur = map.get(tx.createdBy) || {
        staffId: tx.createdBy,
        staffName: tx.createdByName || 'Staff',
        entriesCount: 0,
        petrolLitres: 0,
        dieselLitres: 0,
        totalSales: 0,
        collected: 0,
        creditAdded: 0,
        paymentsRecovered: 0,
      };
      cur.entriesCount += 1;
      if (tx.type === 'sale') {
        cur.totalSales += tx.totalAmount;
        cur.collected += tx.amountPaid;
        cur.creditAdded += tx.balance;
        if (tx.fuelType === 'petrol') cur.petrolLitres += tx.litres;
        if (tx.fuelType === 'diesel') cur.dieselLitres += tx.litres;
      } else {
        cur.collected += tx.amountPaid;
        cur.paymentsRecovered += tx.amountPaid;
      }
      map.set(tx.createdBy, cur);
    }

    const rows: StaffBreakdownRow[] = Array.from(map.values())
      .map((r) => ({
        staffId: r.staffId,
        staffName: r.staffName,
        entriesCount: r.entriesCount,
        petrolLitres: r.petrolLitres,
        dieselLitres: r.dieselLitres,
        totalLitres: r.petrolLitres + r.dieselLitres,
        totalSales: r.totalSales,
        collected: r.collected,
        pending: Math.max(0, Math.round((r.creditAdded - r.paymentsRecovered) * 100) / 100),
      }))
      .sort((a, b) => b.totalSales - a.totalSales || a.staffName.localeCompare(b.staffName));

    return { rows, overall: summarize(scopedTxs, []) };
  }, [role, transactions, staffOptions, staffScope, selectedDate, selectedMonth]);

  const pendingCustomers = useMemo(
    () =>
      role === 'owner'
        ? [...customers]
            .filter((c) => c.pendingBalance > 0)
            .sort((a, b) => b.pendingBalance - a.pendingBalance)
        : [],
    [role, customers]
  );

  const totalPendingSum = useMemo(
    () => pendingCustomers.reduce((s, c) => s + c.pendingBalance, 0),
    [pendingCustomers]
  );

  const activeStaffLabel =
    role === 'staff'
      ? currentUserName
      : effectiveStaffFilter === 'all'
        ? t.allStaff
        : staffOptions.find((s) => s.id === effectiveStaffFilter)?.name || t.staffName;

  async function handleVoidTx(tx: Transaction) {
    if (role !== 'owner') return;
    setVoidingId(tx.id);
    try {
      await actions.voidTransaction(tx);
      setConfirmVoidId(null);
    } finally {
      setVoidingId(null);
    }
  }

  async function handleCopySummary() {
    let text = '';
    if (activeTab === 'daily') {
      const d = dailyData.totals;
      text = [
        `${station.name} — Daily Report (${selectedDate}) [${activeStaffLabel}]`,
        `Total Entries: ${d.entriesCount}`,
        `Total Sales: ${formatRupees(d.totalSales)}`,
        `Petrol: ${formatLitres(d.petrolLitres)} (${formatRupees(d.petrolAmount)})`,
        `Diesel: ${formatLitres(d.dieselLitres)} (${formatRupees(d.dieselAmount)})`,
        `Cash Collected: ${formatRupees(d.cashCollected)}`,
        `UPI Collected: ${formatRupees(d.upiCollected)}`,
        `Pending / Credit: ${formatRupees(d.netPending)}`,
        `Closing Stock: Petrol ${formatLitres(station.petrolStock)} | Diesel ${formatLitres(
          station.dieselStock
        )}`,
      ].join('\n');
    } else if (activeTab === 'monthly') {
      const m = monthlyData.totals;
      text = [
        `${station.name} — Monthly Report (${selectedMonth}) [${activeStaffLabel}]`,
        `Total Entries: ${m.entriesCount}`,
        `Total Sales: ${formatRupees(m.totalSales)}`,
        `Petrol: ${formatLitres(m.petrolLitres)} (${formatRupees(m.petrolAmount)})`,
        `Diesel: ${formatLitres(m.dieselLitres)} (${formatRupees(m.dieselAmount)})`,
        `Cash Collected: ${formatRupees(m.cashCollected)}`,
        `UPI Collected: ${formatRupees(m.upiCollected)}`,
        `Pending / Credit: ${formatRupees(m.netPending)}`,
      ].join('\n');
    } else if (activeTab === 'staff' && role === 'owner') {
      const period =
        staffScope === 'daily'
          ? selectedDate
          : staffScope === 'monthly'
            ? selectedMonth
            : 'All Time';
      text = [
        `${station.name} — Individual Staff Report (${period})`,
        `Overall Entries: ${staffBreakdown.overall.entriesCount} | Total Sales: ${formatRupees(
          staffBreakdown.overall.totalSales
        )}`,
        ...staffBreakdown.rows.map(
          (r) =>
            `• ${r.staffName}: ${r.entriesCount} entries | ${formatLitres(
              r.totalLitres
            )} | Sales ${formatRupees(r.totalSales)} | Collected ${formatRupees(
              r.collected
            )} | Pending ${formatRupees(r.pending)}`
        ),
      ].join('\n');
    } else if (role === 'owner') {
      text = [
        `${station.name} — Pending Credit List (${getTodayISO()})`,
        `Total Pending: ${formatRupees(totalPendingSum)} (${pendingCustomers.length} customers)`,
        ...pendingCustomers.map(
          (c, i) =>
            `${i + 1}. ${c.name}${c.vehicleNo ? ` (${c.vehicleNo})` : ''}: ${formatRupees(
              c.pendingBalance
            )}`
        ),
      ].join('\n');
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function handleExportCsv() {
    if (activeTab === 'pending' && role === 'owner') {
      downloadCsv(`pending-balances-${getTodayISO()}.csv`, [
        ['Customer', 'Phone', 'Vehicle', 'Total Billed', 'Total Paid', 'Pending Balance'],
        ...pendingCustomers.map((c) => [
          c.name,
          c.phone,
          c.vehicleNo,
          String(c.totalBilled),
          String(c.totalPaid),
          String(c.pendingBalance),
        ]),
      ]);
      return;
    }

    if (activeTab === 'staff' && role === 'owner') {
      const label =
        staffScope === 'daily'
          ? selectedDate
          : staffScope === 'monthly'
            ? selectedMonth
            : 'all-time';
      downloadCsv(`fuelkhata-staff-report-${label}.csv`, [
        ['Staff Name', 'Entries', 'Petrol (L)', 'Diesel (L)', 'Total Litres', 'Total Sales', 'Collected', 'Pending'],
        ...staffBreakdown.rows.map((r) => [
          r.staffName,
          String(r.entriesCount),
          String(r.petrolLitres),
          String(r.dieselLitres),
          String(r.totalLitres),
          String(r.totalSales),
          String(r.collected),
          String(r.pending),
        ]),
      ]);
      return;
    }

    const list = activeTab === 'daily' ? dailyData.txs : monthlyData.txs;
    const label = activeTab === 'daily' ? selectedDate : selectedMonth;
    downloadCsv(`fuelkhata-${activeTab}-${label}.csv`, [
      ['Date', 'Type', 'Customer', 'Staff Name', 'Fuel', 'Litres', 'Rate', 'Total', 'Paid', 'Balance', 'Mode'],
      ...list.map((tx) => [
        tx.date,
        tx.type,
        tx.customerName,
        tx.createdByName,
        tx.fuelType,
        String(tx.litres),
        String(tx.rate),
        String(tx.totalAmount),
        String(tx.amountPaid),
        String(tx.balance),
        tx.paymentMode,
      ]),
    ]);
  }

  const activeTotals = activeTab === 'daily' ? dailyData.totals : monthlyData.totals;
  const tabList =
    role === 'owner'
      ? ([
          { key: 'daily', label: t.dailyReport },
          { key: 'monthly', label: t.monthlyReport },
          { key: 'staff', label: t.staffReport },
          { key: 'pending', label: t.pendingListReport },
        ] as const)
      : ([
          { key: 'daily', label: t.dailyReport },
          { key: 'monthly', label: t.monthlyReport },
        ] as const);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.reportsTitle}</h1>
          {role === 'staff' && (
            <p className="text-xs font-semibold text-slate-500 mt-0.5">
              {currentUserName} · {t.onlyYourEntriesNote}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap print:hidden">
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold text-sm flex items-center gap-2 whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-700" />
                <span>{t.summaryCopied}</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>{t.copySummary}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold text-sm flex items-center gap-2 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>{t.exportCsv}</span>
          </button>
        </div>
      </div>

      {/* Report Sub-Tabs */}
      <div
        className={`grid ${
          role === 'owner' ? 'grid-cols-2 sm:grid-cols-4 max-w-2xl' : 'grid-cols-2 max-w-sm'
        } gap-1 p-1.5 bg-slate-200/70 rounded-2xl print:hidden`}
      >
        {tabList.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSubTab(tab.key)}
            className={`min-h-[44px] px-3 rounded-xl text-sm font-bold transition-colors whitespace-nowrap ${
              activeTab === tab.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Daily or Monthly Summary View */}
      {(activeTab === 'daily' || activeTab === 'monthly') && (
        <div className="space-y-5">
          {/* Date/Month Picker + Owner Staff Filter Dropdown */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <label className="text-sm font-bold text-slate-700 mr-1">
                {activeTab === 'daily' ? t.selectDate : t.selectMonth}
              </label>
              {activeTab === 'daily' && (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(todayISO)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold border ${
                      selectedDate === todayISO
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(yesterdayISO)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold border ${
                      selectedDate === yesterdayISO
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Yesterday
                  </button>
                </>
              )}
              {activeTab === 'daily' ? (
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
                />
              ) : (
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
                />
              )}
            </div>

            {role === 'owner' && (
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#0B5ED7] shrink-0" />
                <label className="text-xs font-bold text-slate-600 whitespace-nowrap">
                  {t.staffName}:
                </label>
                <select
                  aria-label="Filter report by staff"
                  value={staffFilter}
                  onChange={(e) => setStaffFilter(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
                >
                  <option value="all">{t.allStaff}</option>
                  {staffOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.role === 'owner' ? ` (${t.roleOwner})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* KPI Summary Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-slate-500">{t.overallEntries}</p>
              <p className="mt-1.5 text-2xl font-extrabold font-num text-slate-900">
                {activeTotals.entriesCount}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 truncate">{activeStaffLabel}</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-slate-500">{t.totalAmount}</p>
              <p className="mt-1.5 text-2xl font-extrabold font-num text-slate-900">
                {formatRupees(activeTotals.totalSales)}
              </p>
              <p className="text-xs font-num text-slate-500 mt-0.5">
                {formatLitres(activeTotals.totalLitres, t.litresShort)} {t.litresSold}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-emerald-700">{t.petrolSold}</p>
              <p className="mt-1.5 text-xl font-extrabold font-num text-slate-900">
                {formatLitres(activeTotals.petrolLitres, t.litresShort)}
              </p>
              <p className="text-xs font-num text-slate-500 mt-0.5">
                {formatRupees(activeTotals.petrolAmount)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-amber-700">{t.dieselSold}</p>
              <p className="mt-1.5 text-xl font-extrabold font-num text-slate-900">
                {formatLitres(activeTotals.dieselLitres, t.litresShort)}
              </p>
              <p className="text-xs font-num text-slate-500 mt-0.5">
                {formatRupees(activeTotals.dieselAmount)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-slate-500">{t.cashCollected}</p>
              <p className="mt-1.5 text-xl font-extrabold font-num text-emerald-700">
                {formatRupees(activeTotals.cashCollected)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-slate-500">{t.upiCollected}</p>
              <p className="mt-1.5 text-xl font-extrabold font-num text-[#0B5ED7]">
                {formatRupees(activeTotals.upiCollected)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-red-600">{t.pendingLabel}</p>
              <p className="mt-1.5 text-xl font-extrabold font-num text-red-600">
                {formatRupees(activeTotals.netPending)}
              </p>
              <p className="text-xs font-num text-slate-500 mt-0.5">
                {t.creditGiven}: {formatRupees(activeTotals.creditAdded)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-slate-500">{t.stockReceived}</p>
              <p className="mt-1.5 text-sm font-bold font-num text-slate-900">
                P: +{formatLitres(activeTotals.stockPetrolAdded, t.litresShort)}
              </p>
              <p className="text-sm font-bold font-num text-slate-900">
                D: +{formatLitres(activeTotals.stockDieselAdded, t.litresShort)}
              </p>
            </div>
          </div>

          {activeTab === 'daily' ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {selectedDate} · {dailyData.txs.length} {t.entriesCount}
                </h2>
                <span className="text-xs font-semibold text-slate-500">{activeStaffLabel}</span>
              </div>
              {dailyData.txs.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">{t.noEntriesToday}</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                        <th className="py-3 px-4">Customer</th>
                        {role === 'owner' && <th className="py-3 px-4">{t.staffName}</th>}
                        <th className="py-3 px-4">Fuel / Mode</th>
                        <th className="py-3 px-4 text-right">{t.totalAmount}</th>
                        <th className="py-3 px-4 text-right">{t.amountPaid}</th>
                        {role === 'owner' && (
                          <th className="py-3 px-4 text-right print:hidden">Actions</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {dailyData.txs.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50">
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => onOpenCustomer(tx.customerId)}
                              className="text-left font-bold text-slate-900 hover:text-[#0B5ED7]"
                            >
                              {tx.customerName}
                            </button>
                            {tx.notes && (
                              <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[200px]">
                                {tx.notes}
                              </p>
                            )}
                          </td>
                          {role === 'owner' && (
                            <td className="py-3.5 px-4 font-semibold text-slate-700 whitespace-nowrap">
                              {tx.createdByName}
                            </td>
                          )}
                          <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {tx.type === 'sale'
                              ? `${tx.fuelType === 'petrol' ? t.petrol : t.diesel} · ${formatLitres(
                                  tx.litres,
                                  t.litresShort
                                )} · ${tx.paymentMode.toUpperCase()}`
                              : `${t.paymentReceivedLabel} · ${tx.paymentMode.toUpperCase()}`}
                          </td>
                          <td className="py-3.5 px-4 text-right font-num font-bold text-slate-900 whitespace-nowrap">
                            {tx.type === 'sale' ? formatRupees(tx.totalAmount) : '—'}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <p className="font-num font-bold text-emerald-700">
                              {formatRupees(tx.amountPaid)}
                            </p>
                            {tx.type === 'sale' && tx.balance > 0 && (
                              <p className="text-xs font-num font-bold text-red-600">
                                {t.pendingLabel} {formatRupees(tx.balance)}
                              </p>
                            )}
                          </td>
                          {role === 'owner' && (
                            <td className="py-3.5 px-4 text-right whitespace-nowrap print:hidden">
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
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                      <th className="py-3.5 px-4">{t.date}</th>
                      <th className="py-3.5 px-4 text-right">{t.entriesCount}</th>
                      <th className="py-3.5 px-4 text-right">{t.petrol}</th>
                      <th className="py-3.5 px-4 text-right">{t.diesel}</th>
                      <th className="py-3.5 px-4 text-right">{t.totalAmount}</th>
                      <th className="py-3.5 px-4 text-right">{t.amountPaid}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {monthlyData.byDay.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500">
                          {t.noTransactionsYet}
                        </td>
                      </tr>
                    ) : (
                      monthlyData.byDay.map((row) => (
                        <tr
                          key={row.date}
                          onClick={() => {
                            setSelectedDate(row.date);
                            setSubTab('daily');
                          }}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-3.5 px-4 font-num font-bold text-slate-900 whitespace-nowrap">
                            {row.date}
                          </td>
                          <td className="py-3.5 px-4 font-num text-right text-slate-600 whitespace-nowrap">
                            {row.count}
                          </td>
                          <td className="py-3.5 px-4 font-num text-right text-emerald-700 whitespace-nowrap">
                            {formatLitres(row.petrolL, t.litresShort)}
                          </td>
                          <td className="py-3.5 px-4 font-num text-right text-amber-700 whitespace-nowrap">
                            {formatLitres(row.dieselL, t.litresShort)}
                          </td>
                          <td className="py-3.5 px-4 font-num font-bold text-right text-slate-900 whitespace-nowrap">
                            {formatRupees(row.sales)}
                          </td>
                          <td className="py-3.5 px-4 font-num font-bold text-right text-emerald-700 whitespace-nowrap">
                            {formatRupees(row.collected)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Owner-Only Individual Staff Report */}
      {activeTab === 'staff' && role === 'owner' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Users className="w-4 h-4 text-[#0B5ED7]" />
              {(
                [
                  { key: 'all', label: 'All Time' },
                  { key: 'daily', label: t.dailyReport },
                  { key: 'monthly', label: t.monthlyReport },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setStaffScope(opt.key)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold border ${
                    staffScope === opt.key
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {staffScope === 'daily' && (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
              />
            )}
            {staffScope === 'monthly' && (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
              />
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">{t.staffReport}</h2>
              <span className="text-xs font-bold text-slate-500">
                {t.overallEntries}: {staffBreakdown.overall.entriesCount}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                    <th className="py-3.5 px-4">{t.staffName}</th>
                    <th className="py-3.5 px-4 text-right">{t.entriesCount}</th>
                    <th className="py-3.5 px-4 text-right">{t.litresSold}</th>
                    <th className="py-3.5 px-4 text-right">{t.totalAmount}</th>
                    <th className="py-3.5 px-4 text-right">{t.amountPaid}</th>
                    <th className="py-3.5 px-4 text-right">{t.pendingLabel}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {staffBreakdown.rows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        {t.noTransactionsYet}
                      </td>
                    </tr>
                  ) : (
                    staffBreakdown.rows.map((row) => (
                      <tr
                        key={row.staffId}
                        onClick={() => {
                          setStaffFilter(row.staffId);
                          setSubTab(staffScope === 'monthly' ? 'monthly' : 'daily');
                        }}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="py-3.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                          {row.staffName}
                        </td>
                        <td className="py-3.5 px-4 font-num font-bold text-right text-slate-700 whitespace-nowrap">
                          {row.entriesCount}
                        </td>
                        <td className="py-3.5 px-4 font-num text-right text-slate-700 whitespace-nowrap">
                          <p className="font-bold text-slate-900">
                            {formatLitres(row.totalLitres, t.litresShort)}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            P {formatLitres(row.petrolLitres, t.litresShort)} · D{' '}
                            {formatLitres(row.dieselLitres, t.litresShort)}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 font-num font-bold text-right text-slate-900 whitespace-nowrap">
                          {formatRupees(row.totalSales)}
                        </td>
                        <td className="py-3.5 px-4 font-num font-bold text-right text-emerald-700 whitespace-nowrap">
                          {formatRupees(row.collected)}
                        </td>
                        <td className="py-3.5 px-4 font-num font-bold text-right text-red-600 whitespace-nowrap">
                          {formatRupees(row.pending)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {staffBreakdown.rows.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-extrabold text-sm">
                      <td className="py-3.5 px-4 text-slate-900">{t.allStaff} (Overall)</td>
                      <td className="py-3.5 px-4 font-num text-right text-slate-900">
                        {staffBreakdown.overall.entriesCount}
                      </td>
                      <td className="py-3.5 px-4 font-num text-right text-slate-900">
                        {formatLitres(staffBreakdown.overall.totalLitres, t.litresShort)}
                      </td>
                      <td className="py-3.5 px-4 font-num text-right text-slate-900">
                        {formatRupees(staffBreakdown.overall.totalSales)}
                      </td>
                      <td className="py-3.5 px-4 font-num text-right text-emerald-700">
                        {formatRupees(staffBreakdown.overall.totalCollected)}
                      </td>
                      <td className="py-3.5 px-4 font-num text-right text-red-600">
                        {formatRupees(staffBreakdown.overall.netPending)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Owner-Only Pending Balances Report */}
      {activeTab === 'pending' && role === 'owner' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-600">{t.totalPendingAll}</p>
              <p className="text-3xl font-extrabold font-num text-red-600 mt-1">
                {formatRupees(totalPendingSum)}
              </p>
            </div>
            <p className="text-sm font-bold text-slate-500">
              {pendingCustomers.length} {t.customersCount}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            {pendingCustomers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">{t.noPendingCustomers}</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingCustomers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onOpenCustomer(c.id)}
                    className="w-full min-h-[68px] px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-900 truncate">{c.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {[c.phone, c.vehicleNo].filter(Boolean).join(' · ') || '—'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-lg font-extrabold font-num text-red-600">
                        {formatRupees(c.pendingBalance)}
                      </span>
                      <ChevronRight className="w-5 h-5 text-slate-400" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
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
