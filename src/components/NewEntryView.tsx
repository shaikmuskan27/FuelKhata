import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  CreditCard,
  Droplets,
  Fuel,
  Search,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';
import { formatLitres, formatRupees, getTodayISO, type Translations } from '../i18n';
import type { BunkActions, Customer, FuelType, PaymentMode, Station } from '../types';

interface Props {
  station: Station;
  customers: Customer[];
  preselectedCustomerId: string | null;
  actions: BunkActions;
  t: Translations;
  onClearPreselect: () => void;
  onOpenCustomer: (customerId: string) => void;
}

const QUICK_LITRES = [5, 10, 20, 50, 100, 200];
const QUICK_AMOUNTS = [500, 1000, 2000, 5000];

export function NewEntryView({
  station,
  customers,
  preselectedCustomerId,
  actions,
  t,
  onClearPreselect,
  onOpenCustomer,
}: Props) {
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    preselectedCustomerId || ''
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchText, setSearchText] = useState('');

  // Quick Add New Customer inline form
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newVehicle, setNewVehicle] = useState('');
  const [addingCustomer, setAddingCustomer] = useState(false);

  // Fuel & amount state
  const [fuelType, setFuelType] = useState<FuelType>('petrol');
  const [inputMode, setInputMode] = useState<'litres' | 'amount'>('litres');
  const [litresStr, setLitresStr] = useState('');
  const [amountInputStr, setAmountInputStr] = useState('');
  const [rateStr, setRateStr] = useState(String(station.petrolRate || 102.86));
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('credit');
  const [amountPaidStr, setAmountPaidStr] = useState('0');
  const [date, setDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedSlip, setCopiedSlip] = useState(false);
  const [savedBanner, setSavedBanner] = useState<{
    customerName: string;
    customerId: string;
    fuelLabel: string;
    litres: number;
    total: number;
    paid: number;
    balance: number;
    date: string;
  } | null>(null);

  useEffect(() => {
    if (preselectedCustomerId) {
      setSelectedCustomerId(preselectedCustomerId);
      onClearPreselect();
    }
  }, [preselectedCustomerId, onClearPreselect]);

  function handleFuelChange(nextFuel: FuelType) {
    setFuelType(nextFuel);
    const nextRate = nextFuel === 'petrol' ? station.petrolRate : station.dieselRate;
    setRateStr(String(nextRate));
  }

  const rateNum = Math.max(0, parseFloat(rateStr) || 0);

  const computedLitres = useMemo(() => {
    if (inputMode === 'litres') {
      return Math.max(0, parseFloat(litresStr) || 0);
    }
    const amt = Math.max(0, parseFloat(amountInputStr) || 0);
    if (rateNum <= 0) return 0;
    return Math.round((amt / rateNum) * 100) / 100;
  }, [inputMode, litresStr, amountInputStr, rateNum]);

  const computedTotal = useMemo(() => {
    if (inputMode === 'amount') {
      return Math.round(Math.max(0, parseFloat(amountInputStr) || 0) * 100) / 100;
    }
    return Math.round(computedLitres * rateNum * 100) / 100;
  }, [inputMode, amountInputStr, computedLitres, rateNum]);

  useEffect(() => {
    if (paymentMode === 'cash' || paymentMode === 'upi') {
      setAmountPaidStr(computedTotal > 0 ? String(computedTotal) : '0');
    } else if (paymentMode === 'credit') {
      setAmountPaidStr('0');
    }
  }, [paymentMode, computedTotal]);

  const amountPaidNum = Math.max(
    0,
    Math.min(computedTotal, parseFloat(amountPaidStr) || 0)
  );
  const balanceNum = Math.max(0, Math.round((computedTotal - amountPaidNum) * 100) / 100);

  const availableFuelStock = fuelType === 'petrol' ? station.petrolStock : station.dieselStock;
  const exceedsStock = computedLitres > 0 && computedLitres > availableFuelStock;

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  const filteredCustomers = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.vehicleNo.toLowerCase().includes(q)
    );
  }, [customers, searchText]);

  async function handleQuickAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setAddingCustomer(true);
    setErrorMsg('');
    try {
      const created = await actions.addCustomer({
        name: newName,
        phone: newPhone,
        vehicleNo: newVehicle,
      });
      setSelectedCustomerId(created.id);
      setNewName('');
      setNewPhone('');
      setNewVehicle('');
      setShowAddCustomer(false);
      setDropdownOpen(false);
      setSearchText('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add customer.');
    } finally {
      setAddingCustomer(false);
    }
  }

  async function handleSaveEntry(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSavedBanner(null);

    if (!selectedCustomer) {
      setErrorMsg(t.pleaseSelectCustomer);
      return;
    }
    if (computedLitres <= 0 || computedTotal <= 0) {
      setErrorMsg(t.enterValidLitres);
      return;
    }

    setSaving(true);
    try {
      await actions.recordSale({
        customer: selectedCustomer,
        fuelType,
        litres: computedLitres,
        rate: rateNum,
        totalAmount: computedTotal,
        amountPaid: amountPaidNum,
        paymentMode,
        date,
        notes,
      });

      setSavedBanner({
        customerName: selectedCustomer.name,
        customerId: selectedCustomer.id,
        fuelLabel: fuelType === 'petrol' ? t.petrol : t.diesel,
        litres: computedLitres,
        total: computedTotal,
        paid: amountPaidNum,
        balance: balanceNum,
        date,
      });
      setCopiedSlip(false);
      setLitresStr('');
      setAmountInputStr('');
      setNotes('');
      if (paymentMode === 'credit') {
        setAmountPaidStr('0');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save entry.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyReceipt() {
    if (!savedBanner) return;
    const text = [
      `${station.name} — Fuel Slip`,
      `Date: ${savedBanner.date}`,
      `Customer: ${savedBanner.customerName}`,
      `Fuel: ${savedBanner.fuelLabel} (${formatLitres(savedBanner.litres)})`,
      `Total: ${formatRupees(savedBanner.total)}`,
      `Paid: ${formatRupees(savedBanner.paid)}`,
      `Balance Added: ${formatRupees(savedBanner.balance)}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSlip(true);
      setTimeout(() => setCopiedSlip(false), 2000);
    } catch {
      setCopiedSlip(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">{t.dailyEntryTitle}</h1>
        <span className="text-xs sm:text-sm font-semibold font-num text-slate-500">{date}</span>
      </div>

      {savedBanner && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
            <div>
              <p className="text-base font-bold text-emerald-900">{t.entrySavedMsg}</p>
              <p className="text-sm text-emerald-800">
                {savedBanner.customerName} · {savedBanner.fuelLabel}{' '}
                {formatLitres(savedBanner.litres, t.litresShort)} ·{' '}
                {formatRupees(savedBanner.total)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyReceipt()}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedSlip ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedSlip ? t.copied : 'Copy Slip'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenCustomer(savedBanner.customerId)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold whitespace-nowrap"
            >
              {t.transactionHistory}
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSaveEntry} className="space-y-4 sm:space-y-5">
        {/* 1. Customer Searchable Dropdown + Quick Add */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm font-bold text-slate-800">{t.selectCustomer}</label>
            <button
              type="button"
              onClick={() => {
                setShowAddCustomer((v) => !v);
                setDropdownOpen(false);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-blue-50 text-[#0B5ED7] hover:bg-blue-100 text-sm font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t.addNewCustomer}</span>
            </button>
          </div>

          {showAddCustomer ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900">{t.addNewCustomer}</span>
                <button
                  type="button"
                  onClick={() => setShowAddCustomer(false)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <input
                type="text"
                maxLength={100}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t.customerName}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="tel"
                  maxLength={20}
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder={t.phoneOptional}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
                />
                <input
                  type="text"
                  maxLength={30}
                  value={newVehicle}
                  onChange={(e) => setNewVehicle(e.target.value.toUpperCase())}
                  placeholder={t.vehicleOptional}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={addingCustomer || !newName.trim()}
                  onClick={(e) => void handleQuickAddCustomer(e)}
                  className="flex-1 min-h-[48px] rounded-xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-sm disabled:opacity-50"
                >
                  {addingCustomer ? t.saving : t.saveCustomer}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddCustomer(false)}
                  className="min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-sm"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen((o) => !o)}
                className="w-full min-h-[56px] px-4 rounded-xl border border-slate-300 bg-white flex items-center justify-between gap-3 text-left hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
              >
                {selectedCustomer ? (
                  <div className="min-w-0">
                    <p className="text-base font-bold text-slate-900 truncate">
                      {selectedCustomer.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {[
                        selectedCustomer.vehicleNo,
                        selectedCustomer.pendingBalance > 0
                          ? `${t.pendingLabel}: ${formatRupees(selectedCustomer.pendingBalance)}`
                          : t.clearedLabel,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                ) : (
                  <span className="text-base text-slate-500">{t.selectCustomer}</span>
                )}
                <ChevronDown className="w-5 h-5 text-slate-500 shrink-0" />
              </button>

              {dropdownOpen && (
                <div className="mt-2 rounded-2xl border border-slate-200 bg-white shadow-lg overflow-hidden z-20 relative">
                  <div className="p-2.5 border-b border-slate-100 flex items-center gap-2">
                    <Search className="w-5 h-5 text-slate-400 shrink-0 ml-1" />
                    <input
                      type="text"
                      autoFocus
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder={t.searchCustomerPlaceholder}
                      className="w-full min-h-[40px] bg-transparent text-base text-slate-900 focus:outline-none"
                    />
                    {searchText && (
                      <button
                        type="button"
                        onClick={() => setSearchText('')}
                        className="p-1.5 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                    {filteredCustomers.length === 0 ? (
                      <div className="p-4 text-center space-y-2">
                        <p className="text-sm text-slate-500">{t.noTransactionsYet}</p>
                        <button
                          type="button"
                          onClick={() => {
                            setNewName(searchText);
                            setShowAddCustomer(true);
                            setDropdownOpen(false);
                          }}
                          className="min-h-[44px] px-4 rounded-xl bg-[#0B5ED7] text-white text-sm font-bold"
                        >
                          {t.addNewCustomer}
                          {searchText ? ` "${searchText}"` : ''}
                        </button>
                      </div>
                    ) : (
                      filteredCustomers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCustomerId(c.id);
                            setDropdownOpen(false);
                            setSearchText('');
                          }}
                          className={`w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-blue-50 transition-colors ${
                            c.id === selectedCustomerId ? 'bg-blue-50/70' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-base font-bold text-slate-900 truncate">{c.name}</p>
                            <p className="text-xs text-slate-500 truncate">
                              {[c.vehicleNo, c.phone].filter(Boolean).join(' · ') || '—'}
                            </p>
                          </div>
                          {c.pendingBalance > 0 && (
                            <span className="text-sm font-bold font-num text-red-600 shrink-0">
                              {formatRupees(c.pendingBalance)}
                            </span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. Fuel Type & Quantity */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 sm:space-y-5">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => handleFuelChange('petrol')}
              className={`min-h-[64px] sm:min-h-[68px] p-3 sm:p-4 rounded-2xl border-2 flex items-center justify-center gap-2 sm:gap-3 transition-all ${
                fuelType === 'petrol'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <Fuel
                className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 ${
                  fuelType === 'petrol' ? 'text-emerald-700' : 'text-slate-400'
                }`}
              />
              <div className="text-left min-w-0">
                <p className="text-base sm:text-lg font-extrabold leading-tight truncate">
                  {t.petrol}
                </p>
                <p className="text-xs font-num opacity-80 truncate">
                  {formatRupees(station.petrolRate)}/{t.litresShort}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleFuelChange('diesel')}
              className={`min-h-[64px] sm:min-h-[68px] p-3 sm:p-4 rounded-2xl border-2 flex items-center justify-center gap-2 sm:gap-3 transition-all ${
                fuelType === 'diesel'
                  ? 'border-amber-600 bg-amber-50 text-amber-950'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <Droplets
                className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 ${
                  fuelType === 'diesel' ? 'text-amber-700' : 'text-slate-400'
                }`}
              />
              <div className="text-left min-w-0">
                <p className="text-base sm:text-lg font-extrabold leading-tight truncate">
                  {t.diesel}
                </p>
                <p className="text-xs font-num opacity-80 truncate">
                  {formatRupees(station.dieselRate)}/{t.litresShort}
                </p>
              </div>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-700">{t.quickLitres}</span>
            <div className="inline-flex p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setInputMode('litres')}
                className={`min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-bold transition-colors ${
                  inputMode === 'litres' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {t.enterByLitres}
              </button>
              <button
                type="button"
                onClick={() => setInputMode('amount')}
                className={`min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-bold transition-colors ${
                  inputMode === 'amount' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {t.enterByAmount}
              </button>
            </div>
          </div>

          {inputMode === 'litres' ? (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {QUICK_LITRES.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setLitresStr(String(val))}
                  className={`min-h-[46px] rounded-xl font-num font-bold text-sm border transition-colors ${
                    parseFloat(litresStr) === val
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {val}
                  {t.litresShort}
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountInputStr(String(val))}
                  className={`min-h-[46px] rounded-xl font-num font-bold text-sm border transition-colors ${
                    parseFloat(amountInputStr) === val
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  ₹{val.toLocaleString('en-IN')}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {inputMode === 'litres' ? (
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1.5">
                  {t.litres}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  max="100000"
                  placeholder="0"
                  value={litresStr}
                  onChange={(e) => setLitresStr(e.target.value)}
                  className="w-full min-h-[56px] px-4 rounded-xl border border-slate-300 bg-white text-2xl font-extrabold font-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
                />
              </div>
            ) : (
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1.5">
                  {t.totalAmount} (₹)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="1"
                  min="1"
                  max="10000000"
                  placeholder="0"
                  value={amountInputStr}
                  onChange={(e) => setAmountInputStr(e.target.value)}
                  className="w-full min-h-[56px] px-4 rounded-xl border border-slate-300 bg-white text-2xl font-extrabold font-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                {t.ratePerLitre}
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max="1000"
                value={rateStr}
                onChange={(e) => setRateStr(e.target.value)}
                className="w-full min-h-[56px] px-4 rounded-xl border border-slate-300 bg-white text-xl font-bold font-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
              />
            </div>
          </div>

          {exceedsStock && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Tank stock is {formatLitres(availableFuelStock, t.litresShort)} — remember to add
                tanker delivery in Stock if refilled.
              </span>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-slate-900 text-white flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-300 font-medium">{t.totalAmount}</p>
              <p className="text-2xl sm:text-3xl font-extrabold font-num truncate">
                {formatRupees(computedTotal)}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-slate-300 font-medium">{t.litres}</p>
              <p className="text-lg sm:text-xl font-bold font-num whitespace-nowrap">
                {formatLitres(computedLitres, t.litresShort)}
              </p>
            </div>
          </div>
        </div>

        {/* 3. Payment Mode, Paid Amount & Auto Balance */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <label className="block text-sm font-bold text-slate-800">{t.paymentMode}</label>

          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setPaymentMode('cash')}
              className={`min-h-[52px] sm:min-h-[56px] px-2 sm:px-3 rounded-xl border-2 font-bold text-xs sm:text-base flex items-center justify-center gap-1.5 sm:gap-2 transition-all ${
                paymentMode === 'cash'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Banknote className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="truncate">{t.cash}</span>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMode('upi')}
              className={`min-h-[52px] sm:min-h-[56px] px-2 sm:px-3 rounded-xl border-2 font-bold text-xs sm:text-base flex items-center justify-center gap-1.5 sm:gap-2 transition-all ${
                paymentMode === 'upi'
                  ? 'border-[#0B5ED7] bg-blue-50 text-blue-900'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Smartphone className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="truncate">{t.upi}</span>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMode('credit')}
              className={`min-h-[52px] sm:min-h-[56px] px-2 sm:px-3 rounded-xl border-2 font-bold text-xs sm:text-base flex items-center justify-center gap-1.5 sm:gap-2 transition-all ${
                paymentMode === 'credit'
                  ? 'border-red-600 bg-red-50 text-red-900'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <CreditCard className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="truncate">{t.credit}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-sm font-bold text-slate-700">{t.amountPaid} (₹)</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAmountPaidStr(String(computedTotal))}
                    className="text-xs font-bold text-emerald-700 hover:underline"
                  >
                    {t.fullPaid}
                  </button>
                  <span className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => setAmountPaidStr('0')}
                    className="text-xs font-bold text-red-600 hover:underline"
                  >
                    {t.fullCredit}
                  </button>
                </div>
              </div>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                max={computedTotal || 10000000}
                value={amountPaidStr}
                onChange={(e) => setAmountPaidStr(e.target.value)}
                className="w-full min-h-[56px] px-4 rounded-xl border border-slate-300 bg-white text-2xl font-extrabold font-num text-emerald-700 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
              />
            </div>

            <div className="min-h-[56px] px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-600">{t.balanceDue}</span>
              <span
                className={`text-2xl font-extrabold font-num ${
                  balanceNum > 0 ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {formatRupees(balanceNum)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t.date}
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white font-num font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t.notesOptional}
              </label>
              <input
                type="text"
                maxLength={200}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Lorry KA01 / Slip #12"
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[60px] rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 active:scale-[0.99] text-white font-extrabold text-lg transition-all disabled:opacity-60 shadow-sm"
        >
          {saving ? t.saving : `${t.saveEntry} · ${formatRupees(computedTotal)}`}
        </button>
      </form>
    </div>
  );
}
