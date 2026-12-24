import React, { useState } from 'react';
import { Pencil, X, CheckCircle2, AlertTriangle } from 'lucide-react';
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
import { ComputedAssetMetrics } from '../types';
import { usePortfolio } from '../context/PortfolioContext';
import { formatINR, formatPercent, formatSignedINR } from '../lib/finance';

export const PortfolioPage: React.FC = () => {
  const { summary, settings, updateAsset } = usePortfolio();
  const [editing, setEditing] = useState<ComputedAssetMetrics | null>(null);
  const [targetInput, setTargetInput] = useState('');
  const [investedInput, setInvestedInput] = useState('');
  const [currentInput, setCurrentInput] = useState('');
  const [saving, setSaving] = useState(false);

  const openQuickEdit = (asset: ComputedAssetMetrics) => {
    setEditing(asset);
    setTargetInput(String(asset.targetPercentage));
    setInvestedInput(String(asset.investedAmount));
    setCurrentInput(String(asset.currentValue));
  };

  const handleQuickSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await updateAsset(editing.id, {
        targetPercentage: Math.min(100, Math.max(0, Number(targetInput) || 0)),
        investedAmount: Math.max(0, Number(investedInput) || 0),
        currentValue: Math.max(0, Number(currentInput) || 0),
      });
      setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  const targetData = summary.assets
    .filter((a) => a.targetPercentage > 0)
    .map((a) => ({ name: a.name, value: a.targetPercentage, color: a.colorHex }));

  const actualData = summary.assets
    .filter((a) => a.currentValue > 0)
    .map((a) => ({ name: a.name, value: a.currentValue, color: a.colorHex }));

  const barData = summary.assets.map((a) => ({
    name: a.name.length > 12 ? `${a.name.slice(0, 11)}…` : a.name,
    'Target %': a.targetPercentage,
    'Actual %': a.actualPercentage,
  }));

  return (
    <div className="space-y-5">
      {/* Iconic Blue Summary Card matching Oxygen Portfolio Android UI */}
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

      {/* Target Allocation Validation Banner */}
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
            Total Target Allocation: <strong>{formatPercent(summary.totalTargetPercentage)}</strong>{' '}
            {summary.isTargetValid
              ? '— Balanced at 100%.'
              : '— Target percentages should add up to 100% for accurate rebalancing.'}
          </span>
        </div>
        <span className="text-[11px] opacity-80">
          Oxygen Emergency Cash ({formatINR(summary.totalOxygenReserve, false)}) is tracked
          separately in Banks.
        </span>
      </div>

      {/* Side-by-Side Target & Current Doughnut Charts */}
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
            <h3 className="text-sm font-bold text-slate-800">Target Allocation</h3>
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
            <h3 className="text-sm font-bold text-slate-800">Current Allocation</h3>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-slate-100 pt-4">
          {summary.assets.map((a) => (
            <div key={a.id} className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: a.colorHex }} />
              <span>{a.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Signature Oxygen Portfolio Pill Progress Bars with Inline Quick Edit */}
      <div className="card-surface p-5">
        <div className="mb-3 grid grid-cols-12 items-center px-3 text-xs font-bold uppercase tracking-wide text-slate-600">
          <span className="col-span-4">Asset</span>
          <span className="col-span-2 text-center">Target%</span>
          <span className="col-span-2 text-center">Current%</span>
          <span className="col-span-3 text-right">Value</span>
          <span className="col-span-1 text-right">Edit</span>
        </div>

        <div className="space-y-4">
          {summary.assets.map((asset) => {
            const fillPct = Math.min(100, Math.max(8, asset.targetPercentage));
            const deviating = Math.abs(asset.allocationDifference) >= 2;
            return (
              <div key={asset.id}>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 overflow-hidden rounded-2xl border-2 border-blue-700/70 bg-blue-200/60">
                    <div
                      className="absolute inset-y-0 left-0 rounded-r-xl transition-all duration-300"
                      style={{ width: `${fillPct}%`, backgroundColor: asset.colorHex }}
                    />
                    <div className="relative z-10 grid grid-cols-11 items-center px-3.5 py-3 text-xs sm:text-sm">
                      <span className="col-span-4 truncate font-extrabold text-slate-900">
                        {asset.name}
                      </span>
                      <span className="col-span-2 text-center font-extrabold text-slate-900">
                        {asset.targetPercentage.toFixed(0)}%
                      </span>
                      <span
                        className={`col-span-2 text-center font-extrabold ${
                          deviating ? 'text-red-600' : 'text-emerald-800'
                        }`}
                      >
                        {asset.actualPercentage.toFixed(1)}%
                      </span>
                      <span className="col-span-3 text-right font-extrabold text-slate-900">
                        {formatINR(asset.currentValue, false)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openQuickEdit(asset)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                    title={`Quick edit ${asset.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-1 flex flex-wrap items-center justify-between px-2 text-xs text-slate-600">
                  <span>
                    Invested: {formatINR(asset.investedAmount, false)} | P&amp;L:{' '}
                    <strong className={asset.profitLoss >= 0 ? 'text-emerald-700' : 'text-red-600'}>
                      {formatSignedINR(asset.profitLoss, false)} (
                      {formatPercent(asset.returnPercentage, true)})
                    </strong>
                  </span>
                  <span className="text-[11px]">
                    Rebalance:{' '}
                    <strong
                      className={asset.rebalanceAmount >= 0 ? 'text-blue-700' : 'text-orange-600'}
                    >
                      {asset.rebalanceAmount >= 0
                        ? `Add ${formatINR(asset.rebalanceAmount, false)}`
                        : `Trim ${formatINR(Math.abs(asset.rebalanceAmount), false)}`}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Target vs Actual Bar Chart */}
      <div className="card-surface p-5">
        <h3 className="mb-3 text-sm font-bold text-slate-900">
          Target vs Actual Allocation Chart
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

      {/* Quick Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Quick Edit — {editing.name}</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleQuickSave} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Target Allocation (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  required
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Invested Value (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={investedInput}
                  onChange={(e) => setInvestedInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Current Market Value (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={currentInput}
                  onChange={(e) => setCurrentInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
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
