import { getTodayISO } from '../i18n';
import type {
  Customer,
  EditTransactionInput,
  FuelType,
  LocalStaffAccount,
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
  activeUserId: string;
  staffName: string;
  accounts: LocalStaffAccount[];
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
    const existing = loadLocalWorkspace();
    if (existing) {
      const updated: LocalWorkspace = {
        ...existing,
        accounts: existing.accounts.map((a) =>
          a.id === 'local_owner' ? { ...a, pin } : a
        ),
      };
      saveLocalWorkspace(updated);
    }
  } catch {
    // ignore
  }
}

function normalizeWorkspace(raw: Partial<LocalWorkspace>): LocalWorkspace | null {
  if (!raw || !raw.station) return null;
  const ownerPin = getSavedOwnerPin();

  let accounts: LocalStaffAccount[] = Array.isArray(raw.accounts) ? [...raw.accounts] : [];
  if (!accounts.some((a) => a.id === 'local_owner')) {
    accounts.unshift({
      id: 'local_owner',
      name: raw.activeRole === 'owner' && raw.staffName ? raw.staffName : 'Owner',
      role: 'owner',
      pin: ownerPin,
    });
  } else {
    accounts = accounts.map((a) => (a.id === 'local_owner' ? { ...a, pin: ownerPin } : a));
  }

  // Migrate legacy single-staff workspaces cleanly
  if (accounts.filter((a) => a.role === 'staff').length === 0) {
    const legacyStaffName =
      raw.activeRole === 'staff' && raw.staffName && raw.staffName !== 'Owner'
        ? raw.staffName
        : 'Staff 1';
    accounts.push({
      id: 'staff_default_1',
      name: legacyStaffName,
      role: 'staff',
      pin: '1111',
    });
  }

  const firstStaff = accounts.find((a) => a.role === 'staff')!;
  const activeRole: UserRole = raw.activeRole === 'staff' ? 'staff' : 'owner';
  let activeUserId = raw.activeUserId || (activeRole === 'owner' ? 'local_owner' : firstStaff.id);
  const matchedAccount =
    accounts.find((a) => a.id === activeUserId) ||
    (activeRole === 'owner' ? accounts[0] : firstStaff);
  activeUserId = matchedAccount.id;

  const transactions = (raw.transactions || []).map((tx) => {
    if (tx.createdBy === 'owner') return { ...tx, createdBy: 'local_owner' };
    if (tx.createdBy === 'staff') return { ...tx, createdBy: firstStaff.id };
    return tx;
  });

  const stockLogs = (raw.stockLogs || []).map((log) => {
    if (log.createdBy === 'owner') return { ...log, createdBy: 'local_owner' };
    if (log.createdBy === 'staff') return { ...log, createdBy: firstStaff.id };
    return log;
  });

  return {
    station: raw.station,
    customers: raw.customers || [],
    transactions,
    stockLogs,
    activeRole: matchedAccount.role,
    activeUserId: matchedAccount.id,
    staffName: matchedAccount.name,
    accounts,
  };
}

export function loadLocalWorkspace(): LocalWorkspace | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizeWorkspace(JSON.parse(raw) as Partial<LocalWorkspace>);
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

/**
 * STRICT DATA-LAYER ISOLATION FOR LOCAL MODE:
 * Staff can NEVER receive another staff member's transactions or stock logs.
 */
export function queryVisibleTransactions(ws: LocalWorkspace): Transaction[] {
  if (ws.activeRole === 'owner') return ws.transactions;
  return ws.transactions.filter((tx) => tx.createdBy === ws.activeUserId);
}

export function queryVisibleStockLogs(ws: LocalWorkspace): StockLog[] {
  if (ws.activeRole === 'owner') return ws.stockLogs;
  return ws.stockLogs.filter((log) => log.createdBy === ws.activeUserId);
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
  const ownerPin = getSavedOwnerPin();
  const ownerAccount: LocalStaffAccount = {
    id: 'local_owner',
    name: params.role === 'owner' && params.staffName.trim() ? params.staffName.trim() : 'Owner',
    role: 'owner',
    pin: ownerPin,
  };
  const starterStaff: LocalStaffAccount = {
    id: makeId('staff'),
    name: params.role === 'staff' && params.staffName.trim() ? params.staffName.trim() : 'Staff 1',
    role: 'staff',
    pin: '1111',
  };
  const accounts: LocalStaffAccount[] = [ownerAccount, starterStaff];
  const activeAccount = params.role === 'staff' ? starterStaff : ownerAccount;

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
    activeRole: activeAccount.role,
    activeUserId: activeAccount.id,
    staffName: activeAccount.name,
    accounts,
  };
  saveLocalWorkspace(ws);
  return ws;
}

export function localSwitchAccount(
  ws: LocalWorkspace,
  accountId: string,
  pin: string
): { ok: true; ws: LocalWorkspace } | { ok: false; error: string } {
  const account = ws.accounts.find((a) => a.id === accountId);
  if (!account) return { ok: false, error: 'Account not found.' };
  if (account.pin !== pin) {
    return {
      ok: false,
      error:
        account.role === 'owner'
          ? 'Wrong Owner PIN. Default is 1234.'
          : 'Wrong Staff PIN. Ask the bunk owner.',
    };
  }
  const next: LocalWorkspace = {
    ...ws,
    activeRole: account.role,
    activeUserId: account.id,
    staffName: account.name,
  };
  saveLocalWorkspace(next);
  return { ok: true, ws: next };
}

export function localAddStaffAccount(
  ws: LocalWorkspace,
  params: { name: string; pin: string }
): { ws: LocalWorkspace; account: LocalStaffAccount } {
  if (ws.activeRole !== 'owner') {
    throw new Error('Only Owner can add staff accounts.');
  }
  const cleanName = params.name.trim().slice(0, 60);
  const cleanPin = /^\d{4}$/.test(params.pin) ? params.pin : '1111';
  const account: LocalStaffAccount = {
    id: makeId('staff'),
    name: cleanName || `Staff ${ws.accounts.length}`,
    role: 'staff',
    pin: cleanPin,
  };
  const next: LocalWorkspace = {
    ...ws,
    accounts: [...ws.accounts, account],
  };
  saveLocalWorkspace(next);
  return { ws: next, account };
}

export function localRemoveStaffAccount(ws: LocalWorkspace, accountId: string): LocalWorkspace {
  if (ws.activeRole !== 'owner') {
    throw new Error('Only Owner can remove staff accounts.');
  }
  if (accountId === 'local_owner') return ws;
  const next: LocalWorkspace = {
    ...ws,
    accounts: ws.accounts.filter((a) => a.id !== accountId),
  };
  saveLocalWorkspace(next);
  return next;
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
    createdBy: ws.activeUserId,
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
  if (ws.activeRole !== 'owner') {
    throw new Error('Only Owner can delete customers.');
  }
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
    createdBy: ws.activeUserId,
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
    createdBy: ws.activeUserId,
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

export function localEditTransaction(
  ws: LocalWorkspace,
  tx: Transaction,
  updates: EditTransactionInput
): LocalWorkspace {
  if (ws.activeRole !== 'owner') {
    throw new Error('Only Owner can edit entries.');
  }

  let nextPetrol = ws.station.petrolStock;
  let nextDiesel = ws.station.dieselStock;
  let updatedTx: Transaction;
  let deltaBilled = 0;
  let deltaPaid = 0;
  let deltaBalance = 0;

  if (tx.type === 'sale') {
    const newFuelType: FuelType =
      updates.fuelType === 'petrol' || updates.fuelType === 'diesel'
        ? updates.fuelType
        : tx.fuelType === 'diesel'
          ? 'diesel'
          : 'petrol';
    const newLitres = round2(Math.max(0.01, updates.litres ?? tx.litres));
    const newRate = round2(Math.max(0, updates.rate ?? tx.rate));
    const newTotalAmount = round2(Math.max(0.01, updates.totalAmount ?? newLitres * newRate));
    const newAmountPaid = round2(Math.max(0, Math.min(newTotalAmount, updates.amountPaid)));
    const newBalance = round2(Math.max(0, newTotalAmount - newAmountPaid));

    deltaBilled = round2(newTotalAmount - tx.totalAmount);
    deltaPaid = round2(newAmountPaid - tx.amountPaid);
    deltaBalance = round2(newBalance - tx.balance);

    if (tx.fuelType === 'petrol') nextPetrol = round2(nextPetrol + tx.litres);
    if (tx.fuelType === 'diesel') nextDiesel = round2(nextDiesel + tx.litres);
    if (newFuelType === 'petrol') nextPetrol = round2(nextPetrol - newLitres);
    if (newFuelType === 'diesel') nextDiesel = round2(nextDiesel - newLitres);

    updatedTx = {
      ...tx,
      fuelType: newFuelType,
      litres: newLitres,
      rate: newRate,
      totalAmount: newTotalAmount,
      amountPaid: newAmountPaid,
      balance: newBalance,
      paymentMode: updates.paymentMode,
      date: updates.date,
      notes: updates.notes.trim().slice(0, 200),
    };
  } else {
    const newAmountPaid = round2(Math.max(0.01, updates.amountPaid));
    const payMode: 'cash' | 'upi' = updates.paymentMode === 'upi' ? 'upi' : 'cash';
    deltaPaid = round2(newAmountPaid - tx.amountPaid);
    deltaBalance = round2(-deltaPaid);

    updatedTx = {
      ...tx,
      amountPaid: newAmountPaid,
      paymentMode: payMode,
      date: updates.date,
      notes: updates.notes.trim().slice(0, 200),
    };
  }

  const next: LocalWorkspace = {
    ...ws,
    station: {
      ...ws.station,
      petrolStock: nextPetrol,
      dieselStock: nextDiesel,
    },
    customers: ws.customers.map((c) =>
      c.id === tx.customerId
        ? {
            ...c,
            totalBilled: Math.max(0, round2(c.totalBilled + deltaBilled)),
            totalPaid: Math.max(0, round2(c.totalPaid + deltaPaid)),
            pendingBalance: round2(c.pendingBalance + deltaBalance),
          }
        : c
    ),
    transactions: ws.transactions.map((item) => (item.id === tx.id ? updatedTx : item)),
  };
  saveLocalWorkspace(next);
  return next;
}

export function localVoidTransaction(ws: LocalWorkspace, tx: Transaction): LocalWorkspace {
  if (ws.activeRole !== 'owner') {
    throw new Error('Only Owner can delete entries.');
  }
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
  if (ws.activeRole !== 'owner') {
    throw new Error('Only Owner can enter or update fuel stock quantities.');
  }
  const litres = round2(Math.max(1, params.litres));
  const log: StockLog = {
    id: makeId('stk'),
    fuelType: params.fuelType,
    litres,
    date: params.date,
    tankerRef: params.tankerRef.trim().slice(0, 60),
    notes: params.notes.trim().slice(0, 200),
    createdBy: ws.activeUserId,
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
  if (ws.activeRole !== 'owner') {
    throw new Error('Only Owner can undo tanker logs.');
  }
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
  if (ws.activeRole !== 'owner') {
    throw new Error('Only Owner can calibrate tank stock.');
  }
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
  if (ws.activeRole !== 'owner') {
    throw new Error('Only Owner can update station settings.');
  }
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
  if (ws.station.seededSample || ws.activeRole !== 'owner') return ws;
  const today = getTodayISO();
  const yd = new Date();
  yd.setDate(yd.getDate() - 1);
  const yesterday = `${yd.getFullYear()}-${String(yd.getMonth() + 1).padStart(2, '0')}-${String(
    yd.getDate()
  ).padStart(2, '0')}`;

  const pRate = ws.station.petrolRate || 102.86;
  const dRate = ws.station.dieselRate || 88.94;
  const d1 = round2(120 * dRate);
  const d2 = round2(50 * pRate);
  const d3 = round2(80 * dRate);

  // Ensure at least two staff accounts exist so Owner can see multi-staff reports immediately
  const staffAccounts = ws.accounts.filter((a) => a.role === 'staff');
  const staff1 = staffAccounts[0] || {
    id: makeId('staff'),
    name: 'Ravi (Staff 1)',
    role: 'staff' as const,
    pin: '1111',
  };
  const staff2 = staffAccounts[1] || {
    id: makeId('staff'),
    name: 'Kiran (Staff 2)',
    role: 'staff' as const,
    pin: '2222',
  };
  const nextAccounts = [
    ...ws.accounts.filter((a) => a.role === 'owner'),
    staff1,
    staff2,
    ...staffAccounts.slice(2),
  ];

  const c1: Customer = {
    id: makeId('cust'),
    name: 'Manjunath Transport',
    phone: '9845011223',
    vehicleNo: 'KA01AG4421',
    totalBilled: d1,
    totalPaid: 4000,
    pendingBalance: round2(d1 - 4000),
    createdBy: 'local_owner',
    createdAt: null,
    updatedAt: null,
  };
  const c2: Customer = {
    id: makeId('cust'),
    name: 'Ramesh Gowda (Tractors)',
    phone: '9900123456',
    vehicleNo: 'KA51TR1180',
    totalBilled: d2,
    totalPaid: d2,
    pendingBalance: 0,
    createdBy: staff1.id,
    createdAt: null,
    updatedAt: null,
  };
  const c3: Customer = {
    id: makeId('cust'),
    name: 'Nandi Logistics',
    phone: '9741299887',
    vehicleNo: 'KA03EJ9002',
    totalBilled: d3,
    totalPaid: 0,
    pendingBalance: d3,
    createdBy: staff2.id,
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
      createdBy: staff1.id,
      createdByName: staff1.name,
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
      createdBy: staff2.id,
      createdByName: staff2.name,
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
      createdBy: 'local_owner',
      createdByName: nextAccounts[0].name,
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
    createdBy: 'local_owner',
    createdByName: nextAccounts[0].name,
    createdAt: null,
  };

  const next: LocalWorkspace = {
    ...ws,
    accounts: nextAccounts,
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
