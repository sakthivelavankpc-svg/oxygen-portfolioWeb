import React from 'react';
import { ShieldPlus, Info, Landmark, Wallet } from 'lucide-react';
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
import { usePortfolio } from '../context/PortfolioContext';
import { formatINR, formatPercent } from '../lib/finance';

export const OxygenManagementPage: React.FC = () => {
  const { summary, settings, updateBankAccount } = usePortfolio();

  const handlePercentChange = async (bankId: string, nextPct: number) => {
    const clamped = Math.min(100, Math.max(0, Number.isFinite(nextPct) ? nextPct : 0));
    await updateBankAccount(bankId, { oxygenReservePercentage: clamped });
  };

  const chartData = summary.banks.map((b) => ({
    name: b.displayName.length > 14 ? `${b.displayName.slice(0, 13)}…` : b.displayName,
    'Oxygen Reserve': b.oxygenReserveAmount,
    'Available Cash': b.availableBalance,
  }));

  return (
    <div className="space-y-5">
      {/* Core Oxygen Principle Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-cyan-200 bg-cyan-50 p-4 text-sm text-cyan-950">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-cyan-700" />
        <div>
          <p className="font-bold">What is Oxygen Emergency Cash?</p>
          <p className="mt-0.5 text-xs leading-relaxed text-cyan-900">
            <strong>Oxygen is NOT an investment asset.</strong> It is emergency cash reserved inside
            your bank accounts. Adjust each bank&apos;s Oxygen reserve percentage below — your
            reserved Oxygen and Available Investable Cash update automatically with{' '}
            <strong>zero double-counting</strong>.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-surface p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Bank Balance</span>
            <Landmark className="h-4 w-4 text-blue-700" />
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-slate-900">
            {formatINR(summary.totalBankBalance, settings.showPaise)}
          </p>
        </div>

        <div className="card-surface border-l-4 border-l-cyan-600 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-cyan-800">
            <span>Total Oxygen Reserve</span>
            <ShieldPlus className="h-4 w-4 text-cyan-700" />
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-cyan-900">
            {formatINR(summary.totalOxygenReserve, settings.showPaise)}
          </p>
        </div>

        <div className="card-surface border-l-4 border-l-emerald-500 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
            <span>Available Bank Cash</span>
            <Wallet className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-emerald-900">
            {formatINR(summary.availableInvestableBalance, settings.showPaise)}
          </p>
        </div>

        <div className="card-surface p-4">
          <p className="text-xs font-semibold text-slate-500">Overall Oxygen Coverage</p>
          <p className="mt-1.5 text-xl font-extrabold text-blue-800">
            {formatPercent(summary.effectiveOxygenPercentage)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">of total bank cash reserved</p>
        </div>
      </div>

      {/* Interactive Per-Bank Oxygen Percentage Configurator */}
      <div className="card-surface p-5">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Bank-Wise Oxygen Reserve Configuration
        </h2>

        {summary.banks.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Add at least one bank account in the Bank Accounts tab to configure Oxygen reserves.
          </p>
        ) : (
          <div className="space-y-4">
            {summary.banks.map((bank) => (
              <div
                key={bank.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{bank.displayName}</h3>
                    <p className="text-xs text-slate-500">
                      {bank.bankName} • Balance:{' '}
                      <strong className="text-slate-800">
                        {formatINR(bank.currentBalance, settings.showPaise)}
                      </strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-slate-600">Oxygen %:</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={bank.oxygenReservePercentage}
                      onChange={(e) => void handlePercentChange(bank.id, Number(e.target.value))}
                      className="w-20 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-right text-sm font-bold text-cyan-800 focus:border-cyan-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={bank.oxygenReservePercentage}
                    onChange={(e) => void handlePercentChange(bank.id, Number(e.target.value))}
                    className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-cyan-600"
                  />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-xl bg-cyan-50 p-2.5 text-cyan-900">
                    <span className="block text-[10px] font-semibold uppercase text-cyan-700">
                      Reserved Oxygen
                    </span>
                    <span className="text-sm font-extrabold">
                      {formatINR(bank.oxygenReserveAmount, settings.showPaise)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-900">
                    <span className="block text-[10px] font-semibold uppercase text-emerald-700">
                      Available Balance
                    </span>
                    <span className="text-sm font-extrabold">
                      {formatINR(bank.availableBalance, settings.showPaise)}
                    </span>
                  </div>
                  <div className="col-span-2 rounded-xl bg-white p-2.5 text-slate-700 sm:col-span-1">
                    <span className="block text-[10px] font-semibold uppercase text-slate-500">
                      Share of Total Oxygen
                    </span>
                    <span className="text-sm font-bold">
                      {summary.totalOxygenReserve > 0
                        ? formatPercent((bank.oxygenReserveAmount / summary.totalOxygenReserve) * 100)
                        : '0.00%'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bank-wise Oxygen Allocation Chart */}
      {summary.banks.length > 0 && (
        <div className="card-surface p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            Bank-Wise Oxygen vs Available Cash
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: number) => formatINR(Number(val), settings.showPaise)} />
                <Legend />
                <Bar dataKey="Oxygen Reserve" fill="#0891B2" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Available Cash" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};
