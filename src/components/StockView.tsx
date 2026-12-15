import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Fuel,
  Settings2,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import { formatLitres, formatRupees, getTodayISO, type Translations } from '../i18n';
import {
  addTankerStock,
  removeStaffMember,
  updateStationSettings,
} from '../services/bunkService';
import type { FuelType, Station, StationMember, StockLog, UserRole } from '../types';

interface Props {
  station: Station;
  role: UserRole;
  stockLogs: StockLog[];
  members: StationMember[];
  t: Translations;
}

const TANKER_PRESETS = [2000, 4000, 6000, 12000];

export function StockView({ station, role, stockLogs, members, t }: Props) {
  // Tanker arrival form
  const [fuelType, setFuelType] = useState<FuelType>('petrol');
  const [litresStr, setLitresStr] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [tankerRef, setTankerRef] = useState('');
  const [notes, setNotes] = useState('');
  const [savingStock, setSavingStock] = useState(false);
  const [stockMsg, setStockMsg] = useState('');

  // Owner settings form
  const [name, setName] = useState(station.name);
  const [petrolRate, setPetrolRate] = useState(String(station.petrolRate));
  const [dieselRate, setDieselRate] = useState(String(station.dieselRate));
  const [petrolCap, setPetrolCap] = useState(String(station.petrolCapacity));
  const [dieselCap, setDieselCap] = useState(String(station.dieselCapacity));
  const [lowThreshold, setLowThreshold] = useState(String(station.lowStockThreshold));
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');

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
      await addTankerStock({
        stationId: station.id,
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

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg('');
    try {
      await updateStationSettings({
        stationId: station.id,
        name: name.trim() || station.name,
        petrolRate: parseFloat(petrolRate) || station.petrolRate,
        dieselRate: parseFloat(dieselRate) || station.dieselRate,
        petrolCapacity: parseFloat(petrolCap) || 20000,
        dieselCapacity: parseFloat(dieselCap) || 20000,
        lowStockThreshold: parseFloat(lowThreshold) || 2000,
      });
      setSettingsMsg(t.settingsSavedMsg);
      setTimeout(() => setSettingsMsg(''), 4000);
    } finally {
      setSavingSettings(false);
    }
  }

  const staffMembers = members.filter((m) => m.role !== 'owner');

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">{t.fuelStockTitle}</h1>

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
                <div
                  key={log.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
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
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Owner-Only Fuel Rates, Low-Stock Limit & Staff Management */}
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

            <div>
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

          {/* Staff Team Access */}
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
                      <p className="text-sm font-bold text-slate-900 truncate">{m.displayName}</p>
                      <p className="text-xs text-slate-500">{t.roleStaff}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeStaffMember(station.id, m.uid)}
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
        </div>
      )}
    </div>
  );
}
