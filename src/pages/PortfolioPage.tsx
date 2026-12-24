import React, { useState } from 'react';
import { Pencil, X, CheckCircle2, AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { ComputedAssetGroupMetrics, ComputedAssetMetrics } from '../types';
import { usePortfolio } from '../context/PortfolioContext';
import { formatINR, formatPercent, formatSignedINR } from '../lib/finance';

export const PortfolioPage: React.FC = () => {
  const { summary, settings, updateAssetGroup, updateAsset } = usePortfolio();
  const hasGroups = summary.assetGroups.length > 0;

  const [expandedGroupIds, setExpandedGroupIds] = useState<Record<string, boolean>>({});

  // Quick-edit Asset Category target %
  const [editingGroup, setEditingGroup] = useState<ComputedAssetGroupMetrics | null>(null);
  const [groupTargetInput, setGroupTargetInput] = useState('');

  // Quick-edit Demat Account (values + within-category target share %)
  const [editingDemat, setEditingDemat] = useState<ComputedAssetMetrics | null>(null);
  const [dematShareInput, setDematShareInput] = useState('');
  const [dematInvestedInput, setDematInvestedInput] = useState('');
  const [dematCurrentInput, setDematCurrentInput] = useState('');
  const [dematGroupIdInput, setDematGroupIdInput] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleGroup = (id: string) => {
    setExpandedGroupIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openGroupEdit = (group: ComputedAssetGroupMetrics) => {
    setEditingGroup(group);
    setGroupTargetInput(String(group.targetPercentage));
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGroup) return;
    setSaving(true);
    try {
      await updateAssetGroup(editingGroup.id, {
        targetPercentage: Math.min(100, Math.max(0, Number(groupTargetInput) || 0)),
      });
      setEditingGroup(null);
    } finally {
      setSaving(false);
    }
  };

  const openDematEdit = (acc: ComputedAssetMetrics) => {
    setEditingDemat(acc);
    setDematShareInput(String(acc.targetPercentage));
    setDematInvestedInput(String(acc.investedAmount));
    setDematCurrentInput(String(acc.currentValue));
    setDematGroupIdInput(acc.assetGroupId ?? '');
  };

  const handleSaveDemat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDemat) return;
    setSaving(true);
    try {
      await updateAsset(editingDemat.id, {
        assetGroupId: dematGroupIdInput || null,
        targetPercentage: Math.min(100, Math.max(0, Number(dematShareInput) || 0)),
        investedAmount: Math.max(0, Number(dematInvestedInput) || 0),
        currentValue: Math.max(0, Number(dematCurrentInput) || 0),
      });
      setEditingDemat(null);
    } finally {
      setSaving(false);
    }
  };

  const chartSource = hasGroups
    ? summary.assetGroups.map((g) => ({
        name: g.name,
        target: g.targetPercentage,
        actual: g.actualPercentage,
        value: g.netCurrentValue,
        color: g.colorHex,
      }))
    : summary.assets.map((a) => ({
        name: a.name,
        target: a.targetPercentage,
        actual: a.actualPercentage,
        value: a.currentValue,
        color: a.colorHex,
      }));

  const targetData = chartSource
    .filter((c) => c.target > 0)
    .map((c) => ({ name: c.name, value: c.target, color: c.color }));

  const actualData = chartSource
    .filter((c) => c.value > 0)
    .map((c) => ({ name: c.name, value: c.value, color: c.color }));

  const barData = chartSource.map((c) => ({
    name: c.name.length > 12 ? `${c.name.slice(0, 11)}…` : c.name,
    'Target %': c.target,
    'Actual %': c.actual,
  }));

  return (
    <div className="space-y-5">
      {/* Iconic Blue Summary Card */}
      <div className="oxygen-hero-card rounded-3xl p-5 text-white shadow-lg sm:p-6">
        <div className="grid gap-3 sm:grid-cols-3 sm:items-center">
          <div className="flex items-baseline justify-between sm:block">
            <span className="text-sm font-medium text-blue-100">Current value</span>
            <p className="text-2xl font-extrabold text-yellow-300 sm:mt-1 sm:text-3xl">
              {formatINR(summary.totalCurrentValue, settings.showPaise)}
            </p>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <span className="text-sm font-medium text-blue-100">Invested value</span>
            <p className="text-xl font-bold text-yellow-200 sm:mt-1 sm:text-2xl">
              {formatINR(summary.totalInvested, settings.showPaise)}
            </p>
          </div>
          <div className="flex items-baseline justify-between sm:block">
            <span className="text-sm font-medium text-blue-100">Profit / Loss</span>
            <p className="text-lg font-extrabold text-yellow-300 sm:mt-1 sm:text-xl">
              {formatSignedINR(summary.totalProfitLoss, settings.showPaise)} (
              {formatPercent(summary.returnPercentage, true)})
            </p>
          </div>
        </div>
      </div>

      {/* Category Target Validation Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
          summary.isTargetValid
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}
      >
        <div className="flex items-center gap-2">
          {summary.isTargetValid ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          )}
          <span>
            Category Target Allocation Sum:{' '}
            <strong>{formatPercent(summary.totalTargetPercentage)}</strong>{' '}
            {summary.isTargetValid
              ? '— Balanced at 100%.'
              : '— Adjust category Target % so all Asset Categories total 100%.'}
          </span>
        </div>
        <span className="text-[11px] opacity-85">
          Tap any category row to expand &amp; rebalance its Demat Accounts.
        </span>
      </div>

      {/* Side-by-Side Target & Current Doughnut Charts (By Asset Category) */}
      <div className="card-surface p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col items-center">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={targetData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="52%"
                    outerRadius="85%"
                    paddingAngle={1.5}
                  >
                    {targetData.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number) => `${Number(val).toFixed(2)}%`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <h3 className="text-sm font-bold text-slate-800">Target Allocation (Category)</h3>
          </div>

          <div className="flex flex-col items-center">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={actualData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="52%"
                    outerRadius="85%"
                    paddingAngle={1.5}
                  >
                    {actualData.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number) => formatINR(Number(val), settings.showPaise)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <h3 className="text-sm font-bold text-slate-800">Current Allocation (Category)</h3>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-slate-100 pt-4">
          {chartSource.map((c) => (
            <div key={c.name} className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color }} />
              <span>{c.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Category Pill Bars + Expandable Demat Accounts & Per-Demat Share % Rebalancing */}
      <div className="card-surface p-5">
        <div className="mb-3 grid grid-cols-12 items-center px-3 text-xs font-bold uppercase tracking-wide text-slate-600">
          <span className="col-span-4">Category</span>
          <span className="col-span-2 text-center">Target%</span>
          <span className="col-span-2 text-center">Current%</span>
          <span className="col-span-3 text-right">Net Value</span>
          <span className="col-span-1 text-right">Edit</span>
        </div>

        <div className="space-y-4">
          {summary.assetGroups.map((group) => {
            const fillPct = Math.min(100, Math.max(8, group.targetPercentage));
            const deviating = Math.abs(group.allocationDifference) >= 2;
            const isExpanded = Boolean(expandedGroupIds[group.id]);

            return (
              <div key={group.id} className="rounded-2xl border border-slate-100 bg-slate-50/40 p-2">
                <div className="flex items-center gap-2">
                  <div
                    onClick={() => toggleGroup(group.id)}
                    className="relative flex-1 cursor-pointer overflow-hidden rounded-2xl border-2 border-blue-700/70 bg-blue-200/60 transition hover:brightness-[0.98]"
                  >
                    <div
                      className="absolute inset-y-0 left-0 rounded-r-xl transition-all duration-300"
                      style={{ width: `${fillPct}%`, backgroundColor: group.colorHex }}
                    />
                    <div className="relative z-10 grid grid-cols-11 items-center px-3 py-3 text-xs sm:text-sm">
                      <span className="col-span-4 flex items-center gap-1.5 truncate font-extrabold text-slate-900">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 shrink-0" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0" />
                        )}
                        <span className="truncate">{group.name}</span>
                        <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                          {group.accounts.length}
                        </span>
                      </span>
                      <span className="col-span-2 text-center font-extrabold text-slate-900">
                        {group.targetPercentage.toFixed(0)}%
                      </span>
                      <span
                        className={`col-span-2 text-center font-extrabold ${
                          deviating ? 'text-red-600' : 'text-emerald-800'
                        }`}
                      >
                        {group.actualPercentage.toFixed(1)}%
                      </span>
                      <span className="col-span-3 text-right font-extrabold text-slate-900">
                        {formatINR(group.netCurrentValue, false)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openGroupEdit(group)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                    title={`Edit ${group.name} target %`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>

                {/* Category Subtitle: Invested, P&L, REIT Deduction Formula, and Category Rebalance */}
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      Invested: {formatINR(group.netInvested, false)} | P&amp;L:{' '}
                      <strong className={group.profitLoss >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                        {formatSignedINR(group.profitLoss, false)} (
                        {formatPercent(group.returnPercentage, true)})
                      </strong>
                    </span>
                    {group.deductedCurrentValue > 0 && (
                      <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-800">
                        Gross {formatINR(group.grossCurrentValue, false)} −{' '}
                        {group.deductedChildNames.join(', ')}{' '}
                        {formatINR(group.deductedCurrentValue, false)} = Net{' '}
                        {formatINR(group.netCurrentValue, false)}
                      </span>
                    )}
                    {group.deductFromParent && group.parentGroupName && (
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                        Sub-category of {group.parentGroupName} (deducted from {group.parentGroupName})
                      </span>
                    )}
                  </div>
                  <span className="text-[11px]">
                    Category Rebalance:{' '}
                    <strong
                      className={group.rebalanceAmount >= 0 ? 'text-blue-700' : 'text-orange-600'}
                    >
                      {group.rebalanceAmount >= 0
                        ? `Add ${formatINR(group.rebalanceAmount, false)}`
                        : `Trim ${formatINR(Math.abs(group.rebalanceAmount), false)}`}
                    </strong>
                  </span>
                </div>

                {/* Expanded Demat Accounts Inside This Category */}
                {isExpanded && (
                  <div className="mt-3 space-y-2 border-t border-slate-200/80 pt-3">
                    <div className="flex flex-wrap items-center justify-between px-2 text-[11px] font-bold uppercase text-slate-500">
                      <span>Demat Accounts inside {group.name}</span>
                      <span>
                        Demat Target Share Sum:{' '}
                        <strong
                          className={
                            Math.abs(group.dematTargetShareSum - 100) < 0.01
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }
                        >
                          {formatPercent(group.dematTargetShareSum)}
                        </strong>
                      </span>
                    </div>

                    {group.accounts.length === 0 ? (
                      <p className="px-2 py-2 text-xs text-slate-500">
                        No demat accounts assigned to {group.name} yet. Assign them in Asset
                        Management.
                      </p>
                    ) : (
                      group.accounts.map((acc) => (
                        <div
                          key={acc.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: acc.colorHex }}
                              />
                              <span className="font-bold text-slate-900">{acc.name}</span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              Invested: {formatINR(acc.investedAmount, false)} | P&amp;L:{' '}
                              <strong
                                className={acc.profitLoss >= 0 ? 'text-emerald-700' : 'text-red-600'}
                              >
                                {formatSignedINR(acc.profitLoss, false)} (
                                {formatPercent(acc.returnPercentage, true)})
                              </strong>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <div className="text-right">
                              <p className="font-extrabold text-slate-900">
                                {formatINR(acc.currentValue, false)}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Target Share <strong>{acc.targetPercentage.toFixed(0)}%</strong> •
                                Actual{' '}
                                <strong className="text-blue-700">
                                  {acc.categorySharePercentage.toFixed(1)}%
                                </strong>
                              </p>
                              <p className="text-[11px]">
                                Demat Rebalance:{' '}
                                <strong
                                  className={
                                    acc.categoryRebalanceAmount >= 0
                                      ? 'text-blue-700'
                                      : 'text-orange-600'
                                  }
                                >
                                  {acc.categoryRebalanceAmount >= 0
                                    ? `Add ${formatINR(acc.categoryRebalanceAmount, false)}`
                                    : `Trim ${formatINR(Math.abs(acc.categoryRebalanceAmount), false)}`}
                                </strong>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openDematEdit(acc)}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                              title={`Edit ${acc.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Target vs Actual Bar Chart */}
      <div className="card-surface p-5">
        <h3 className="mb-3 text-sm font-bold text-slate-900">
          Category Target % vs Actual % Chart
        </h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} unit="%" />
              <Tooltip formatter={(val: number) => `${Number(val).toFixed(2)}%`} />
              <Legend />
              <Bar dataKey="Target %" fill="#94A3B8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Actual %" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Edit Category Target % Modal */}
      {editingGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Edit Category Target — {editingGroup.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingGroup(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveGroup} className="mt-4 space-y-4">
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
                  value={groupTargetInput}
                  onChange={(e) => setGroupTargetInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingGroup(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-orange">
                  {saving ? 'Saving...' : 'Save Target %'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Demat Account Modal */}
      {editingDemat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Quick Edit Demat — {editingDemat.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingDemat(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveDemat} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Asset Category
                </label>
                <select
                  value={dematGroupIdInput}
                  onChange={(e) => setDematGroupIdInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {summary.assetGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Target Share % inside Category (0–100%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  required
                  value={dematShareInput}
                  onChange={(e) => setDematShareInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Invested (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={dematInvestedInput}
                    onChange={(e) => setDematInvestedInput(e.target.value)}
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
                    value={dematCurrentInput}
                    onChange={(e) => setDematCurrentInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingDemat(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-orange">
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
