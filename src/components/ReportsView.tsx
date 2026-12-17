import { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  FileDown,
  FileText,
  Edit3,
  Filter,
  Printer,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  formatLitres,
  formatRupees,
  getCurrentMonthISO,
  getTodayISO,
  type Translations,
} from '../i18n';
import { generateCustomerReportPdf, generateMasterReportPdf } from '../services/pdfReport';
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
  return shiftDaysISO(1);
}

function shiftDaysISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function buildDailyRows(txs: Transaction[]) {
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

  return Array.from(byDayMap.values()).sort((a, b) => b.date.localeCompare(a.date));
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

  // PDF Export Modal state
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfReportKind, setPdfReportKind] = useState<'master' | 'customer'>('master');
  const [pdfCustomerId, setPdfCustomerId] = useState<string>('');
  const [pdfRangePreset, setPdfRangePreset] = useState<
    'default' | 'last_week' | 'last_month' | 'last_year' | 'custom'
  >('default');
  const [pdfFromDate, setPdfFromDate] = useState<string>(shiftDaysISO(6));
  const [pdfToDate, setPdfToDate] = useState<string>(getTodayISO());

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

  function openPdfModal() {
    if (!pdfCustomerId && customers.length > 0) {
      setPdfCustomerId(customers[0].id);
    }
    setPdfModalOpen(true);
  }

  function applyRangePreset(preset: 'default' | 'last_week' | 'last_month' | 'last_year' | 'custom') {
    setPdfRangePreset(preset);
    if (preset === 'last_week') {
      setPdfFromDate(shiftDaysISO(6));
      setPdfToDate(todayISO);
    } else if (preset === 'last_month') {
      setPdfFromDate(shiftDaysISO(29));
      setPdfToDate(todayISO);
    } else if (preset === 'last_year') {
      setPdfFromDate(shiftDaysISO(364));
      setPdfToDate(todayISO);
    }
  }

  function handleGeneratePdf(e: React.FormEvent) {
    e.preventDefault();
    const rangeStart = pdfFromDate <= pdfToDate ? pdfFromDate : pdfToDate;
    const rangeEnd = pdfFromDate <= pdfToDate ? pdfToDate : pdfFromDate;

    if (pdfReportKind === 'master') {
      let customPeriod:
        | {
            title: string;
            periodText: string;
            fileSuffix: string;
            txs: Transaction[];
            totals: SummaryTotals;
            byDay: ReturnType<typeof buildDailyRows>;
            logs: StockLog[];
            staffRows?: StaffBreakdownRow[];
            staffOverall?: SummaryTotals;
          }
        | undefined;

      if (activeTab !== 'pending' && pdfRangePreset !== 'default') {
        const rangeTxs = filteredTxBase.filter(
          (tx) => tx.date >= rangeStart && tx.date <= rangeEnd
        );
        const rangeLogs = filteredLogsBase.filter(
          (l) => l.date >= rangeStart && l.date <= rangeEnd
        );
        const presetTitle =
          pdfRangePreset === 'last_week'
            ? 'Master Report (Last Week)'
            : pdfRangePreset === 'last_month'
              ? 'Master Report (Last Month)'
              : pdfRangePreset === 'last_year'
                ? 'Master Report (Last Year)'
                : 'Master Report (Custom Range)';

        // Compute staff breakdown for the selected range too (if on Staff tab)
        let staffRowsRange: StaffBreakdownRow[] | undefined;
        let staffOverallRange: SummaryTotals | undefined;
        if (activeTab === 'staff' && role === 'owner') {
          const allRangeTxs = transactions.filter(
            (tx) => tx.date >= rangeStart && tx.date <= rangeEnd
          );
          const sMap = new Map<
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
          for (const opt of staffOptions) {
            sMap.set(opt.id, {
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
          for (const tx of allRangeTxs) {
            const cur = sMap.get(tx.createdBy) || {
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
            sMap.set(tx.createdBy, cur);
          }
          staffRowsRange = Array.from(sMap.values())
            .map((r) => ({
              staffId: r.staffId,
              staffName: r.staffName,
              entriesCount: r.entriesCount,
              petrolLitres: r.petrolLitres,
              dieselLitres: r.dieselLitres,
              totalLitres: r.petrolLitres + r.dieselLitres,
              totalSales: r.totalSales,
              collected: r.collected,
              pending: Math.max(
                0,
                Math.round((r.creditAdded - r.paymentsRecovered) * 100) / 100
              ),
            }))
            .sort((a, b) => b.totalSales - a.totalSales || a.staffName.localeCompare(b.staffName));
          staffOverallRange = summarize(allRangeTxs, []);
        }

        customPeriod = {
          title: presetTitle,
          periodText: `From ${rangeStart} to ${rangeEnd}`,
          fileSuffix: `${rangeStart}-to-${rangeEnd}`,
          txs: rangeTxs,
          totals: summarize(rangeTxs, rangeLogs),
          byDay: buildDailyRows(rangeTxs),
          logs: rangeLogs,
          staffRows: staffRowsRange,
          staffOverall: staffOverallRange,
        };
      }

      generateMasterReportPdf({
        station,
        role,
        activeTab,
        selectedDate,
        selectedMonth,
        staffScope,
        staffLabel: activeStaffLabel,
        dailyTxs: dailyData.txs,
        dailyTotals: dailyData.totals,
        monthlyTxs: monthlyData.txs,
        monthlyByDay: monthlyData.byDay,
        monthlyTotals: monthlyData.totals,
        staffRows: staffBreakdown.rows,
        staffOverall: staffBreakdown.overall,
        pendingCustomers,
        totalPendingSum,
        stockLogs: filteredLogsBase,
        customPeriod,
      });
      setPdfModalOpen(false);
      return;
    }

    const customer = customers.find((c) => c.id === pdfCustomerId);
    if (!customer) return;

    const baseCustomerTxs = filteredTxBase.filter((tx) => tx.customerId === customer.id);
    let scopedTxs = baseCustomerTxs;
    let periodLabel = 'All Time (Full History)';
    let fileSuffix = 'all-time';

    if (pdfRangePreset !== 'default') {
      scopedTxs = baseCustomerTxs.filter(
        (tx) => tx.date >= rangeStart && tx.date <= rangeEnd
      );
      periodLabel = `From ${rangeStart} to ${rangeEnd}`;
      fileSuffix = `${rangeStart}-to-${rangeEnd}`;
    }

    generateCustomerReportPdf({
      station,
      role,
      currentUserName,
      customer,
      transactions: scopedTxs,
      periodLabel,
      fileSuffix,
    });
    setPdfModalOpen(false);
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
            onClick={openPdfModal}
            className="min-h-[44px] px-4 rounded-xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-sm flex items-center gap-2 whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" />
            <span>{t.exportPdf}</span>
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
            className={`min-h-[42px] px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors truncate ${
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
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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
                  className="w-full sm:w-auto min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
                />
              ) : (
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full sm:w-auto min-h-[44px] px-3.5 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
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
                  className="flex-1 sm:flex-initial min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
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
              <div className="px-4 sm:px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {selectedDate} · {dailyData.txs.length} {t.entriesCount}
                </h2>
                <span className="text-xs font-semibold text-slate-500 shrink-0">
                  {activeStaffLabel}
                </span>
              </div>
              {dailyData.txs.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">{t.noEntriesToday}</div>
              ) : (
                <>
                  {/* Mobile Card List */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {dailyData.txs.map((tx) => (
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

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          <span className="text-slate-600">
                            {tx.type === 'sale'
                              ? `${tx.fuelType === 'petrol' ? t.petrol : t.diesel} · ${formatLitres(
                                  tx.litres,
                                  t.litresShort
                                )} · ${tx.paymentMode.toUpperCase()}`
                              : `${t.paymentReceivedLabel} · ${tx.paymentMode.toUpperCase()}`}
                          </span>
                          {tx.type === 'sale' && (
                            <span className="font-num font-semibold text-emerald-700">
                              {t.amountPaid}: {formatRupees(tx.amountPaid)}
                            </span>
                          )}
                          {tx.type === 'sale' && tx.balance > 0 && (
                            <span className="font-num font-bold text-red-600">
                              {t.pendingLabel}: {formatRupees(tx.balance)}
                            </span>
                          )}
                        </div>

                        {(role === 'owner' || tx.notes) && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            <p className="text-xs text-slate-500 break-words">
                              {role === 'owner' ? `${t.staffName}: ${tx.createdByName}` : ''}
                              {role === 'owner' && tx.notes ? ' · ' : ''}
                              {tx.notes || ''}
                            </p>
                            {role === 'owner' && (
                              confirmVoidId === tx.id ? (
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
                              )
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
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
                </>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              {monthlyData.byDay.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">{t.noTransactionsYet}</div>
              ) : (
                <>
                  {/* Mobile Card List */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {monthlyData.byDay.map((row) => (
                      <button
                        key={row.date}
                        type="button"
                        onClick={() => {
                          setSelectedDate(row.date);
                          setSubTab('daily');
                        }}
                        className="w-full px-4 py-3.5 text-left hover:bg-slate-50 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-num font-bold text-slate-900 text-base">
                            {row.date}
                          </span>
                          <span className="font-num font-extrabold text-slate-900 text-base">
                            {formatRupees(row.sales)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-slate-600 font-num">
                            {row.count} {t.entriesCount} ·{' '}
                            <span className="text-emerald-700 font-semibold">
                              P {formatLitres(row.petrolL, t.litresShort)}
                            </span>{' '}
                            ·{' '}
                            <span className="text-amber-700 font-semibold">
                              D {formatLitres(row.dieselL, t.litresShort)}
                            </span>
                          </span>
                          <span className="font-num font-bold text-emerald-700">
                            Paid {formatRupees(row.collected)}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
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
                        {monthlyData.byDay.map((row) => (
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
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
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
            <div className="px-4 sm:px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">{t.staffReport}</h2>
              <span className="text-xs font-bold text-slate-500">
                {t.overallEntries}: {staffBreakdown.overall.entriesCount}
              </span>
            </div>

            {/* Mobile Cards for Staff Breakdown */}
            <div className="md:hidden divide-y divide-slate-100">
              {staffBreakdown.rows.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">{t.noTransactionsYet}</div>
              ) : (
                <>
                  {staffBreakdown.rows.map((row) => (
                    <button
                      key={row.staffId}
                      type="button"
                      onClick={() => {
                        setStaffFilter(row.staffId);
                        setSubTab(staffScope === 'monthly' ? 'monthly' : 'daily');
                      }}
                      className="w-full px-4 py-3.5 text-left hover:bg-slate-50 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-bold text-slate-900 truncate">
                          {row.staffName}
                        </span>
                        <span className="text-base font-extrabold font-num text-slate-900 shrink-0">
                          {formatRupees(row.totalSales)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-num">
                        <span className="text-slate-600">
                          {row.entriesCount} {t.entriesCount} ·{' '}
                          {formatLitres(row.totalLitres, t.litresShort)}
                        </span>
                        <span className="text-emerald-700 font-semibold">
                          Paid {formatRupees(row.collected)}
                        </span>
                        {row.pending > 0 && (
                          <span className="text-red-600 font-bold">
                            {t.pendingLabel} {formatRupees(row.pending)}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                  <div className="px-4 py-3.5 bg-slate-50 flex items-center justify-between gap-2 text-xs font-bold">
                    <span className="text-slate-900">{t.allStaff} (Overall)</span>
                    <span className="font-num text-slate-900">
                      {formatRupees(staffBreakdown.overall.totalSales)} · Paid{' '}
                      <span className="text-emerald-700">
                        {formatRupees(staffBreakdown.overall.totalCollected)}
                      </span>
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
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

      {/* PDF Report Selector Modal: Master Report PDF vs Individual Customer PDF */}
      {pdfModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <form
            onSubmit={handleGeneratePdf}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-3xl p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#0B5ED7]" />
                <h2 className="text-lg font-extrabold text-slate-900">{t.downloadPdfTitle}</h2>
              </div>
              <button
                type="button"
                onClick={() => setPdfModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => setPdfReportKind('master')}
                className={`p-4 rounded-2xl border-2 text-left transition-colors flex items-start gap-3 ${
                  pdfReportKind === 'master'
                    ? 'border-[#0B5ED7] bg-blue-50/70'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    pdfReportKind === 'master'
                      ? 'bg-[#0B5ED7] text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-base font-extrabold text-slate-900">{t.masterReportPdf}</p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {t.masterReportDesc}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPdfReportKind('customer')}
                className={`p-4 rounded-2xl border-2 text-left transition-colors flex items-start gap-3 ${
                  pdfReportKind === 'customer'
                    ? 'border-[#0B5ED7] bg-blue-50/70'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    pdfReportKind === 'customer'
                      ? 'bg-[#0B5ED7] text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-base font-extrabold text-slate-900">{t.customerReportPdf}</p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {t.customerReportDesc}
                  </p>
                </div>
              </button>
            </div>

            {pdfReportKind === 'customer' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t.selectCustomerForPdf}
                </label>
                {customers.length === 0 ? (
                  <p className="text-sm text-red-600 font-medium">No customers added yet.</p>
                ) : (
                  <select
                    required
                    value={pdfCustomerId}
                    onChange={(e) => setPdfCustomerId(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.vehicleNo ? ` (${c.vehicleNo})` : ''} — {t.pendingLabel}:{' '}
                        {formatRupees(c.pendingBalance)}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {/* Date Range Presets + Custom From/To Date Picker */}
            {(pdfReportKind === 'customer' || activeTab !== 'pending') && (
              <div className="space-y-3 pt-1">
                <label className="block text-xs font-bold text-slate-700">Date Range</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      {
                        key: 'default',
                        label: pdfReportKind === 'customer' ? 'All Time' : 'Current View',
                      },
                      { key: 'last_week', label: 'Last Week' },
                      { key: 'last_month', label: 'Last Month' },
                      { key: 'last_year', label: 'Last Year' },
                      { key: 'custom', label: 'Custom (From - To)' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => applyRangePreset(opt.key)}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold transition-colors ${
                        opt.key === 'custom' ? 'col-span-2 sm:col-span-2' : ''
                      } ${
                        pdfRangePreset === opt.key
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {pdfRangePreset === 'custom' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        From Date
                      </label>
                      <input
                        type="date"
                        required
                        value={pdfFromDate}
                        onChange={(e) => setPdfFromDate(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white font-num font-bold text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        To Date
                      </label>
                      <input
                        type="date"
                        required
                        value={pdfToDate}
                        onChange={(e) => setPdfToDate(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white font-num font-bold text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={pdfReportKind === 'customer' && (!pdfCustomerId || customers.length === 0)}
              className="w-full min-h-[52px] rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-base flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <FileDown className="w-5 h-5" />
              <span>{t.generatePdfBtn}</span>
            </button>
          </form>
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
