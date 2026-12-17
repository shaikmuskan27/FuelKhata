import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Customer, Station, StockLog, Transaction, UserRole } from '../types';

export interface PdfSummaryTotals {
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

export interface PdfStaffBreakdownRow {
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

export interface PdfDailyRow {
  date: string;
  count: number;
  petrolL: number;
  dieselL: number;
  sales: number;
  collected: number;
}

function pdfRs(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const isNeg = safe < 0;
  const abs = Math.abs(Math.round(safe * 100) / 100);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${isNeg ? '-' : ''}Rs. ${formatted}`;
}

function pdfLitres(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(safe * 100) / 100;
  const formatted = rounded.toLocaleString('en-IN', {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} L`;
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'report'
  );
}

function drawReportHeader(
  doc: jsPDF,
  station: Station,
  title: string,
  subtitleLines: string[]
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Brand top stripe
  doc.setFillColor(11, 94, 215);
  doc.rect(0, 0, pageWidth, 8, 'F');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(station.name || 'FuelKhata Petrol Bunk', 14, 20);

  doc.setFontSize(12);
  doc.setTextColor(11, 94, 215);
  doc.text(title, 14, 27);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  let y = 33;
  for (const line of subtitleLines) {
    doc.text(line, 14, y);
    y += 4.5;
  }

  // Right-aligned live stock & timestamp
  const generatedAt = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  doc.setFontSize(8.5);
  doc.text(`Generated: ${generatedAt}`, pageWidth - 14, 20, { align: 'right' });
  doc.text(
    `Live Stock: Petrol ${pdfLitres(station.petrolStock)} | Diesel ${pdfLitres(
      station.dieselStock
    )}`,
    pageWidth - 14,
    25.5,
    { align: 'right' }
  );

  doc.setDrawColor(226, 232, 240);
  doc.line(14, y + 1, pageWidth - 14, y + 1);
  return y + 6;
}

function addPageFooters(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`FuelKhata · Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 8, {
      align: 'right',
    });
  }
}

function getLastAutoTableY(doc: jsPDF, fallback: number): number {
  const last = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return typeof last?.finalY === 'number' ? last.finalY : fallback;
}

export function generateMasterReportPdf(params: {
  station: Station;
  role: UserRole;
  activeTab: 'daily' | 'monthly' | 'staff' | 'pending';
  selectedDate: string;
  selectedMonth: string;
  staffScope: 'all' | 'daily' | 'monthly';
  staffLabel: string;
  dailyTxs: Transaction[];
  dailyTotals: PdfSummaryTotals;
  monthlyTxs: Transaction[];
  monthlyByDay: PdfDailyRow[];
  monthlyTotals: PdfSummaryTotals;
  staffRows: PdfStaffBreakdownRow[];
  staffOverall: PdfSummaryTotals;
  pendingCustomers: Customer[];
  totalPendingSum: number;
  stockLogs: StockLog[];
  customPeriod?: {
    title: string;
    periodText: string;
    fileSuffix: string;
    txs: Transaction[];
    totals: PdfSummaryTotals;
    byDay: PdfDailyRow[];
    logs: StockLog[];
    staffRows?: PdfStaffBreakdownRow[];
    staffOverall?: PdfSummaryTotals;
  };
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const {
    station,
    role,
    activeTab,
    selectedDate,
    selectedMonth,
    staffScope,
    staffLabel,
  } = params;

  if (activeTab === 'pending' && role === 'owner') {
    const startY = drawReportHeader(doc, station, 'Master Pending Credit Report', [
      `Scope: All Customers with Pending Balance`,
      `Customers with Pending: ${params.pendingCustomers.length} | Total Pending: ${pdfRs(
        params.totalPendingSum
      )}`,
    ]);

    autoTable(doc, {
      startY,
      head: [['#', 'Customer Name', 'Phone', 'Vehicle No', 'Total Billed', 'Total Paid', 'Pending Due']],
      body:
        params.pendingCustomers.length === 0
          ? [['-', 'All customers are settled (zero pending).', '', '', '', '', '']]
          : params.pendingCustomers.map((c, idx) => [
              String(idx + 1),
              c.name,
              c.phone || '-',
              c.vehicleNo || '-',
              pdfRs(c.totalBilled),
              pdfRs(c.totalPaid),
              pdfRs(c.pendingBalance),
            ]),
      foot:
        params.pendingCustomers.length > 0
          ? [['', 'TOTAL PENDING', '', '', '', '', pdfRs(params.totalPendingSum)]]
          : undefined,
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [185, 28, 28], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right', fontStyle: 'bold' },
      },
    });

    addPageFooters(doc);
    doc.save(`${slugify(station.name)}-master-pending-${selectedDate}.pdf`);
    return;
  }

  if (activeTab === 'staff' && role === 'owner') {
    const staffRows = params.customPeriod?.staffRows ?? params.staffRows;
    const staffOverall = params.customPeriod?.staffOverall ?? params.staffOverall;
    const periodLabel = params.customPeriod
      ? params.customPeriod.periodText
      : staffScope === 'daily'
        ? `Date: ${selectedDate}`
        : staffScope === 'monthly'
          ? `Month: ${selectedMonth}`
          : 'Period: All Time';
    const fileSuffix = params.customPeriod
      ? params.customPeriod.fileSuffix
      : staffScope === 'daily'
        ? selectedDate
        : staffScope === 'monthly'
          ? selectedMonth
          : 'all-time';

    const startY = drawReportHeader(doc, station, 'Master Individual Staff Report', [
      `${periodLabel} | Overall Entries: ${staffOverall.entriesCount}`,
      `Total Sales: ${pdfRs(staffOverall.totalSales)} | Collected: ${pdfRs(
        staffOverall.totalCollected
      )} | Net Pending: ${pdfRs(staffOverall.netPending)}`,
    ]);

    autoTable(doc, {
      startY,
      head: [
        [
          'Staff Name',
          'Entries',
          'Petrol (L)',
          'Diesel (L)',
          'Total Litres',
          'Total Sales',
          'Collected',
          'Pending',
        ],
      ],
      body:
        staffRows.length === 0
          ? [['No entries found for this period.', '', '', '', '', '', '', '']]
          : staffRows.map((r) => [
              r.staffName,
              String(r.entriesCount),
              pdfLitres(r.petrolLitres),
              pdfLitres(r.dieselLitres),
              pdfLitres(r.totalLitres),
              pdfRs(r.totalSales),
              pdfRs(r.collected),
              pdfRs(r.pending),
            ]),
      foot:
        staffRows.length > 0
          ? [
              [
                'All Staff (Overall)',
                String(staffOverall.entriesCount),
                pdfLitres(staffOverall.petrolLitres),
                pdfLitres(staffOverall.dieselLitres),
                pdfLitres(staffOverall.totalLitres),
                pdfRs(staffOverall.totalSales),
                pdfRs(staffOverall.totalCollected),
                pdfRs(staffOverall.netPending),
              ],
            ]
          : undefined,
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      headStyles: { fillColor: [11, 94, 215], textColor: 255, fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right', fontStyle: 'bold' },
        5: { halign: 'right', fontStyle: 'bold' },
        6: { halign: 'right' },
        7: { halign: 'right' },
      },
    });

    addPageFooters(doc);
    doc.save(`${slugify(station.name)}-master-staff-report-${fileSuffix}.pdf`);
    return;
  }

  // Daily, Monthly, or Custom Date-Range Master Report
  const isDaily = !params.customPeriod && activeTab === 'daily';
  const reportTitle = params.customPeriod
    ? params.customPeriod.title
    : isDaily
      ? 'Master Daily Report'
      : 'Master Monthly Report';
  const periodText = params.customPeriod
    ? params.customPeriod.periodText
    : isDaily
      ? `Date: ${selectedDate}`
      : `Month: ${selectedMonth}`;
  const totals = params.customPeriod
    ? params.customPeriod.totals
    : isDaily
      ? params.dailyTotals
      : params.monthlyTotals;
  const txs = params.customPeriod
    ? params.customPeriod.txs
    : isDaily
      ? params.dailyTxs
      : params.monthlyTxs;
  const byDayRows = params.customPeriod ? params.customPeriod.byDay : params.monthlyByDay;

  let cursorY = drawReportHeader(doc, station, reportTitle, [
    `${periodText} | Staff Scope: ${staffLabel} | Total Entries: ${totals.entriesCount}`,
  ]);

  // Summary block
  autoTable(doc, {
    startY: cursorY,
    head: [['Summary Metric', 'Value', 'Fuel / Collection Breakdown', 'Value']],
    body: [
      [
        'Total Sales',
        pdfRs(totals.totalSales),
        'Petrol Sold',
        `${pdfLitres(totals.petrolLitres)} (${pdfRs(totals.petrolAmount)})`,
      ],
      [
        'Total Collected',
        pdfRs(totals.totalCollected),
        'Diesel Sold',
        `${pdfLitres(totals.dieselLitres)} (${pdfRs(totals.dieselAmount)})`,
      ],
      [
        'Cash Collected',
        pdfRs(totals.cashCollected),
        'UPI Collected',
        pdfRs(totals.upiCollected),
      ],
      [
        'Credit Added',
        pdfRs(totals.creditAdded),
        'Old Dues Recovered',
        pdfRs(totals.paymentsRecovered),
      ],
      [
        'Net Pending (Period)',
        pdfRs(totals.netPending),
        role === 'owner' ? 'Tanker Stock Added' : 'Entries Count',
        role === 'owner'
          ? `P +${pdfLitres(totals.stockPetrolAdded)} | D +${pdfLitres(totals.stockDieselAdded)}`
          : String(totals.entriesCount),
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [51, 65, 85] },
      1: { halign: 'right', fontStyle: 'bold' },
      2: { fontStyle: 'bold', textColor: [51, 65, 85] },
      3: { halign: 'right', fontStyle: 'bold' },
    },
  });

  cursorY = getLastAutoTableY(doc, cursorY) + 7;

  // For Monthly or Date Range, include Day-by-Day breakdown first
  if (!isDaily && byDayRows.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Day-by-Day Summary', 14, cursorY);

    autoTable(doc, {
      startY: cursorY + 2.5,
      head: [['Date', 'Entries', 'Petrol (L)', 'Diesel (L)', 'Total Sales', 'Collected']],
      body: byDayRows.map((r) => [
        r.date,
        String(r.count),
        pdfLitres(r.petrolL),
        pdfLitres(r.dieselL),
        pdfRs(r.sales),
        pdfRs(r.collected),
      ]),
      styles: { fontSize: 8, cellPadding: 2.2 },
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right', fontStyle: 'bold' },
        5: { halign: 'right', fontStyle: 'bold' },
      },
    });

    cursorY = getLastAutoTableY(doc, cursorY) + 7;
  }

  // Detailed Transactions Table (all customers in this report scope)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`All Entries (${txs.length})`, 14, cursorY);

  const txHead =
    role === 'owner'
      ? [['Date', 'Customer', 'Staff', 'Fuel / Type', 'Litres', 'Total', 'Paid', 'Pending', 'Mode']]
      : [['Date', 'Customer', 'Fuel / Type', 'Litres', 'Total', 'Paid', 'Pending', 'Mode']];

  const txBody =
    txs.length === 0
      ? [
          role === 'owner'
            ? ['-', 'No entries recorded in this period.', '', '', '', '', '', '', '']
            : ['-', 'No entries recorded in this period.', '', '', '', '', '', ''],
        ]
      : txs.map((tx) => {
          const fuelOrType =
            tx.type === 'sale'
              ? tx.fuelType === 'petrol'
                ? 'Petrol'
                : 'Diesel'
              : 'Payment';
          const litresText = tx.type === 'sale' ? pdfLitres(tx.litres) : '-';
          const totalText = tx.type === 'sale' ? pdfRs(tx.totalAmount) : '-';
          const paidText = pdfRs(tx.amountPaid);
          const pendingText = tx.type === 'sale' && tx.balance > 0 ? pdfRs(tx.balance) : '-';
          const modeText = tx.paymentMode.toUpperCase();

          return role === 'owner'
            ? [
                tx.date,
                tx.customerName,
                tx.createdByName || '-',
                fuelOrType,
                litresText,
                totalText,
                paidText,
                pendingText,
                modeText,
              ]
            : [
                tx.date,
                tx.customerName,
                fuelOrType,
                litresText,
                totalText,
                paidText,
                pendingText,
                modeText,
              ];
        });

  autoTable(doc, {
    startY: cursorY + 2.5,
    head: txHead,
    body: txBody,
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [11, 94, 215], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles:
      role === 'owner'
        ? {
            4: { halign: 'right' },
            5: { halign: 'right', fontStyle: 'bold' },
            6: { halign: 'right' },
            7: { halign: 'right' },
            8: { halign: 'center' },
          }
        : {
            3: { halign: 'right' },
            4: { halign: 'right', fontStyle: 'bold' },
            5: { halign: 'right' },
            6: { halign: 'right' },
            7: { halign: 'center' },
          },
  });

  // Owner Tanker Stock Deliveries section for the period if any
  if (role === 'owner') {
    const periodLogs = params.customPeriod
      ? params.customPeriod.logs
      : isDaily
        ? params.stockLogs.filter((l) => l.date === selectedDate)
        : params.stockLogs.filter((l) => l.date.startsWith(selectedMonth));

    if (periodLogs.length > 0) {
      const logY = getLastAutoTableY(doc, cursorY) + 7;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`Tanker Stock Additions (${periodLogs.length})`, 14, logY);

      autoTable(doc, {
        startY: logY + 2.5,
        head: [['Date', 'Fuel', 'Litres Added', 'Tanker / Invoice', 'Notes']],
        body: periodLogs.map((l) => [
          l.date,
          l.fuelType === 'petrol' ? 'Petrol' : 'Diesel',
          `+${pdfLitres(l.litres)}`,
          l.tankerRef || '-',
          l.notes || '-',
        ]),
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [217, 119, 6], textColor: 255, fontStyle: 'bold' },
        columnStyles: {
          2: { halign: 'right', fontStyle: 'bold' },
        },
      });
    }
  }

  addPageFooters(doc);
  const fileTag = params.customPeriod
    ? params.customPeriod.fileSuffix
    : `${activeTab}-${isDaily ? selectedDate : selectedMonth}`;
  doc.save(`${slugify(station.name)}-master-${fileTag}.pdf`);
}

export function generateCustomerReportPdf(params: {
  station: Station;
  role: UserRole;
  currentUserName: string;
  customer: Customer;
  transactions: Transaction[];
  periodLabel: string;
  fileSuffix: string;
}): void {
  const { station, role, currentUserName, customer, transactions, periodLabel, fileSuffix } =
    params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const customerMeta = [customer.phone, customer.vehicleNo].filter(Boolean).join(' | ');
  const scopeNote =
    role === 'staff' ? `Recorded By: ${currentUserName} (Staff Entries Only)` : 'All Staff Entries';

  let cursorY = drawReportHeader(doc, station, `Customer Statement: ${customer.name}`, [
    customerMeta ? `Customer Details: ${customerMeta}` : 'Customer Ledger Statement',
    `Period: ${periodLabel} | ${scopeNote}`,
  ]);

  // Compute scoped totals for this customer's listed transactions
  let periodLitres = 0;
  let periodBilled = 0;
  let periodPaid = 0;
  let periodCredit = 0;
  let periodRecovered = 0;
  for (const tx of transactions) {
    if (tx.type === 'sale') {
      periodLitres += tx.litres;
      periodBilled += tx.totalAmount;
      periodPaid += tx.amountPaid;
      periodCredit += tx.balance;
    } else {
      periodPaid += tx.amountPaid;
      periodRecovered += tx.amountPaid;
    }
  }

  autoTable(doc, {
    startY: cursorY,
    head: [['Account Overview', 'Amount', 'Selected Period Summary', 'Value']],
    body: [
      [
        'Overall Pending Balance',
        pdfRs(customer.pendingBalance),
        'Total Entries',
        String(transactions.length),
      ],
      [
        role === 'owner' ? 'Lifetime Total Billed' : 'Period Fuel Billed',
        role === 'owner' ? pdfRs(customer.totalBilled) : pdfRs(periodBilled),
        'Fuel Litres',
        pdfLitres(periodLitres),
      ],
      [
        role === 'owner' ? 'Lifetime Total Paid' : 'Period Amount Paid',
        role === 'owner' ? pdfRs(customer.totalPaid) : pdfRs(periodPaid),
        'Credit Added / Dues Paid',
        `${pdfRs(periodCredit)} / ${pdfRs(periodRecovered)}`,
      ],
    ],
    styles: { fontSize: 8.5, cellPadding: 2.3 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [51, 65, 85] },
      1: { halign: 'right', fontStyle: 'bold' },
      2: { fontStyle: 'bold', textColor: [51, 65, 85] },
      3: { halign: 'right', fontStyle: 'bold' },
    },
  });

  cursorY = getLastAutoTableY(doc, cursorY) + 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Transaction History (${transactions.length})`, 14, cursorY);

  const head =
    role === 'owner'
      ? [['Date', 'Type', 'Staff', 'Fuel', 'Litres', 'Rate', 'Total', 'Paid', 'Pending', 'Mode', 'Notes']]
      : [['Date', 'Type', 'Fuel', 'Litres', 'Rate', 'Total', 'Paid', 'Pending', 'Mode', 'Notes']];

  const body =
    transactions.length === 0
      ? [
          role === 'owner'
            ? ['-', 'No entries found for this customer in this period.', '', '', '', '', '', '', '', '', '']
            : ['-', 'No entries found for this customer in this period.', '', '', '', '', '', '', '', ''],
        ]
      : transactions.map((tx) => {
          const typeStr = tx.type === 'sale' ? 'Sale' : 'Payment';
          const fuelStr =
            tx.type === 'sale' ? (tx.fuelType === 'petrol' ? 'Petrol' : 'Diesel') : '-';
          const litresStr = tx.type === 'sale' ? pdfLitres(tx.litres) : '-';
          const rateStr = tx.type === 'sale' ? pdfRs(tx.rate) : '-';
          const totalStr = tx.type === 'sale' ? pdfRs(tx.totalAmount) : '-';
          const paidStr = pdfRs(tx.amountPaid);
          const balStr = tx.type === 'sale' && tx.balance > 0 ? pdfRs(tx.balance) : '-';
          const modeStr = tx.paymentMode.toUpperCase();
          const notesStr = tx.notes || '-';

          return role === 'owner'
            ? [
                tx.date,
                typeStr,
                tx.createdByName || '-',
                fuelStr,
                litresStr,
                rateStr,
                totalStr,
                paidStr,
                balStr,
                modeStr,
                notesStr,
              ]
            : [
                tx.date,
                typeStr,
                fuelStr,
                litresStr,
                rateStr,
                totalStr,
                paidStr,
                balStr,
                modeStr,
                notesStr,
              ];
        });

  autoTable(doc, {
    startY: cursorY + 2.5,
    head,
    body,
    styles: { fontSize: 7.5, cellPadding: 1.9 },
    headStyles: { fillColor: [11, 94, 215], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles:
      role === 'owner'
        ? {
            4: { halign: 'right' },
            5: { halign: 'right' },
            6: { halign: 'right', fontStyle: 'bold' },
            7: { halign: 'right' },
            8: { halign: 'right' },
            9: { halign: 'center' },
          }
        : {
            3: { halign: 'right' },
            4: { halign: 'right' },
            5: { halign: 'right', fontStyle: 'bold' },
            6: { halign: 'right' },
            7: { halign: 'right' },
            8: { halign: 'center' },
          },
  });

  addPageFooters(doc);
  doc.save(`${slugify(customer.name)}-report-${fileSuffix}.pdf`);
}
