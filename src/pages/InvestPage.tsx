import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  Sparkles,
  Scale,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  CheckCircle2,
  ShieldCheck,
  PlusCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { usePortfolio } from '../context/PortfolioContext';
import { InvestmentSplitMode } from '../types';
import {
  calculateNewInvestmentPlan,
  formatINR,
  formatPercent,
} from '../lib/finance';
import { exportInvestmentPlanExcel } from '../lib/excelBackup';

const QUICK_AMOUNTS = [10000, 25000, 50000, 100000];

export const InvestPage: React.FC = () => {
  const { summary, settings, banks, recordAssetTransaction } = usePortfolio();
  const [amountInput, setAmountInput] = useState<string>('50000');
  const [mode, setMode] = useState<InvestmentSplitMode>('target_split');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [recordedToast, setRecordedToast] = useState<string | null>(null);

  const parsedAmount = useMemo(() => {
    const cleaned = Number(amountInput.replace(/,/g, ''));
    return Number.isFinite(cleaned) && cleaned > 0 ? cleaned : 0;
  }, [amountInput]);

  const plan = useMemo(
    () => calculateNewInvestmentPlan(summary, parsedAmount, mode),
    [summary, parsedAmount, mode]
  );

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const chartData = useMemo(
    () =>
      plan.categories.map((c) => ({
        name: c.name,
        amount: c.allocatedAmount,
        splitPct: c.splitPercentage,
        color: c.colorHex,
      })),
    [plan]
  );

  const handleQuickRecordBuy = async (
    assetId: string,
    assetName: string,
    categoryName: string,
    amount: number
  ) => {
    if (amount <= 0) return;
    setRecordingId(assetId);
    setRecordedToast(null);
    try {
      await recordAssetTransaction({
        assetId,
        type: 'ASSET_BUY',
        amount,
        date: new Date().toISOString().slice(0, 10),
        bankAccountId: selectedBankId || undefined,
        description: `Monthly Investment (${categoryName} — ${mode === 'smart_rebalance' ? 'Smart Rebalance' : 'Target Split'})`,
      });
      setRecordedToast(
        `Recorded ${formatINR(amount, settings.showPaise)} investment in ${assetName} (${categoryName}).`
      );
    } finally {
      setRecordingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {recordedToast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{recordedToast}</span>
        </div>
      )}

      {/* Hero Monthly Investment Input Card */}
      <div className="oxygen-hero-card p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-100">
              <TrendingUp className="h-3.5 w-3.5 text-yellow-300" />
              Monthly New Investment Planner
            </div>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">
              How much are you investing this month?
            </h2>
            <p className="mt-1 text-xs text-blue-100 sm:text-sm">
              Enter your new monthly investment amount to automatically split across EQUITY,
              REIT, BOND, GOLD, US &amp; custom categories.
            </p>
          </div>

          {parsedAmount > 0 && plan.categories.length > 0 && (
            <button
              type="button"
              onClick={() => exportInvestmentPlanExcel(plan)}
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/25"
            >
              <FileSpreadsheet className="h-4 w-4 text-yellow-300" />
              Download Plan (Excel)
            </button>
          )}
        </div>

        {/* Amount Input + Quick Presets */}
        <div className="mt-5 grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <label className="mb-1.5 block text-xs font-semibold text-blue-100">
              This Month&apos;s New Investment Amount (₹)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl font-extrabold text-blue-900">
                ₹
              </span>
              <input
                type="number"
                min={0}
                step="100"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Enter amount (e.g. 50000)"
                className="w-full rounded-2xl border-2 border-white/30 bg-white py-3.5 pl-10 pr-4 text-xl font-extrabold text-slate-900 shadow-inner outline-none focus:border-yellow-300"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmountInput(String(amt))}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    parsedAmount === amt
                      ? 'bg-yellow-300 text-blue-950'
                      : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {formatINR(amt, false)}
                </button>
              ))}
              {summary.availableInvestableBalance > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setAmountInput(String(Math.floor(summary.availableInvestableBalance)))
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-orange-500 px-2.5 py-1 text-xs font-bold text-white shadow-sm hover:bg-orange-600"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Use Available Cash ({formatINR(summary.availableInvestableBalance, false)})
                </button>
              )}
            </div>
          </div>

          {/* Strategy Mode Selector */}
          <div className="lg:col-span-6">
            <label className="mb-1.5 block text-xs font-semibold text-blue-100">
              Investment Split Strategy
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('target_split')}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  mode === 'target_split'
                    ? 'border-yellow-300 bg-white text-slate-900 shadow-md'
                    : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Scale
                    className={`h-4 w-4 ${
                      mode === 'target_split' ? 'text-blue-700' : 'text-yellow-300'
                    }`}
                  />
                  Portfolio Split %
                </div>
                <p
                  className={`mt-1 text-[11px] leading-snug ${
                    mode === 'target_split' ? 'text-slate-600' : 'text-blue-100'
                  }`}
                >
                  Splits your new money directly by each category&apos;s Target Allocation %.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('smart_rebalance')}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  mode === 'smart_rebalance'
                    ? 'border-yellow-300 bg-white text-slate-900 shadow-md'
                    : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Sparkles
                    className={`h-4 w-4 ${
                      mode === 'smart_rebalance' ? 'text-orange-500' : 'text-yellow-300'
                    }`}
                  />
                  Smart Rebalance
                </div>
                <p
                  className={`mt-1 text-[11px] leading-snug ${
                    mode === 'smart_rebalance' ? 'text-slate-600' : 'text-blue-100'
                  }`}
                >
                  Directs new money into underweight categories first — rebalance without selling!
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Projected KPI Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/15 pt-4 sm:grid-cols-4">
          <div>
            <p className="text-[11px] text-blue-100">Current Portfolio</p>
            <p className="text-base font-extrabold text-white">
              {formatINR(plan.currentPortfolioValue, settings.showPaise)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-blue-100">New Investment</p>
            <p className="text-base font-extrabold text-yellow-300">
              +{formatINR(plan.investmentAmount, settings.showPaise)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-blue-100">Projected Portfolio</p>
            <p className="text-base font-extrabold text-emerald-300">
              {formatINR(plan.projectedPortfolioValue, settings.showPaise)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-blue-100">Oxygen Emergency Cash</p>
            <p className="text-base font-extrabold text-white">
              {formatINR(summary.totalOxygenReserve, settings.showPaise)}{' '}
              <span className="text-[10px] font-medium text-blue-200">(Protected)</span>
            </p>
          </div>
        </div>
      </div>

      {/* Warning if Target % does not sum to 100% */}
      {!summary.isTargetValid && summary.assetGroups.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          Note: Your Asset Category Target Allocation currently totals{' '}
          <strong>{summary.totalTargetPercentage.toFixed(1)}%</strong> (recommended: 100%). The
          split below is normalized proportionally across your categories.
        </div>
      )}

      {/* Optional Bank Account Selector for 1-Click Buy Recording */}
      {banks.length > 0 && (
        <div className="card-surface flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-xs font-bold text-slate-800">
              Funding Bank Account (Optional for 1-Click Buy)
            </p>
            <p className="text-[11px] text-slate-500">
              If you click &ldquo;Record Buy&rdquo; on a Demat Account below, you can optionally
              deduct the amount from a bank account.
            </p>
          </div>
          <select
            value={selectedBankId}
            onChange={(e) => setSelectedBankId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
          >
            <option value="">Do not deduct from bank (Portfolio only)</option>
            {summary.banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.displayName} (Available: {formatINR(b.availableBalance, false)})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Visual Split Bar Chart */}
      {parsedAmount > 0 && chartData.length > 0 && (
        <div className="card-surface p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                New Investment Split Across Asset Categories
              </h3>
              <p className="text-xs text-slate-500">
                {mode === 'smart_rebalance'
                  ? 'Smart Rebalance prioritizes underweight categories so your portfolio moves closer to Target %.'
                  : 'Pure Portfolio Split % allocates your new amount exactly according to your Target %.'}
              </p>
            </div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
              Total: {formatINR(plan.investmentAmount, settings.showPaise)}
            </span>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                <XAxis dataKey="name" tick={{ fontSize: 12, fontWeight: 600 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  formatter={(value: number) => [
                    formatINR(value, settings.showPaise),
                    'Invest Amount',
                  ]}
                />
                <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Category-by-Category Split Table & Expandable Demat Account Breakdown */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900">
          Recommended Investment Split ({plan.categories.length} Categories)
        </h3>

        {plan.categories.length === 0 ? (
          <div className="card-surface p-6 text-center text-sm text-slate-500">
            No Asset Categories found yet. Go to <strong>Asset Management</strong> to add EQUITY,
            REIT, BOND, GOLD, or US categories.
          </div>
        ) : (
          plan.categories.map((cat) => {
            const isExpanded = Boolean(expandedGroups[cat.groupId]);
            return (
              <div key={cat.groupId} className="card-surface overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                  <div className="flex min-w-[180px] items-center gap-3">
                    <span
                      className="h-10 w-2 rounded-full"
                      style={{ backgroundColor: cat.colorHex }}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-base font-extrabold text-slate-900">{cat.name}</h4>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                          Target {cat.targetPercentage.toFixed(1)}%
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Now: {formatINR(cat.currentNetValue, settings.showPaise)} (
                        {cat.currentPercentage.toFixed(1)}%) → After:{' '}
                        <strong className="text-slate-800">
                          {formatINR(cat.projectedValue, settings.showPaise)} (
                          {cat.projectedPercentage.toFixed(1)}%)
                        </strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="rounded-2xl bg-blue-50 px-4 py-2 text-right ring-1 ring-blue-100">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-blue-700">
                        Invest ({formatPercent(cat.splitPercentage)})
                      </p>
                      <p className="text-lg font-extrabold text-blue-900">
                        {formatINR(cat.allocatedAmount, settings.showPaise)}
                      </p>
                    </div>

                    {cat.dematSplits.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleGroup(cat.groupId)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        Demat Split ({cat.dematSplits.length})
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress bar showing split % */}
                <div className="h-1.5 w-full bg-slate-100">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, cat.splitPercentage)}%`,
                      backgroundColor: cat.colorHex,
                    }}
                  />
                </div>

                {/* Expandable Demat Account Sub-Split */}
                {isExpanded && cat.dematSplits.length > 0 && (
                  <div className="border-t border-slate-100 bg-slate-50/70 p-4">
                    <p className="mb-2.5 text-xs font-bold text-slate-700">
                      Demat Account Split inside {cat.name} (based on each Demat&apos;s Target Share
                      %)
                    </p>
                    <div className="space-y-2">
                      {cat.dematSplits.map((d) => (
                        <div
                          key={d.assetId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-3 w-3 rounded-full"
                              style={{ backgroundColor: d.colorHex }}
                            />
                            <div>
                              <p className="text-sm font-bold text-slate-900">{d.name}</p>
                              <p className="text-[11px] text-slate-500">
                                Share: {d.splitPercentage.toFixed(1)}% of {cat.name} · Current:{' '}
                                {formatINR(d.currentValue, settings.showPaise)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-sm font-extrabold text-blue-800">
                              {formatINR(d.allocatedAmount, settings.showPaise)}
                            </span>
                            {d.allocatedAmount > 0 && (
                              <button
                                type="button"
                                disabled={recordingId === d.assetId}
                                onClick={() =>
                                  void handleQuickRecordBuy(
                                    d.assetId,
                                    d.name,
                                    cat.name,
                                    d.allocatedAmount
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-orange-500 px-2.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-orange-600 disabled:opacity-50"
                              >
                                <PlusCircle className="h-3.5 w-3.5" />
                                {recordingId === d.assetId ? 'Saving...' : 'Record Buy'}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
