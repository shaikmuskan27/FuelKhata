import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import {
  BarChart3,
  Fuel,
  Home,
  LogOut,
  PlusCircle,
  ShieldCheck,
  Truck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { CustomersView } from './components/CustomersView';
import { DashboardView, type StaffFilterOption } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LanguageToggle } from './components/LanguageToggle';
import { LoginAndSetup } from './components/LoginAndSetup';
import { NewEntryView } from './components/NewEntryView';
import { ReportsView } from './components/ReportsView';
import { StockView } from './components/StockView';
import { auth, db, handleFirestoreError, isFirebaseConfigured, OperationType } from './firebase';
import { getDict } from './i18n';
import {
  addCustomer,
  addTankerStock,
  calibrateFuelStock,
  createStaffInviteCode,
  deleteCustomerRecord,
  deleteStaffInviteCode,
  editTransactionRecord,
  findOwnedStationId,
  getMemberRecord,
  getUserProfile,
  recordCreditPayment,
  recordFuelSale,
  removeStaffMember,
  seedSampleDataOnce,
  updateCustomerDetails,
  updateStationSettings,
  upsertUserProfile,
  voidStockLog,
  voidTransaction,
} from './services/bunkService';
import {
  createLocalWorkspace,
  loadLocalWorkspace,
  localAddCustomer,
  localAddStaffAccount,
  localAddTankerStock,
  localCalibrateStock,
  localDeleteCustomer,
  localEditTransaction,
  localRecordPayment,
  localRecordSale,
  localRemoveStaffAccount,
  localSeedSampleData,
  localSwitchAccount,
  localUpdateCustomer,
  localUpdateSettings,
  localVoidStockLog,
  localVoidTransaction,
  queryVisibleStockLogs,
  queryVisibleTransactions,
  type LocalWorkspace,
} from './services/localBunkStore';
import type {
  BunkActions,
  Customer,
  Language,
  StaffInvite,
  Station,
  StationMember,
  StockLog,
  TabKey,
  Transaction,
  UserRole,
} from './types';

function loadSavedLang(): Language {
  try {
    const val = localStorage.getItem('fuelkhata_lang');
    if (val === 'kn' || val === 'hi' || val === 'en') return val;
    if (val === 'te') return 'kn';
  } catch {
    // ignore storage errors
  }
  return 'en';
}

function sortNewestFirst<T extends { createdAt: { toMillis: () => number } | null; date: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const msA = a.createdAt && typeof a.createdAt.toMillis === 'function' ? a.createdAt.toMillis() : 0;
    const msB = b.createdAt && typeof b.createdAt.toMillis === 'function' ? b.createdAt.toMillis() : 0;
    if (msA !== msB) return msB - msA;
    return b.date.localeCompare(a.date);
  });
}

function FuelKhataApp() {
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [lang, setLang] = useState<Language>(loadSavedLang);

  // Cloud station state
  const [stationId, setStationId] = useState<string | null>(null);
  const [cloudRole, setCloudRole] = useState<UserRole>('staff');
  const [cloudMemberName, setCloudMemberName] = useState<string>('');
  const [resolvingStation, setResolvingStation] = useState(false);

  const [cloudStation, setCloudStation] = useState<Station | null>(null);
  const [cloudCustomers, setCloudCustomers] = useState<Customer[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);
  const [cloudStockLogs, setCloudStockLogs] = useState<StockLog[]>([]);
  const [cloudMembers, setCloudMembers] = useState<StationMember[]>([]);
  const [cloudInvites, setCloudInvites] = useState<StaffInvite[]>([]);

  // Local device workspace state (supports Owner + multiple Staff accounts with PINs)
  const [localWs, setLocalWs] = useState<LocalWorkspace | null>(() => loadLocalWorkspace());
  const [isLocalActive, setIsLocalActive] = useState(false);

  // Local Account Switcher modal (PIN verified per account)
  const [switchModalOpen, setSwitchModalOpen] = useState(false);
  const [switchAccountId, setSwitchAccountId] = useState('');
  const [switchPin, setSwitchPin] = useState('');
  const [switchError, setSwitchError] = useState('');

  // Navigation state
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [preselectEntryCustomerId, setPreselectEntryCustomerId] = useState<string | null>(null);

  const t = getDict(lang);

  const handleLangChange = useCallback(
    (next: Language) => {
      setLang(next);
      try {
        localStorage.setItem('fuelkhata_lang', next);
      } catch {
        // ignore storage errors
      }
      if (user && stationId && !isLocalActive) {
        void upsertUserProfile({
          uid: user.uid,
          displayName: cloudMemberName || user.displayName || user.email?.split('@')[0] || 'User',
          stationId,
          language: next,
        });
      }
    },
    [user, stationId, isLocalActive, cloudMemberName]
  );

  // 1. Auth readiness gate
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setIsLocalActive(false);
      } else {
        setStationId(null);
        setCloudRole('staff');
        setCloudMemberName('');
        setCloudStation(null);
        setCloudCustomers([]);
        setCloudTransactions([]);
        setCloudStockLogs([]);
        setCloudMembers([]);
        setCloudInvites([]);
      }
    });
    return unsub;
  }, []);

  // 2. Resolve signed-in user's station and role
  const resolveUserStation = useCallback(async (u: User) => {
    setResolvingStation(true);
    try {
      const profile = await getUserProfile(u.uid);
      if (profile?.language === 'kn' || profile?.language === 'hi' || profile?.language === 'en') {
        setLang(profile.language);
      }
      let targetStationId = profile?.stationId || '';

      if (!targetStationId) {
        const ownedId = await findOwnedStationId(u.uid);
        if (ownedId) {
          targetStationId = ownedId;
        }
      }

      if (targetStationId) {
        const member = await getMemberRecord(targetStationId, u.uid);
        if (member) {
          setCloudRole(member.role);
          setCloudMemberName(
            member.displayName || u.displayName || u.email?.split('@')[0] || 'User'
          );
          setStationId(targetStationId);
        } else {
          setStationId(null);
          setCloudMemberName('');
        }
      } else {
        setStationId(null);
        setCloudMemberName('');
      }
    } finally {
      setResolvingStation(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user || isLocalActive) return;
    void resolveUserStation(user);
  }, [authReady, user, isLocalActive, resolveUserStation]);

  // 3. Live Firestore listeners (strictly role-enforced queries matching firestore.rules)
  const uid = user?.uid || null;
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !authReady || !uid || !stationId || isLocalActive) return;

    // Shared Station (live Petrol & Diesel stock for Owner and all Staff)
    const stationPath = `stations/${stationId}`;
    const unsubStation = onSnapshot(
      doc(db, 'stations', stationId),
      (snap) => {
        if (snap.exists()) {
          setCloudStation({ id: snap.id, ...(snap.data() as Omit<Station, 'id'>) });
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, stationPath)
    );

    // Shared Customers (common pending balance across all staff)
    const custPath = `stations/${stationId}/customers`;
    const unsubCustomers = onSnapshot(
      query(collection(db, 'stations', stationId, 'customers'), orderBy('name'), limit(300)),
      (snap) => {
        setCloudCustomers(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) }))
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, custPath)
    );

    // Transactions: Owner gets all station entries; Staff strictly queries only createdBy == uid
    // Note: Staff query omits orderBy to avoid requiring a composite index; sorted in JS below.
    const txPath = `stations/${stationId}/transactions`;
    const txQuery =
      cloudRole === 'owner'
        ? query(
            collection(db, 'stations', stationId, 'transactions'),
            orderBy('createdAt', 'desc'),
            limit(500)
          )
        : query(
            collection(db, 'stations', stationId, 'transactions'),
            where('createdBy', '==', uid),
            limit(500)
          );

    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Transaction, 'id'>),
        }));
        setCloudTransactions(cloudRole === 'owner' ? rows : sortNewestFirst(rows));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, txPath)
    );

    // Stock Logs, Members & Personal Staff Invite Codes: Owner ONLY
    let unsubStock: (() => void) | null = null;
    let unsubMembers: (() => void) | null = null;
    let unsubInvites: (() => void) | null = null;
    if (cloudRole === 'owner') {
      const stockPath = `stations/${stationId}/stockLogs`;
      unsubStock = onSnapshot(
        query(
          collection(db, 'stations', stationId, 'stockLogs'),
          orderBy('createdAt', 'desc'),
          limit(150)
        ),
        (snap) => {
          setCloudStockLogs(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<StockLog, 'id'>),
            }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, stockPath)
      );

      const memPath = `stations/${stationId}/members`;
      unsubMembers = onSnapshot(
        query(collection(db, 'stations', stationId, 'members'), limit(50)),
        (snap) => {
          setCloudMembers(snap.docs.map((d) => d.data() as StationMember));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, memPath)
      );

      const invPath = 'inviteCodes';
      unsubInvites = onSnapshot(
        query(collection(db, 'inviteCodes'), where('ownerUid', '==', uid), limit(50)),
        (snap) => {
          const allInvites = snap.docs
            .map((d) => d.data() as StaffInvite)
            .filter((inv) => inv.stationId === stationId && inv.active);
          setCloudInvites(allInvites);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, invPath)
      );
    } else {
      setCloudStockLogs([]);
      setCloudMembers([]);
      setCloudInvites([]);
    }

    return () => {
      unsubStation();
      unsubCustomers();
      unsubTx();
      if (unsubStock) unsubStock();
      if (unsubMembers) unsubMembers();
      if (unsubInvites) unsubInvites();
    };
  }, [authReady, uid, stationId, cloudRole, isLocalActive]);

  // Unified active data with strict data-layer isolation for Staff in BOTH Cloud and Local modes
  const station = isLocalActive ? localWs?.station || null : cloudStation;
  const customers = isLocalActive ? localWs?.customers || [] : cloudCustomers;
  const transactions = useMemo(
    () => (isLocalActive ? (localWs ? queryVisibleTransactions(localWs) : []) : cloudTransactions),
    [isLocalActive, localWs, cloudTransactions]
  );
  const stockLogs = useMemo(
    () => (isLocalActive ? (localWs ? queryVisibleStockLogs(localWs) : []) : cloudStockLogs),
    [isLocalActive, localWs, cloudStockLogs]
  );
  const members = isLocalActive ? [] : cloudMembers;
  const staffInvites = isLocalActive ? [] : cloudInvites;
  const localAccounts = localWs?.accounts || [];

  const effectiveRole: UserRole = isLocalActive ? localWs?.activeRole || 'owner' : cloudRole;
  const currentUserName = isLocalActive
    ? localWs?.staffName || 'User'
    : cloudMemberName || user?.displayName || user?.email?.split('@')[0] || 'User';

  // Owner-only staff dropdown options (combines active members/accounts + historical entry authors)
  const staffOptions: StaffFilterOption[] = useMemo(() => {
    if (effectiveRole !== 'owner') return [];
    const map = new Map<string, StaffFilterOption>();

    if (isLocalActive) {
      for (const acc of localAccounts) {
        map.set(acc.id, { id: acc.id, name: acc.name, role: acc.role });
      }
    } else {
      for (const m of cloudMembers) {
        map.set(m.uid, { id: m.uid, name: m.displayName || 'Staff', role: m.role });
      }
    }

    for (const tx of transactions) {
      if (tx.createdBy && !map.has(tx.createdBy)) {
        map.set(tx.createdBy, {
          id: tx.createdBy,
          name: tx.createdByName || 'Staff',
          role: 'staff',
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.role === 'owner' && b.role !== 'owner') return -1;
      if (a.role !== 'owner' && b.role === 'owner') return 1;
      return a.name.localeCompare(b.name);
    });
  }, [effectiveRole, isLocalActive, localAccounts, cloudMembers, transactions]);

  // Unified actions adapter (Cloud Firestore OR Local Storage)
  const actions: BunkActions = useMemo(() => {
    if (isLocalActive) {
      return {
        addCustomer: async (params) => {
          const current = localWs || loadLocalWorkspace();
          if (!current) throw new Error('Workspace not initialized');
          const res = localAddCustomer(current, params);
          setLocalWs(res.ws);
          return res.customer;
        },
        updateCustomer: async (params) => {
          setLocalWs((prev) => (prev ? localUpdateCustomer(prev, params) : prev));
        },
        deleteCustomer: async (customerId) => {
          if (effectiveRole !== 'owner') throw new Error('Only Owner can delete customers.');
          setLocalWs((prev) => (prev ? localDeleteCustomer(prev, customerId) : prev));
        },
        recordSale: async (params) => {
          setLocalWs((prev) => (prev ? localRecordSale(prev, params) : prev));
        },
        recordPayment: async (params) => {
          setLocalWs((prev) => (prev ? localRecordPayment(prev, params) : prev));
        },
        editTransaction: async (tx, updates) => {
          if (effectiveRole !== 'owner') throw new Error('Only Owner can edit entries.');
          setLocalWs((prev) => (prev ? localEditTransaction(prev, tx, updates) : prev));
        },
        voidTransaction: async (tx) => {
          if (effectiveRole !== 'owner') throw new Error('Only Owner can delete entries.');
          setLocalWs((prev) => (prev ? localVoidTransaction(prev, tx) : prev));
        },
        addTankerStock: async (params) => {
          if (effectiveRole !== 'owner') {
            throw new Error('Only Owner can enter or update fuel stock quantities.');
          }
          setLocalWs((prev) => (prev ? localAddTankerStock(prev, params) : prev));
        },
        voidStockLog: async (log) => {
          if (effectiveRole !== 'owner') throw new Error('Only Owner can void stock logs.');
          setLocalWs((prev) => (prev ? localVoidStockLog(prev, log) : prev));
        },
        calibrateStock: async (params) => {
          if (effectiveRole !== 'owner') throw new Error('Only Owner can calibrate stock.');
          setLocalWs((prev) => (prev ? localCalibrateStock(prev, params) : prev));
        },
        updateSettings: async (params) => {
          if (effectiveRole !== 'owner') throw new Error('Only Owner can update settings.');
          setLocalWs((prev) => (prev ? localUpdateSettings(prev, params) : prev));
        },
        addStaffAccount: async (params) => {
          if (effectiveRole !== 'owner') throw new Error('Only Owner can add staff accounts.');
          const current = localWs || loadLocalWorkspace();
          if (!current) throw new Error('Workspace not initialized');
          const res = localAddStaffAccount(current, {
            name: params.name,
            pin: params.pin || '1111',
          });
          setLocalWs(res.ws);
          return { id: res.account.id };
        },
        removeStaff: async (accountId) => {
          if (effectiveRole !== 'owner') throw new Error('Only Owner can remove staff.');
          setLocalWs((prev) => (prev ? localRemoveStaffAccount(prev, accountId) : prev));
        },
        removeStaffInvite: async () => {},
        seedSample: async () => {
          setLocalWs((prev) => (prev ? localSeedSampleData(prev) : prev));
        },
      };
    }

    const stId = stationId || '';
    return {
      addCustomer: (params) => addCustomer({ stationId: stId, ...params }),
      updateCustomer: (params) => updateCustomerDetails({ stationId: stId, ...params }),
      deleteCustomer: async (customerId) => {
        if (effectiveRole !== 'owner') throw new Error('Only Owner can delete customers.');
        await deleteCustomerRecord(stId, customerId);
      },
      recordSale: (params) =>
        recordFuelSale({ stationId: stId, actorName: currentUserName, ...params }),
      recordPayment: (params) =>
        recordCreditPayment({ stationId: stId, actorName: currentUserName, ...params }),
      editTransaction: async (tx, updates) => {
        if (effectiveRole !== 'owner') throw new Error('Only Owner can edit entries.');
        await editTransactionRecord({ stationId: stId, tx, updates });
      },
      voidTransaction: async (tx) => {
        if (effectiveRole !== 'owner') throw new Error('Only Owner can delete entries.');
        await voidTransaction({ stationId: stId, tx });
      },
      addTankerStock: async (params) => {
        if (effectiveRole !== 'owner') {
          throw new Error('Only Owner can enter or update fuel stock quantities.');
        }
        await addTankerStock({ stationId: stId, actorName: currentUserName, ...params });
      },
      voidStockLog: async (log) => {
        if (effectiveRole !== 'owner') throw new Error('Only Owner can void stock logs.');
        await voidStockLog({ stationId: stId, log });
      },
      calibrateStock: async (params) => {
        if (effectiveRole !== 'owner') throw new Error('Only Owner can calibrate stock.');
        await calibrateFuelStock({ stationId: stId, ...params });
      },
      updateSettings: async (params) => {
        if (effectiveRole !== 'owner') throw new Error('Only Owner can update settings.');
        await updateStationSettings({ stationId: stId, ...params });
      },
      addStaffAccount: async (params) => {
        if (effectiveRole !== 'owner') throw new Error('Only Owner can add staff accounts.');
        return createStaffInviteCode({ stationId: stId, staffName: params.name });
      },
      removeStaff: async (memberUid) => {
        if (effectiveRole !== 'owner') throw new Error('Only Owner can remove staff.');
        await removeStaffMember(stId, memberUid);
      },
      removeStaffInvite: async (code) => {
        if (effectiveRole !== 'owner') throw new Error('Only Owner can delete invite codes.');
        await deleteStaffInviteCode(code);
      },
      seedSample: async () => {
        if (cloudStation) await seedSampleDataOnce(cloudStation);
      },
    };
  }, [isLocalActive, localWs, stationId, cloudStation, effectiveRole, currentUserName]);

  const handleOpenCustomer = useCallback((customerId: string) => {
    setSelectedCustomerId(customerId);
    setActiveTab('customers');
  }, []);

  const handleNewEntryForCustomer = useCallback((customerId: string) => {
    setPreselectEntryCustomerId(customerId);
    setActiveTab('entry');
  }, []);

  function handleStartLocal(params: {
    mode: 'resume' | 'create';
    role: UserRole;
    accountId?: string;
    pin?: string;
    bunkName?: string;
    petrolRate?: number;
    dieselRate?: number;
    petrolStock?: number;
    dieselStock?: number;
    staffName?: string;
  }): { ok: boolean; error?: string } {
    if (params.mode === 'resume') {
      const fresh = loadLocalWorkspace() || localWs;
      if (!fresh) return { ok: false, error: 'Saved local bunk not found.' };
      const targetId =
        params.accountId ||
        (params.role === 'owner'
          ? 'local_owner'
          : fresh.accounts.find((a) => a.role === 'staff')?.id || 'local_owner');
      const res = localSwitchAccount(fresh, targetId, params.pin || '');
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      setLocalWs(res.ws);
      setSelectedCustomerId(null);
      setPreselectEntryCustomerId(null);
      setActiveTab('home');
      setIsLocalActive(true);
      return { ok: true };
    }

    const created = createLocalWorkspace({
      name: params.bunkName || 'Sri Lakshmi Fuel Station',
      petrolRate: params.petrolRate || 102.86,
      dieselRate: params.dieselRate || 88.94,
      petrolStock: params.petrolStock ?? 8000,
      dieselStock: params.dieselStock ?? 10000,
      role: params.role,
      staffName: params.staffName || (params.role === 'owner' ? 'Owner' : 'Staff 1'),
    });
    setLocalWs(created);
    setSelectedCustomerId(null);
    setPreselectEntryCustomerId(null);
    setActiveTab('home');
    setIsLocalActive(true);
    return { ok: true };
  }

  function handleSignOut() {
    setSelectedCustomerId(null);
    setPreselectEntryCustomerId(null);
    setActiveTab('home');
    setSwitchModalOpen(false);
    if (isLocalActive) {
      setIsLocalActive(false);
    } else if (auth) {
      void signOut(auth);
    }
  }

  function openSwitchAccountModal() {
    const fresh = loadLocalWorkspace() || localWs;
    if (fresh) setLocalWs(fresh);
    const list = fresh?.accounts || localAccounts;
    const other = list.find((a) => a.id !== fresh?.activeUserId) || list[0];
    setSwitchAccountId(other?.id || 'local_owner');
    setSwitchPin('');
    setSwitchError('');
    setSwitchModalOpen(true);
  }

  function handleSwitchAccountSubmit(e: React.FormEvent) {
    e.preventDefault();
    const fresh = loadLocalWorkspace() || localWs;
    if (!fresh) return;
    const res = localSwitchAccount(fresh, switchAccountId, switchPin);
    if (!res.ok) {
      setSwitchError(res.error);
      return;
    }
    setLocalWs(res.ws);
    setSelectedCustomerId(null);
    setPreselectEntryCustomerId(null);
    setActiveTab('home');
    setSwitchModalOpen(false);
    setSwitchPin('');
    setSwitchError('');
  }

  if (!authReady || (user && !isLocalActive && resolvingStation)) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#0B5ED7] text-white flex items-center justify-center">
            <Fuel className="w-6 h-6" />
          </div>
          <p className="text-base font-bold text-slate-700">{t.loading}</p>
        </div>
      </div>
    );
  }

  if (!isLocalActive && (!user || !stationId)) {
    return (
      <LoginAndSetup
        user={user}
        hasExistingLocal={Boolean(localWs)}
        localAccounts={localAccounts}
        lang={lang}
        t={t}
        onLangChange={handleLangChange}
        onStationReady={(newStationId) => {
          setStationId(newStationId);
          if (user) {
            void resolveUserStation(user);
          }
        }}
        onStartLocal={handleStartLocal}
      />
    );
  }

  if (!station) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
        <p className="text-base font-bold text-slate-600">{t.loading}</p>
      </div>
    );
  }

  const desktopNavItems: { key: TabKey; label: string }[] = [
    { key: 'home', label: t.navHome },
    { key: 'entry', label: t.navNewEntry },
    { key: 'customers', label: t.navCustomers },
    { key: 'stock', label: t.navStock },
    { key: 'reports', label: t.navReports },
  ];

  const mobileBottomItems: { key: TabKey; label: string; icon: typeof Home }[] = [
    { key: 'home', label: t.navHome, icon: Home },
    { key: 'entry', label: t.navNewEntry, icon: PlusCircle },
    { key: 'customers', label: t.navCustomers, icon: Users },
    { key: 'stock', label: t.navStock, icon: Truck },
  ];

  const selectedSwitchAcc = localAccounts.find((a) => a.id === switchAccountId);

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col overflow-x-hidden">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 print:hidden">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
          <button
            type="button"
            onClick={() => {
              setSelectedCustomerId(null);
              setActiveTab('home');
            }}
            className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 flex items-center gap-1.5 sm:gap-2 min-w-0"
          >
            <Fuel className="w-5 h-5 text-[#0B5ED7] shrink-0" />
            <span className="truncate">{t.appName}</span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
            {desktopNavItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    if (item.key !== 'customers') setSelectedCustomerId(null);
                    setActiveTab(item.key);
                  }}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-[#0B5ED7] border-[#0B5ED7]'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <LanguageToggle lang={lang} onChange={handleLangChange} />
            <button
              type="button"
              onClick={handleSignOut}
              aria-label={t.signOut}
              title={t.signOut}
              className="min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] px-2 sm:px-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden lg:inline">{t.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-6 pb-24 md:pb-12 space-y-4 sm:space-y-5">
        {/* Clean Bunk Context & Role Bar */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-600 print:hidden">
          <div className="min-w-0 flex-1 truncate">
            <span className="font-bold text-slate-900">{station.name}</span>
            <span className="mx-1.5 text-slate-400">·</span>
            <span className="font-semibold text-slate-800">{currentUserName}</span>
            <span className="text-slate-500">
              {' '}
              ({effectiveRole === 'owner' ? t.roleOwner : t.roleStaff})
            </span>
            <span className="hidden sm:inline">
              <span className="mx-1.5 text-slate-400">·</span>
              <span>{isLocalActive ? 'Device Mode' : 'Cloud Sync'}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isLocalActive && (
              <button
                type="button"
                onClick={openSwitchAccountModal}
                className="text-xs font-bold text-[#0B5ED7] hover:text-blue-800 flex items-center gap-1 min-h-[32px] px-2 rounded-lg hover:bg-blue-50 whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>{t.switchAccount}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className="md:hidden text-xs font-bold text-[#0B5ED7] flex items-center gap-1 shrink-0 min-h-[32px] px-1.5 rounded-lg hover:bg-blue-50"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{t.navReports}</span>
            </button>
          </div>
        </div>

        {activeTab === 'home' && (
          <DashboardView
            station={station}
            role={effectiveRole}
            currentUserName={currentUserName}
            isLocalMode={isLocalActive}
            customers={customers}
            transactions={transactions}
            staffOptions={staffOptions}
            actions={actions}
            t={t}
            onNavigate={(tab) => {
              if (tab !== 'customers') setSelectedCustomerId(null);
              setActiveTab(tab);
            }}
            onOpenCustomer={handleOpenCustomer}
          />
        )}

        {activeTab === 'entry' && (
          <NewEntryView
            station={station}
            customers={customers}
            preselectedCustomerId={preselectEntryCustomerId}
            actions={actions}
            t={t}
            onClearPreselect={() => setPreselectEntryCustomerId(null)}
            onOpenCustomer={handleOpenCustomer}
          />
        )}

        {activeTab === 'customers' && (
          <CustomersView
            station={station}
            role={effectiveRole}
            customers={customers}
            transactions={transactions}
            selectedCustomerId={selectedCustomerId}
            actions={actions}
            t={t}
            onSelectCustomer={setSelectedCustomerId}
            onNewEntryForCustomer={handleNewEntryForCustomer}
          />
        )}

        {activeTab === 'stock' && (
          <StockView
            station={station}
            role={effectiveRole}
            isLocalMode={isLocalActive}
            stockLogs={stockLogs}
            members={members}
            staffInvites={staffInvites}
            localAccounts={localAccounts}
            actions={actions}
            t={t}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView
            station={station}
            role={effectiveRole}
            currentUserName={currentUserName}
            customers={customers}
            transactions={transactions}
            stockLogs={stockLogs}
            staffOptions={staffOptions}
            actions={actions}
            t={t}
            onOpenCustomer={handleOpenCustomer}
          />
        )}
      </main>

      {/* Local Mode PIN-Verified Account Switcher Modal */}
      {switchModalOpen && isLocalActive && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSwitchAccountSubmit}
            className="w-full max-w-sm bg-white rounded-3xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#0B5ED7]" />
                <h2 className="text-lg font-extrabold text-slate-900">{t.switchAccount}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSwitchModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5">
                Select Account
              </label>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {localAccounts.map((acc) => {
                  const active = switchAccountId === acc.id;
                  const isCurrent = localWs?.activeUserId === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setSwitchAccountId(acc.id);
                        setSwitchPin('');
                        setSwitchError('');
                      }}
                      className={`w-full min-h-[48px] px-4 rounded-xl border-2 text-left flex items-center justify-between transition-colors ${
                        active
                          ? 'border-[#0B5ED7] bg-blue-50 text-[#0B5ED7]'
                          : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span className="font-bold text-sm truncate">{acc.name}</span>
                      <span className="text-xs font-semibold text-slate-500 shrink-0">
                        {acc.role === 'owner' ? t.roleOwner : t.roleStaff}
                        {isCurrent ? ' · Active' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-1.5">
                Enter 4-Digit PIN for {selectedSwitchAcc?.name || 'Account'}
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                required
                value={switchPin}
                onChange={(e) => {
                  setSwitchPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setSwitchError('');
                }}
                placeholder="••••"
                className="w-full min-h-[54px] px-4 rounded-xl border border-slate-300 text-center text-3xl font-num font-bold tracking-[0.5em] focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
              />
              {selectedSwitchAcc?.role === 'owner' && (
                <p className="text-[11px] text-slate-500 mt-1 text-center">
                  Default Owner PIN is <span className="font-num font-bold">1234</span>
                </p>
              )}
            </div>

            {switchError && <p className="text-xs font-semibold text-red-600">{switchError}</p>}

            <button
              type="submit"
              disabled={switchPin.length < 4 || !switchAccountId}
              className="w-full min-h-[52px] rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-base disabled:opacity-50"
            >
              Login as {selectedSwitchAcc?.name || 'Selected'}
            </button>
          </form>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe print:hidden"
      >
        <div className="grid grid-cols-4 h-16">
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (item.key !== 'customers') setSelectedCustomerId(null);
                  setActiveTab(item.key);
                }}
                className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#0B5ED7]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-6 h-6 ${active ? 'stroke-[2.5]' : 'stroke-[2]'}`} />
                <span className="text-[11px] font-bold leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FuelKhataApp />
    </ErrorBoundary>
  );
}
