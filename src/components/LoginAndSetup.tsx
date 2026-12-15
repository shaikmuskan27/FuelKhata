import React, { useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { Building2, Fuel, KeyRound, LogOut, ShieldCheck, Users } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import type { Translations } from '../i18n';
import { createStationAsOwner, joinStationWithCode } from '../services/bunkService';
import type { Language } from '../types';
import { LanguageToggle } from './LanguageToggle';

interface Props {
  user: User | null;
  lang: Language;
  t: Translations;
  onLangChange: (lang: Language) => void;
  onStationReady: (stationId: string) => void;
}

export function LoginAndSetup({
  user,
  lang,
  t,
  onLangChange,
  onStationReady,
}: Props) {
  const [selectedMode, setSelectedMode] = useState<'owner' | 'staff'>('owner');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Owner setup form state
  const [bunkName, setBunkName] = useState('');
  const [petrolRate, setPetrolRate] = useState('107.40');
  const [dieselRate, setDieselRate] = useState('95.65');
  const [petrolStock, setPetrolStock] = useState('8000');
  const [dieselStock, setDieselStock] = useState('10000');

  // Staff join form state
  const [joinCode, setJoinCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  async function handleGoogleLogin(mode: 'owner' | 'staff') {
    setSelectedMode(mode);
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleCreateBunk(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const pRate = parseFloat(petrolRate) || 107.4;
      const dRate = parseFloat(dieselRate) || 95.65;
      const pStock = parseFloat(petrolStock) || 0;
      const dStock = parseFloat(dieselStock) || 0;
      const stationId = await createStationAsOwner({
        name: bunkName.trim() || 'Sri Lakshmi Fuel Station',
        petrolRate: pRate,
        dieselRate: dRate,
        petrolStock: pStock,
        dieselStock: dStock,
        language: lang,
      });
      onStationReady(stationId);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create bunk.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinBunk(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const res = await joinStationWithCode({
        rawCode: joinCode,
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

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col">
      {/* Top Bar */}
      <header className="w-full bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-[#0B5ED7] text-white flex items-center justify-center">
            <Fuel className="w-5 h-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
            {t.appName}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <LanguageToggle lang={lang} onChange={onLangChange} />
          {user && (
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        {!user ? (
          /* Step 1: Not Signed In — Choose Owner or Staff Login */
          <div className="w-full max-w-3xl space-y-6">
            <div className="text-center space-y-2 max-w-xl mx-auto">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 [text-wrap:balance]">
                {t.appName}
              </h1>
              <p className="text-base sm:text-lg text-slate-600">{t.tagline}</p>
            </div>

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
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleGoogleLogin('owner')}
                  className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 active:scale-[0.98] text-white font-bold text-base transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  <span>{authLoading && selectedMode === 'owner' ? t.loading : t.continueWithGoogle}</span>
                </button>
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
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleGoogleLogin('staff')}
                  className="w-full min-h-[56px] px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold text-base transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  <span>{authLoading && selectedMode === 'staff' ? t.loading : t.continueWithGoogle}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Step 2: Signed In — Create New Bunk (Owner) OR Join Existing Bunk (Staff) */
          <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-500">
                {user.displayName || user.email}
              </p>
              <h1 className="text-2xl font-extrabold text-slate-900">{t.setupWelcome}</h1>
            </div>

            {/* Role Toggle Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-slate-100 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setSelectedMode('owner');
                  setFormError('');
                }}
                className={`min-h-[48px] px-3 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                  selectedMode === 'owner'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.createBunkTab}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedMode('staff');
                  setFormError('');
                }}
                className={`min-h-[48px] px-3 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                  selectedMode === 'staff'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span className="truncate">{t.joinBunkTab}</span>
              </button>
            </div>

            {formError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
                {formError}
              </div>
            )}

            {selectedMode === 'owner' ? (
              <form onSubmit={handleCreateBunk} className="space-y-4">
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
                    className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7]"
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
                      className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-num font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
                      className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-num font-bold focus:outline-none focus:ring-2 focus:ring-amber-600"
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
                      className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-num font-semibold focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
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
                      className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-num font-semibold focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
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
              </form>
            ) : (
              <form onSubmit={handleJoinBunk} className="space-y-4">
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

                <button
                  type="submit"
                  disabled={submitting || joinCode.trim().length < 6}
                  className="w-full min-h-[56px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold text-lg transition-all disabled:opacity-60"
                >
                  {submitting ? t.saving : t.joinBunkBtn}
                </button>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
