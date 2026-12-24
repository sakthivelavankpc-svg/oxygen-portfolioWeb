import React from 'react';
import {
  Landmark,
  ShieldPlus,
  Wallet,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  PlusCircle,
  ArrowLeftRight,
  FileText,
  Layers,
} from 'lucide-react';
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
import { NavigationTab } from '../types';
import { usePortfolio } from '../context/PortfolioContext';
import { formatINR, formatPercent, formatSignedINR, maskAccountNumber } from '../lib/finance';

interface DashboardPageProps {
  onNavigate: (tab: NavigationTab) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { summary, transactions, settings, banks, assets } = usePortfolio();
  const showPaise = settings.showPaise;
  const hasGroups = summary.assetGroups.length > 0;

  const displayItems = hasGroups
    ? summary.assetGroups.map((g) => ({
        id: g.id,
        name: g.name,
        colorHex: g.colorHex,
        targetPercentage: g.targetPercentage,
        actualPercentage: g.actualPercentage,
        allocationDifference: g.allocationDifference,
        investedAmount: g.netInvested,
        currentValue: g.netCurrentValue,
        profitLoss: g.profitLoss,
        returnPercentage: g.returnPercentage,
        deductionNote:
          g.deductedCurrentValue > 0
            ? `Gross ${formatINR(g.grossCurrentValue, false)} − ${g.deductedChildNames.join(', ')} ${formatINR(g.deductedCurrentValue, false)}`
            : g.deductFromParent && g.parentGroupName
            ? `Sub-category of ${g.parentGroupName}`
            : `${g.accounts.length} demat account${g.accounts.length === 1 ? '' : 's'}`,
      }))
    : summary.assets.map((a) => ({
        id: a.id,
        name: a.name,
        colorHex: a.colorHex,
        targetPercentage: a.targetPercentage,
        actualPercentage: a.actualPercentage,
        allocationDifference: a.allocationDifference,
        investedAmount: a.investedAmount,
        currentValue: a.currentValue,
        profitLoss: a.profitLoss,
        returnPercentage: a.returnPercentage,
        deductionNote: '',
      }));

  const targetChartData = displayItems
    .filter((a) => a.targetPercentage > 0)
    .map((a) => ({ name: a.name, value: a.targetPercentage, color: a.colorHex }));

  const actualChartData = displayItems
    .filter((a) => a.currentValue > 0)
    .map((a) => ({ name: a.name, value: a.currentValue, color: a.colorHex }));

  const targetVsActualData = displayItems.map((a) => ({
    name: a.name.length > 10 ? `${a.name.slice(0, 9)}…` : a.name,
    Target: a.targetPercentage,
    Actual: a.actualPercentage,
  }));

  const bankNameMap = new Map(banks.map((b) => [b.id, b.displayName]));
  const assetNameMap = new Map(assets.map((a) => [a.id, a.name]));

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="oxygen-hero-card rounded-3xl p-5 text-white shadow-lg sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
                Investment Portfolio Overview
              </p>
              <p className="text-[11px] text-blue-200">
                Combined Net Worth: {formatINR(summary.combinedNetWorth, showPaise)} (Investments +
                Banks)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('portfolio')}
              className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25"
            >
              Open Portfolio
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-medium text-blue-100 sm:text-base">Current value</span>
              <span className="text-2xl font-extrabold tracking-tight text-yellow-300 sm:text-3xl">
                {formatINR(summary.totalCurrentValue, showPaise)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-medium text-blue-100 sm:text-base">Invested value</span>
              <span className="text-xl font-bold text-yellow-200 sm:text-2xl">
                {formatINR(summary.totalInvested, showPaise)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-medium text-blue-100 sm:text-base">Profit / Loss</span>
              <span
                className={`inline-flex items-center gap-1 text-lg font-extrabold sm:text-xl ${
                  summary.totalProfitLoss >= 0 ? 'text-yellow-300' : 'text-rose-200'
                }`}
              >
                {summary.totalProfitLoss >= 0 ? (
                  <ArrowUpRight className="h-5 w-5" />
                ) : (
                  <ArrowDownRight className="h-5 w-5" />
                )}
                {formatSignedINR(summary.totalProfitLoss, showPaise)} (
                {formatPercent(summary.returnPercentage, true)})
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('assets')}
              className="btn-orange flex-1 sm:flex-none"
            >
              <PlusCircle className="h-4 w-4" />
              Manage Categories &amp; Demats
            </button>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/25 sm:flex-none"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Record Transaction
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 px-3.5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/25"
            >
              <FileText className="h-4 w-4" />
              PDF
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
          <div className="card-surface flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-semibold text-slate-500">Total Bank Balance</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">
                {formatINR(summary.totalBankBalance, showPaise)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Across {summary.banks.length} bank account{summary.banks.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
              <Landmark className="h-5 w-5" />
            </div>
          </div>

          <div
            onClick={() => onNavigate('oxygen')}
            className="card-surface flex cursor-pointer items-center justify-between border-l-4 border-l-cyan-600 p-4 transition hover:bg-cyan-50/40"
          >
            <div>
              <p className="text-xs font-semibold text-cyan-800">
                Oxygen Emergency Reserve ({formatPercent(summary.effectiveOxygenPercentage)})
              </p>
              <p className="mt-1 text-xl font-extrabold text-cyan-900">
                {formatINR(summary.totalOxygenReserve, showPaise)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Reserved inside banks • Not an investment asset
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-700">
              <ShieldPlus className="h-5 w-5" />
            </div>
          </div>

          <div className="card-surface flex items-center justify-between border-l-4 border-l-emerald-500 p-4">
            <div>
              <p className="text-xs font-semibold text-emerald-800">Available Investable Cash</p>
              <p className="mt-1 text-xl font-extrabold text-emerald-900">
                {formatINR(summary.availableInvestableBalance, showPaise)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Bank Balance minus Oxygen Reserve
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="card-surface p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Asset Category Allocation (Target vs Current)
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                summary.isTargetValid
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              Target Sum: {formatPercent(summary.totalTargetPercentage)}
            </span>
          </div>

          {displayItems.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-center text-sm text-slate-500">
              <Layers className="mb-2 h-8 w-8 text-slate-300" />
              No asset categories yet. Add categories in Asset Management.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col items-center">
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={targetChartData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="52%"
                          outerRadius="85%"
                          paddingAngle={1.5}
                        >
                          {targetChartData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val: number) => `${Number(val).toFixed(1)}%`} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-xs font-bold text-slate-700">Target Allocation</p>
                </div>

                <div className="flex flex-col items-center">
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={actualChartData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="52%"
                          outerRadius="85%"
                          paddingAngle={1.5}
                        >
                          {actualChartData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val: number) => formatINR(Number(val), showPaise)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-xs font-bold text-slate-700">Current Allocation</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1.5">
                {displayItems.map((a) => (
                  <div key={a.id} className="flex items-center gap-1.5 text-xs text-slate-600">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: a.colorHex }}
                    />
                    <span>{a.name}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="card-surface p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Category Target % vs Actual %</h2>
            <TrendingUp className="h-4 w-4 text-blue-700" />
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={targetVsActualData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit="%" />
                <Tooltip formatter={(val: number) => `${Number(val).toFixed(2)}%`} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Target" fill="#94A3B8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Actual" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="card-surface p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Category-Wise Portfolio Breakdown</h2>
            <button
              type="button"
              onClick={() => onNavigate('portfolio')}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Rebalance &amp; Demats
            </button>
          </div>

          <div className="space-y-3.5">
            {displayItems.map((item) => {
              const barWidth = Math.min(100, Math.max(6, item.actualPercentage));
              const isOverweight = item.allocationDifference > 0.5;
              const isUnderweight = item.allocationDifference < -0.5;
              return (
                <div key={item.id} className="space-y-1">
                  <div className="relative overflow-hidden rounded-xl border border-blue-600/30 bg-blue-50/70">
                    <div
                      className="absolute inset-y-0 left-0 opacity-85 transition-all duration-300"
                      style={{ width: `${barWidth}%`, backgroundColor: item.colorHex }}
                    />
                    <div className="relative z-10 grid grid-cols-12 items-center gap-1 px-3 py-2.5 text-xs sm:text-sm">
                      <span className="col-span-4 truncate font-bold text-slate-900">
                        {item.name}
                      </span>
                      <span className="col-span-2 text-center font-semibold text-slate-800">
                        {item.targetPercentage.toFixed(0)}%
                      </span>
                      <span
                        className={`col-span-2 text-center font-extrabold ${
                          isOverweight
                            ? 'text-red-700'
                            : isUnderweight
                            ? 'text-amber-800'
                            : 'text-emerald-800'
                        }`}
                      >
                        {item.actualPercentage.toFixed(1)}%
                      </span>
                      <span className="col-span-4 text-right font-extrabold text-slate-900">
                        {formatINR(item.currentValue, false)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between px-1 text-[11px] text-slate-500">
                    <span>
                      Invested: {formatINR(item.investedAmount, false)} | P&amp;L:{' '}
                      <strong
                        className={item.profitLoss >= 0 ? 'text-emerald-700' : 'text-red-600'}
                      >
                        {formatSignedINR(item.profitLoss, false)} (
                        {formatPercent(item.returnPercentage, true)})
                      </strong>
                    </span>
                    {item.deductionNote && (
                      <span className="font-medium text-blue-700">{item.deductionNote}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card-surface p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Bank Accounts &amp; Oxygen Split</h2>
            <button
              type="button"
              onClick={() => onNavigate('banks')}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Manage Banks
            </button>
          </div>
          <div className="space-y-3">
            {summary.banks.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No bank accounts added yet.</p>
            ) : (
              summary.banks.map((bank) => (
                <div
                  key={bank.id}
                  className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 to-blue-50/40 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{bank.displayName}</p>
                      <p className="text-[11px] text-slate-500">
                        {bank.bankName} •{' '}
                        {maskAccountNumber(bank.accountIdentifier, settings.maskAccountNumbers)}
                      </p>
                    </div>
                    <p className="text-base font-extrabold text-blue-800">
                      {formatINR(bank.currentBalance, showPaise)}
                    </p>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-cyan-50 px-2.5 py-1.5 text-cyan-900">
                      <span className="block text-[10px] font-semibold uppercase text-cyan-700">
                        Oxygen ({bank.oxygenReservePercentage}%)
                      </span>
                      <span className="font-bold">
                        {formatINR(bank.oxygenReserveAmount, showPaise)}
                      </span>
                    </div>
                    <div className="rounded-xl bg-emerald-50 px-2.5 py-1.5 text-emerald-900">
                      <span className="block text-[10px] font-semibold uppercase text-emerald-700">
                        Available Cash
                      </span>
                      <span className="font-bold">
                        {formatINR(bank.availableBalance, showPaise)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="card-surface p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Recent Transactions</h2>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            View All ({transactions.length})
          </button>
        </div>

        {transactions.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">No transactions recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {transactions.slice(0, 5).map((tx) => {
              const targetLabel = tx.assetCategoryId
                ? assetNameMap.get(tx.assetCategoryId)
                : tx.bankAccountId
                ? bankNameMap.get(tx.bankAccountId)
                : '';
              return (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{tx.description}</p>
                    <p className="text-xs text-slate-500">
                      {tx.transactionDate} • {tx.transactionType.replace('_', ' ')}
                      {targetLabel ? ` • ${targetLabel}` : ''}
                    </p>
                  </div>
                  <span
                    className={`font-bold ${
                      tx.transactionType === 'BANK_DEPOSIT' || tx.transactionType === 'ASSET_SELL'
                        ? 'text-emerald-700'
                        : tx.transactionType === 'BANK_TRANSFER'
                        ? 'text-blue-700'
                        : 'text-slate-900'
                    }`}
                  >
                    {formatINR(tx.amount, showPaise)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
