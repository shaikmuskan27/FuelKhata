import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  BarChart3,
  Fuel,
  Home,
  LogOut,
  PlusCircle,
  Truck,
  Users,
} from 'lucide-react';
import { CustomersView } from './components/CustomersView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LanguageToggle } from './components/LanguageToggle';
import { LoginAndSetup } from './components/LoginAndSetup';
import { NewEntryView } from './components/NewEntryView';
import { ReportsView } from './components/ReportsView';
import { StockView } from './components/StockView';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { getDict } from './i18n';
import {
  findOwnedStationId,
  getMemberRecord,
  getUserProfile,
  upsertUserProfile,
} from './services/bunkService';
import type {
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
    if (val === 'te' || val === 'hi' || val === 'en') return val;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

function FuelKhataApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [lang, setLang] = useState<Language>(loadSavedLang);

  const [stationId, setStationId] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole>('staff');
  const [resolvingStation, setResolvingStation] = useState(false);

  // Live Firestore collections
  const [station, setStation] = useState<Station | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stockLogs, setStockLogs] = useState<StockLog[]>([]);
  const [members, setMembers] = useState<StationMember[]>([]);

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
      if (user && stationId) {
        void upsertUserProfile({
          uid: user.uid,
          displayName: user.displayName || user.email?.split('@')[0] || 'User',
          stationId,
          language: next,
        });
      }
    },
    [user, stationId]
  );

  // 1. Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setStationId(null);
        setStation(null);
        setCustomers([]);
        setTransactions([]);
        setStockLogs([]);
        setMembers([]);
      }
    });
    return unsub;
  }, []);

  // 2. Resolve signed-in user's station and role
  const resolveUserStation = useCallback(async (u: User) => {
    setResolvingStation(true);
    try {
      const profile = await getUserProfile(u.uid);
      if (profile?.language) {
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
          setRole(member.role);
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
    if (!authReady || !user) return;
    void resolveUserStation(user);
  }, [authReady, user, resolveUserStation]);

  // 3. Live Firestore listeners (strictly gated on authReady, user.uid, and stationId)
  const uid = user?.uid || null;
  useEffect(() => {
    if (!authReady || !uid || !stationId) return;

    const stationPath = `stations/${stationId}`;
    const unsubStation = onSnapshot(
      doc(db, 'stations', stationId),
      (snap) => {
        if (snap.exists()) {
          setStation({ id: snap.id, ...(snap.data() as Omit<Station, 'id'>) });
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, stationPath)
    );

    const custPath = `stations/${stationId}/customers`;
    const unsubCustomers = onSnapshot(
      query(collection(db, 'stations', stationId, 'customers'), orderBy('name'), limit(300)),
      (snap) => {
        setCustomers(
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
        setTransactions(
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
        setStockLogs(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StockLog, 'id'>) }))
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, stockPath)
    );

    let unsubMembers: (() => void) | null = null;
    if (role === 'owner') {
      const memPath = `stations/${stationId}/members`;
      unsubMembers = onSnapshot(
        query(collection(db, 'stations', stationId, 'members'), limit(50)),
        (snap) => {
          setMembers(snap.docs.map((d) => d.data() as StationMember));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, memPath)
      );
    } else {
      setMembers([]);
    }

    return () => {
      unsubStation();
      unsubCustomers();
      unsubTx();
      unsubStock();
      if (unsubMembers) unsubMembers();
    };
  }, [authReady, uid, stationId, role]);

  const handleOpenCustomer = useCallback((customerId: string) => {
    setSelectedCustomerId(customerId);
    setActiveTab('customers');
  }, []);

  const handleNewEntryForCustomer = useCallback((customerId: string) => {
    setPreselectEntryCustomerId(customerId);
    setActiveTab('entry');
  }, []);

  // Loading state while auth or station resolves
  if (!authReady || (user && resolvingStation)) {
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

  // Login or Bunk Setup flow
  if (!user || !stationId) {
    return (
      <LoginAndSetup
        user={user}
        lang={lang}
        t={t}
        onLangChange={handleLangChange}
        onStationReady={(newStationId) => {
          setStationId(newStationId);
          if (user) {
            void resolveUserStation(user);
          }
        }}
      />
    );
  }

  // Wait for station document snapshot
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
      {/* Sticky Top Header (Clean 3-Zone Contract on Desktop, Compact App Bar on Mobile) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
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

          {/* Zone 2: Desktop Single-Line Navigation Links */}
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

          {/* Zone 3: Language Switcher & Sign Out */}
          <div className="flex items-center gap-2 shrink-0">
            <LanguageToggle lang={lang} onChange={handleLangChange} />
            <button
              type="button"
              onClick={() => void signOut(auth)}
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
        {/* Clean Unboxed Bunk Context Line */}
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm text-slate-600">
          <div className="min-w-0 truncate">
            <span className="font-bold text-slate-900">{station.name}</span>
            <span className="mx-1.5 text-slate-400">·</span>
            <span>{role === 'owner' ? t.roleOwner : t.roleStaff}</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className="md:hidden text-xs font-bold text-[#0B5ED7] flex items-center gap-1 shrink-0 min-h-[32px] px-1"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{t.navReports}</span>
          </button>
        </div>

        {activeTab === 'home' && (
          <DashboardView
            station={station}
            role={role}
            customers={customers}
            transactions={transactions}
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
            t={t}
            onClearPreselect={() => setPreselectEntryCustomerId(null)}
            onOpenCustomer={handleOpenCustomer}
          />
        )}

        {activeTab === 'customers' && (
          <CustomersView
            station={station}
            role={role}
            customers={customers}
            transactions={transactions}
            selectedCustomerId={selectedCustomerId}
            t={t}
            onSelectCustomer={setSelectedCustomerId}
            onNewEntryForCustomer={handleNewEntryForCustomer}
          />
        )}

        {activeTab === 'stock' && (
          <StockView
            station={station}
            role={role}
            stockLogs={stockLogs}
            members={members}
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

      {/* Mobile Fixed Bottom Navigation Bar (4 Large Thumb Tabs: Home, New Entry, Customers, Stock) */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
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
