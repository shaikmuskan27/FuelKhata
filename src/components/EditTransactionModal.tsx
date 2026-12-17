import React, { useState } from 'react';
import { Banknote, CreditCard, Droplets, Fuel, Smartphone, X } from 'lucide-react';
import { formatRupees, type Translations } from '../i18n';
import type { EditTransactionInput, FuelType, PaymentMode, Transaction } from '../types';

interface Props {
  tx: Transaction;
  t: Translations;
  onClose: () => void;
  onSave: (updates: EditTransactionInput) => Promise<void>;
}

export function EditTransactionModal({ tx, t, onClose, onSave }: Props) {
  const isSale = tx.type === 'sale';

  const [fuelType, setFuelType] = useState<FuelType>(
    tx.fuelType === 'diesel' ? 'diesel' : 'petrol'
  );
  const [litresStr, setLitresStr] = useState(String(tx.litres || ''));
  const [rateStr, setRateStr] = useState(String(tx.rate || ''));
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(tx.paymentMode);
  const [amountPaidStr, setAmountPaidStr] = useState(String(tx.amountPaid));
  const [date, setDate] = useState(tx.date);
  const [notes, setNotes] = useState(tx.notes);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const litresNum = Math.max(0, parseFloat(litresStr) || 0);
  const rateNum = Math.max(0, parseFloat(rateStr) || 0);
  const computedTotal = isSale ? Math.round(litresNum * rateNum * 100) / 100 : 0;
  const paidNum = Math.max(0, parseFloat(amountPaidStr) || 0);
  const clampedPaid = isSale ? Math.min(computedTotal, paidNum) : paidNum;
  const balanceNum = isSale ? Math.max(0, Math.round((computedTotal - clampedPaid) * 100) / 100) : 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (isSale) {
      if (litresNum <= 0 || computedTotal <= 0) {
        setError(t.enterValidLitres);
        return;
      }
    } else if (paidNum <= 0) {
      setError('Enter a valid payment amount.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        isSale
          ? {
              fuelType,
              litres: litresNum,
              rate: rateNum,
              totalAmount: computedTotal,
              amountPaid: clampedPaid,
              paymentMode,
              date,
              notes,
            }
          : {
              amountPaid: paidNum,
              paymentMode: paymentMode === 'upi' ? 'upi' : 'cash',
              date,
              notes,
            }
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">{t.editEntry}</h2>
            <p className="text-xs font-semibold text-slate-500 mt-0.5">
              {tx.customerName} · {t.staffName}: {tx.createdByName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold">
            {error}
          </div>
        )}

        {isSale ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFuelType('petrol')}
                className={`min-h-[52px] rounded-xl border-2 font-bold flex items-center justify-center gap-2 ${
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
                className={`min-h-[52px] rounded-xl border-2 font-bold flex items-center justify-center gap-2 ${
                  fuelType === 'diesel'
                    ? 'border-amber-600 bg-amber-50 text-amber-950'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <Droplets className="w-5 h-5" />
                <span>{t.diesel}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">{t.litres}</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  max="100000"
                  required
                  value={litresStr}
                  onChange={(e) => setLitresStr(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 font-num font-bold text-lg text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t.ratePerLitre}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  max="1000"
                  required
                  value={rateStr}
                  onChange={(e) => setRateStr(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 font-num font-bold text-lg text-slate-900"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-600">{t.totalAmount}</span>
              <span className="text-xl font-extrabold font-num text-slate-900">
                {formatRupees(computedTotal)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { key: 'cash', label: t.cash, icon: Banknote },
                  { key: 'upi', label: t.upi, icon: Smartphone },
                  { key: 'credit', label: t.credit, icon: CreditCard },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = paymentMode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => {
                      setPaymentMode(m.key);
                      if (m.key === 'credit') setAmountPaidStr('0');
                      else if (parseFloat(amountPaidStr) === 0 && computedTotal > 0) {
                        setAmountPaidStr(String(computedTotal));
                      }
                    }}
                    className={`min-h-[48px] rounded-xl border-2 text-sm font-bold flex items-center justify-center gap-1.5 ${
                      active
                        ? 'border-[#0B5ED7] bg-blue-50 text-blue-900'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                  <label className="text-xs font-bold text-slate-600">{t.amountPaid}</label>
                  <button
                    type="button"
                    onClick={() => setAmountPaidStr(String(computedTotal))}
                    className="text-xs font-bold text-[#0B5ED7] hover:underline"
                  >
                    {t.fullPaid}
                  </button>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  max={computedTotal || 10000000}
                  required
                  value={amountPaidStr}
                  onChange={(e) => setAmountPaidStr(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 font-num font-bold text-lg text-emerald-700"
                />
              </div>
              <div className="flex flex-col justify-end">
                <span className="text-xs font-bold text-slate-500 mb-1">{t.balanceDue}</span>
                <div className="min-h-[48px] px-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center font-num font-extrabold text-lg text-red-600">
                  {formatRupees(balanceNum)}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.paymentAmountLabel}
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max="10000000"
                required
                value={amountPaidStr}
                onChange={(e) => setAmountPaidStr(e.target.value)}
                className="w-full min-h-[52px] px-4 rounded-xl border border-slate-300 font-num font-extrabold text-2xl text-emerald-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMode('cash')}
                className={`min-h-[48px] rounded-xl border-2 font-bold flex items-center justify-center gap-2 ${
                  paymentMode === 'cash'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <Banknote className="w-4 h-4" />
                <span>{t.cash}</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode('upi')}
                className={`min-h-[48px] rounded-xl border-2 font-bold flex items-center justify-center gap-2 ${
                  paymentMode === 'upi'
                    ? 'border-[#0B5ED7] bg-blue-50 text-blue-900'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>{t.upi}</span>
              </button>
            </div>
          </>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">{t.date}</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 font-num font-semibold text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">{t.notesOptional}</label>
            <input
              type="text"
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 min-h-[52px] rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-extrabold text-base disabled:opacity-60"
          >
            {saving ? t.saving : t.saveChanges}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[52px] px-5 rounded-2xl border border-slate-300 text-slate-700 font-bold text-sm"
          >
            {t.cancel}
          </button>
        </div>
      </form>
    </div>
  );
}
