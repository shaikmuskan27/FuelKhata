import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Fuel,
  Gauge,
  KeyRound,
  Settings2,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import { formatLitres, formatRupees, getTodayISO, type Translations } from '../i18n';
import { getSavedOwnerPin, saveOwnerPin } from '../services/localBunkStore';
import type {
  BunkActions,
  FuelType,
  Station,
  StationMember,
  StockLog,
  UserRole,
} from '../types';

interface Props {
  station: Station;
  role: UserRole;
  isLocalMode: boolean;
  stockLogs: StockLog[];
  members: StationMember[];
  actions: BunkActions;
  t: Translations;
}

const TANKER_PRESETS = [2000, 4000, 6000, 12000];

export function StockView({
  station,
  role,
  isLocalMode,
  stockLogs,
  members,
  actions,
  t,
}: Props) {
  // Tanker arrival form
  const [fuelType, setFuelType] = useState<FuelType>('petrol');
  const [litresStr, setLitresStr] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [tankerRef, setTankerRef] = useState('');
  const [notes, setNotes] = useState('');
  const [savingStock, setSavingStock] = useState(false);
  const [stockMsg, setStockMsg] = useState('');

  // Confirm void tanker log
  const [confirmVoidLogId, setConfirmVoidLogId] = useState<string | null>(null);
  const [voidingLogId, setVoidingLogId] = useState<string | null>(null);

  // Owner Dip Calibration
  const [dipOpen, setDipOpen] = useState(false);
  const [dipPetrol, setDipPetrol] = useState(String(station.petrolStock));
  const [dipDiesel, setDipDiesel] = useState(String(station.dieselStock));
  const [savingDip, setSavingDip] = useState(false);
  const [dipMsg, setDipMsg] = useState('');

  // Owner settings form
  const [name, setName] = useState(station.name);
  const [petrolRate, setPetrolRate] = useState(String(station.petrolRate));
  const [dieselRate, setDieselRate] = useState(String(station.dieselRate));
  const [petrolCap, setPetrolCap] = useState(String(station.petrolCapacity));
  const [dieselCap, setDieselCap] = useState(String(station.dieselCapacity));
  const [lowThreshold, setLowThreshold] = useState(String(station.lowStockThreshold));
  const [ownerPin, setOwnerPin] = useState(getSavedOwnerPin());
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');

  useEffect(() => {
    setName(station.name);
    setPetrolRate(String(station.petrolRate));
    setDieselRate(String(station.dieselRate));
    setPetrolCap(String(station.petrolCapacity));
    setDieselCap(String(station.dieselCapacity));
    setLowThreshold(String(station.lowStockThreshold));
    setDipPetrol(String(station.petrolStock));
    setDipDiesel(String(station.dieselStock));
  }, [station]);

  const petrolLow = station.petrolStock <= station.lowStockThreshold;
  const dieselLow = station.dieselStock <= station.lowStockThreshold;
  const petrolPct = Math.max(
    0,
    Math.min(100, Math.round((station.petrolStock / Math.max(1, station.petrolCapacity)) * 100))
  );
  const dieselPct = Math.max(
    0,
    Math.min(100, Math.round((station.dieselStock / Math.max(1, station.dieselCapacity)) * 100))
  );

  async function handleAddStock(e: React.FormEvent) {
    e.preventDefault();
    const litres = parseFloat(litresStr);
    if (!litres || litres <= 0) return;

    setSavingStock(true);
    setStockMsg('');
    try {
      await actions.addTankerStock({
        fuelType,
        litres,
        date,
        tankerRef,
        notes,
      });
      setLitresStr('');
      setTankerRef('');
      setNotes('');
      setStockMsg(t.stockAddedMsg);
      setTimeout(() => setStockMsg(''), 4000);
    } finally {
      setSavingStock(false);
    }
  }

  async function handleVoidStockLog(log: StockLog) {
    setVoidingLogId(log.id);
    try {
      await actions.voidStockLog(log);
      setConfirmVoidLogId(null);
    } finally {
      setVoidingLogId(null);
    }
  }

  async function handleSaveDip(e: React.FormEvent) {
    e.preventDefault();
    setSavingDip(true);
    setDipMsg('');
    try {
      await actions.calibrateStock({
        petrolStock: Math.max(0, parseFloat(dipPetrol) || 0),
        dieselStock: Math.max(0, parseFloat(dipDiesel) || 0),
      });
      setDipMsg('Tank dip stock calibrated!');
      setDipOpen(false);
      setTimeout(() => setDipMsg(''), 4000);
    } finally {
      setSavingDip(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg('');
    try {
      await actions.updateSettings({
        name: name.trim() || station.name,
        petrolRate: parseFloat(petrolRate) || station.petrolRate,
        dieselRate: parseFloat(dieselRate) || station.dieselRate,
        petrolCapacity: parseFloat(petrolCap) || 20000,
        dieselCapacity: parseFloat(dieselCap) || 20000,
        lowStockThreshold: parseFloat(lowThreshold) || 2000,
      });
      if (/^\d{4}$/.test(ownerPin)) {
        saveOwnerPin(ownerPin);
      }
      setSettingsMsg(t.settingsSavedMsg);
      setTimeout(() => setSettingsMsg(''), 4000);
    } finally {
      setSavingSettings(false);
    }
  }

  const staffMembers = members.filter((m) => m.role !== 'owner');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-2xl font-extrabold text-slate-900">{t.fuelStockTitle}</h1>
        {role === 'owner' && (
          <button
            type="button"
            onClick={() => setDipOpen((v) => !v)}
            className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-sm font-bold flex items-center gap-2"
          >
            <Gauge className="w-4 h-4 text-[#0B5ED7]" />
            <span>Calibrate Dip Stock</span>
          </button>
        )}
      </div>

      {dipMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{dipMsg}</span>
        </div>
      )}

      {/* Owner Dip Reading Calibration Box */}
      {role === 'owner' && dipOpen && (
        <form
          onSubmit={handleSaveDip}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">
            Update Exact Dip Reading (Petrol & Diesel Litres)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-emerald-800 mb-1">
                {t.petrol} Stock (L)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                max="10000000"
                required
                value={dipPetrol}
                onChange={(e) => setDipPetrol(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 font-num font-bold text-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-amber-800 mb-1">
                {t.diesel} Stock (L)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                max="10000000"
                required
                value={dipDiesel}
                onChange={(e) => setDipDiesel(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 font-num font-bold text-lg"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={savingDip}
              className="min-h-[46px] px-5 rounded-xl bg-slate-900 text-white font-bold text-sm"
            >
              {savingDip ? t.saving : 'Save Dip Reading'}
            </button>
            <button
              type="button"
              onClick={() => setDipOpen(false)}
              className="min-h-[46px] px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm"
            >
              {t.cancel}
            </button>
          </div>
        </form>
      )}

      {/* Live Tank Gauges */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Fuel className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">{t.petrol}</h2>
                <p className="text-xs text-slate-500 font-num">
                  {t.capacityLabel}: {formatLitres(station.petrolCapacity, t.litresShort)}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p
                className={`text-3xl font-extrabold font-num ${
                  petrolLow ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {formatLitres(station.petrolStock, t.litresShort)}
              </p>
              <p className="text-xs text-slate-500 font-num">
                {formatRupees(station.petrolRate)} / {t.litresShort}
              </p>
            </div>
          </div>
          <div className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                petrolLow ? 'bg-red-600' : 'bg-emerald-600'
              }`}
              style={{ width: `${petrolPct}%` }}
            />
          </div>
          {petrolLow && (
            <p className="text-xs font-bold text-red-600 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {t.lowStockWarning} ({'<'}{' '}
                {formatLitres(station.lowStockThreshold, t.litresShort)})
              </span>
            </p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Droplets className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">{t.diesel}</h2>
                <p className="text-xs text-slate-500 font-num">
                  {t.capacityLabel}: {formatLitres(station.dieselCapacity, t.litresShort)}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p
                className={`text-3xl font-extrabold font-num ${
                  dieselLow ? 'text-red-600' : 'text-amber-700'
                }`}
              >
                {formatLitres(station.dieselStock, t.litresShort)}
              </p>
              <p className="text-xs text-slate-500 font-num">
                {formatRupees(station.dieselRate)} / {t.litresShort}
              </p>
            </div>
          </div>
          <div className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                dieselLow ? 'bg-red-600' : 'bg-amber-600'
              }`}
              style={{ width: `${dieselPct}%` }}
            />
          </div>
          {dieselLow && (
            <p className="text-xs font-bold text-red-600 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {t.lowStockWarning} ({'<'}{' '}
                {formatLitres(station.lowStockThreshold, t.litresShort)})
              </span>
            </p>
          )}
        </div>
      </div>

      {/* Add Tanker Stock + Tanker Logs Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAddStock}
          className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <Truck className="w-5 h-5 text-[#0B5ED7]" />
            <h2 className="text-lg font-bold text-slate-900">{t.addTankerStock}</h2>
          </div>

          {stockMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{stockMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setFuelType('petrol')}
              className={`min-h-[56px] rounded-xl border-2 font-bold text-base flex items-center justify-center gap-2 ${
                fuelType === 'petrol'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 text-slate-700'
              }`}
            >
              <Fuel className="w-5 h-5" />
              <span>{t.petrol}</span>
            </button>
            <button
              type="button"
              onClick={() => setFuelType('diesel')}
              className={`min-h-[56px] rounded-xl border-2 font-bold text-base flex items-center justify-center gap-2 ${
                fuelType === 'diesel'
                  ? 'border-amber-600 bg-amber-50 text-amber-950'
                  : 'border-slate-200 text-slate-700'
              }`}
            >
              <Droplets className="w-5 h-5" />
              <span>{t.diesel}</span>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {TANKER_PRESETS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setLitresStr(String(val))}
                className={`min-h-[44px] rounded-xl font-num font-bold text-xs sm:text-sm border ${
                  parseFloat(litresStr) === val
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                +{val.toLocaleString('en-IN')}
                {t.litresShort}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                {t.tankerLitresLabel}
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="1"
                min="1"
                max="500000"
                required
                placeholder="4000"
                value={litresStr}
                onChange={(e) => setLitresStr(e.target.value)}
                className="w-full min-h-[52px] px-4 rounded-xl border border-slate-300 text-xl font-extrabold font-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">{t.date}</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[52px] px-4 rounded-xl border border-slate-300 font-num font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              maxLength={60}
              value={tankerRef}
              onChange={(e) => setTankerRef(e.target.value)}
              placeholder={t.tankerRefOptional}
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
            />
            <input
              type="text"
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.notesOptional}
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
            />
          </div>

          <button
            type="submit"
            disabled={savingStock || !litresStr}
            className="w-full min-h-[56px] rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 active:scale-[0.99] text-white font-extrabold text-base transition-all disabled:opacity-60"
          >
            {savingStock ? t.saving : t.saveStockBtn}
          </button>
        </form>

        {/* Recent Tanker Logs */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">{t.recentTankerLogs}</h2>
          </div>
          {stockLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">{t.noStockLogsYet}</div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
              {stockLogs.map((log) => (
                <div key={log.id} className="px-5 py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-900">
                        {log.fuelType === 'petrol' ? t.petrol : t.diesel}
                        {log.tankerRef ? ` · ${log.tankerRef}` : ''}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {log.date} · {log.createdByName}
                        {log.notes ? ` · ${log.notes}` : ''}
                      </p>
                    </div>
                    <span
                      className={`text-lg font-extrabold font-num shrink-0 ${
                        log.fuelType === 'petrol' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      +{formatLitres(log.litres, t.litresShort)}
                    </span>
                  </div>
                  {role === 'owner' && (
                    <div className="flex justify-end">
                      {confirmVoidLogId === log.id ? (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-red-700 font-semibold">Undo tanker log?</span>
                          <button
                            type="button"
                            disabled={voidingLogId === log.id}
                            onClick={() => void handleVoidStockLog(log)}
                            className="min-h-[30px] px-2.5 rounded-lg bg-red-600 text-white font-bold"
                          >
                            Undo
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmVoidLogId(null)}
                            className="min-h-[30px] px-2 rounded-lg border border-slate-300 text-slate-700 font-semibold"
                          >
                            {t.cancel}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmVoidLogId(log.id)}
                          className="text-xs font-semibold text-slate-400 hover:text-red-600 flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Undo</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Owner-Only Fuel Rates, Low-Stock Limit, PIN & Staff Management */}
      {role === 'owner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveSettings}
            className={`${
              isLocalMode ? 'lg:col-span-12' : 'lg:col-span-7'
            } bg-white rounded-2xl border border-slate-200 p-5 space-y-4`}
          >
            <div className="flex items-center gap-2.5">
              <Settings2 className="w-5 h-5 text-slate-700" />
              <h2 className="text-lg font-bold text-slate-900">{t.ratesAndSettings}</h2>
            </div>

            {settingsMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{settingsMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  {t.bunkNameLabel}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Owner PIN (4 digits)</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  required
                  value={ownerPin}
                  onChange={(e) => setOwnerPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 font-num font-bold tracking-widest text-center text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-emerald-800 mb-1.5">
                  {t.petrolRateLabel}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="1000"
                  required
                  value={petrolRate}
                  onChange={(e) => setPetrolRate(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-amber-800 mb-1.5">
                  {t.dieselRateLabel}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="1000"
                  required
                  value={dieselRate}
                  onChange={(e) => setDieselRate(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 font-num font-bold text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t.lowStockLimitLabel}
                </label>
                <input
                  type="number"
                  step="100"
                  min="0"
                  max="100000"
                  required
                  value={lowThreshold}
                  onChange={(e) => setLowThreshold(e.target.value)}
                  className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 font-num font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t.petrol} {t.capacityLabel} (L)
                </label>
                <input
                  type="number"
                  step="500"
                  min="1000"
                  max="500000"
                  required
                  value={petrolCap}
                  onChange={(e) => setPetrolCap(e.target.value)}
                  className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 font-num font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t.diesel} {t.capacityLabel} (L)
                </label>
                <input
                  type="number"
                  step="500"
                  min="1000"
                  max="500000"
                  required
                  value={dieselCap}
                  onChange={(e) => setDieselCap(e.target.value)}
                  className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 font-num font-semibold"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="w-full min-h-[50px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-base disabled:opacity-60"
            >
              {savingSettings ? t.saving : t.saveSettingsBtn}
            </button>
          </form>

          {!isLocalMode && (
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-slate-700" />
                  <h2 className="text-base font-bold text-slate-900">{t.staffTeamTitle}</h2>
                </div>
                <span className="text-xs font-num font-bold text-[#0B5ED7]">
                  {station.inviteCode}
                </span>
              </div>
              {staffMembers.length === 0 ? (
                <div className="p-6 text-sm text-slate-500">{t.noStaffYet}</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {staffMembers.map((m) => (
                    <div
                      key={m.uid}
                      className="px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {m.displayName}
                        </p>
                        <p className="text-xs text-slate-500">{t.roleStaff}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void actions.removeStaff(m.uid)}
                        className="min-h-[40px] px-3 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.removeStaff}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
