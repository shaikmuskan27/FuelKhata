import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { getTodayISO } from '../i18n';
import type {
  Customer,
  EditTransactionInput,
  FuelType,
  Language,
  PaymentMode,
  Station,
  StationMember,
  Transaction,
  UserProfile,
} from '../types';

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertUserProfile(params: {
  uid: string;
  displayName: string;
  stationId: string;
  language: Language;
}): Promise<void> {
  const path = `users/${params.uid}`;
  try {
    await setDoc(doc(db, 'users', params.uid), {
      uid: params.uid,
      displayName: clampString(params.displayName || 'User', 80),
      stationId: clampString(params.stationId, 128),
      language: params.language,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function findOwnedStationId(uid: string): Promise<string | null> {
  const path = 'stations';
  try {
    const q = query(collection(db, 'stations'), where('ownerUid', '==', uid), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].id;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getMemberRecord(
  stationId: string,
  uid: string
): Promise<StationMember | null> {
  const path = `stations/${stationId}/members/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'stations', stationId, 'members', uid));
    if (!snap.exists()) return null;
    return snap.data() as StationMember;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createStationAsOwner(params: {
  name: string;
  petrolRate: number;
  dieselRate: number;
  petrolStock: number;
  dieselStock: number;
  language: Language;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');

  const stationId = generateId('st');
  const inviteCode = generateInviteCode();
  const displayName = clampString(user.displayName || user.email?.split('@')[0] || 'Owner', 80);

  const batch = writeBatch(db);
  const stationRef = doc(db, 'stations', stationId);
  const memberRef = doc(db, 'stations', stationId, 'members', user.uid);
  const inviteRef = doc(db, 'inviteCodes', inviteCode);
  const userRef = doc(db, 'users', user.uid);

  batch.set(stationRef, {
    name: clampString(params.name || 'My Petrol Bunk', 100),
    ownerUid: user.uid,
    inviteCode,
    petrolRate: Math.max(0, Math.min(1000, round2(params.petrolRate))),
    dieselRate: Math.max(0, Math.min(1000, round2(params.dieselRate))),
    petrolStock: Math.max(0, Math.min(10000000, round2(params.petrolStock))),
    dieselStock: Math.max(0, Math.min(10000000, round2(params.dieselStock))),
    petrolCapacity: 20000,
    dieselCapacity: 20000,
    lowStockThreshold: 2000,
    seededSample: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(memberRef, {
    uid: user.uid,
    displayName,
    role: 'owner',
    inviteCode,
    addedAt: serverTimestamp(),
  });

  batch.set(inviteRef, {
    code: inviteCode,
    stationId,
    ownerUid: user.uid,
    active: true,
    createdAt: serverTimestamp(),
  });

  batch.set(userRef, {
    uid: user.uid,
    displayName,
    stationId,
    language: params.language,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return stationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stations/${stationId}`);
  }
}

export async function createStaffInviteCode(params: {
  stationId: string;
  staffName: string;
}): Promise<{ code: string }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');

  const code = generateInviteCode();
  const cleanStaffName = clampString(params.staffName || 'Staff', 80);
  const path = `inviteCodes/${code}`;

  try {
    await setDoc(doc(db, 'inviteCodes', code), {
      code,
      stationId: params.stationId,
      ownerUid: user.uid,
      staffName: cleanStaffName,
      active: true,
      createdAt: serverTimestamp(),
    });
    return { code };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteStaffInviteCode(code: string): Promise<void> {
  const path = `inviteCodes/${code}`;
  try {
    await deleteDoc(doc(db, 'inviteCodes', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function joinStationWithCode(params: {
  rawCode: string;
  staffDisplayName?: string;
  language: Language;
}): Promise<{ ok: true; stationId: string } | { ok: false }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');

  const code = params.rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 6 || code.length > 12) return { ok: false };

  let inviteData: { stationId: string; active: boolean; staffName?: string } | null = null;
  try {
    const inviteSnap = await getDoc(doc(db, 'inviteCodes', code));
    if (!inviteSnap.exists()) return { ok: false };
    inviteData = inviteSnap.data() as { stationId: string; active: boolean; staffName?: string };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `inviteCodes/${code}`);
  }

  if (!inviteData || !inviteData.active || !inviteData.stationId) {
    return { ok: false };
  }

  const stationId = inviteData.stationId;
  const displayName = clampString(
    inviteData.staffName ||
      params.staffDisplayName ||
      user.displayName ||
      user.email?.split('@')[0] ||
      'Staff',
    80
  );

  // Check if user is already a member (e.g. re-joining)
  const existingMember = await getMemberRecord(stationId, user.uid);
  if (existingMember) {
    await upsertUserProfile({
      uid: user.uid,
      displayName: existingMember.displayName || displayName,
      stationId,
      language: params.language,
    });
    return { ok: true, stationId };
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'stations', stationId, 'members', user.uid), {
    uid: user.uid,
    displayName,
    role: 'staff',
    inviteCode: code,
    addedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', user.uid), {
    uid: user.uid,
    displayName,
    stationId,
    language: params.language,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { ok: true, stationId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stations/${stationId}/members/${user.uid}`);
  }
}

export async function addCustomer(params: {
  stationId: string;
  name: string;
  phone: string;
  vehicleNo: string;
}): Promise<Customer> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');

  const customerId = generateId('cust');
  const cleanName = clampString(params.name, 100);
  const cleanPhone = clampString(params.phone, 20);
  const cleanVehicle = clampString(params.vehicleNo.toUpperCase(), 30);
  const path = `stations/${params.stationId}/customers/${customerId}`;

  try {
    await setDoc(doc(db, 'stations', params.stationId, 'customers', customerId), {
      name: cleanName,
      phone: cleanPhone,
      vehicleNo: cleanVehicle,
      totalBilled: 0,
      totalPaid: 0,
      pendingBalance: 0,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: customerId,
      name: cleanName,
      phone: cleanPhone,
      vehicleNo: cleanVehicle,
      totalBilled: 0,
      totalPaid: 0,
      pendingBalance: 0,
      createdBy: user.uid,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomerDetails(params: {
  stationId: string;
  customerId: string;
  name: string;
  phone: string;
  vehicleNo: string;
}): Promise<void> {
  const path = `stations/${params.stationId}/customers/${params.customerId}`;
  try {
    await updateDoc(doc(db, 'stations', params.stationId, 'customers', params.customerId), {
      name: clampString(params.name, 100),
      phone: clampString(params.phone, 20),
      vehicleNo: clampString(params.vehicleNo.toUpperCase(), 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordFuelSale(params: {
  stationId: string;
  actorName?: string;
  customer: Customer;
  fuelType: FuelType;
  litres: number;
  rate: number;
  totalAmount: number;
  amountPaid: number;
  paymentMode: PaymentMode;
  date: string;
  notes: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');

  const txId = generateId('tx');
  const litres = round2(Math.max(0.01, Math.min(100000, params.litres)));
  const rate = round2(Math.max(0, Math.min(1000, params.rate)));
  const totalAmount = round2(Math.max(0.01, Math.min(10000000, params.totalAmount)));
  const amountPaid = round2(Math.max(0, Math.min(totalAmount, params.amountPaid)));
  const balance = round2(Math.max(0, totalAmount - amountPaid));
  const actorName = clampString(
    params.actorName || user.displayName || user.email?.split('@')[0] || 'Staff',
    80
  );

  const batch = writeBatch(db);
  const txRef = doc(db, 'stations', params.stationId, 'transactions', txId);
  const customerRef = doc(db, 'stations', params.stationId, 'customers', params.customer.id);
  const stationRef = doc(db, 'stations', params.stationId);

  batch.set(txRef, {
    type: 'sale',
    customerId: params.customer.id,
    customerName: clampString(params.customer.name, 100),
    fuelType: params.fuelType,
    litres,
    rate,
    totalAmount,
    amountPaid,
    balance,
    paymentMode: params.paymentMode,
    date: params.date,
    notes: clampString(params.notes, 200),
    createdBy: user.uid,
    createdByName: actorName,
    createdAt: serverTimestamp(),
  });

  batch.update(customerRef, {
    totalBilled: increment(totalAmount),
    totalPaid: increment(amountPaid),
    pendingBalance: increment(balance),
    updatedAt: serverTimestamp(),
  });

  if (params.fuelType === 'petrol') {
    batch.update(stationRef, {
      petrolStock: increment(-litres),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(stationRef, {
      dieselStock: increment(-litres),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stations/${params.stationId}/transactions/${txId}`);
  }
}

export async function recordCreditPayment(params: {
  stationId: string;
  actorName?: string;
  customer: Customer;
  amountPaid: number;
  paymentMode: 'cash' | 'upi';
  date: string;
  notes: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');

  const txId = generateId('pay');
  const amountPaid = round2(Math.max(0.01, Math.min(10000000, params.amountPaid)));
  const actorName = clampString(
    params.actorName || user.displayName || user.email?.split('@')[0] || 'Staff',
    80
  );

  const batch = writeBatch(db);
  const txRef = doc(db, 'stations', params.stationId, 'transactions', txId);
  const customerRef = doc(db, 'stations', params.stationId, 'customers', params.customer.id);

  batch.set(txRef, {
    type: 'payment',
    customerId: params.customer.id,
    customerName: clampString(params.customer.name, 100),
    fuelType: 'none',
    litres: 0,
    rate: 0,
    totalAmount: 0,
    amountPaid,
    balance: 0,
    paymentMode: params.paymentMode,
    date: params.date,
    notes: clampString(params.notes, 200),
    createdBy: user.uid,
    createdByName: actorName,
    createdAt: serverTimestamp(),
  });

  batch.update(customerRef, {
    totalBilled: increment(0),
    totalPaid: increment(amountPaid),
    pendingBalance: increment(-amountPaid),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stations/${params.stationId}/transactions/${txId}`);
  }
}

export async function editTransactionRecord(params: {
  stationId: string;
  tx: Transaction;
  updates: EditTransactionInput;
}): Promise<void> {
  const { stationId, tx, updates } = params;
  const batch = writeBatch(db);
  const txRef = doc(db, 'stations', stationId, 'transactions', tx.id);
  const customerRef = doc(db, 'stations', stationId, 'customers', tx.customerId);
  const stationRef = doc(db, 'stations', stationId);

  if (tx.type === 'sale') {
    const newFuelType: FuelType =
      updates.fuelType === 'petrol' || updates.fuelType === 'diesel'
        ? updates.fuelType
        : tx.fuelType === 'diesel'
          ? 'diesel'
          : 'petrol';
    const newLitres = round2(Math.max(0.01, Math.min(100000, updates.litres ?? tx.litres)));
    const newRate = round2(Math.max(0, Math.min(1000, updates.rate ?? tx.rate)));
    const newTotalAmount = round2(
      Math.max(0.01, Math.min(10000000, updates.totalAmount ?? newLitres * newRate))
    );
    const newAmountPaid = round2(Math.max(0, Math.min(newTotalAmount, updates.amountPaid)));
    const newBalance = round2(Math.max(0, newTotalAmount - newAmountPaid));

    batch.update(txRef, {
      fuelType: newFuelType,
      litres: newLitres,
      rate: newRate,
      totalAmount: newTotalAmount,
      amountPaid: newAmountPaid,
      balance: newBalance,
      paymentMode: updates.paymentMode,
      date: updates.date,
      notes: clampString(updates.notes, 200),
    });

    const deltaBilled = round2(newTotalAmount - tx.totalAmount);
    const deltaPaid = round2(newAmountPaid - tx.amountPaid);
    const deltaBalance = round2(newBalance - tx.balance);
    if (deltaBilled !== 0 || deltaPaid !== 0 || deltaBalance !== 0) {
      batch.update(customerRef, {
        totalBilled: increment(deltaBilled),
        totalPaid: increment(deltaPaid),
        pendingBalance: increment(deltaBalance),
        updatedAt: serverTimestamp(),
      });
    }

    if (tx.fuelType === newFuelType) {
      const deltaLitres = round2(newLitres - tx.litres);
      if (deltaLitres !== 0) {
        if (newFuelType === 'petrol') {
          batch.update(stationRef, {
            petrolStock: increment(-deltaLitres),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(stationRef, {
            dieselStock: increment(-deltaLitres),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } else {
      // Fuel type switched: refund old tank and deduct new tank
      batch.update(stationRef, {
        petrolStock: increment(tx.fuelType === 'petrol' ? tx.litres : -newLitres),
        dieselStock: increment(tx.fuelType === 'diesel' ? tx.litres : -newLitres),
        updatedAt: serverTimestamp(),
      });
    }
  } else {
    const newAmountPaid = round2(Math.max(0.01, Math.min(10000000, updates.amountPaid)));
    const payMode: 'cash' | 'upi' = updates.paymentMode === 'upi' ? 'upi' : 'cash';

    batch.update(txRef, {
      amountPaid: newAmountPaid,
      paymentMode: payMode,
      date: updates.date,
      notes: clampString(updates.notes, 200),
    });

    const deltaPaid = round2(newAmountPaid - tx.amountPaid);
    if (deltaPaid !== 0) {
      batch.update(customerRef, {
        totalBilled: increment(0),
        totalPaid: increment(deltaPaid),
        pendingBalance: increment(-deltaPaid),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `stations/${stationId}/transactions/${tx.id}`
    );
  }
}

export async function voidTransaction(params: {
  stationId: string;
  tx: Transaction;
}): Promise<void> {
  const batch = writeBatch(db);
  const txRef = doc(db, 'stations', params.stationId, 'transactions', params.tx.id);
  const customerRef = doc(db, 'stations', params.stationId, 'customers', params.tx.customerId);
  const stationRef = doc(db, 'stations', params.stationId);

  batch.delete(txRef);

  if (params.tx.type === 'sale') {
    batch.update(customerRef, {
      totalBilled: increment(-params.tx.totalAmount),
      totalPaid: increment(-params.tx.amountPaid),
      pendingBalance: increment(-params.tx.balance),
      updatedAt: serverTimestamp(),
    });
    if (params.tx.fuelType === 'petrol') {
      batch.update(stationRef, {
        petrolStock: increment(params.tx.litres),
        updatedAt: serverTimestamp(),
      });
    } else if (params.tx.fuelType === 'diesel') {
      batch.update(stationRef, {
        dieselStock: increment(params.tx.litres),
        updatedAt: serverTimestamp(),
      });
    }
  } else {
    batch.update(customerRef, {
      totalBilled: increment(0),
      totalPaid: increment(-params.tx.amountPaid),
      pendingBalance: increment(params.tx.amountPaid),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `stations/${params.stationId}/transactions/${params.tx.id}`
    );
  }
}

export async function addTankerStock(params: {
  stationId: string;
  actorName?: string;
  fuelType: FuelType;
  litres: number;
  date: string;
  tankerRef: string;
  notes: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');

  const logId = generateId('stk');
  const litres = round2(Math.max(1, Math.min(500000, params.litres)));
  const actorName = clampString(
    params.actorName || user.displayName || user.email?.split('@')[0] || 'Staff',
    80
  );

  const batch = writeBatch(db);
  const logRef = doc(db, 'stations', params.stationId, 'stockLogs', logId);
  const stationRef = doc(db, 'stations', params.stationId);

  batch.set(logRef, {
    fuelType: params.fuelType,
    litres,
    date: params.date,
    tankerRef: clampString(params.tankerRef, 60),
    notes: clampString(params.notes, 200),
    createdBy: user.uid,
    createdByName: actorName,
    createdAt: serverTimestamp(),
  });

  if (params.fuelType === 'petrol') {
    batch.update(stationRef, {
      petrolStock: increment(litres),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(stationRef, {
      dieselStock: increment(litres),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stations/${params.stationId}/stockLogs/${logId}`);
  }
}

export async function updateStationSettings(params: {
  stationId: string;
  name: string;
  petrolRate: number;
  dieselRate: number;
  petrolCapacity: number;
  dieselCapacity: number;
  lowStockThreshold: number;
}): Promise<void> {
  const path = `stations/${params.stationId}`;
  try {
    await updateDoc(doc(db, 'stations', params.stationId), {
      name: clampString(params.name || 'Petrol Bunk', 100),
      petrolRate: round2(Math.max(0, Math.min(1000, params.petrolRate))),
      dieselRate: round2(Math.max(0, Math.min(1000, params.dieselRate))),
      petrolCapacity: round2(Math.max(1000, Math.min(500000, params.petrolCapacity))),
      dieselCapacity: round2(Math.max(1000, Math.min(500000, params.dieselCapacity))),
      lowStockThreshold: round2(Math.max(0, Math.min(100000, params.lowStockThreshold))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomerRecord(
  stationId: string,
  customerId: string
): Promise<void> {
  const path = `stations/${stationId}/customers/${customerId}`;
  try {
    await deleteDoc(doc(db, 'stations', stationId, 'customers', customerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function voidStockLog(params: {
  stationId: string;
  log: { id: string; fuelType: FuelType; litres: number };
}): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'stations', params.stationId, 'stockLogs', params.log.id));
  if (params.log.fuelType === 'petrol') {
    batch.update(doc(db, 'stations', params.stationId), {
      petrolStock: increment(-params.log.litres),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(doc(db, 'stations', params.stationId), {
      dieselStock: increment(-params.log.litres),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `stations/${params.stationId}/stockLogs/${params.log.id}`
    );
  }
}

export async function calibrateFuelStock(params: {
  stationId: string;
  petrolStock: number;
  dieselStock: number;
}): Promise<void> {
  const path = `stations/${params.stationId}`;
  try {
    await updateDoc(doc(db, 'stations', params.stationId), {
      petrolStock: round2(Math.max(0, Math.min(10000000, params.petrolStock))),
      dieselStock: round2(Math.max(0, Math.min(10000000, params.dieselStock))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeStaffMember(stationId: string, memberUid: string): Promise<void> {
  const path = `stations/${stationId}/members/${memberUid}`;
  try {
    await deleteDoc(doc(db, 'stations', stationId, 'members', memberUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleDataOnce(station: Station): Promise<void> {
  const user = auth.currentUser;
  if (!user || station.seededSample) return;

  const today = getTodayISO();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;

  const actorName = clampString(user.displayName || 'Owner', 80);
  const pRate = station.petrolRate || 102.86;
  const dRate = station.dieselRate || 88.94;

  const batch = writeBatch(db);

  const c1Id = generateId('cust');
  const c2Id = generateId('cust');
  const c3Id = generateId('cust');

  const d1Total = round2(120 * dRate);
  const d2Total = round2(50 * pRate);
  const d3Total = round2(80 * dRate);

  batch.set(doc(db, 'stations', station.id, 'customers', c1Id), {
    name: 'Manjunath Transport',
    phone: '9845011223',
    vehicleNo: 'KA01AG4421',
    totalBilled: d1Total,
    totalPaid: 4000,
    pendingBalance: round2(d1Total - 4000),
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'stations', station.id, 'customers', c2Id), {
    name: 'Ramesh Gowda (Tractors)',
    phone: '9900123456',
    vehicleNo: 'KA51TR1180',
    totalBilled: d2Total,
    totalPaid: d2Total,
    pendingBalance: 0,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'stations', station.id, 'customers', c3Id), {
    name: 'Nandi Logistics',
    phone: '9741299887',
    vehicleNo: 'KA03EJ9002',
    totalBilled: d3Total,
    totalPaid: 0,
    pendingBalance: d3Total,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'stations', station.id, 'transactions', generateId('tx')), {
    type: 'sale',
    customerId: c1Id,
    customerName: 'Manjunath Transport',
    fuelType: 'diesel',
    litres: 120,
    rate: dRate,
    totalAmount: d1Total,
    amountPaid: 4000,
    balance: round2(d1Total - 4000),
    paymentMode: 'upi',
    date: today,
    notes: 'Full tank lorry',
    createdBy: user.uid,
    createdByName: actorName,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'stations', station.id, 'transactions', generateId('tx')), {
    type: 'sale',
    customerId: c2Id,
    customerName: 'Ramesh Gowda (Tractors)',
    fuelType: 'petrol',
    litres: 50,
    rate: pRate,
    totalAmount: d2Total,
    amountPaid: d2Total,
    balance: 0,
    paymentMode: 'cash',
    date: today,
    notes: 'Can + bike',
    createdBy: user.uid,
    createdByName: actorName,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'stations', station.id, 'transactions', generateId('tx')), {
    type: 'sale',
    customerId: c3Id,
    customerName: 'Nandi Logistics',
    fuelType: 'diesel',
    litres: 80,
    rate: dRate,
    totalAmount: d3Total,
    amountPaid: 0,
    balance: d3Total,
    paymentMode: 'credit',
    date: yesterday,
    notes: 'Monthly account',
    createdBy: user.uid,
    createdByName: actorName,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'stations', station.id, 'stockLogs', generateId('stk')), {
    fuelType: 'diesel',
    litres: 6000,
    date: yesterday,
    tankerRef: 'TNK-8821',
    notes: 'Morning depot tanker',
    createdBy: user.uid,
    createdByName: actorName,
    createdAt: serverTimestamp(),
  });

  batch.update(doc(db, 'stations', station.id), {
    petrolStock: Math.max(0, round2(station.petrolStock - 50)),
    dieselStock: Math.max(0, round2(station.dieselStock - 200)),
    seededSample: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stations/${station.id}`);
  }
}
