import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Edit3,
  Phone,
  PlusCircle,
  Search,
  Smartphone,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { formatLitres, formatRupees, getTodayISO, type Translations } from '../i18n';
import type { BunkActions, Customer, Station, Transaction, UserRole } from '../types';
import { EditTransactionModal } from './EditTransactionModal';

interface Props {
  station: Station;
  role: UserRole;
  customers: Customer[];
  transactions: Transaction[];
  selectedCustomerId: string | null;
  actions: BunkActions;
  t: Translations;
  onSelectCustomer: (customerId: string | null) => void;
  onNewEntryForCustomer: (customerId: string) => void;
}

export function CustomersView({
  station,
  role,
  customers,
  transactions,
  selectedCustomerId,
  actions,
  t,
  onSelectCustomer,
  onNewEntryForCustomer,
}: Props) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'settled'>('all');
  const [search, setSearch] = useState('');

  // Add customer inline modal
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newVehicle, setNewVehicle] = useState('');
  const [adding, setAdding] = useState(false);

  // Edit customer inline modal
  const [editingCustomer, setEditingCustomer] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editVehicle, setEditVehicle] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteCust, setConfirmDeleteCust] = useState(false);
  const [deletingCust, setDeletingCust] = useState(false);

  // Receive Payment modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [payAmountStr, setPayAmountStr] = useState('');
  const [payMode, setPayMode] = useState<'cash' | 'upi'>('cash');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payNotes, setPayNotes] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentToast, setPaymentToast] = useState('');
  const [copiedReminder, setCopiedReminder] = useState(false);

  // Owner-only Edit & Void transaction states
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);
  const [voidingId, setVoidingId] = useState<string | null>(null);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  // Note: `transactions` is already strictly filtered to logged-in staff's own rows at the query/rule layer.
  const customerTx = useMemo(() => {
    if (!selectedCustomer) return [];
    return transactions.filter((tx) => tx.customerId === selectedCustomer.id);
  }, [transactions, selectedCustomer]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...customers]
      .filter((c) => {
        if (filter === 'pending' && c.pendingBalance <= 0) return false;
        if (filter === 'settled' && c.pendingBalance > 0) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.vehicleNo.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.pendingBalance - a.pendingBalance || a.name.localeCompare(b.name));
  }, [customers, filter, search]);

  const totalPendingAll = useMemo(
    () => customers.reduce((sum, c) => sum + (c.pendingBalance > 0 ? c.pendingBalance : 0), 0),
    [customers]
  );

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    try {
      const created = await actions.addCustomer({
        name: newName,
        phone: newPhone,
        vehicleNo: newVehicle,
      });
      setNewName('');
      setNewPhone('');
      setNewVehicle('');
      setShowAddForm(false);
      onSelectCustomer(created.id);
    } finally {
      setAdding(false);
    }
  }

  function startEditCustomer(c: Customer) {
    setEditName(c.name);
    setEditPhone(c.phone);
    setEditVehicle(c.vehicleNo);
    setConfirmDeleteCust(false);
    setEditingCustomer(true);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCustomer || !editName.trim()) return;
    setSavingEdit(true);
    try {
      await actions.updateCustomer({
        customerId: selectedCustomer.id,
        name: editName,
        phone: editPhone,
        vehicleNo: editVehicle,
      });
      setEditingCustomer(false);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteCustomer() {
    if (!selectedCustomer || selectedCustomer.pendingBalance !== 0 || role !== 'owner') return;
    setDeletingCust(true);
    try {
      await actions.deleteCustomer(selectedCustomer.id);
      setEditingCustomer(false);
      setConfirmDeleteCust(false);
      onSelectCustomer(null);
    } finally {
      setDeletingCust(false);
    }
  }

  function openReceivePayment(c: Customer) {
    setPayAmountStr(c.pendingBalance > 0 ? String(Math.round(c.pendingBalance * 100) / 100) : '');
    setPayMode('cash');
    setPayDate(getTodayISO());
    setPayNotes('');
    setShowPaymentModal(true);
  }

  async function handleConfirmPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCustomer) return;
    const amt = parseFloat(payAmountStr);
    if (!amt || amt <= 0) return;

    setSavingPayment(true);
    try {
      await actions.recordPayment({
        customer: selectedCustomer,
        amountPaid: amt,
        paymentMode: payMode,
        date: payDate,
        notes: payNotes,
      });
      setShowPaymentModal(false);
      setPaymentToast(t.paymentSavedMsg);
      setTimeout(() => setPaymentToast(''), 4000);
    } finally {
      setSavingPayment(false);
    }
  }

  async function handleCopyReminder(c: Customer) {
    const lines = [
      `${station.name} — Credit Balance Reminder`,
      `Customer: ${c.name}${c.vehicleNo ? ` (${c.vehicleNo})` : ''}`,
      ...(role === 'owner'
        ? [
            `Total Billed: ${formatRupees(c.totalBilled)}`,
            `Total Paid: ${formatRupees(c.totalPaid)}`,
          ]
        : []),
      `Pending Balance: ${formatRupees(c.pendingBalance)}`,
      `Date: ${getTodayISO()}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedReminder(true);
      setTimeout(() => setCopiedReminder(false), 2000);
    } catch {
      setCopiedReminder(false);
    }
  }

  async function handleVoidTx(tx: Transaction) {
    if (role !== 'owner') return;
    setVoidingId(tx.id);
    try {
      await actions.voidTransaction(tx);
      setConfirmVoidId(null);
    } finally {
      setVoidingId(null);
    }
  }

  // ==================== CUSTOMER LEDGER DETAIL VIEW ====================
  if (selectedCustomer) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              onSelectCustomer(null);
              setEditingCustomer(false);
              setShowPaymentModal(false);
            }}
            className="min-h-[44px] px-3 py-2 -ml-2 rounded-xl hover:bg-slate-200/70 text-slate-800 font-bold text-sm flex items-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>{t.backToCustomers}</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {selectedCustomer.phone && (
              <a
                href={`tel:${selectedCustomer.phone}`}
                className="min-h-[42px] px-3 sm:px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold flex items-center gap-1.5"
              >
                <Phone className="w-4 h-4 text-emerald-700" />
                <span>Call</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => void handleCopyReminder(selectedCustomer)}
              className="min-h-[42px] px-3 sm:px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold flex items-center gap-1.5"
            >
              {copiedReminder ? (
                <Check className="w-4 h-4 text-emerald-700" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copiedReminder ? t.copied : 'Reminder'}</span>
            </button>
            <button
              type="button"
              onClick={() => startEditCustomer(selectedCustomer)}
              className="min-h-[42px] px-3 sm:px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold flex items-center gap-1.5"
            >
              <Edit3 className="w-4 h-4" />
              <span className="hidden sm:inline">{t.editCustomer}</span>
            </button>
          </div>
        </div>

        {paymentToast && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{paymentToast}</span>
          </div>
        )}

        {/* Edit Customer Inline Form */}
        {editingCustomer && (
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">{t.editCustomer}</h2>
              <button
                type="button"
                onClick={() => setEditingCustomer(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              required
              maxLength={100}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder={t.customerName}
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 font-semibold"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="tel"
                maxLength={20}
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder={t.phoneOptional}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300"
              />
              <input
                type="text"
                maxLength={30}
                value={editVehicle}
                onChange={(e) => setEditVehicle(e.target.value.toUpperCase())}
                placeholder={t.vehicleOptional}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 uppercase"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="min-h-[46px] px-5 rounded-xl bg-slate-900 text-white font-bold text-sm"
                >
                  {savingEdit ? t.saving : t.saveCustomer}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCustomer(false)}
                  className="min-h-[46px] px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm"
                >
                  {t.cancel}
                </button>
              </div>

              {role === 'owner' && selectedCustomer.pendingBalance === 0 && (
                <div>
                  {confirmDeleteCust ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deletingCust}
                        onClick={() => void handleDeleteCustomer()}
                        className="min-h-[40px] px-3 rounded-xl bg-red-600 text-white text-xs font-bold"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCust(false)}
                        className="min-h-[40px] px-3 rounded-xl border border-slate-300 text-xs font-semibold"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteCust(true)}
                      className="min-h-[40px] px-3 rounded-xl text-red-600 hover:bg-red-50 text-xs font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete Customer</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </form>
        )}

        {/* Prominent Common Pending Balance Header Card */}
        <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 break-words">
                {selectedCustomer.name}
              </h1>
              <p className="text-sm text-slate-500 mt-1 break-words">
                {[selectedCustomer.phone, selectedCustomer.vehicleNo].filter(Boolean).join(' · ') ||
                  '—'}
              </p>
            </div>

            <div className="sm:text-right shrink-0">
              <p className="text-xs font-bold text-slate-500">{t.totalPending}</p>
              <p
                className={`text-3xl sm:text-4xl font-extrabold font-num mt-0.5 ${
                  selectedCustomer.pendingBalance > 0 ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {formatRupees(selectedCustomer.pendingBalance)}
              </p>
            </div>
          </div>

          {role === 'owner' && (
            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-100">
              <div>
                <p className="text-xs font-semibold text-slate-500">{t.totalBilled}</p>
                <p className="text-lg font-bold font-num text-slate-900 mt-0.5">
                  {formatRupees(selectedCustomer.totalBilled)}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{t.totalPaid}</p>
                <p className="text-lg font-bold font-num text-emerald-700 mt-0.5">
                  {formatRupees(selectedCustomer.totalPaid)}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => openReceivePayment(selectedCustomer)}
              className="min-h-[56px] px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-extrabold text-base flex items-center justify-center gap-2 transition-all"
            >
              <Wallet className="w-5 h-5" />
              <span>{t.receivePayment}</span>
            </button>

            <button
              type="button"
              onClick={() => onNewEntryForCustomer(selectedCustomer.id)}
              className="min-h-[56px] px-5 rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 active:scale-[0.99] text-white font-extrabold text-base flex items-center justify-center gap-2 transition-all"
            >
              <PlusCircle className="w-5 h-5" />
              <span>{t.newFuelEntry}</span>
            </button>
          </div>
        </div>

        {/* Receive Payment Modal / Bottom Sheet */}
        {showPaymentModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
            <form
              onSubmit={handleConfirmPayment}
              className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-5 shadow-xl"
            >
              <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto sm:hidden" />
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-slate-900">{t.receivePaymentTitle}</h2>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-600">{t.totalPending}</span>
                <span className="text-xl font-extrabold font-num text-red-600">
                  {formatRupees(selectedCustomer.pendingBalance)}
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                  <label className="text-sm font-bold text-slate-700">
                    {t.paymentAmountLabel}
                  </label>
                  {selectedCustomer.pendingBalance > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPayAmountStr(
                          String(Math.round(selectedCustomer.pendingBalance * 100) / 100)
                        )
                      }
                      className="text-xs font-bold text-[#0B5ED7] hover:underline text-right"
                    >
                      {t.payFullPending} ({formatRupees(selectedCustomer.pendingBalance)})
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="1"
                  max="10000000"
                  required
                  autoFocus
                  value={payAmountStr}
                  onChange={(e) => setPayAmountStr(e.target.value)}
                  className="w-full min-h-[56px] px-4 rounded-xl border border-slate-300 text-2xl font-extrabold font-num text-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPayMode('cash')}
                  className={`min-h-[52px] rounded-xl border-2 font-bold flex items-center justify-center gap-2 ${
                    payMode === 'cash'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <Banknote className="w-5 h-5" />
                  <span>{t.cash}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayMode('upi')}
                  className={`min-h-[52px] rounded-xl border-2 font-bold flex items-center justify-center gap-2 ${
                    payMode === 'upi'
                      ? 'border-[#0B5ED7] bg-blue-50 text-blue-900'
                      : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <Smartphone className="w-5 h-5" />
                  <span>{t.upi}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t.date}
                  </label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 font-num font-semibold text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {t.notesOptional}
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Receipt / UTR"
                    className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingPayment || !payAmountStr}
                className="w-full min-h-[56px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base disabled:opacity-60"
              >
                {savingPayment ? t.saving : t.confirmPaymentBtn}
              </button>
            </form>
          </div>
        )}

        {/* Transaction History (Owner: all staff with Staff Name + Edit/Delete; Staff: strictly their own rows) */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900">{t.transactionHistory}</h2>
              {role === 'staff' && (
                <p className="text-xs text-slate-500 mt-0.5">{t.onlyYourEntriesNote}</p>
              )}
            </div>
            <span className="text-xs font-semibold text-slate-500 shrink-0 whitespace-nowrap">
              {customerTx.length} {t.entriesCount}
            </span>
          </div>

          {customerTx.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">{t.noTransactionsYet}</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {customerTx.map((tx) => (
                <div key={tx.id} className="px-4 sm:px-5 py-4 space-y-1.5">
                  {/* Top Row: Clean Title + Primary Amount Only (never overflows or crushes on mobile) */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-bold text-slate-900 leading-snug">
                        {tx.type === 'sale' ? (
                          <>
                            <span>{tx.fuelType === 'petrol' ? t.petrol : t.diesel}</span>
                            <span className="text-slate-400 mx-1.5">·</span>
                            <span className="font-num">
                              {formatLitres(tx.litres, t.litresShort)}
                            </span>
                          </>
                        ) : (
                          t.paymentReceivedLabel
                        )}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      {tx.type === 'sale' ? (
                        <p className="text-base sm:text-lg font-extrabold font-num text-slate-900 whitespace-nowrap">
                          {formatRupees(tx.totalAmount)}
                        </p>
                      ) : (
                        <p className="text-base sm:text-lg font-extrabold font-num text-emerald-700 whitespace-nowrap">
                          +{formatRupees(tx.amountPaid)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Secondary Row for Sales: Rate, Paid, Pending (wraps neatly across full width) */}
                  {tx.type === 'sale' && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-num">
                      <span className="text-slate-500">
                        @ {formatRupees(tx.rate)}/{t.litresShort}
                      </span>
                      <span className="text-emerald-700 font-semibold">
                        {t.amountPaid}: {formatRupees(tx.amountPaid)}
                      </span>
                      {tx.balance > 0 && (
                        <span className="text-red-600 font-bold">
                          {t.balanceDue}: {formatRupees(tx.balance)}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Metadata Row: Date, Mode, Staff Name, Notes */}
                  <p className="text-xs text-slate-500 leading-relaxed break-words">
                    <span className="font-num">{tx.date}</span> · {tx.paymentMode.toUpperCase()} ·{' '}
                    {t.staffName}:{' '}
                    <span className="font-semibold text-slate-700">{tx.createdByName}</span>
                    {tx.notes ? ` · ${tx.notes}` : ''}
                  </p>

                  {role === 'owner' && (
                    <div className="flex flex-wrap justify-end items-center gap-2 pt-1">
                      {confirmVoidId === tx.id ? (
                        <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
                          <span className="text-red-700 font-semibold">{t.confirmDeleteEntry}</span>
                          <button
                            type="button"
                            disabled={voidingId === tx.id}
                            onClick={() => void handleVoidTx(tx)}
                            className="min-h-[32px] px-3 rounded-lg bg-red-600 text-white font-bold"
                          >
                            {t.deleteEntry}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmVoidId(null)}
                            className="min-h-[32px] px-2.5 rounded-lg border border-slate-300 text-slate-700 font-semibold"
                          >
                            {t.cancel}
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingTx(tx)}
                            className="text-xs font-semibold text-slate-500 hover:text-[#0B5ED7] flex items-center gap-1 py-1 px-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{t.editEntry}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmVoidId(tx.id)}
                            className="text-xs font-semibold text-slate-400 hover:text-red-600 flex items-center gap-1 py-1 px-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{t.deleteEntry}</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Owner-Only Edit Entry Modal */}
        {role === 'owner' && editingTx && (
          <EditTransactionModal
            tx={editingTx}
            t={t}
            onClose={() => setEditingTx(null)}
            onSave={(updates) => actions.editTransaction(editingTx, updates)}
          />
        )}
      </div>
    );
  }

  // ==================== CUSTOMERS LIST VIEW ====================
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.navCustomers}</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {customers.length} {t.customersCount}
            {role === 'owner' && (
              <>
                {' · '}
                {t.totalPendingAll}:{' '}
                <span className="font-num font-bold text-red-600">
                  {formatRupees(totalPendingAll)}
                </span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="min-h-[48px] px-5 rounded-2xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-5 h-5" />
          <span>{t.addNewCustomer}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddCustomer}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">{t.addNewCustomer}</h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <input
            type="text"
            required
            autoFocus
            maxLength={100}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t.customerName}
            className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="tel"
              maxLength={20}
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder={t.phoneOptional}
              className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
            />
            <input
              type="text"
              maxLength={30}
              value={newVehicle}
              onChange={(e) => setNewVehicle(e.target.value.toUpperCase())}
              placeholder={t.vehicleOptional}
              className="w-full min-h-[50px] px-4 rounded-xl border border-slate-300 uppercase focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={adding || !newName.trim()}
              className="flex-1 min-h-[50px] rounded-xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-base disabled:opacity-50"
            >
              {adding ? t.saving : t.saveCustomer}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[50px] px-5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm"
            >
              {t.cancel}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchCustomerPlaceholder}
            className="w-full min-h-[50px] pl-11 pr-10 rounded-2xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 p-1 bg-slate-200/70 rounded-2xl shrink-0">
          {(['all', 'pending', 'settled'] as const).map((key) => {
            const label =
              key === 'all' ? t.allCustomers : key === 'pending' ? t.pendingDue : t.settled;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[42px] px-2 sm:px-4 rounded-xl text-xs sm:text-sm font-bold transition-colors truncate ${
                  filter === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {filteredCustomers.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-base font-medium text-slate-500">{t.noTransactionsYet}</p>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="min-h-[48px] px-5 rounded-xl bg-[#0B5ED7] text-white font-bold text-sm"
            >
              {t.addNewCustomer}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredCustomers.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCustomer(c.id)}
                className="w-full min-h-[70px] px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50 active:bg-slate-100 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-base sm:text-lg font-bold text-slate-900 truncate">
                    {c.name}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-500 truncate mt-0.5">
                    {[c.vehicleNo, c.phone].filter(Boolean).join(' · ') || '—'}
                  </p>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <div className="text-right">
                    {c.pendingBalance > 0 ? (
                      <>
                        <p className="text-base sm:text-lg font-extrabold font-num text-red-600 whitespace-nowrap">
                          {formatRupees(c.pendingBalance)}
                        </p>
                        <p className="text-xs font-semibold text-red-500">{t.pendingLabel}</p>
                      </>
                    ) : (
                      <p className="text-sm font-bold text-emerald-700">{t.clearedLabel}</p>
                    )}
                  </div>
                  <ChevronRight className="w-5 h-5 text-slate-400" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
