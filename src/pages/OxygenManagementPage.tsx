import React, { useState } from 'react';
import {
  ShieldPlus,
  Info,
  Landmark,
  Wallet,
  Target,
  CheckCircle2,
  AlertTriangle,
  Wand2,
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
import { usePortfolio } from '../context/PortfolioContext';
import { OxygenAllocationMode } from '../types';
import { formatINR, formatPercent, round2 } from '../lib/finance';

const QUICK_NW_PERCENTS = [5, 10, 15, 20];

export const OxygenManagementPage: React.FC = () => {
  const { summary, settings, updateSettings, updateBankAccount } = usePortfolio();
  const [distributing, setDistributing] = useState(false);

  const handleTargetModeChange = (mode: OxygenAllocationMode) => {
    if (mode === 'amount') {
      const initialAmt =
        settings.oxygenTargetAmount > 0
          ? settings.oxygenTargetAmount
          : Math.round(summary.oxygenTargetAmount);
      void updateSettings({
        oxygenTargetMode: 'amount',
        oxygenTargetAmount: initialAmt,
      });
    } else {
      const initialPct =
        summary.combinedNetWorth > 0 && settings.oxygenTargetMode === 'amount'
          ? round2((summary.oxygenTargetAmount / summary.combinedNetWorth) * 100)
          : settings.oxygenTargetPercent;
      void updateSettings({
        oxygenTargetMode: 'percent',
        oxygenTargetPercent: Math.min(100, Math.max(0, initialPct)),
      });
    }
  };

  const handleBankModeChange = async (
    bankId: string,
    nextMode: OxygenAllocationMode,
    currentReserveAmount: number,
    currentReservePct: number
  ) => {
    if (nextMode === 'amount') {
      await updateBankAccount(bankId, {
        oxygenMode: 'amount',
        oxygenFixedAmount: round2(currentReserveAmount),
      });
    } else {
      await updateBankAccount(bankId, {
        oxygenMode: 'percent',
        oxygenReservePercentage: round2(currentReservePct),
      });
    }
  };

  const handleBankPercentChange = async (bankId: string, nextPct: number) => {
    const clamped = Math.min(100, Math.max(0, Number.isFinite(nextPct) ? nextPct : 0));
    await updateBankAccount(bankId, {
      oxygenMode: 'percent',
      oxygenReservePercentage: clamped,
    });
  };

  const handleBankAmountChange = async (
    bankId: string,
    nextAmount: number,
    maxBalance: number
  ) => {
    const safeAmt = Math.min(
      Math.max(0, maxBalance),
      Math.max(0, Number.isFinite(nextAmount) ? nextAmount : 0)
    );
    await updateBankAccount(bankId, {
      oxygenMode: 'amount',
      oxygenFixedAmount: round2(safeAmt),
    });
  };

  const handleAutoDistribute = async () => {
    if (summary.banks.length === 0 || summary.totalBankBalance <= 0) return;
    setDistributing(true);
    try {
      const targetToFill = Math.min(summary.totalBankBalance, summary.oxygenTargetAmount);
      for (const bank of summary.banks) {
        const share =
          summary.totalBankBalance > 0
            ? (bank.currentBalance / summary.totalBankBalance) * targetToFill
            : 0;
        const clampedShare = Math.min(bank.currentBalance, round2(share));
        await updateBankAccount(bank.id, {
          oxygenMode: 'amount',
          oxygenFixedAmount: clampedShare,
        });
      }
    } finally {
      setDistributing(false);
    }
  };

  const coverageRatio =
    summary.oxygenTargetAmount > 0
      ? Math.min(100, round2((summary.totalOxygenReserve / summary.oxygenTargetAmount) * 100))
      : 100;
  const isTargetMet = summary.oxygenGapAmount >= -0.01;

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
          <p className="font-bold">Oxygen Emergency Cash (Based on Total Net Worth)</p>
          <p className="mt-0.5 text-xs leading-relaxed text-cyan-900">
            <strong>Oxygen is NOT an investment asset.</strong> Set your overall Oxygen Target as a{' '}
            <strong>% of Total Net Worth</strong> or a <strong>fixed ₹ amount</strong>, then allocate
            your emergency reserve across individual bank accounts by <strong>% or ₹ amount</strong>{' '}
            with <strong>zero double-counting</strong>.
          </p>
        </div>
      </div>

      {/* Total Net Worth Oxygen Target Card */}
      <div className="oxygen-hero-card p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-100">
              <Target className="h-3.5 w-3.5 text-yellow-300" />
              Net Worth Oxygen Reserve Calculator
            </div>
            <h2 className="mt-2 text-lg font-extrabold sm:text-xl">
              Total Net Worth: {formatINR(summary.combinedNetWorth, settings.showPaise)}
            </h2>
            <p className="mt-0.5 text-xs text-blue-100">
              Portfolio ({formatINR(summary.totalCurrentValue, false)}) + Banks (
              {formatINR(summary.totalBankBalance, false)})
            </p>
          </div>

          {/* Toggle: % of Total Net Worth vs Fixed ₹ Amount */}
          <div className="inline-flex rounded-xl bg-white/15 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => handleTargetModeChange('percent')}
              className={`rounded-lg px-3 py-1.5 transition ${
                settings.oxygenTargetMode === 'percent'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              % of Net Worth
            </button>
            <button
              type="button"
              onClick={() => handleTargetModeChange('amount')}
              className={`rounded-lg px-3 py-1.5 transition ${
                settings.oxygenTargetMode === 'amount'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              Fixed ₹ Amount
            </button>
          </div>
        </div>

        {/* Target Input + Live Gap Comparison */}
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            {settings.oxygenTargetMode === 'percent' ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-blue-100">
                  Target Oxygen Reserve (% of Total Net Worth)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={settings.oxygenTargetPercent}
                    onChange={(e) =>
                      void updateSettings({
                        oxygenTargetMode: 'percent',
                        oxygenTargetPercent: Math.min(
                          100,
                          Math.max(0, Number(e.target.value) || 0)
                        ),
                      })
                    }
                    className="w-28 rounded-xl border-2 border-white/30 bg-white px-3 py-2.5 text-lg font-extrabold text-slate-900 outline-none focus:border-yellow-300"
                  />
                  <span className="text-base font-bold text-yellow-300">%</span>
                  <span className="text-xs text-blue-100">
                    = <strong className="text-white">{formatINR(summary.oxygenTargetAmount, settings.showPaise)}</strong>
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_NW_PERCENTS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        void updateSettings({
                          oxygenTargetMode: 'percent',
                          oxygenTargetPercent: pct,
                        })
                      }
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                        Math.abs(settings.oxygenTargetPercent - pct) < 0.01
                          ? 'bg-yellow-300 text-blue-950'
                          : 'bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-semibold text-blue-100">
                  Target Oxygen Reserve (Fixed ₹ Amount)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-extrabold text-blue-900">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={settings.oxygenTargetAmount}
                    onChange={(e) =>
                      void updateSettings({
                        oxygenTargetMode: 'amount',
                        oxygenTargetAmount: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded-xl border-2 border-white/30 bg-white py-2.5 pl-8 pr-3 text-lg font-extrabold text-slate-900 outline-none focus:border-yellow-300"
                  />
                </div>
                <p className="mt-1.5 text-xs text-blue-100">
                  Equals{' '}
                  <strong className="text-yellow-300">
                    {formatPercent(summary.oxygenTargetNetWorthPercent)}
                  </strong>{' '}
                  of your Total Net Worth
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-2xl bg-white/10 p-4 backdrop-blur-sm lg:col-span-7">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <p className="text-[11px] text-blue-100">Target Oxygen</p>
                <p className="text-base font-extrabold text-yellow-300">
                  {formatINR(summary.oxygenTargetAmount, settings.showPaise)}
                </p>
                <p className="text-[10px] text-blue-100">
                  {formatPercent(summary.oxygenTargetNetWorthPercent)} of Net Worth
                </p>
              </div>
              <div>
                <p className="text-[11px] text-blue-100">Reserved in Banks</p>
                <p className="text-base font-extrabold text-white">
                  {formatINR(summary.totalOxygenReserve, settings.showPaise)}
                </p>
                <p className="text-[10px] text-blue-100">
                  {formatPercent(summary.oxygenActualNetWorthPercent)} of Net Worth
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-[11px] text-blue-100">
                  {isTargetMet ? 'Surplus Above Target' : 'Shortfall to Target'}
                </p>
                <p
                  className={`flex items-center gap-1 text-base font-extrabold ${
                    isTargetMet ? 'text-emerald-300' : 'text-orange-300'
                  }`}
                >
                  {isTargetMet ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                  )}
                  {formatINR(Math.abs(summary.oxygenGapAmount), settings.showPaise)}
                </p>
                <p className="text-[10px] text-blue-100">
                  {isTargetMet ? 'Target funded' : 'Allocate more in banks below'}
                </p>
              </div>
            </div>

            {/* Target Progress Bar */}
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-[11px] font-semibold text-blue-100">
                <span>Target Progress</span>
                <span>{coverageRatio.toFixed(1)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className={`h-full rounded-full transition-all ${
                    isTargetMet ? 'bg-emerald-400' : 'bg-yellow-300'
                  }`}
                  style={{ width: `${coverageRatio}%` }}
                />
              </div>
            </div>
          </div>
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
            <span>Total Oxygen Reserved</span>
            <ShieldPlus className="h-4 w-4 text-cyan-700" />
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-cyan-900">
            {formatINR(summary.totalOxygenReserve, settings.showPaise)}
          </p>
          <p className="mt-0.5 text-[11px] text-cyan-700">
            {formatPercent(summary.oxygenActualNetWorthPercent)} of Total Net Worth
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
          <p className="text-xs font-semibold text-slate-500">Bank Cash Reserved</p>
          <p className="mt-1.5 text-xl font-extrabold text-blue-800">
            {formatPercent(summary.effectiveOxygenPercentage)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">of total bank cash reserved</p>
        </div>
      </div>

      {/* Interactive Per-Bank Oxygen Configurator (Both % and Fixed ₹ Amount!) */}
      <div className="card-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Bank-Wise Oxygen Allocation (% or Fixed ₹ Amount)
            </h2>
            <p className="text-xs text-slate-500">
              Set Oxygen for each individual bank account either as a <strong>% of its balance</strong>{' '}
              or a <strong>specific ₹ amount</strong>.
            </p>
          </div>

          {summary.banks.length > 0 && summary.oxygenTargetAmount > 0 && (
            <button
              type="button"
              disabled={distributing}
              onClick={() => void handleAutoDistribute()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-bold text-cyan-900 hover:bg-cyan-100 disabled:opacity-50"
            >
              <Wand2 className="h-3.5 w-3.5 text-cyan-700" />
              {distributing ? 'Distributing...' : 'Auto-Fill Banks to Match Target'}
            </button>
          )}
        </div>

        {summary.banks.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Add at least one bank account in the Bank Accounts tab to configure Oxygen reserves.
          </p>
        ) : (
          <div className="space-y-4">
            {summary.banks.map((bank) => {
              const bankMode: OxygenAllocationMode =
                bank.oxygenMode === 'amount' ? 'amount' : 'percent';
              return (
                <div
                  key={bank.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{bank.displayName}</h3>
                      <p className="text-xs text-slate-500">
                        {bank.bankName} • Balance:{' '}
                        <strong className="text-slate-800">
                          {formatINR(bank.currentBalance, settings.showPaise)}
                        </strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Per-bank % vs ₹ toggle */}
                      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() =>
                            void handleBankModeChange(
                              bank.id,
                              'percent',
                              bank.oxygenReserveAmount,
                              bank.oxygenReservePercentage
                            )
                          }
                          className={`rounded-lg px-2.5 py-1 transition ${
                            bankMode === 'percent'
                              ? 'bg-cyan-600 text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          %
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleBankModeChange(
                              bank.id,
                              'amount',
                              bank.oxygenReserveAmount,
                              bank.oxygenReservePercentage
                            )
                          }
                          className={`rounded-lg px-2.5 py-1 transition ${
                            bankMode === 'amount'
                              ? 'bg-cyan-600 text-white'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹ Amount
                        </button>
                      </div>

                      {bankMode === 'percent' ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="1"
                            value={bank.oxygenReservePercentage}
                            onChange={(e) =>
                              void handleBankPercentChange(bank.id, Number(e.target.value))
                            }
                            className="w-20 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-right text-sm font-bold text-cyan-800 focus:border-cyan-600 focus:outline-none"
                          />
                          <span className="text-xs font-bold text-slate-600">%</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-600">₹</span>
                          <input
                            type="number"
                            min="0"
                            max={bank.currentBalance}
                            step="500"
                            value={bank.oxygenReserveAmount}
                            onChange={(e) =>
                              void handleBankAmountChange(
                                bank.id,
                                Number(e.target.value),
                                bank.currentBalance
                              )
                            }
                            className="w-32 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-right text-sm font-bold text-cyan-800 focus:border-cyan-600 focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Slider works smoothly in both modes */}
                  <div className="mt-3">
                    {bankMode === 'percent' ? (
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={bank.oxygenReservePercentage}
                        onChange={(e) =>
                          void handleBankPercentChange(bank.id, Number(e.target.value))
                        }
                        className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-cyan-600"
                      />
                    ) : (
                      <input
                        type="range"
                        min="0"
                        max={Math.max(0, bank.currentBalance)}
                        step={Math.max(100, Math.round(bank.currentBalance / 100))}
                        value={bank.oxygenReserveAmount}
                        onChange={(e) =>
                          void handleBankAmountChange(
                            bank.id,
                            Number(e.target.value),
                            bank.currentBalance
                          )
                        }
                        className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-cyan-600"
                      />
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                    <div className="rounded-xl bg-cyan-50 p-2.5 text-cyan-900">
                      <span className="block text-[10px] font-semibold uppercase text-cyan-700">
                        Reserved Oxygen ({formatPercent(bank.oxygenReservePercentage)})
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
                        Share of Target Oxygen
                      </span>
                      <span className="text-sm font-bold">
                        {summary.oxygenTargetAmount > 0
                          ? formatPercent(
                              (bank.oxygenReserveAmount / summary.oxygenTargetAmount) * 100
                            )
                          : summary.totalOxygenReserve > 0
                            ? formatPercent(
                                (bank.oxygenReserveAmount / summary.totalOxygenReserve) * 100
                              )
                            : '0.00%'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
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
