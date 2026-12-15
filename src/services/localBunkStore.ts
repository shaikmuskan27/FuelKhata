import { getTodayISO } from '../i18n';
import type {
  Customer,
  FuelType,
  PaymentMode,
  Station,
  StockLog,
  Transaction,
  UserRole,
} from '../types';

const STORAGE_KEY = 'fuelkhata_local_workspace_v1';
const PIN_KEY = 'fuelkhata_owner_pin_v1';

export interface LocalWorkspace {
  station: Station;
  customers: Customer[];
  transactions: Transaction[];
  stockLogs: StockLog[];
  activeRole: UserRole;
  staffName: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getSavedOwnerPin(): string {
  try {
    const pin = localStorage.getItem(PIN_KEY);
    if (pin && /^\d{4}$/.test(pin)) return pin;
  } catch {
    // ignore
  }
  return '1234';
}

export function saveOwnerPin(pin: string): void {
  if (!/^\d{4}$/.test(pin)) return;
  try {
    localStorage.setItem(PIN_KEY, pin);
  } catch {
    // ignore
  }
}

export function loadLocalWorkspace(): LocalWorkspace | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LocalWorkspace;
  } catch {
    return null;
  }
}

export function saveLocalWorkspace(ws: LocalWorkspace): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ws));
  } catch {
    // ignore
  }
}

export function clearLocalWorkspace(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function createLocalWorkspace(params: {
  name: string;
  petrolRate: number;
  dieselRate: number;
  petrolStock: number;
  dieselStock: number;
  role: UserRole;
  staffName: string;
}): LocalWorkspace {
  const station: Station = {
    id: 'local_station',
    name: params.name.trim() || 'Sri Lakshmi Fuel Station',
    ownerUid: 'local_owner',
    inviteCode: 'LOCAL1',
    petrolRate: round2(Math.max(0, params.petrolRate)),
    dieselRate: round2(Math.max(0, params.dieselRate)),
    petrolStock: round2(Math.max(0, params.petrolStock)),
    dieselStock: round2(Math.max(0, params.dieselStock)),
    petrolCapacity: 20000,
    dieselCapacity: 20000,
    lowStockThreshold: 2000,
    seededSample: false,
    createdAt: null,
    updatedAt: null,
  };
  const ws: LocalWorkspace = {
    station,
    customers: [],
    transactions: [],
    stockLogs: [],
    activeRole: params.role,
    staffName: params.staffName.trim() || (params.role === 'owner' ? 'Owner' : 'Pump Staff'),
  };
  saveLocalWorkspace(ws);
  return ws;
}

export function localAddCustomer(
  ws: LocalWorkspace,
  params: { name: string; phone: string; vehicleNo: string }
): { ws: LocalWorkspace; customer: Customer } {
  const customer: Customer = {
    id: makeId('cust'),
    name: params.name.trim().slice(0, 100),
    phone: params.phone.trim().slice(0, 20),
    vehicleNo: params.vehicleNo.trim().toUpperCase().slice(0, 30),
    totalBilled: 0,
    totalPaid: 0,
    pendingBalance: 0,
    createdBy: ws.activeRole,
    createdAt: null,
    updatedAt: null,
  };
  const next: LocalWorkspace = {
    ...ws,
    customers: [...ws.customers, customer].sort((a, b) => a.name.localeCompare(b.name)),
  };
  saveLocalWorkspace(next);
  return { ws: next, customer };
}

export function localUpdateCustomer(
  ws: LocalWorkspace,
  params: { customerId: string; name: string; phone: string; vehicleNo: string }
): LocalWorkspace {
  const next: LocalWorkspace = {
    ...ws,
    customers: ws.customers
      .map((c) =>
        c.id === params.customerId
          ? {
              ...c,
              name: params.name.trim().slice(0, 100),
              phone: params.phone.trim().slice(0, 20),
              vehicleNo: params.vehicleNo.trim().toUpperCase().slice(0, 30),
            }
          : c
      )
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
  saveLocalWorkspace(next);
  return next;
}

export function localDeleteCustomer(ws: LocalWorkspace, customerId: string): LocalWorkspace {
  const next: LocalWorkspace = {
    ...ws,
    customers: ws.customers.filter((c) => c.id !== customerId),
  };
  saveLocalWorkspace(next);
  return next;
}

export function localRecordSale(
  ws: LocalWorkspace,
  params: {
    customer: Customer;
    fuelType: FuelType;
    litres: number;
    rate: number;
    totalAmount: number;
    amountPaid: number;
    paymentMode: PaymentMode;
    date: string;
    notes: string;
  }
): LocalWorkspace {
  const litres = round2(Math.max(0.01, params.litres));
  const rate = round2(Math.max(0, params.rate));
  const totalAmount = round2(Math.max(0.01, params.totalAmount));
  const amountPaid = round2(Math.max(0, Math.min(totalAmount, params.amountPaid)));
  const balance = round2(Math.max(0, totalAmount - amountPaid));

  const tx: Transaction = {
    id: makeId('tx'),
    type: 'sale',
    customerId: params.customer.id,
    customerName: params.customer.name,
    fuelType: params.fuelType,
    litres,
    rate,
    totalAmount,
    amountPaid,
    balance,
    paymentMode: params.paymentMode,
    date: params.date,
    notes: params.notes.trim().slice(0, 200),
    createdBy: ws.activeRole,
    createdByName: ws.staffName,
    createdAt: null,
  };

  const next: LocalWorkspace = {
    ...ws,
    station: {
      ...ws.station,
      petrolStock:
        params.fuelType === 'petrol'
          ? round2(ws.station.petrolStock - litres)
          : ws.station.petrolStock,
      dieselStock:
        params.fuelType === 'diesel'
          ? round2(ws.station.dieselStock - litres)
          : ws.station.dieselStock,
    },
    customers: ws.customers.map((c) =>
      c.id === params.customer.id
        ? {
            ...c,
            totalBilled: round2(c.totalBilled + totalAmount),
            totalPaid: round2(c.totalPaid + amountPaid),
            pendingBalance: round2(c.pendingBalance + balance),
          }
        : c
    ),
    transactions: [tx, ...ws.transactions],
  };
  saveLocalWorkspace(next);
  return next;
}

export function localRecordPayment(
  ws: LocalWorkspace,
  params: {
    customer: Customer;
    amountPaid: number;
    paymentMode: 'cash' | 'upi';
    date: string;
    notes: string;
  }
): LocalWorkspace {
  const amountPaid = round2(Math.max(0.01, params.amountPaid));
  const tx: Transaction = {
    id: makeId('pay'),
    type: 'payment',
    customerId: params.customer.id,
    customerName: params.customer.name,
    fuelType: 'none',
    litres: 0,
    rate: 0,
    totalAmount: 0,
    amountPaid,
    balance: 0,
    paymentMode: params.paymentMode,
    date: params.date,
    notes: params.notes.trim().slice(0, 200),
    createdBy: ws.activeRole,
    createdByName: ws.staffName,
    createdAt: null,
  };

  const next: LocalWorkspace = {
    ...ws,
    customers: ws.customers.map((c) =>
      c.id === params.customer.id
        ? {
            ...c,
            totalPaid: round2(c.totalPaid + amountPaid),
            pendingBalance: round2(c.pendingBalance - amountPaid),
          }
        : c
    ),
    transactions: [tx, ...ws.transactions],
  };
  saveLocalWorkspace(next);
  return next;
}

export function localVoidTransaction(ws: LocalWorkspace, tx: Transaction): LocalWorkspace {
  const next: LocalWorkspace = {
    ...ws,
    transactions: ws.transactions.filter((item) => item.id !== tx.id),
    station: {
      ...ws.station,
      petrolStock:
        tx.type === 'sale' && tx.fuelType === 'petrol'
          ? round2(ws.station.petrolStock + tx.litres)
          : ws.station.petrolStock,
      dieselStock:
        tx.type === 'sale' && tx.fuelType === 'diesel'
          ? round2(ws.station.dieselStock + tx.litres)
          : ws.station.dieselStock,
    },
    customers: ws.customers.map((c) => {
      if (c.id !== tx.customerId) return c;
      if (tx.type === 'sale') {
        return {
          ...c,
          totalBilled: Math.max(0, round2(c.totalBilled - tx.totalAmount)),
          totalPaid: Math.max(0, round2(c.totalPaid - tx.amountPaid)),
          pendingBalance: round2(c.pendingBalance - tx.balance),
        };
      }
      return {
        ...c,
        totalPaid: Math.max(0, round2(c.totalPaid - tx.amountPaid)),
        pendingBalance: round2(c.pendingBalance + tx.amountPaid),
      };
    }),
  };
  saveLocalWorkspace(next);
  return next;
}

export function localAddTankerStock(
  ws: LocalWorkspace,
  params: {
    fuelType: FuelType;
    litres: number;
    date: string;
    tankerRef: string;
    notes: string;
  }
): LocalWorkspace {
  const litres = round2(Math.max(1, params.litres));
  const log: StockLog = {
    id: makeId('stk'),
    fuelType: params.fuelType,
    litres,
    date: params.date,
    tankerRef: params.tankerRef.trim().slice(0, 60),
    notes: params.notes.trim().slice(0, 200),
    createdBy: ws.activeRole,
    createdByName: ws.staffName,
    createdAt: null,
  };

  const next: LocalWorkspace = {
    ...ws,
    station: {
      ...ws.station,
      petrolStock:
        params.fuelType === 'petrol'
          ? round2(ws.station.petrolStock + litres)
          : ws.station.petrolStock,
      dieselStock:
        params.fuelType === 'diesel'
          ? round2(ws.station.dieselStock + litres)
          : ws.station.dieselStock,
    },
    stockLogs: [log, ...ws.stockLogs],
  };
  saveLocalWorkspace(next);
  return next;
}

export function localVoidStockLog(ws: LocalWorkspace, log: StockLog): LocalWorkspace {
  const next: LocalWorkspace = {
    ...ws,
    stockLogs: ws.stockLogs.filter((l) => l.id !== log.id),
    station: {
      ...ws.station,
      petrolStock:
        log.fuelType === 'petrol'
          ? round2(ws.station.petrolStock - log.litres)
          : ws.station.petrolStock,
      dieselStock:
        log.fuelType === 'diesel'
          ? round2(ws.station.dieselStock - log.litres)
          : ws.station.dieselStock,
    },
  };
  saveLocalWorkspace(next);
  return next;
}

export function localCalibrateStock(
  ws: LocalWorkspace,
  params: { petrolStock: number; dieselStock: number }
): LocalWorkspace {
  const next: LocalWorkspace = {
    ...ws,
    station: {
      ...ws.station,
      petrolStock: round2(Math.max(0, params.petrolStock)),
      dieselStock: round2(Math.max(0, params.dieselStock)),
    },
  };
  saveLocalWorkspace(next);
  return next;
}

export function localUpdateSettings(
  ws: LocalWorkspace,
  params: {
    name: string;
    petrolRate: number;
    dieselRate: number;
    petrolCapacity: number;
    dieselCapacity: number;
    lowStockThreshold: number;
  }
): LocalWorkspace {
  const next: LocalWorkspace = {
    ...ws,
    station: {
      ...ws.station,
      name: params.name.trim() || ws.station.name,
      petrolRate: round2(Math.max(0, params.petrolRate)),
      dieselRate: round2(Math.max(0, params.dieselRate)),
      petrolCapacity: round2(Math.max(1000, params.petrolCapacity)),
      dieselCapacity: round2(Math.max(1000, params.dieselCapacity)),
      lowStockThreshold: round2(Math.max(0, params.lowStockThreshold)),
    },
  };
  saveLocalWorkspace(next);
  return next;
}

export function localSeedSampleData(ws: LocalWorkspace): LocalWorkspace {
  if (ws.station.seededSample) return ws;
  const today = getTodayISO();
  const yd = new Date();
  yd.setDate(yd.getDate() - 1);
  const yesterday = `${yd.getFullYear()}-${String(yd.getMonth() + 1).padStart(2, '0')}-${String(
    yd.getDate()
  ).padStart(2, '0')}`;

  const pRate = ws.station.petrolRate || 107.4;
  const dRate = ws.station.dieselRate || 95.65;
  const d1 = round2(120 * dRate);
  const d2 = round2(50 * pRate);
  const d3 = round2(80 * dRate);

  const c1: Customer = {
    id: makeId('cust'),
    name: 'Ramesh Transport',
    phone: '9848011223',
    vehicleNo: 'TS09UC4421',
    totalBilled: d1,
    totalPaid: 4000,
    pendingBalance: round2(d1 - 4000),
    createdBy: 'owner',
    createdAt: null,
    updatedAt: null,
  };
  const c2: Customer = {
    id: makeId('cust'),
    name: 'Srinivas Reddy (Tractors)',
    phone: '9000123456',
    vehicleNo: 'AP28TR1180',
    totalBilled: d2,
    totalPaid: d2,
    pendingBalance: 0,
    createdBy: 'owner',
    createdAt: null,
    updatedAt: null,
  };
  const c3: Customer = {
    id: makeId('cust'),
    name: 'Sai Balaji Logistics',
    phone: '9701299887',
    vehicleNo: 'TS07EJ9002',
    totalBilled: d3,
    totalPaid: 0,
    pendingBalance: d3,
    createdBy: 'owner',
    createdAt: null,
    updatedAt: null,
  };

  const txs: Transaction[] = [
    {
      id: makeId('tx'),
      type: 'sale',
      customerId: c1.id,
      customerName: c1.name,
      fuelType: 'diesel',
      litres: 120,
      rate: dRate,
      totalAmount: d1,
      amountPaid: 4000,
      balance: round2(d1 - 4000),
      paymentMode: 'upi',
      date: today,
      notes: 'Full tank lorry',
      createdBy: 'owner',
      createdByName: ws.staffName,
      createdAt: null,
    },
    {
      id: makeId('tx'),
      type: 'sale',
      customerId: c2.id,
      customerName: c2.name,
      fuelType: 'petrol',
      litres: 50,
      rate: pRate,
      totalAmount: d2,
      amountPaid: d2,
      balance: 0,
      paymentMode: 'cash',
      date: today,
      notes: 'Can + bike',
      createdBy: 'owner',
      createdByName: ws.staffName,
      createdAt: null,
    },
    {
      id: makeId('tx'),
      type: 'sale',
      customerId: c3.id,
      customerName: c3.name,
      fuelType: 'diesel',
      litres: 80,
      rate: dRate,
      totalAmount: d3,
      amountPaid: 0,
      balance: d3,
      paymentMode: 'credit',
      date: yesterday,
      notes: 'Monthly account',
      createdBy: 'owner',
      createdByName: ws.staffName,
      createdAt: null,
    },
  ];

  const log: StockLog = {
    id: makeId('stk'),
    fuelType: 'diesel',
    litres: 6000,
    date: yesterday,
    tankerRef: 'TNK-8821',
    notes: 'Morning depot tanker',
    createdBy: 'owner',
    createdByName: ws.staffName,
    createdAt: null,
  };

  const next: LocalWorkspace = {
    ...ws,
    station: {
      ...ws.station,
      petrolStock: Math.max(0, round2(ws.station.petrolStock - 50)),
      dieselStock: Math.max(0, round2(ws.station.dieselStock - 200)),
      seededSample: true,
    },
    customers: [c1, c2, c3].sort((a, b) => a.name.localeCompare(b.name)),
    transactions: txs,
    stockLogs: [log],
  };
  saveLocalWorkspace(next);
  return next;
}
