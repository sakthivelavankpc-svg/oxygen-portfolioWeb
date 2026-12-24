import React, { useState } from 'react';
import { Plus, Pencil, Trash2, TrendingUp, X } from 'lucide-react';
import { ComputedAssetMetrics } from '../types';
import { usePortfolio } from '../context/PortfolioContext';
import { formatINR, formatPercent, formatSignedINR } from '../lib/finance';
import { ConfirmModal } from '../components/ConfirmModal';

const COLOR_PRESETS = [
  '#4F86F7',
  '#B589F6',
  '#F2B452',
  '#EAB308',
  '#F97316',
  '#16A34A',
  '#0EA5E9',
  '#EC4899',
  '#14B8A6',
  '#6366F1',
];

export const AssetManagementPage: React.FC = () => {
  const {
    summary,
    banks,
    settings,
    addAsset,
    updateAsset,
    deleteAsset,
    recordAssetTransaction,
  } = usePortfolio();

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [colorHex, setColorHex] = useState(COLOR_PRESETS[0]);
  const [targetPercentage, setTargetPercentage] = useState('10');
  const [investedAmount, setInvestedAmount] = useState('0');
  const [currentValue, setCurrentValue] = useState('0');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Asset Transaction Modal (Buy / Sell / Valuation Update)
  const [txModalAsset, setTxModalAsset] = useState<ComputedAssetMetrics | null>(null);
  const [txType, setTxType] = useState<'ASSET_BUY' | 'ASSET_SELL' | 'ASSET_VALUATION'>('ASSET_BUY');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txBankId, setTxBankId] = useState('');
  const [txDesc, setTxDesc] = useState('');

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<ComputedAssetMetrics | null>(null);

  const openAddForm = () => {
    setEditingId(null);
    setName('');
    setColorHex(COLOR_PRESETS[summary.assets.length % COLOR_PRESETS.length]);
    setTargetPercentage('10');
    setInvestedAmount('0');
    setCurrentValue('0');
    setNotes('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (asset: ComputedAssetMetrics) => {
    setEditingId(asset.id);
    setName(asset.name);
    setColorHex(asset.colorHex);
    setTargetPercentage(String(asset.targetPercentage));
    setInvestedAmount(String(asset.investedAmount));
    setCurrentValue(String(asset.currentValue));
    setNotes(asset.notes ?? '');
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (name.trim().toLowerCase() === 'oxygen') {
      setFormError(
        'Oxygen is emergency bank cash and cannot be added as an investment asset. Configure Oxygen inside Bank Accounts or Oxygen Management.'
      );
      return;
    }

    const payload = {
      name: name.trim(),
      colorHex,
      targetPercentage: Math.min(100, Math.max(0, Number(targetPercentage) || 0)),
      investedAmount: Math.max(0, Number(investedAmount) || 0),
      currentValue: Math.max(0, Number(currentValue) || 0),
      notes: notes.trim(),
    };

    try {
      if (editingId) {
        await updateAsset(editingId, payload);
      } else {
        await addAsset(payload);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save asset category.');
    }
  };

  const handleRecordTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txModalAsset) return;
    const amt = Number(txAmount);
    if (!Number.isFinite(amt) || amt < 0) return;
    await recordAssetTransaction({
      assetId: txModalAsset.id,
      type: txType,
      amount: amt,
      date: txDate,
      bankAccountId: txType === 'ASSET_VALUATION' ? undefined : txBankId || undefined,
      description: txDesc,
    });
    setTxModalAsset(null);
    setTxAmount('');
    setTxDesc('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Investment Asset Categories</h2>
          <p className="text-xs text-slate-500">
            Target Sum:{' '}
            <strong className={summary.isTargetValid ? 'text-emerald-700' : 'text-amber-700'}>
              {formatPercent(summary.totalTargetPercentage)}
            </strong>{' '}
            (Recommended: 100.00%) • Oxygen emergency cash is managed separately.
          </p>
        </div>
        <button type="button" onClick={openAddForm} className="btn-orange">
          <Plus className="h-4 w-4" />
          Add Asset Category
        </button>
      </div>

      {/* Asset Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {summary.assets.map((asset) => (
          <div key={asset.id} className="card-surface flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-4 w-4 shrink-0 rounded-full"
                    style={{ backgroundColor: asset.colorHex }}
                  />
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{asset.name}</h3>
                    {asset.notes && <p className="text-xs text-slate-500">{asset.notes}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditForm(asset)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                    title="Edit category"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(asset)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    title="Delete category"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-500">Current Value</span>
                  <p className="mt-0.5 text-base font-extrabold text-slate-900">
                    {formatINR(asset.currentValue, settings.showPaise)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-500">Invested Value</span>
                  <p className="mt-0.5 text-base font-bold text-slate-700">
                    {formatINR(asset.investedAmount, settings.showPaise)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  P&amp;L:{' '}
                  <strong className={asset.profitLoss >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                    {formatSignedINR(asset.profitLoss, settings.showPaise)} (
                    {formatPercent(asset.returnPercentage, true)})
                  </strong>
                </span>
                <span>
                  Target <strong>{formatPercent(asset.targetPercentage)}</strong> vs Actual{' '}
                  <strong className="text-blue-700">{formatPercent(asset.actualPercentage)}</strong>
                </span>
              </div>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => {
                  setTxModalAsset(asset);
                  setTxType('ASSET_BUY');
                  setTxAmount('');
                  setTxBankId('');
                  setTxDesc('');
                }}
                className="btn-blue w-full py-2 text-xs"
              >
                <TrendingUp className="h-3.5 w-3.5" />
                Buy / Sell / Update Market Value
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Asset Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Asset Category' : 'Add New Asset Category'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAsset} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Indian Equity, US Equity, REIT, Bonds, Gold"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Chart &amp; Bar Color
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColorHex(c)}
                      className={`h-7 w-7 rounded-full transition ${
                        colorHex === c ? 'ring-2 ring-slate-900 ring-offset-2' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Target %
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    required
                    value={targetPercentage}
                    onChange={(e) => setTargetPercentage(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Invested (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={investedAmount}
                    onChange={(e) => setInvestedAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Current Value (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={currentValue}
                    onChange={(e) => setCurrentValue(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Funds, ETFs, or holding details"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              {formError && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-orange">
                  {editingId ? 'Save Category' : 'Add Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Asset Buy / Sell / Market Valuation Modal */}
      {txModalAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Update {txModalAsset.name}
              </h3>
              <button
                type="button"
                onClick={() => setTxModalAsset(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordTx} className="mt-4 space-y-4">
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setTxType('ASSET_BUY')}
                  className={`rounded-lg py-2 ${
                    txType === 'ASSET_BUY' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Buy / Invest
                </button>
                <button
                  type="button"
                  onClick={() => setTxType('ASSET_SELL')}
                  className={`rounded-lg py-2 ${
                    txType === 'ASSET_SELL' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Sell / Redeem
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('ASSET_VALUATION');
                    setTxAmount(String(txModalAsset.currentValue));
                  }}
                  className={`rounded-lg py-2 ${
                    txType === 'ASSET_VALUATION'
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Market Value
                </button>
              </div>

              <p className="rounded-xl bg-blue-50 px-3 py-2 text-[11px] text-blue-900">
                {txType === 'ASSET_BUY' &&
                  'Adds to both Invested Capital and Current Value so new deposits never distort your true investment return.'}
                {txType === 'ASSET_SELL' &&
                  'Reduces Current Value and proportionally adjusts Invested Capital.'}
                {txType === 'ASSET_VALUATION' &&
                  'Updates Current Market Value only — accurately capturing investment profit or loss.'}
              </p>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {txType === 'ASSET_VALUATION' ? 'New Current Market Value (₹)' : 'Amount (₹)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              {txType !== 'ASSET_VALUATION' && banks.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Link Bank Account (Optional — auto-adjusts bank balance)
                  </label>
                  <select
                    value={txBankId}
                    onChange={(e) => setTxBankId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    <option value="">Do not adjust a bank account</option>
                    {banks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.displayName} ({formatINR(b.currentBalance, false)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Date</label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Note</label>
                  <input
                    type="text"
                    value={txDesc}
                    onChange={(e) => setTxDesc(e.target.value)}
                    placeholder="SIP / Rebalance"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTxModalAsset(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-orange">
                  Confirm Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.name ?? 'Asset'}?`}
        message="This will permanently remove this investment category from your active portfolio. Historical snapshots will remain preserved."
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteAsset(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
