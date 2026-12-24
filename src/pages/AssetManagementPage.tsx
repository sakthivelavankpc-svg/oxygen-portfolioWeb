import React, { useState } from 'react';
import { Plus, Pencil, Trash2, TrendingUp, X, FolderKanban, Briefcase } from 'lucide-react';
import { ComputedAssetGroupMetrics, ComputedAssetMetrics } from '../types';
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
    addAssetGroup,
    updateAssetGroup,
    deleteAssetGroup,
    addAsset,
    updateAsset,
    deleteAsset,
    recordAssetTransaction,
  } = usePortfolio();

  const [viewMode, setViewMode] = useState<'demats' | 'categories'>('demats');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');

  // ── ASSET CATEGORY (AssetGroup) MODAL STATE ────────────────────────────────
  const [groupFormOpen, setGroupFormOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupColor, setGroupColor] = useState(COLOR_PRESETS[0]);
  const [groupTargetPct, setGroupTargetPct] = useState('10');
  const [groupParentId, setGroupParentId] = useState('');
  const [groupDeductFromParent, setGroupDeductFromParent] = useState(false);
  const [groupNotes, setGroupNotes] = useState('');
  const [groupErr, setGroupErr] = useState<string | null>(null);
  const [deleteGroupTarget, setDeleteGroupTarget] = useState<ComputedAssetGroupMetrics | null>(null);

  // ── DEMAT ACCOUNT (AssetCategory) MODAL STATE ──────────────────────────────
  const [dematFormOpen, setDematFormOpen] = useState(false);
  const [editingDematId, setEditingDematId] = useState<string | null>(null);
  const [dematGroupId, setDematGroupId] = useState('');
  const [dematName, setDematName] = useState('');
  const [dematColor, setDematColor] = useState(COLOR_PRESETS[0]);
  const [dematSharePct, setDematSharePct] = useState('20');
  const [dematInvested, setDematInvested] = useState('0');
  const [dematCurrent, setDematCurrent] = useState('0');
  const [dematNotes, setDematNotes] = useState('');
  const [dematErr, setDematErr] = useState<string | null>(null);
  const [deleteDematTarget, setDeleteDematTarget] = useState<ComputedAssetMetrics | null>(null);

  // Buy / Sell / Market Value Modal
  const [txModalAsset, setTxModalAsset] = useState<ComputedAssetMetrics | null>(null);
  const [txType, setTxType] = useState<'ASSET_BUY' | 'ASSET_SELL' | 'ASSET_VALUATION'>('ASSET_BUY');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txBankId, setTxBankId] = useState('');
  const [txDesc, setTxDesc] = useState('');

  const openAddGroup = () => {
    setEditingGroupId(null);
    setGroupName('');
    setGroupColor(COLOR_PRESETS[summary.assetGroups.length % COLOR_PRESETS.length]);
    setGroupTargetPct('10');
    setGroupParentId('');
    setGroupDeductFromParent(false);
    setGroupNotes('');
    setGroupErr(null);
    setGroupFormOpen(true);
  };

  const openEditGroup = (g: ComputedAssetGroupMetrics) => {
    setEditingGroupId(g.id);
    setGroupName(g.name);
    setGroupColor(g.colorHex);
    setGroupTargetPct(String(g.targetPercentage));
    setGroupParentId(g.parentGroupId ?? '');
    setGroupDeductFromParent(g.deductFromParent);
    setGroupNotes(g.notes ?? '');
    setGroupErr(null);
    setGroupFormOpen(true);
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setGroupErr(null);
    const payload = {
      name: groupName.trim(),
      colorHex: groupColor,
      targetPercentage: Math.min(100, Math.max(0, Number(groupTargetPct) || 0)),
      parentGroupId: groupParentId || null,
      deductFromParent: Boolean(groupParentId && groupDeductFromParent),
      notes: groupNotes.trim(),
    };
    try {
      if (editingGroupId) {
        await updateAssetGroup(editingGroupId, payload);
      } else {
        await addAssetGroup(payload);
      }
      setGroupFormOpen(false);
    } catch (err) {
      setGroupErr(err instanceof Error ? err.message : 'Unable to save asset category.');
    }
  };

  const openAddDemat = () => {
    setEditingDematId(null);
    setDematGroupId(summary.assetGroups[0]?.id ?? '');
    setDematName('');
    setDematColor(COLOR_PRESETS[summary.assets.length % COLOR_PRESETS.length]);
    setDematSharePct('20');
    setDematInvested('0');
    setDematCurrent('0');
    setDematNotes('');
    setDematErr(null);
    setDematFormOpen(true);
  };

  const openEditDemat = (acc: ComputedAssetMetrics) => {
    setEditingDematId(acc.id);
    setDematGroupId(acc.assetGroupId ?? summary.assetGroups[0]?.id ?? '');
    setDematName(acc.name);
    setDematColor(acc.colorHex);
    setDematSharePct(String(acc.targetPercentage));
    setDematInvested(String(acc.investedAmount));
    setDematCurrent(String(acc.currentValue));
    setDematNotes(acc.notes ?? '');
    setDematErr(null);
    setDematFormOpen(true);
  };

  const handleSaveDemat = async (e: React.FormEvent) => {
    e.preventDefault();
    setDematErr(null);
    const payload = {
      assetGroupId: dematGroupId || null,
      name: dematName.trim(),
      colorHex: dematColor,
      targetPercentage: Math.min(100, Math.max(0, Number(dematSharePct) || 0)),
      investedAmount: Math.max(0, Number(dematInvested) || 0),
      currentValue: Math.max(0, Number(dematCurrent) || 0),
      notes: dematNotes.trim(),
    };
    try {
      if (editingDematId) {
        await updateAsset(editingDematId, payload);
      } else {
        await addAsset(payload);
      }
      setDematFormOpen(false);
    } catch (err) {
      setDematErr(err instanceof Error ? err.message : 'Unable to save demat account.');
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

  const filteredDemats =
    groupFilter === 'ALL'
      ? summary.assets
      : summary.assets.filter((a) => a.assetGroupId === groupFilter);

  return (
    <div className="space-y-5">
      {/* Header + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl bg-slate-200/70 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setViewMode('demats')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
              viewMode === 'demats' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            Demat Accounts ({summary.assets.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('categories')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition ${
              viewMode === 'categories' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" />
            Asset Categories ({summary.assetGroups.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openAddGroup} className="btn-blue">
            <Plus className="h-4 w-4" />
            Add Asset Category
          </button>
          <button type="button" onClick={openAddDemat} className="btn-orange">
            <Plus className="h-4 w-4" />
            Add Demat Account
          </button>
        </div>
      </div>

      {/* VIEW 1: ASSET CATEGORIES (EQUITY, REIT, BOND, GOLD, US, + custom) */}
      {viewMode === 'categories' && (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Category Target Allocation Sum:{' '}
            <strong className={summary.isTargetValid ? 'text-emerald-700' : 'text-amber-700'}>
              {formatPercent(summary.totalTargetPercentage)}
            </strong>{' '}
            (Recommended: 100.00%). Sub-categories like <strong>REIT</strong> can be deducted from{' '}
            <strong>EQUITY</strong> to prevent double-counting.
          </p>

          <div className="grid gap-4 md:grid-cols-2">
            {summary.assetGroups.map((group) => (
              <div key={group.id} className="card-surface p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-4 w-4 shrink-0 rounded-full"
                      style={{ backgroundColor: group.colorHex }}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{group.name}</h3>
                        {group.deductFromParent && group.parentGroupName && (
                          <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800">
                            Sub-category of {group.parentGroupName} (Deducted)
                          </span>
                        )}
                      </div>
                      {group.notes && <p className="text-xs text-slate-500">{group.notes}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditGroup(group)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteGroupTarget(group)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <span className="text-slate-500">Net Category Value</span>
                    <p className="mt-0.5 text-base font-extrabold text-slate-900">
                      {formatINR(group.netCurrentValue, settings.showPaise)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <span className="text-slate-500">Target vs Actual %</span>
                    <p className="mt-0.5 text-base font-bold text-blue-700">
                      {formatPercent(group.targetPercentage)} /{' '}
                      {formatPercent(group.actualPercentage)}
                    </p>
                  </div>
                </div>

                {group.deductedCurrentValue > 0 && (
                  <p className="mt-2.5 rounded-xl bg-purple-50 px-3 py-1.5 text-[11px] font-semibold text-purple-900">
                    Gross Demats: {formatINR(group.grossCurrentValue, false)} −{' '}
                    {group.deductedChildNames.join(', ')} ({formatINR(group.deductedCurrentValue, false)}
                    ) = Net {formatINR(group.netCurrentValue, false)}
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>{group.accounts.length} assigned demat account(s)</span>
                  <span>
                    Rebalance:{' '}
                    <strong
                      className={group.rebalanceAmount >= 0 ? 'text-blue-700' : 'text-orange-600'}
                    >
                      {group.rebalanceAmount >= 0
                        ? `Add ${formatINR(group.rebalanceAmount, false)}`
                        : `Trim ${formatINR(Math.abs(group.rebalanceAmount), false)}`}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 2: DEMAT ACCOUNTS (Categorized into Asset Categories + Per-Demat Target Share %) */}
      {viewMode === 'demats' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setGroupFilter('ALL')}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                groupFilter === 'ALL'
                  ? 'bg-blue-700 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              All Categories ({summary.assets.length})
            </button>
            {summary.assetGroups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupFilter(g.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                  groupFilter === g.id
                    ? 'bg-blue-700 text-white'
                    : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: g.colorHex }} />
                {g.name} ({g.accounts.length})
              </button>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {filteredDemats.map((acc) => (
              <div key={acc.id} className="card-surface flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-4 w-4 shrink-0 rounded-full"
                        style={{ backgroundColor: acc.colorHex }}
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">{acc.name}</h3>
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                            {acc.groupName}
                          </span>
                        </div>
                        {acc.notes && <p className="text-xs text-slate-500">{acc.notes}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditDemat(acc)}
                        className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                        title="Edit demat account or change category"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteDematTarget(acc)}
                        className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        title="Delete demat account"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <span className="text-slate-500">Current Value</span>
                      <p className="mt-0.5 text-base font-extrabold text-slate-900">
                        {formatINR(acc.currentValue, settings.showPaise)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <span className="text-slate-500">Invested Value</span>
                      <p className="mt-0.5 text-base font-bold text-slate-700">
                        {formatINR(acc.investedAmount, settings.showPaise)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>
                      P&amp;L:{' '}
                      <strong className={acc.profitLoss >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                        {formatSignedINR(acc.profitLoss, settings.showPaise)} (
                        {formatPercent(acc.returnPercentage, true)})
                      </strong>
                    </span>
                    <span>
                      Share in {acc.groupName}:{' '}
                      <strong>{acc.targetPercentage.toFixed(0)}%</strong> target /{' '}
                      <strong className="text-blue-700">
                        {acc.categorySharePercentage.toFixed(1)}%
                      </strong>{' '}
                      actual
                    </span>
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setTxModalAsset(acc);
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
        </div>
      )}

      {/* Add / Edit Asset Category Modal */}
      {groupFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingGroupId ? 'Edit Asset Category' : 'Add New Asset Category'}
              </h3>
              <button
                type="button"
                onClick={() => setGroupFormOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGroup} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Category Name
                  </label>
                  <input
                    type="text"
                    required
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="e.g. EQUITY, REIT, BOND, GOLD, US"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Portfolio Target Allocation (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    required
                    value={groupTargetPct}
                    onChange={(e) => setGroupTargetPct(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Color</label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setGroupColor(c)}
                      className={`h-7 w-7 rounded-full ${
                        groupColor === c ? 'ring-2 ring-slate-900 ring-offset-2' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-3.5 space-y-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-purple-900">
                    Sub-Category of Parent Category (Optional — e.g. REIT under EQUITY)
                  </label>
                  <select
                    value={groupParentId}
                    onChange={(e) => {
                      setGroupParentId(e.target.value);
                      if (!e.target.value) setGroupDeductFromParent(false);
                    }}
                    className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm focus:border-purple-600 focus:outline-none"
                  >
                    <option value="">None (Standalone Asset Category)</option>
                    {summary.assetGroups
                      .filter((g) => g.id !== editingGroupId)
                      .map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                  </select>
                </div>
                {groupParentId && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-purple-900">
                    <input
                      type="checkbox"
                      checked={groupDeductFromParent}
                      onChange={(e) => setGroupDeductFromParent(e.target.checked)}
                      className="h-4 w-4 accent-purple-700"
                    />
                    Subtract this category&apos;s value from parent category total (prevents
                    double-counting)
                  </label>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Notes</label>
                <input
                  type="text"
                  value={groupNotes}
                  onChange={(e) => setGroupNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              {groupErr && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{groupErr}</div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGroupFormOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-orange">
                  {editingGroupId ? 'Save Category' : 'Add Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Demat Account Modal */}
      {dematFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingDematId ? 'Edit Demat Account' : 'Add New Demat Account'}
              </h3>
              <button
                type="button"
                onClick={() => setDematFormOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDemat} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Demat Account Name
                  </label>
                  <input
                    type="text"
                    required
                    value={dematName}
                    onChange={(e) => setDematName(e.target.value)}
                    placeholder="e.g. APPA ANGEL, PGINVIT, APPA BOND"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Asset Category
                  </label>
                  <select
                    value={dematGroupId}
                    onChange={(e) => setDematGroupId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {summary.assetGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Color</label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDematColor(c)}
                      className={`h-7 w-7 rounded-full ${
                        dematColor === c ? 'ring-2 ring-slate-900 ring-offset-2' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Target Share % (in Category)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    required
                    value={dematSharePct}
                    onChange={(e) => setDematSharePct(e.target.value)}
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
                    value={dematInvested}
                    onChange={(e) => setDematInvested(e.target.value)}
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
                    value={dematCurrent}
                    onChange={(e) => setDematCurrent(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Notes</label>
                <input
                  type="text"
                  value={dematNotes}
                  onChange={(e) => setDematNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              {dematErr && (
                <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                  {dematErr}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDematFormOpen(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-orange">
                  {editingDematId ? 'Save Demat Account' : 'Add Demat Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Buy / Sell / Market Valuation Modal */}
      {txModalAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Update {txModalAsset.name}</h3>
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
                    Link Bank Account (Optional)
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
        open={Boolean(deleteGroupTarget)}
        title={`Delete Category "${deleteGroupTarget?.name ?? ''}"?`}
        message="Demat accounts inside this category will NOT be deleted—they will simply be unassigned until you move them to another category."
        onCancel={() => setDeleteGroupTarget(null)}
        onConfirm={async () => {
          if (deleteGroupTarget) {
            await deleteAssetGroup(deleteGroupTarget.id);
            setDeleteGroupTarget(null);
          }
        }}
      />

      <ConfirmModal
        open={Boolean(deleteDematTarget)}
        title={`Delete Demat Account "${deleteDematTarget?.name ?? ''}"?`}
        message="This permanently removes this demat account from your active portfolio. Historical snapshots remain preserved."
        onCancel={() => setDeleteDematTarget(null)}
        onConfirm={async () => {
          if (deleteDematTarget) {
            await deleteAsset(deleteDematTarget.id);
            setDeleteDematTarget(null);
          }
        }}
      />
    </div>
  );
};
