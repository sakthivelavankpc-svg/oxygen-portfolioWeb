import React, { useMemo, useState } from 'react';
import { Plus, Download, Trash2, Search, X } from 'lucide-react';
import { TransactionRecord, TransactionType } from '../types';
import { usePortfolio } from '../context/PortfolioContext';
import { formatINR } from '../lib/finance';
import { exportTransactionsCsv } from '../lib/csvExport';
import { ConfirmModal } from '../components/ConfirmModal';

const TYPE_LABELS: Record<TransactionType, string> = {
  BANK_DEPOSIT: 'Bank Deposit',
  BANK_WITHDRAWAL: 'Bank Withdrawal',
  BANK_TRANSFER: 'Bank Transfer',
  ASSET_BUY: 'Investment Buy',
  ASSET_SELL: 'Investment Sell',
  ASSET_VALUATION: 'Market Valuation',
};

export const TransactionsPage: React.FC = () => {
  const {
    transactions,
    banks,
    assets,
    settings,
    recordBankDepositOrWithdrawal,
    recordBankTransfer,
    recordAssetTransaction,
    deleteTransaction,
  } = usePortfolio();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [txType, setTxType] = useState<TransactionType>('BANK_DEPOSIT');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [bankId, setBankId] = useState('');
  const [destBankId, setDestBankId] = useState('');
  const [assetId, setAssetId] = useState('');
  const [description, setDescription] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<TransactionRecord | null>(null);

  const bankMap = useMemo(() => new Map(banks.map((b) => [b.id, b.displayName])), [banks]);
  const assetMap = useMemo(() => new Map(assets.map((a) => [a.id, a.name])), [assets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (typeFilter !== 'ALL' && t.transactionType !== typeFilter) return false;
      if (!q) return true;
      const bankName = t.bankAccountId ? (bankMap.get(t.bankAccountId) ?? '').toLowerCase() : '';
      const assetName = t.assetCategoryId ? (assetMap.get(t.assetCategoryId) ?? '').toLowerCase() : '';
      return (
        t.description.toLowerCase().includes(q) ||
        bankName.includes(q) ||
        assetName.includes(q) ||
        t.transactionDate.includes(q)
      );
    });
  }, [transactions, typeFilter, search, bankMap, assetMap]);

  const openModal = () => {
    setFormErr(null);
    setTxType('BANK_DEPOSIT');
    setAmount('');
    setDate(new Date().toISOString().slice(0, 10));
    setBankId(banks[0]?.id ?? '');
    setDestBankId(banks[1]?.id ?? '');
    setAssetId(assets[0]?.id ?? '');
    setDescription('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormErr('Please enter an amount greater than zero.');
      return;
    }

    try {
      if (txType === 'BANK_DEPOSIT' || txType === 'BANK_WITHDRAWAL') {
        if (!bankId) throw new Error('Select a bank account.');
        await recordBankDepositOrWithdrawal({
          bankAccountId: bankId,
          type: txType,
          amount: amt,
          date,
          description,
        });
      } else if (txType === 'BANK_TRANSFER') {
        if (!bankId || !destBankId || bankId === destBankId) {
          throw new Error('Select two different bank accounts.');
        }
        await recordBankTransfer({
          sourceAccountId: bankId,
          destAccountId: destBankId,
          amount: amt,
          date,
          description,
        });
      } else {
        if (!assetId) throw new Error('Select an investment asset category.');
        await recordAssetTransaction({
          assetId,
          type: txType,
          amount: amt,
          date,
          bankAccountId: txType === 'ASSET_VALUATION' ? undefined : bankId || undefined,
          description,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Unable to save transaction.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Transaction Ledger</h2>
          <p className="text-xs text-slate-500">
            All bank deposits, withdrawals, transfers, and investment operations auto-update your
            dashboard.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportTransactionsCsv(filtered, banks, assets)}
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button type="button" onClick={openModal} className="btn-orange">
            <Plus className="h-4 w-4" />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card-surface flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by description, bank, asset, or date..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
        >
          <option value="ALL">All Types ({transactions.length})</option>
          {(Object.keys(TYPE_LABELS) as TransactionType[]).map((k) => (
            <option key={k} value={k}>
              {TYPE_LABELS[k]}
            </option>
          ))}
        </select>
      </div>

      {/* Responsive Table */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Account / Asset</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No matching transactions found.
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => {
                  const srcBank = tx.bankAccountId ? bankMap.get(tx.bankAccountId) : null;
                  const dstBank = tx.destinationBankAccountId
                    ? bankMap.get(tx.destinationBankAccountId)
                    : null;
                  const assetName = tx.assetCategoryId ? assetMap.get(tx.assetCategoryId) : null;
                  const targetText =
                    tx.transactionType === 'BANK_TRANSFER'
                      ? `${srcBank ?? 'Bank'} → ${dstBank ?? 'Bank'}`
                      : assetName
                      ? `${assetName}${srcBank ? ` (${srcBank})` : ''}`
                      : srcBank ?? '—';

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-600">
                        {tx.transactionDate}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                          {TYPE_LABELS[tx.transactionType]}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{tx.description}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{targetText}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900">
                        {formatINR(tx.amount, settings.showPaise)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tx)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Delete transaction record"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Transaction Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Record New Transaction</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Transaction Type
                </label>
                <select
                  value={txType}
                  onChange={(e) => setTxType(e.target.value as TransactionType)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {(Object.keys(TYPE_LABELS) as TransactionType[]).map((k) => (
                    <option key={k} value={k}>
                      {TYPE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              {(txType === 'BANK_DEPOSIT' ||
                txType === 'BANK_WITHDRAWAL' ||
                txType === 'BANK_TRANSFER') && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {txType === 'BANK_TRANSFER' ? 'Source Bank Account' : 'Bank Account'}
                  </label>
                  <select
                    value={bankId}
                    onChange={(e) => setBankId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {banks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.displayName} ({formatINR(b.currentBalance, false)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {txType === 'BANK_TRANSFER' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Destination Bank Account
                  </label>
                  <select
                    value={destBankId}
                    onChange={(e) => setDestBankId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {banks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.displayName} ({formatINR(b.currentBalance, false)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(txType === 'ASSET_BUY' ||
                txType === 'ASSET_SELL' ||
                txType === 'ASSET_VALUATION') && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Investment Asset Category
                  </label>
                  <select
                    value={assetId}
                    onChange={(e) => setAssetId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatINR(a.currentValue, false)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {txType === 'ASSET_VALUATION' ? 'New Market Value (₹)' : 'Amount (₹)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Salary, SIP, Rebalance, etc."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              {formErr && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{formErr}</div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-orange">
                  Save Transaction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Transaction Entry?"
        message="This deletes the log record from your transaction history. Account balances are not retroactively altered when removing a historical log entry."
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteTransaction(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
