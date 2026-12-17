import React, { useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Building2,
  Fuel,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { auth, googleProvider, isFirebaseConfigured } from '../firebase';
import type { Translations } from '../i18n';
import { createStationAsOwner, joinStationWithCode } from '../services/bunkService';
import type { Language, LocalStaffAccount, UserRole } from '../types';
import { LanguageToggle } from './LanguageToggle';

interface Props {
  user: User | null;
  hasExistingLocal: boolean;
  localAccounts: LocalStaffAccount[];
  lang: Language;
  t: Translations;
  onLangChange: (lang: Language) => void;
  onStationReady: (stationId: string) => void;
  onStartLocal: (params: {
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
  }) => { ok: boolean; error?: string };
}

export function LoginAndSetup({
  user,
  hasExistingLocal,
  localAccounts,
  lang,
  t,
  onLangChange,
  onStationReady,
  onStartLocal,
}: Props) {
  const [selectedMode, setSelectedMode] = useState<'owner' | 'staff'>('owner');
  const [localSetupOpen, setLocalSetupOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [unauthorizedHost, setUnauthorizedHost] = useState('');
  const [copiedHost, setCopiedHost] = useState(false);

  // Local PIN login modal when resuming an existing saved local bunk
  const [localPinModal, setLocalPinModal] = useState<'owner' | 'staff' | null>(null);
  const [selectedLocalStaffId, setSelectedLocalStaffId] = useState<string>('');
  const [localPinInput, setLocalPinInput] = useState('');
  const [localPinError, setLocalPinError] = useState('');

  // Setup form state (shared by Cloud Owner Setup & Local Quick Setup)
  const [bunkName, setBunkName] = useState('');
  const [staffName, setStaffName] = useState('');
  const [petrolRate, setPetrolRate] = useState('102.86');
  const [dieselRate, setDieselRate] = useState('88.94');
  const [petrolStock, setPetrolStock] = useState('8000');
  const [dieselStock, setDieselStock] = useState('10000');

  // Staff join form state (Cloud)
  const [joinCode, setJoinCode] = useState('');
  const [joinStaffName, setJoinStaffName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const ownerAccount = localAccounts.find((a) => a.role === 'owner');
  const staffAccounts = localAccounts.filter((a) => a.role === 'staff');

  async function handleGoogleLogin(mode: 'owner' | 'staff') {
    setSelectedMode(mode);
    setAuthError('');
    setUnauthorizedHost('');
    if (!isFirebaseConfigured || !auth) {
      if (mode === 'staff') {
        if (hasExistingLocal) {
          openLocalResumeModal('staff');
        } else {
          setAuthError('Ask the Owner to set up the bunk and fuel stock on this device first.');
        }
      } else {
        setLocalSetupOpen(true);
      }
      return;
    }
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : 'Google Sign-In unavailable.';
      if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
        setUnauthorizedHost(window.location.hostname);
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Browser blocked the Google sign-in popup. Please allow popups for this site and tap again, or use Device Mode below.'
        );
      } else {
        setAuthError(
          `${msg} — You can also use Instant Device Mode below to start right away.`
        );
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleCopyHost() {
    if (!unauthorizedHost) return;
    try {
      await navigator.clipboard.writeText(unauthorizedHost);
      setCopiedHost(true);
      setTimeout(() => setCopiedHost(false), 2000);
    } catch {
      setCopiedHost(false);
    }
  }

  async function handleCreateCloudBunk(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const stationId = await createStationAsOwner({
        name: bunkName.trim() || 'Sri Lakshmi Fuel Station',
        petrolRate: parseFloat(petrolRate) || 102.86,
        dieselRate: parseFloat(dieselRate) || 88.94,
        petrolStock: parseFloat(petrolStock) || 0,
        dieselStock: parseFloat(dieselStock) || 0,
        language: lang,
      });
      onStationReady(stationId);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create bunk.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinCloudBunk(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const res = await joinStationWithCode({
        rawCode: joinCode,
        staffDisplayName: joinStaffName.trim() || undefined,
        language: lang,
      });
      if (!res.ok) {
        setFormError(t.invalidCodeError);
      } else {
        onStationReady(res.stationId);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t.invalidCodeError);
    } finally {
      setSubmitting(false);
    }
  }

  function openLocalResumeModal(role: 'owner' | 'staff') {
    setLocalPinInput('');
    setLocalPinError('');
    if (role === 'staff' && staffAccounts.length > 0) {
      setSelectedLocalStaffId(staffAccounts[0].id);
    }
    setLocalPinModal(role);
  }

  function handleLocalPinSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!localPinModal) return;
    const targetId =
      localPinModal === 'owner' ? ownerAccount?.id || 'local_owner' : selectedLocalStaffId;
    const res = onStartLocal({
      mode: 'resume',
      role: localPinModal,
      accountId: targetId,
      pin: localPinInput,
    });
    if (!res.ok) {
      setLocalPinError(res.error || 'Incorrect PIN.');
    } else {
      setLocalPinModal(null);
      setLocalPinInput('');
      setLocalPinError('');
    }
  }

  function handleStartLocalSubmit(e: React.FormEvent) {
    e.preventDefault();
    onStartLocal({
      mode: 'create',
      role: 'owner',
      bunkName: bunkName.trim() || 'Sri Lakshmi Fuel Station',
      petrolRate: parseFloat(petrolRate) || 102.86,
      dieselRate: parseFloat(dieselRate) || 88.94,
      petrolStock: parseFloat(petrolStock) || 8000,
      dieselStock: parseFloat(dieselStock) || 10000,
      staffName: staffName.trim() || 'Owner',
    });
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col overflow-x-hidden">
      {/* Top Bar */}
      <header className="w-full bg-white border-b border-slate-200 px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0B5ED7] text-white flex items-center justify-center shrink-0">
            <Fuel className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap truncate">
            {t.appName}
          </span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <LanguageToggle lang={lang} onChange={onLangChange} />
          {user && auth && (
            <button
              type="button"
              onClick={() => void signOut(auth)}
              aria-label={t.signOut}
              className="min-h-[38px] min-w-[38px] sm:min-h-[40px] px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        {!user && !localSetupOpen ? (
          /* Step 1: Not Signed In — Owner/Staff Google Cloud Login OR Instant Local Device Mode */
          <div className="w-full max-w-3xl space-y-6">
            <div className="text-center space-y-2 max-w-xl mx-auto">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance]">
                {t.appName}
              </h1>
              <p className="text-base sm:text-lg text-slate-600">{t.tagline}</p>
            </div>

            {unauthorizedHost && (
              <div className="max-w-2xl mx-auto p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 space-y-3">
                <p className="text-sm font-bold">
                  This domain is not authorized for Google Sign-In yet
                </p>
                <p className="text-xs sm:text-sm text-amber-900 leading-relaxed">
                  Add this exact domain in{' '}
                  <strong>Firebase Console → Authentication → Settings → Authorized domains</strong>{' '}
                  (and make sure you open your main production URL, not a Vercel preview link):
                </p>
                <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-amber-200 px-3.5 py-2">
                  <code className="text-xs sm:text-sm font-num font-bold text-slate-900 truncate">
                    {unauthorizedHost}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyHost()}
                    className="min-h-[36px] px-3 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    {copiedHost ? t.copied : 'Copy Domain'}
                  </button>
                </div>
                <p className="text-xs text-amber-900">
                  Or tap <strong>Quick Start on This Device</strong> below to use FuelKhata right now without Google login.
                </p>
              </div>
            )}

            {authError && (
              <div className="max-w-xl mx-auto p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium text-center">
                {authError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {/* Owner Login Card */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#0B5ED7] flex items-center justify-center">
                    <ShieldCheck className="w-7 h-7" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900">{t.ownerLogin}</h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {t.ownerDesc}
                  </p>
                </div>
                <div className="space-y-2.5">
                  {isFirebaseConfigured && (
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => void handleGoogleLogin('owner')}
                      className="w-full min-h-[54px] px-6 py-3 rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 active:scale-[0.98] text-white font-bold text-base transition-all disabled:opacity-60"
                    >
                      {authLoading && selectedMode === 'owner'
                        ? t.loading
                        : t.continueWithGoogle}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (hasExistingLocal) {
                        openLocalResumeModal('owner');
                      } else {
                        setSelectedMode('owner');
                        setLocalSetupOpen(true);
                      }
                    }}
                    className={`w-full min-h-[48px] px-5 py-2.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                      isFirebaseConfigured
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                        : 'bg-[#0B5ED7] hover:bg-blue-700 text-white'
                    }`}
                  >
                    <Smartphone className="w-4 h-4 shrink-0" />
                    <span>
                      {hasExistingLocal
                        ? 'Owner Device Login (PIN)'
                        : 'Quick Start on This Device (No Google)'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Staff Login Card */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <Users className="w-7 h-7" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900">{t.staffLogin}</h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {t.staffDesc}
                  </p>
                </div>
                <div className="space-y-2.5">
                  {isFirebaseConfigured && (
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => void handleGoogleLogin('staff')}
                      className="w-full min-h-[54px] px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold text-base transition-all disabled:opacity-60"
                    >
                      {authLoading && selectedMode === 'staff'
                        ? t.loading
                        : t.continueWithGoogle}
                    </button>
                  )}
                  {hasExistingLocal ? (
                    <button
                      type="button"
                      onClick={() => openLocalResumeModal('staff')}
                      className={`w-full min-h-[48px] px-5 py-2.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                        isFirebaseConfigured
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <Smartphone className="w-4 h-4 shrink-0" />
                      <span>Staff Device Login (Select Name &amp; PIN)</span>
                    </button>
                  ) : (
                    <p className="text-xs text-slate-500 text-center bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
                      Device Mode: Ask the Owner to set up the bunk on this device first, then log in here with your Staff PIN.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : localSetupOpen && !user ? (
          /* Local Device Setup Form */
          <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#0B5ED7]">
                  Owner Bunk Setup · Saved on This Device
                </p>
                <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                  {t.setupWelcome}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setLocalSetupOpen(false)}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                {t.cancel}
              </button>
            </div>

            <form onSubmit={handleStartLocalSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {t.bunkNameLabel}
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={bunkName}
                  onChange={(e) => setBunkName(e.target.value)}
                  placeholder={t.bunkNamePlaceholder}
                  className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Owner Name
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="e.g. Rajesh (Owner)"
                  className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-emerald-800 mb-1.5">
                    {t.petrolRateLabel}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max="999"
                    required
                    value={petrolRate}
                    onChange={(e) => setPetrolRate(e.target.value)}
                    className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-amber-800 mb-1.5">
                    {t.dieselRateLabel}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max="999"
                    required
                    value={dieselRate}
                    onChange={(e) => setDieselRate(e.target.value)}
                    className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {t.startingPetrolLabel}
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="500000"
                    required
                    value={petrolStock}
                    onChange={(e) => setPetrolStock(e.target.value)}
                    className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 font-num font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {t.startingDieselLabel}
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="500000"
                    required
                    value={dieselStock}
                    onChange={(e) => setDieselStock(e.target.value)}
                    className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 font-num font-semibold"
                  />
                </div>
              </div>

              <p className="text-xs text-slate-500">
                Default Owner PIN: <strong className="font-num text-slate-800">1234</strong> · Default Staff 1 PIN: <strong className="font-num text-slate-800">1111</strong>. Owner can add or remove staff anytime.
              </p>

              <button
                type="submit"
                className="w-full min-h-[56px] rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-lg transition-all"
              >
                {t.createBunkBtn}
              </button>
            </form>
          </div>
        ) : (
          /* Step 2: Signed In with Google — Staff Join (Code Only) OR Owner Create Bunk */
          <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-500">
                {user?.displayName || user?.email}
              </p>
              <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
                {selectedMode === 'staff' ? (
                  <>
                    <KeyRound className="w-6 h-6 text-emerald-600 shrink-0" />
                    <span>{t.joinBunkTab}</span>
                  </>
                ) : (
                  <>
                    <Building2 className="w-6 h-6 text-[#0B5ED7] shrink-0" />
                    <span>{t.createBunkTab}</span>
                  </>
                )}
              </h1>
            </div>

            {formError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
                {formError}
              </div>
            )}

            {selectedMode === 'owner' ? (
              <form onSubmit={handleCreateCloudBunk} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {t.bunkNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={bunkName}
                    onChange={(e) => setBunkName(e.target.value)}
                    placeholder={t.bunkNamePlaceholder}
                    className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-emerald-800 mb-1.5">
                      {t.petrolRateLabel}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      max="999"
                      required
                      value={petrolRate}
                      onChange={(e) => setPetrolRate(e.target.value)}
                      className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-num font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-amber-800 mb-1.5">
                      {t.dieselRateLabel}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      max="999"
                      required
                      value={dieselRate}
                      onChange={(e) => setDieselRate(e.target.value)}
                      className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-num font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      {t.startingPetrolLabel}
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max="500000"
                      required
                      value={petrolStock}
                      onChange={(e) => setPetrolStock(e.target.value)}
                      className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-num font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      {t.startingDieselLabel}
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max="500000"
                      required
                      value={dieselStock}
                      onChange={(e) => setDieselStock(e.target.value)}
                      className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-num font-semibold"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[56px] mt-2 rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 active:scale-[0.98] text-white font-bold text-lg transition-all disabled:opacity-60"
                >
                  {submitting ? t.saving : t.createBunkBtn}
                </button>

                <div className="pt-2 border-t border-slate-100 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMode('staff');
                      setFormError('');
                    }}
                    className="text-xs font-bold text-emerald-700 hover:underline min-h-[36px] px-2"
                  >
                    Joining as Staff instead? Enter Bunk Code
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleJoinCloudBunk} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {t.enterBunkCodeLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={12}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="e.g. A4K9P2"
                    className="w-full min-h-[56px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-num text-2xl font-bold tracking-widest uppercase text-center focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <p className="text-xs text-slate-500 mt-2">{t.enterBunkCodeHint}</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {t.staffName} (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={joinStaffName}
                    onChange={(e) => setJoinStaffName(e.target.value)}
                    placeholder="e.g. Ravi (Pump 1)"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || joinCode.trim().length < 6}
                  className="w-full min-h-[56px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold text-lg transition-all disabled:opacity-60"
                >
                  {submitting ? t.saving : t.joinBunkBtn}
                </button>

                <div className="pt-2 border-t border-slate-100 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMode('owner');
                      setFormError('');
                    }}
                    className="text-xs font-semibold text-slate-500 hover:text-[#0B5ED7] hover:underline min-h-[36px] px-2"
                  >
                    Are you the bunk Owner? Set up a new bunk
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </main>

      {/* Local Device PIN Login Modal */}
      {localPinModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleLocalPinSubmit}
            className="w-full max-w-sm bg-white rounded-3xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-[#0B5ED7]" />
                <h2 className="text-lg font-extrabold text-slate-900">
                  {localPinModal === 'owner' ? t.ownerLogin : t.staffLogin}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setLocalPinModal(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {localPinModal === 'staff' && (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-600">
                  Select Your Staff Account
                </label>
                {staffAccounts.length === 0 ? (
                  <p className="text-sm text-red-600 font-medium">
                    No staff accounts yet. Ask the Owner to add your account first.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 max-h-44 overflow-y-auto">
                    {staffAccounts.map((acc) => {
                      const active = selectedLocalStaffId === acc.id;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => {
                            setSelectedLocalStaffId(acc.id);
                            setLocalPinError('');
                          }}
                          className={`min-h-[48px] px-4 rounded-xl border-2 text-left font-bold text-sm flex items-center justify-between ${
                            active
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>{acc.name}</span>
                          <span className="text-xs font-semibold opacity-70">{t.roleStaff}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                Enter 4-Digit PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                required
                value={localPinInput}
                onChange={(e) => {
                  setLocalPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setLocalPinError('');
                }}
                placeholder="••••"
                className="w-full min-h-[56px] px-4 rounded-xl border border-slate-300 text-center text-3xl font-num font-bold tracking-[0.5em] focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
              />
            </div>

            {localPinError && <p className="text-xs font-semibold text-red-600">{localPinError}</p>}

            <button
              type="submit"
              disabled={
                localPinInput.length < 4 ||
                (localPinModal === 'staff' && staffAccounts.length === 0)
              }
              className={`w-full min-h-[52px] rounded-2xl text-white font-bold text-base disabled:opacity-50 ${
                localPinModal === 'owner'
                  ? 'bg-[#0B5ED7] hover:bg-blue-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {localPinModal === 'owner' ? 'Login as Owner' : 'Login as Staff'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
