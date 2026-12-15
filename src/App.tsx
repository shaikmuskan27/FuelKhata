import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  BarChart3,
  Fuel,
  Home,
  Lock,
  LogOut,
  PlusCircle,
  ShieldCheck,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { CustomersView } from './components/CustomersView';
import { DashboardView } from './components/DashboardView';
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
  deleteCustomerRecord,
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
  getSavedOwnerPin,
  loadLocalWorkspace,
  localAddCustomer,
  localAddTankerStock,
  localCalibrateStock,
  localDeleteCustomer,
  localRecordPayment,
  localRecordSale,
  localSeedSampleData,
  localUpdateCustomer,
  localUpdateSettings,
  localVoidStockLog,
  localVoidTransaction,
  saveLocalWorkspace,
  type LocalWorkspace,
} from './services/localBunkStore';
import type {
  BunkActions,
  Customer,
  Language,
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

function FuelKhataApp() {
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [lang, setLang] = useState<Language>(loadSavedLang);

  // Cloud station state
  const [stationId, setStationId] = useState<string | null>(null);
  const [cloudRole, setCloudRole] = useState<UserRole>('staff');
  const [resolvingStation, setResolvingStation] = useState(false);

  const [cloudStation, setCloudStation] = useState<Station | null>(null);
  const [cloudCustomers, setCloudCustomers] = useState<Customer[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);
  const [cloudStockLogs, setCloudStockLogs] = useState<StockLog[]>([]);
  const [cloudMembers, setCloudMembers] = useState<StationMember[]>([]);

  // Local device workspace state (works offline / without Google / standalone GitHub deploys)
  const [localWs, setLocalWs] = useState<LocalWorkspace | null>(() => loadLocalWorkspace());
  const [isLocalActive, setIsLocalActive] = useState(false);

  // Shared-device Shift Lock: Owner can lock down to Staff Mode and unlock with 4-digit PIN
  const [shiftStaffOverride, setShiftStaffOverride] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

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
          displayName: user.displayName || user.email?.split('@')[0] || 'User',
          stationId,
          language: next,
        });
      }
    },
    [user, stationId, isLocalActive]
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
        setCloudStation(null);
        setCloudCustomers([]);
        setCloudTransactions([]);
        setCloudStockLogs([]);
        setCloudMembers([]);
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
          setStationId(targetStationId);
        } else {
          setStationId(null);
        }
      } else {
        setStationId(null);
      }
    } finally {
      setResolvingStation(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user || isLocalActive) return;
    void resolveUserStation(user);
  }, [authReady, user, isLocalActive, resolveUserStation]);

  // 3. Live Firestore listeners (strictly gated on authReady, user.uid, and stationId)
  const uid = user?.uid || null;
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !authReady || !uid || !stationId || isLocalActive) return;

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

    const txPath = `stations/${stationId}/transactions`;
    const unsubTx = onSnapshot(
      query(
        collection(db, 'stations', stationId, 'transactions'),
        orderBy('createdAt', 'desc'),
        limit(400)
      ),
      (snap) => {
        setCloudTransactions(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Transaction, 'id'>) }))
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, txPath)
    );

    const stockPath = `stations/${stationId}/stockLogs`;
    const unsubStock = onSnapshot(
      query(
        collection(db, 'stations', stationId, 'stockLogs'),
        orderBy('createdAt', 'desc'),
        limit(100)
      ),
      (snap) => {
        setCloudStockLogs(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StockLog, 'id'>) }))
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, stockPath)
    );

    let unsubMembers: (() => void) | null = null;
    if (cloudRole === 'owner') {
      const memPath = `stations/${stationId}/members`;
      unsubMembers = onSnapshot(
        query(collection(db, 'stations', stationId, 'members'), limit(50)),
        (snap) => {
          setCloudMembers(snap.docs.map((d) => d.data() as StationMember));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, memPath)
      );
    } else {
      setCloudMembers([]);
    }

    return () => {
      unsubStation();
      unsubCustomers();
      unsubTx();
      unsubStock();
      if (unsubMembers) unsubMembers();
    };
  }, [authReady, uid, stationId, cloudRole, isLocalActive]);

  // Unified active data
  const station = isLocalActive ? localWs?.station || null : cloudStation;
  const customers = isLocalActive ? localWs?.customers || [] : cloudCustomers;
  const transactions = isLocalActive ? localWs?.transactions || [] : cloudTransactions;
  const stockLogs = isLocalActive ? localWs?.stockLogs || [] : cloudStockLogs;
  const members = isLocalActive ? [] : cloudMembers;

  const baseRole: UserRole = isLocalActive ? localWs?.activeRole || 'owner' : cloudRole;
  const canToggleRoleWithPin = isLocalActive || cloudRole === 'owner';
  const effectiveRole: UserRole = shiftStaffOverride ? 'staff' : baseRole;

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
          setLocalWs((prev) => (prev ? localDeleteCustomer(prev, customerId) : prev));
        },
        recordSale: async (params) => {
          setLocalWs((prev) => (prev ? localRecordSale(prev, params) : prev));
        },
        recordPayment: async (params) => {
          setLocalWs((prev) => (prev ? localRecordPayment(prev, params) : prev));
        },
        voidTransaction: async (tx) => {
          setLocalWs((prev) => (prev ? localVoidTransaction(prev, tx) : prev));
        },
        addTankerStock: async (params) => {
          setLocalWs((prev) => (prev ? localAddTankerStock(prev, params) : prev));
        },
        voidStockLog: async (log) => {
          setLocalWs((prev) => (prev ? localVoidStockLog(prev, log) : prev));
        },
        calibrateStock: async (params) => {
          setLocalWs((prev) => (prev ? localCalibrateStock(prev, params) : prev));
        },
        updateSettings: async (params) => {
          setLocalWs((prev) => (prev ? localUpdateSettings(prev, params) : prev));
        },
        removeStaff: async () => {},
        seedSample: async () => {
          setLocalWs((prev) => (prev ? localSeedSampleData(prev) : prev));
        },
      };
    }

    const stId = stationId || '';
    return {
      addCustomer: (params) => addCustomer({ stationId: stId, ...params }),
      updateCustomer: (params) => updateCustomerDetails({ stationId: stId, ...params }),
      deleteCustomer: (customerId) => deleteCustomerRecord(stId, customerId),
      recordSale: (params) => recordFuelSale({ stationId: stId, ...params }),
      recordPayment: (params) => recordCreditPayment({ stationId: stId, ...params }),
      voidTransaction: (tx) => voidTransaction({ stationId: stId, tx }),
      addTankerStock: (params) => addTankerStock({ stationId: stId, ...params }),
      voidStockLog: (log) => voidStockLog({ stationId: stId, log }),
      calibrateStock: (params) => calibrateFuelStock({ stationId: stId, ...params }),
      updateSettings: (params) => updateStationSettings({ stationId: stId, ...params }),
      removeStaff: (memberUid) => removeStaffMember(stId, memberUid),
      seedSample: async () => {
        if (cloudStation) await seedSampleDataOnce(cloudStation);
      },
    };
  }, [isLocalActive, localWs, stationId, cloudStation]);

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
    bunkName?: string;
    petrolRate?: number;
    dieselRate?: number;
    petrolStock?: number;
    dieselStock?: number;
    staffName?: string;
  }) {
    if (params.mode === 'resume' && localWs) {
      const updated: LocalWorkspace = { ...localWs, activeRole: params.role };
      saveLocalWorkspace(updated);
      setLocalWs(updated);
      setShiftStaffOverride(params.role === 'staff');
      setIsLocalActive(true);
      return;
    }
    const created = createLocalWorkspace({
      name: params.bunkName || 'Sri Lakshmi Fuel Station',
      petrolRate: params.petrolRate || 102.86,
      dieselRate: params.dieselRate || 88.94,
      petrolStock: params.petrolStock ?? 8000,
      dieselStock: params.dieselStock ?? 10000,
      role: params.role,
      staffName: params.staffName || (params.role === 'owner' ? 'Owner' : 'Pump Staff'),
    });
    setLocalWs(created);
    setShiftStaffOverride(params.role === 'staff');
    setIsLocalActive(true);
  }

  function handleSignOut() {
    setShiftStaffOverride(false);
    setSelectedCustomerId(null);
    setActiveTab('home');
    if (isLocalActive) {
      setIsLocalActive(false);
    } else if (auth) {
      void signOut(auth);
    }
  }

  function handlePinUnlock(e: React.FormEvent) {
    e.preventDefault();
    const expected = getSavedOwnerPin();
    if (pinInput === expected) {
      setShiftStaffOverride(false);
      if (isLocalActive && localWs) {
        const updated: LocalWorkspace = { ...localWs, activeRole: 'owner' };
        saveLocalWorkspace(updated);
        setLocalWs(updated);
      }
      setPinModalOpen(false);
      setPinInput('');
      setPinError('');
    } else {
      setPinError('Wrong PIN. Default Owner PIN is 1234.');
    }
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

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 print:hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          <button
            type="button"
            onClick={() => {
              setSelectedCustomerId(null);
              setActiveTab('home');
            }}
            className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <Fuel className="w-5 h-5 text-[#0B5ED7] shrink-0" />
            <span>{t.appName}</span>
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

          <div className="flex items-center gap-2 shrink-0">
            <LanguageToggle lang={lang} onChange={handleLangChange} />
            <button
              type="button"
              onClick={handleSignOut}
              aria-label={t.signOut}
              title={t.signOut}
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden lg:inline">{t.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-24 md:pb-12 space-y-5">
        {/* Clean Unboxed Bunk Context & Role Switch Bar */}
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm text-slate-600 print:hidden">
          <div className="min-w-0 truncate">
            <span className="font-bold text-slate-900">{station.name}</span>
            <span className="mx-1.5 text-slate-400">·</span>
            <span className="font-semibold text-slate-700">
              {effectiveRole === 'owner' ? t.roleOwner : t.roleStaff}
            </span>
            <span className="mx-1.5 text-slate-400">·</span>
            <span>{isLocalActive ? 'Device Storage' : 'Cloud Sync'}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {canToggleRoleWithPin && (
              <button
                type="button"
                onClick={() => {
                  if (effectiveRole === 'owner') {
                    setShiftStaffOverride(true);
                  } else {
                    setPinInput('');
                    setPinError('');
                    setPinModalOpen(true);
                  }
                }}
                className="text-xs font-bold text-slate-700 hover:text-slate-900 flex items-center gap-1 min-h-[32px] px-2 rounded-lg hover:bg-slate-200/70 whitespace-nowrap"
              >
                {effectiveRole === 'owner' ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Staff Mode</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0B5ED7]" />
                    <span className="text-[#0B5ED7]">Owner PIN</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className="md:hidden text-xs font-bold text-[#0B5ED7] flex items-center gap-1 shrink-0 min-h-[32px] px-1"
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
            isLocalMode={isLocalActive}
            customers={customers}
            transactions={transactions}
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
            actions={actions}
            t={t}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView
            station={station}
            customers={customers}
            transactions={transactions}
            stockLogs={stockLogs}
            t={t}
            onOpenCustomer={handleOpenCustomer}
          />
        )}
      </main>

      {/* Owner PIN Unlock Modal */}
      {pinModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handlePinUnlock}
            className="w-full max-w-sm bg-white rounded-3xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">Unlock Owner Mode</h2>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Enter your 4-digit Owner PIN (default <span className="font-num font-bold">1234</span>).
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              required
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                setPinError('');
              }}
              placeholder="••••"
              className="w-full min-h-[56px] px-4 rounded-xl border border-slate-300 text-center text-3xl font-num font-bold tracking-[0.5em] focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
            />
            {pinError && <p className="text-xs font-semibold text-red-600">{pinError}</p>}
            <button
              type="submit"
              disabled={pinInput.length < 4}
              className="w-full min-h-[52px] rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-base disabled:opacity-50"
            >
              Unlock Owner Access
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
