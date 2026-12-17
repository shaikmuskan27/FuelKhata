import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Droplets,
  Fuel,
  Gauge,
  KeyRound,
  Settings2,
  Trash2,
  Truck,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatLitres, formatRupees, getTodayISO, type Translations } from '../i18n';
import { getSavedOwnerPin, saveOwnerPin } from '../services/localBunkStore';
import type {
  BunkActions,
  FuelType,
  LocalStaffAccount,
  StaffInvite,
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
  staffInvites: StaffInvite[];
  localAccounts: LocalStaffAccount[];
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
  staffInvites,
  localAccounts,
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

  // Owner Add Staff form (Cloud personal invite code OR Local staff account + PIN)
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffPin, setNewStaffPin] = useState('1111');
  const [addingStaff, setAddingStaff] = useState(false);
  const [staffAddedMsg, setStaffAddedMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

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

  async function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!newStaffName.trim()) return;
    setAddingStaff(true);
    setStaffAddedMsg('');
    try {
      const res = await actions.addStaffAccount({
        name: newStaffName.trim(),
        pin: isLocalMode ? newStaffPin : undefined,
      });
      setNewStaffName('');
      if (isLocalMode) {
        setNewStaffPin(String(Math.floor(1000 + Math.random() * 9000)));
        setStaffAddedMsg('Staff account added! They can now log in with their PIN.');
      } else if (res.code) {
        setStaffAddedMsg(`Personal staff code ${res.code} created! Share it with the staff member.`);
      }
      setTimeout(() => setStaffAddedMsg(''), 5000);
    } finally {
      setAddingStaff(false);
    }
  }

  async function handleCopyInviteCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      setCopiedCode(null);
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

  const cloudStaffMembers = members.filter((m) => m.role !== 'owner');
  const personalStaffInvites = staffInvites.filter(
    (inv) => inv.code !== station.inviteCode && inv.active
  );
  const localStaffList = localAccounts.filter((a) => a.role === 'staff');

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

      {/* Live Shared Tank Gauges */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <Fuel className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {t.petrol}
                </h2>
                <p className="text-xs text-slate-500 font-num truncate">
                  {t.capacityLabel}: {formatLitres(station.petrolCapacity, t.litresShort)}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p
                className={`text-2xl sm:text-3xl font-extrabold font-num whitespace-nowrap ${
                  petrolLow ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {formatLitres(station.petrolStock, t.litresShort)}
              </p>
              <p className="text-xs text-slate-500 font-num whitespace-nowrap">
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

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <Droplets className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {t.diesel}
                </h2>
                <p className="text-xs text-slate-500 font-num truncate">
                  {t.capacityLabel}: {formatLitres(station.dieselCapacity, t.litresShort)}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p
                className={`text-2xl sm:text-3xl font-extrabold font-num whitespace-nowrap ${
                  dieselLow ? 'text-red-600' : 'text-amber-700'
                }`}
              >
                {formatLitres(station.dieselStock, t.litresShort)}
              </p>
              <p className="text-xs text-slate-500 font-num whitespace-nowrap">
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

      {/* Owner-Only: Add Tanker Stock + Recent Tanker Logs | Staff: Read-Only Live Stock Notice */}
      {role === 'owner' ? (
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

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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

          {/* Recent Tanker Logs (Owner Only) */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">{t.recentTankerLogs}</h2>
            </div>
            {stockLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">{t.noStockLogsYet}</div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
                {stockLogs.map((log) => (
                  <div key={log.id} className="px-4 sm:px-5 py-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-base font-bold text-slate-900 break-words">
                          {log.fuelType === 'petrol' ? t.petrol : t.diesel}
                          {log.tankerRef ? ` · ${log.tankerRef}` : ''}
                        </p>
                        <p className="text-xs text-slate-500 break-words mt-0.5">
                          <span className="font-num">{log.date}</span> · {log.createdByName}
                          {log.notes ? ` · ${log.notes}` : ''}
                        </p>
                      </div>
                      <span
                        className={`text-base sm:text-lg font-extrabold font-num shrink-0 whitespace-nowrap ${
                          log.fuelType === 'petrol' ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        +{formatLitres(log.litres, t.litresShort)}
                      </span>
                    </div>
                    <div className="flex justify-end">
                      {confirmVoidLogId === log.id ? (
                        <div className="flex flex-wrap items-center gap-2 text-xs">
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
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 text-sm text-slate-600 leading-relaxed">
          Live Petrol and Diesel stock updates automatically after every fuel sale. Only the{' '}
          <strong className="text-slate-900">{t.roleOwner}</strong> can enter tanker deliveries or
          update Petrol &amp; Diesel stock quantities.
        </div>
      )}

      {/* Owner-Only Fuel Rates, Low-Stock Limit, PIN & Multi-Staff Management */}
      {role === 'owner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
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
              <div className={isLocalMode ? 'sm:col-span-2' : 'sm:col-span-3'}>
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

              {isLocalMode && (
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
              )}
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

          {/* Owner Staff Account Manager (Works in BOTH Cloud Sync & Local Device Mode) */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#0B5ED7]" />
                <h2 className="text-base font-bold text-slate-900">{t.manageStaff}</h2>
              </div>
              {!isLocalMode && (
                <span className="text-xs font-num font-bold text-[#0B5ED7]">
                  {station.inviteCode}
                </span>
              )}
            </div>

            {/* Add New Staff Form */}
            <form onSubmit={handleAddStaff} className="p-4 border-b border-slate-100 space-y-3 bg-slate-50/60">
              <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-[#0B5ED7]" />
                <span>{t.addStaff}</span>
              </p>

              {staffAddedMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  {staffAddedMsg}
                </div>
              )}

              <div className={`grid ${isLocalMode ? 'grid-cols-3' : 'grid-cols-1'} gap-2`}>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="Staff Name (e.g. Ravi)"
                  className={`${
                    isLocalMode ? 'col-span-2' : ''
                  } min-h-[46px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900`}
                />
                {isLocalMode && (
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{4}"
                    maxLength={4}
                    required
                    value={newStaffPin}
                    onChange={(e) => setNewStaffPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="4-digit PIN"
                    title="4-digit Staff PIN"
                    className="min-h-[46px] px-2.5 rounded-xl border border-slate-300 bg-white font-num font-bold text-center text-sm tracking-widest text-slate-900"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={addingStaff || !newStaffName.trim() || (isLocalMode && newStaffPin.length < 4)}
                className="w-full min-h-[46px] rounded-xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-sm disabled:opacity-50"
              >
                {addingStaff
                  ? t.saving
                  : isLocalMode
                    ? `+ ${t.addStaff} Account`
                    : `+ Create Personal Staff Join Code`}
              </button>
            </form>

            {/* Staff List */}
            {isLocalMode ? (
              localStaffList.length === 0 ? (
                <div className="p-6 text-sm text-slate-500">
                  No staff accounts yet. Add staff above so they can log in with their PIN.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {localStaffList.map((acc) => (
                    <div
                      key={acc.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{acc.name}</p>
                        <p className="text-xs text-slate-500 font-num">
                          {t.roleStaff} · PIN: <strong className="text-slate-800">{acc.pin}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void actions.removeStaff(acc.id)}
                        className="min-h-[40px] px-3 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t.removeStaff}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="divide-y divide-slate-100">
                {/* Active Joined Cloud Staff */}
                {cloudStaffMembers.map((m) => (
                  <div
                    key={m.uid}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{m.displayName}</p>
                      <p className="text-xs text-emerald-700 font-semibold">Active {t.roleStaff}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void actions.removeStaff(m.uid)}
                      className="min-h-[40px] px-3 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.removeStaff}</span>
                    </button>
                  </div>
                ))}

                {/* Personal Staff Invite Codes */}
                {personalStaffInvites.map((inv) => (
                  <div
                    key={inv.code}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 bg-blue-50/40"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {inv.staffName || 'Staff Invite'}
                      </p>
                      <p className="text-xs text-slate-600 font-num">
                        Code: <strong className="text-[#0B5ED7] tracking-wider">{inv.code}</strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopyInviteCode(inv.code)}
                        className="min-h-[38px] px-2.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                      >
                        {copiedCode === inv.code ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCode === inv.code ? t.copied : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void actions.removeStaffInvite(inv.code)}
                        className="min-h-[38px] px-2.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold"
                        title={t.removeStaff}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {cloudStaffMembers.length === 0 && personalStaffInvites.length === 0 && (
                  <div className="p-6 text-sm text-slate-500">{t.noStaffYet}</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
