import React, { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  History,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { ComputedBankMetrics, OxygenAllocationMode } from '../types';
import { usePortfolio } from '../context/PortfolioContext';
import { formatINR, formatPercent, maskAccountNumber } from '../lib/finance';
import { ConfirmModal } from '../components/ConfirmModal';

export const BankAccountsPage: React.FC = () => {
  const {
    summary,
    transactions,
    settings,
    addBankAccount,
    updateBankAccount,
    deleteBankAccount,
    recordBankDepositOrWithdrawal,
    recordBankTransfer,
  } = usePortfolio();

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bankName, setBankName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [accountIdentifier, setAccountIdentifier] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [currentBalance, setCurrentBalance] = useState('0');
  const [oxygenMode, setOxygenMode] = useState<OxygenAllocationMode>('percent');
  const [oxygenPct, setOxygenPct] = useState('20');
  const [oxygenFixedAmt, setOxygenFixedAmt] = useState('0');

  // Deposit / Withdrawal Modal
  const [cashBank, setCashBank] = useState<ComputedBankMetrics | null>(null);
  const [cashType, setCashType] = useState<'BANK_DEPOSIT' | 'BANK_WITHDRAWAL'>('BANK_DEPOSIT');
  const [cashAmount, setCashAmount] = useState('');
  const [cashDate, setCashDate] = useState(new Date().toISOString().slice(0, 10));
  const [cashDesc, setCashDesc] = useState('');

  // Transfer Modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [sourceId, setSourceId] = useState('');
  const [destId, setDestId] = useState('');
  const [transferAmt, setTransferAmt] = useState('');
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10));
  const [transferDesc, setTransferDesc] = useState('');
  const [transferErr, setTransferErr] = useState<string | null>(null);

  // Account History Drawer
  const [historyBank, setHistoryBank] = useState<ComputedBankMetrics | null>(null);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<ComputedBankMetrics | null>(null);

  const openAddBank = () => {
    setEditingId(null);
    setBankName('');
    setDisplayName('');
    setAccountIdentifier('');
    setOpeningBalance('0');
    setCurrentBalance('0');
    setOxygenMode('percent');
    setOxygenPct('20');
    setOxygenFixedAmt('0');
    setFormOpen(true);
  };

  const openEditBank = (b: ComputedBankMetrics) => {
    setEditingId(b.id);
    setBankName(b.bankName);
    setDisplayName(b.displayName);
    setAccountIdentifier(b.accountIdentifier);
    setOpeningBalance(String(b.openingBalance));
    setCurrentBalance(String(b.currentBalance));
    setOxygenMode(b.oxygenMode === 'amount' ? 'amount' : 'percent');
    setOxygenPct(String(b.oxygenReservePercentage));
    setOxygenFixedAmt(String(b.oxygenReserveAmount));
    setFormOpen(true);
  };

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    const openVal = Number(openingBalance) || 0;
    const currVal = editingId ? Number(currentBalance) || 0 : Number(currentBalance || openingBalance) || 0;
    const oxVal = Math.min(100, Math.max(0, Number(oxygenPct) || 0));
    const oxFixed = Math.max(0, Number(oxygenFixedAmt) || 0);

    if (editingId) {
      await updateBankAccount(editingId, {
        bankName,
        displayName,
        accountIdentifier,
        openingBalance: openVal,
        currentBalance: currVal,
        oxygenMode,
        oxygenReservePercentage: oxVal,
        oxygenFixedAmount: oxygenMode === 'amount' ? oxFixed : undefined,
      });
    } else {
      await addBankAccount({
        bankName,
        displayName,
        accountIdentifier,
        openingBalance: openVal,
        currentBalance: currVal,
        oxygenMode,
        oxygenReservePercentage: oxVal,
        oxygenFixedAmount: oxygenMode === 'amount' ? oxFixed : undefined,
      });
    }
    setFormOpen(false);
  };

  const handleCashSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashBank) return;
    const amt = Number(cashAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    await recordBankDepositOrWithdrawal({
      bankAccountId: cashBank.id,
      type: cashType,
      amount: amt,
      date: cashDate,
      description: cashDesc,
    });
    setCashBank(null);
    setCashAmount('');
    setCashDesc('');
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTransferErr(null);
    if (!sourceId || !destId || sourceId === destId) {
      setTransferErr('Please choose two different bank accounts.');
      return;
    }
    const amt = Number(transferAmt);
    if (!Number.isFinite(amt) || amt <= 0) {
      setTransferErr('Enter an amount greater than zero.');
      return;
    }
    try {
      await recordBankTransfer({
        sourceAccountId: sourceId,
        destAccountId: destId,
        amount: amt,
        date: transferDate,
        description: transferDesc || 'Inter-Bank Transfer',
      });
      setTransferOpen(false);
      setTransferAmt('');
      setTransferDesc('');
    } catch (err) {
      setTransferErr(err instanceof Error ? err.message : 'Transfer failed.');
    }
  };

  const chartData = summary.banks.map((b) => ({
    name: b.displayName.length > 14 ? `${b.displayName.slice(0, 13)}…` : b.displayName,
    'Oxygen Reserve': b.oxygenReserveAmount,
    'Available Cash': b.availableBalance,
  }));

  const bankHistoryTxs = historyBank
    ? transactions.filter(
        (t) =>
          t.bankAccountId === historyBank.id || t.destinationBankAccountId === historyBank.id
      )
    : [];

  return (
    <div className="space-y-5">
      {/* Combined Bank Summary Banner */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="oxygen-hero-card rounded-2xl p-4 text-white">
          <p className="text-xs font-medium text-blue-100">Combined Bank Balance</p>
          <p className="mt-1 text-2xl font-extrabold text-yellow-300">
            {formatINR(summary.totalBankBalance, settings.showPaise)}
          </p>
        </div>
        <div className="card-surface border-l-4 border-l-cyan-600 p-4">
          <p className="text-xs font-semibold text-cyan-800">
            Total Oxygen Reserve ({formatPercent(summary.effectiveOxygenPercentage)})
          </p>
          <p className="mt-1 text-2xl font-extrabold text-cyan-900">
            {formatINR(summary.totalOxygenReserve, settings.showPaise)}
          </p>
        </div>
        <div className="card-surface border-l-4 border-l-emerald-500 p-4">
          <p className="text-xs font-semibold text-emerald-800">Total Available Cash</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-900">
            {formatINR(summary.availableInvestableBalance, settings.showPaise)}
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-900">
          Your Bank Accounts ({summary.banks.length})
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={summary.banks.length < 2}
            onClick={() => {
              setSourceId(summary.banks[0]?.id ?? '');
              setDestId(summary.banks[1]?.id ?? '');
              setTransferErr(null);
              setTransferOpen(true);
            }}
            className="btn-blue"
          >
            <ArrowLeftRight className="h-4 w-4" />
            Transfer Between Banks
          </button>
          <button type="button" onClick={openAddBank} className="btn-orange">
            <Plus className="h-4 w-4" />
            Add Bank Account
          </button>
        </div>
      </div>

      {/* Bank Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {summary.banks.map((bank) => (
          <div key={bank.id} className="card-surface flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                    {bank.bankName}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-slate-900">{bank.displayName}</h3>
                  <p className="text-xs text-slate-500">
                    A/C: {maskAccountNumber(bank.accountIdentifier, settings.maskAccountNumbers)} •
                    Opening: {formatINR(bank.openingBalance, false)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditBank(bank)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                    title="Edit bank account"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(bank)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    title="Delete bank account"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-slate-50 p-3.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-slate-500">Current Balance</span>
                  <span className="text-xl font-extrabold text-blue-800">
                    {formatINR(bank.currentBalance, settings.showPaise)}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-cyan-50 p-2.5 text-cyan-900">
                    <span className="block text-[10px] font-semibold uppercase text-cyan-700">
                      Oxygen ({bank.oxygenReservePercentage}%)
                    </span>
                    <span className="text-sm font-bold">
                      {formatINR(bank.oxygenReserveAmount, settings.showPaise)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-900">
                    <span className="block text-[10px] font-semibold uppercase text-emerald-700">
                      Available Balance
                    </span>
                    <span className="text-sm font-bold">
                      {formatINR(bank.availableBalance, settings.showPaise)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setCashBank(bank);
                  setCashType('BANK_DEPOSIT');
                  setCashAmount('');
                  setCashDesc('');
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <ArrowDownLeft className="h-3.5 w-3.5" /> Deposit
              </button>
              <button
                type="button"
                onClick={() => {
                  setCashBank(bank);
                  setCashType('BANK_WITHDRAWAL');
                  setCashAmount('');
                  setCashDesc('');
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-orange-500 px-2.5 py-2 text-xs font-semibold text-white hover:bg-orange-600"
              >
                <ArrowUpRight className="h-3.5 w-3.5" /> Withdraw
              </button>
              <button
                type="button"
                onClick={() => setHistoryBank(bank)}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <History className="h-3.5 w-3.5" /> History
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Bank Comparison Chart */}
      {summary.banks.length > 0 && (
        <div className="card-surface p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            Bank Account Comparison (Oxygen Reserve vs Available Cash)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: number) => formatINR(Number(val), settings.showPaise)} />
                <Legend />
                <Bar dataKey="Oxygen Reserve" stackId="a" fill="#0891B2" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Available Cash" stackId="a" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Add / Edit Bank Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Bank Account' : 'Add Bank Account'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveBank} className="mt-4 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. State Bank of India"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Account Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. SBI Salary Account"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Account Identifier / Nickname (Masked automatically in views)
                </label>
                <input
                  type="text"
                  value={accountIdentifier}
                  onChange={(e) => setAccountIdentifier(e.target.value)}
                  placeholder="Last 4 digits or nickname"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Opening Balance (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={openingBalance}
                    onChange={(e) => {
                      setOpeningBalance(e.target.value);
                      if (!editingId) setCurrentBalance(e.target.value);
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Current Balance (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={currentBalance}
                    onChange={(e) => setCurrentBalance(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Oxygen ({oxygenMode === 'amount' ? '₹' : '%'})
                    </label>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[10px] font-bold">
                      <button
                        type="button"
                        onClick={() => setOxygenMode('percent')}
                        className={`rounded px-1.5 py-0.5 ${
                          oxygenMode === 'percent' ? 'bg-cyan-600 text-white' : 'text-slate-600'
                        }`}
                      >
                        %
                      </button>
                      <button
                        type="button"
                        onClick={() => setOxygenMode('amount')}
                        className={`rounded px-1.5 py-0.5 ${
                          oxygenMode === 'amount' ? 'bg-cyan-600 text-white' : 'text-slate-600'
                        }`}
                      >
                        ₹
                      </button>
                    </div>
                  </div>
                  {oxygenMode === 'percent' ? (
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      required
                      value={oxygenPct}
                      onChange={(e) => setOxygenPct(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  ) : (
                    <input
                      type="number"
                      step="100"
                      min="0"
                      required
                      value={oxygenFixedAmt}
                      onChange={(e) => setOxygenFixedAmt(e.target.value)}
                      placeholder="e.g. 50000"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                    />
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-orange">
                  {editingId ? 'Save Bank Account' : 'Add Bank Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deposit / Withdrawal Modal */}
      {cashBank && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {cashType === 'BANK_DEPOSIT' ? 'Deposit to' : 'Withdraw from'}{' '}
                {cashBank.displayName}
              </h3>
              <button
                type="button"
                onClick={() => setCashBank(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCashSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={cashAmount}
                  onChange={(e) => setCashAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Date</label>
                <input
                  type="date"
                  required
                  value={cashDate}
                  onChange={(e) => setCashDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <input
                  type="text"
                  value={cashDesc}
                  onChange={(e) => setCashDesc(e.target.value)}
                  placeholder="Salary, Bill payment, Dividend, etc."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCashBank(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-orange">
                  Confirm {cashType === 'BANK_DEPOSIT' ? 'Deposit' : 'Withdrawal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inter-Bank Transfer Modal */}
      {transferOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Transfer Between Bank Accounts</h3>
              <button
                type="button"
                onClick={() => setTransferOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Atomic transfer — deducts from source and credits destination in one operation with
              zero duplicate balance entries.
            </p>
            <form onSubmit={handleTransferSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  From Account
                </label>
                <select
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {summary.banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.displayName} ({formatINR(b.currentBalance, false)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  To Account
                </label>
                <select
                  value={destId}
                  onChange={(e) => setDestId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {summary.banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.displayName} ({formatINR(b.currentBalance, false)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={transferAmt}
                    onChange={(e) => setTransferAmt(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Date</label>
                  <input
                    type="date"
                    required
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Note</label>
                <input
                  type="text"
                  value={transferDesc}
                  onChange={(e) => setTransferDesc(e.target.value)}
                  placeholder="SIP Funding / Self Transfer"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              {transferErr && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                  {transferErr}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-orange">
                  Execute Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Individual Bank History Modal */}
      {historyBank && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[80vh] w-full max-w-lg flex-col rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {historyBank.displayName} — History
                </h3>
                <p className="text-xs text-slate-500">
                  Current Balance: {formatINR(historyBank.currentBalance, settings.showPaise)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryBank(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-3 flex-1 divide-y divide-slate-100 overflow-y-auto">
              {bankHistoryTxs.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No transactions linked to this account yet.
                </p>
              ) : (
                bankHistoryTxs.map((tx) => {
                  const isIncoming =
                    tx.transactionType === 'BANK_DEPOSIT' ||
                    tx.transactionType === 'ASSET_SELL' ||
                    (tx.transactionType === 'BANK_TRANSFER' &&
                      tx.destinationBankAccountId === historyBank.id);
                  return (
                    <div key={tx.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{tx.description}</p>
                        <p className="text-xs text-slate-500">
                          {tx.transactionDate} • {tx.transactionType.replace('_', ' ')}
                        </p>
                      </div>
                      <span
                        className={`font-bold ${
                          isIncoming ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {isIncoming ? '+' : '-'}
                        {formatINR(tx.amount, settings.showPaise)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.displayName ?? 'Bank Account'}?`}
        message="This removes the bank account and its Oxygen reserve configuration from your active accounts. Historical snapshots remain intact."
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteBankAccount(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
