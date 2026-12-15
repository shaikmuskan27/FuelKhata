import type { Timestamp } from 'firebase/firestore';

export type Language = 'en' | 'kn' | 'hi';
export type UserRole = 'owner' | 'staff';
export type FuelType = 'petrol' | 'diesel';
export type TxFuelType = 'petrol' | 'diesel' | 'none';
export type PaymentMode = 'cash' | 'upi' | 'credit';
export type TransactionType = 'sale' | 'payment';
export type TabKey = 'home' | 'entry' | 'customers' | 'stock' | 'reports';

export interface UserProfile {
  uid: string;
  displayName: string;
  stationId: string;
  language: Language;
  updatedAt: Timestamp | null;
}

export interface Station {
  id: string;
  name: string;
  ownerUid: string;
  inviteCode: string;
  petrolRate: number;
  dieselRate: number;
  petrolStock: number;
  dieselStock: number;
  petrolCapacity: number;
  dieselCapacity: number;
  lowStockThreshold: number;
  seededSample: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StationMember {
  uid: string;
  displayName: string;
  role: UserRole;
  inviteCode: string;
  addedAt: Timestamp | null;
}

export interface StaffInvite {
  code: string;
  stationId: string;
  ownerUid: string;
  staffName: string;
  active: boolean;
  createdAt: Timestamp | null;
}

export interface LocalStaffAccount {
  id: string;
  name: string;
  role: UserRole;
  pin: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  vehicleNo: string;
  totalBilled: number;
  totalPaid: number;
  pendingBalance: number;
  createdBy: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  customerId: string;
  customerName: string;
  fuelType: TxFuelType;
  litres: number;
  rate: number;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  paymentMode: PaymentMode;
  date: string; // YYYY-MM-DD
  notes: string;
  createdBy: string;
  createdByName: string;
  createdAt: Timestamp | null;
}

export interface EditTransactionInput {
  fuelType?: FuelType;
  litres?: number;
  rate?: number;
  totalAmount?: number;
  amountPaid: number;
  paymentMode: PaymentMode;
  date: string;
  notes: string;
}

export interface StockLog {
  id: string;
  fuelType: FuelType;
  litres: number;
  date: string; // YYYY-MM-DD
  tankerRef: string;
  notes: string;
  createdBy: string;
  createdByName: string;
  createdAt: Timestamp | null;
}

export interface BunkActions {
  addCustomer: (params: {
    name: string;
    phone: string;
    vehicleNo: string;
  }) => Promise<Customer>;
  updateCustomer: (params: {
    customerId: string;
    name: string;
    phone: string;
    vehicleNo: string;
  }) => Promise<void>;
  deleteCustomer: (customerId: string) => Promise<void>;
  recordSale: (params: {
    customer: Customer;
    fuelType: FuelType;
    litres: number;
    rate: number;
    totalAmount: number;
    amountPaid: number;
    paymentMode: PaymentMode;
    date: string;
    notes: string;
  }) => Promise<void>;
  recordPayment: (params: {
    customer: Customer;
    amountPaid: number;
    paymentMode: 'cash' | 'upi';
    date: string;
    notes: string;
  }) => Promise<void>;
  editTransaction: (tx: Transaction, updates: EditTransactionInput) => Promise<void>;
  voidTransaction: (tx: Transaction) => Promise<void>;
  addTankerStock: (params: {
    fuelType: FuelType;
    litres: number;
    date: string;
    tankerRef: string;
    notes: string;
  }) => Promise<void>;
  voidStockLog: (log: StockLog) => Promise<void>;
  calibrateStock: (params: { petrolStock: number; dieselStock: number }) => Promise<void>;
  updateSettings: (params: {
    name: string;
    petrolRate: number;
    dieselRate: number;
    petrolCapacity: number;
    dieselCapacity: number;
    lowStockThreshold: number;
  }) => Promise<void>;
  addStaffAccount: (params: { name: string; pin?: string }) => Promise<{ code?: string; id?: string }>;
  removeStaff: (memberUid: string) => Promise<void>;
  removeStaffInvite: (code: string) => Promise<void>;
  seedSample: () => Promise<void>;
}
