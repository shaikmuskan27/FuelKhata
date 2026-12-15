import type { Timestamp } from 'firebase/firestore';

export type Language = 'en' | 'te' | 'hi';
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
