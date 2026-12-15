import { useMemo, useState } from 'react';
import { Check, ChevronRight, Copy, Download, Printer } from 'lucide-react';
import {
  formatLitres,
  formatRupees,
  getCurrentMonthISO,
  getTodayISO,
  type Translations,
} from '../i18n';
import type { Customer, Station, StockLog, Transaction } from '../types';

interface Props {
  station: Station;
  customers: Customer[];
  transactions: Transaction[];
  stockLogs: StockLog[];
  t: Translations;
  onOpenCustomer: (customerId: string) => void;
}

interface SummaryTotals {
  petrolLitres: number;
  petrolAmount: number;
  dieselLitres: number;
  dieselAmount: number;
  totalSales: number;
  cashCollected: number;
  upiCollected: number;
  creditAdded: number;
  paymentsRecovered: number;
  stockPetrolAdded: number;
  stockDieselAdded: number;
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
    petrolLitres: 0,
    petrolAmount: 0,
    dieselLitres: 0,
    dieselAmount: 0,
    totalSales: 0,
    cashCollected: 0,
    upiCollected: 0,
    creditAdded: 0,
    paymentsRecovered: 0,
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
  customers,
  transactions,
  stockLogs,
  t,
  onOpenCustomer,
}: Props) {
  const [subTab, setSubTab] = useState<'daily' | 'monthly' | 'pending'>('daily');
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [copied, setCopied] = useState(false);

  const todayISO = getTodayISO();
  const yesterdayISO = getYesterdayISO();

  const dailyData = useMemo(() => {
    const txs = transactions.filter((tx) => tx.date === selectedDate);
    const logs = stockLogs.filter((l) => l.date === selectedDate);
    return { txs, logs, totals: summarize(txs, logs) };
  }, [transactions, stockLogs, selectedDate]);

  const monthlyData = useMemo(() => {
    const txs = transactions.filter((tx) => tx.date.startsWith(selectedMonth));
    const logs = stockLogs.filter((l) => l.date.startsWith(selectedMonth));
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
  }, [transactions, stockLogs, selectedMonth]);

  const pendingCustomers = useMemo(
    () =>
      [...customers]
        .filter((c) => c.pendingBalance > 0)
        .sort((a, b) => b.pendingBalance - a.pendingBalance),
    [customers]
  );

  const totalPendingSum = useMemo(
    () => pendingCustomers.reduce((s, c) => s + c.pendingBalance, 0),
    [pendingCustomers]
  );

  async function handleCopySummary() {
    let text = '';
    if (subTab === 'daily') {
      const d = dailyData.totals;
      text = [
        `${station.name} — Daily Report (${selectedDate})`,
        `Total Sales: ${formatRupees(d.totalSales)}`,
        `Petrol: ${formatLitres(d.petrolLitres)} (${formatRupees(d.petrolAmount)})`,
        `Diesel: ${formatLitres(d.dieselLitres)} (${formatRupees(d.dieselAmount)})`,
        `Cash Collected: ${formatRupees(d.cashCollected)}`,
        `UPI Collected: ${formatRupees(d.upiCollected)}`,
        `Credit Added: ${formatRupees(d.creditAdded)}`,
        `Old Dues Collected: ${formatRupees(d.paymentsRecovered)}`,
        `Closing Stock: Petrol ${formatLitres(station.petrolStock)} | Diesel ${formatLitres(
          station.dieselStock
        )}`,
      ].join('\n');
    } else if (subTab === 'monthly') {
      const m = monthlyData.totals;
      text = [
        `${station.name} — Monthly Report (${selectedMonth})`,
        `Total Sales: ${formatRupees(m.totalSales)}`,
        `Petrol: ${formatLitres(m.petrolLitres)} (${formatRupees(m.petrolAmount)})`,
        `Diesel: ${formatLitres(m.dieselLitres)} (${formatRupees(m.dieselAmount)})`,
        `Cash Collected: ${formatRupees(m.cashCollected)}`,
        `UPI Collected: ${formatRupees(m.upiCollected)}`,
        `Credit Added: ${formatRupees(m.creditAdded)}`,
        `Old Dues Collected: ${formatRupees(m.paymentsRecovered)}`,
        `Tanker Stock Added: Petrol ${formatLitres(m.stockPetrolAdded)} | Diesel ${formatLitres(
          m.stockDieselAdded
        )}`,
      ].join('\n');
    } else {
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
    if (subTab === 'pending') {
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

    const list = subTab === 'daily' ? dailyData.txs : monthlyData.txs;
    const label = subTab === 'daily' ? selectedDate : selectedMonth;
    downloadCsv(`fuelkhata-${subTab}-${label}.csv`, [
      ['Date', 'Type', 'Customer', 'Fuel', 'Litres', 'Rate', 'Total', 'Paid', 'Balance', 'Mode', 'By'],
      ...list.map((tx) => [
        tx.date,
        tx.type,
        tx.customerName,
        tx.fuelType,
        String(tx.litres),
        String(tx.rate),
        String(tx.totalAmount),
        String(tx.amountPaid),
        String(tx.balance),
        tx.paymentMode,
        tx.createdByName,
      ]),
    ]);
  }

  const activeTotals = subTab === 'daily' ? dailyData.totals : monthlyData.totals;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-slate-900">{t.reportsTitle}</h1>

        <div className="flex items-center gap-2 flex-wrap">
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
      <div className="grid grid-cols-3 p-1.5 bg-slate-200/70 rounded-2xl max-w-lg">
        {(
          [
            { key: 'daily', label: t.dailyReport },
            { key: 'monthly', label: t.monthlyReport },
            { key: 'pending', label: t.pendingListReport },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSubTab(tab.key)}
            className={`min-h-[44px] px-3 rounded-xl text-sm font-bold transition-colors whitespace-nowrap ${
              subTab === tab.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Daily or Monthly Summary View */}
      {(subTab === 'daily' || subTab === 'monthly') && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <label className="text-sm font-bold text-slate-700 mr-2">
                {subTab === 'daily' ? t.selectDate : t.selectMonth}
              </label>
              {subTab === 'daily' && (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(todayISO)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-bold border ${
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
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-bold border ${
                      selectedDate === yesterdayISO
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Yesterday
                  </button>
                </>
              )}
            </div>

            {subTab === 'daily' ? (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="min-h-[46px] px-4 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
              />
            ) : (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="min-h-[46px] px-4 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
              />
            )}
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-xs font-semibold text-slate-500">{t.totalAmount}</p>
              <p className="mt-1.5 text-2xl font-extrabold font-num text-slate-900">
                {formatRupees(activeTotals.totalSales)}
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
              <p className="text-xs font-semibold text-red-600">{t.creditGiven}</p>
              <p className="mt-1.5 text-2xl font-extrabold font-num text-red-600">
                {formatRupees(activeTotals.creditAdded)}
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
              <p className="text-xs font-semibold text-slate-500">{t.paymentsRecovered}</p>
              <p className="mt-1.5 text-xl font-extrabold font-num text-emerald-700">
                {formatRupees(activeTotals.paymentsRecovered)}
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

          {subTab === 'daily' ? (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  {selectedDate} · {dailyData.txs.length} {t.entriesCount}
                </h2>
              </div>
              {dailyData.txs.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">{t.noEntriesToday}</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {dailyData.txs.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => onOpenCustomer(tx.customerId)}
                      className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50"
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
                            {tx.balance > 0 && (
                              <p className="text-xs font-bold font-num text-red-600">
                                {t.pendingLabel} {formatRupees(tx.balance)}
                              </p>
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
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                      <th className="py-3.5 px-4">{t.date}</th>
                      <th className="py-3.5 px-4 text-right">{t.petrol}</th>
                      <th className="py-3.5 px-4 text-right">{t.diesel}</th>
                      <th className="py-3.5 px-4 text-right">{t.totalAmount}</th>
                      <th className="py-3.5 px-4 text-right">{t.amountPaid}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {monthlyData.byDay.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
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

      {/* Pending Balances Report */}
      {subTab === 'pending' && (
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
    </div>
  );
}
