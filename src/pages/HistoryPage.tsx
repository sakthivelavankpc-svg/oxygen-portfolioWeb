import React, { useMemo, useState } from 'react';
import { Camera, Download, Trash2, Calendar } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { usePortfolio } from '../context/PortfolioContext';
import {
  calculateBankGrowthSeries,
  calculatePortfolioGrowthSeries,
  formatINR,
  formatPercent,
  formatSignedINR,
} from '../lib/finance';
import { exportBankHistoryCsv, exportPortfolioHistoryCsv } from '../lib/csvExport';
import { ConfirmModal } from '../components/ConfirmModal';

type HistoryMode = 'PORTFOLIO_MOM' | 'PORTFOLIO_YOY' | 'BANK_MOM' | 'BANK_YOY';

export const HistoryPage: React.FC = () => {
  const {
    portfolioSnapshots,
    bankSnapshots,
    settings,
    captureSnapshot,
    deletePortfolioSnapshot,
    deleteBankSnapshot,
  } = usePortfolio();

  const [mode, setMode] = useState<HistoryMode>(
    settings.defaultHistoryView === 'YOY' ? 'PORTFOLIO_YOY' : 'PORTFOLIO_MOM'
  );
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [capturing, setCapturing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    kind: 'portfolio' | 'bank';
    label: string;
  } | null>(null);

  const isPortfolioMode = mode === 'PORTFOLIO_MOM' || mode === 'PORTFOLIO_YOY';
  const snapType = mode.endsWith('YOY') ? 'YOY' : 'MOM';

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    portfolioSnapshots.forEach((s) => years.add(s.snapshotDate.slice(0, 4)));
    bankSnapshots.forEach((s) => years.add(s.snapshotDate.slice(0, 4)));
    return Array.from(years).sort().reverse();
  }, [portfolioSnapshots, bankSnapshots]);

  const filteredPortfolio = useMemo(() => {
    return portfolioSnapshots
      .filter((s) => s.snapshotType === snapType)
      .filter((s) => (yearFilter === 'ALL' ? true : s.snapshotDate.startsWith(yearFilter)))
      .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));
  }, [portfolioSnapshots, snapType, yearFilter]);

  const filteredBanks = useMemo(() => {
    return bankSnapshots
      .filter((s) => s.snapshotType === snapType)
      .filter((s) => (yearFilter === 'ALL' ? true : s.snapshotDate.startsWith(yearFilter)))
      .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));
  }, [bankSnapshots, snapType, yearFilter]);

  const portfolioSeries = useMemo(
    () => calculatePortfolioGrowthSeries(filteredPortfolio),
    [filteredPortfolio]
  );
  const bankSeries = useMemo(() => calculateBankGrowthSeries(filteredBanks), [filteredBanks]);

  const handleCapture = async () => {
    setCapturing(true);
    try {
      await captureSnapshot(snapType);
    } finally {
      setCapturing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Immutable Portfolio &amp; Bank History</h2>
          <p className="text-xs text-slate-500">
            Past snapshots are locked permanently — editing your current portfolio never alters
            historical records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              isPortfolioMode
                ? exportPortfolioHistoryCsv(filteredPortfolio)
                : exportBankHistoryCsv(filteredBanks)
            }
            className="btn-secondary"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={capturing}
            onClick={() => void handleCapture()}
            className="btn-orange"
          >
            <Camera className="h-4 w-4" />
            {capturing ? 'Capturing...' : `Capture ${snapType} Snapshot Now`}
          </button>
        </div>
      </div>

      {/* 4 History Tabs + Year Filter */}
      <div className="card-surface flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
          {(
            [
              { id: 'PORTFOLIO_MOM', label: 'Portfolio MOM' },
              { id: 'PORTFOLIO_YOY', label: 'Portfolio YOY' },
              { id: 'BANK_MOM', label: 'Bank MOM' },
              { id: 'BANK_YOY', label: 'Bank YOY' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                mode === tab.id
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-slate-400" />
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">All Years</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Charts */}
      {isPortfolioMode ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card-surface p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              {snapType === 'MOM' ? 'Monthly' : 'Yearly'} Portfolio Growth (Invested vs Current)
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={portfolioSeries} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="periodLabel" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: number) => formatINR(Number(val), false)} />
                  <Legend />
                  <Bar dataKey="invested" name="Invested" fill="#94A3B8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="value" name="Current Value" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card-surface p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              {snapType === 'MOM' ? 'Monthly' : 'Yearly'} Profit &amp; Loss Trend
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={portfolioSeries} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="periodLabel" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: number) => formatINR(Number(val), false)} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="profitLoss"
                    name="Profit / Loss"
                    stroke="#16A34A"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="oxygenReserve"
                    name="Oxygen Reserve"
                    stroke="#0891B2"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : (
        <div className="card-surface p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            {snapType === 'MOM' ? 'Month-over-Month' : 'Year-over-Year'} Bank Balance &amp; Oxygen
            Reserve Trend
          </h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bankSeries} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="periodLabel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: number) => formatINR(Number(val), false)} />
                <Legend />
                <Bar
                  dataKey="oxygenReserve"
                  name="Oxygen Reserve"
                  stackId="bank"
                  fill="#0891B2"
                />
                <Bar
                  dataKey="availableBank"
                  name="Available Cash"
                  stackId="bank"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Historical Data Table */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          {isPortfolioMode ? (
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Invested</th>
                  <th className="px-4 py-3 text-right">Portfolio Value</th>
                  <th className="px-4 py-3 text-right">Profit / Loss</th>
                  <th className="px-4 py-3 text-right">Period Growth</th>
                  <th className="px-4 py-3 text-right">Oxygen</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPortfolio.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No {snapType} portfolio snapshots yet. Click &ldquo;Capture {snapType}{' '}
                      Snapshot Now&rdquo; to lock in today&apos;s record.
                    </td>
                  </tr>
                ) : (
                  filteredPortfolio.map((snap, idx) => {
                    const growth = portfolioSeries[idx];
                    return (
                      <tr key={snap.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-bold text-blue-800">{snap.periodLabel}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{snap.snapshotDate}</td>
                        <td className="px-4 py-3 text-right">
                          {formatINR(snap.totalInvested, false)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          {formatINR(snap.totalCurrentValue, false)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-semibold ${
                            snap.totalProfitLoss >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {formatSignedINR(snap.totalProfitLoss, false)} (
                          {formatPercent(snap.returnPercentage, true)})
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-semibold text-blue-700">
                          {idx === 0
                            ? '—'
                            : `${formatSignedINR(growth.periodGrowthAmount, false)} (${formatPercent(
                                growth.periodGrowthPercentage,
                                true
                              )})`}
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-semibold text-cyan-800">
                          {formatINR(snap.totalOxygenReserve, false)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                id: snap.id,
                                kind: 'portfolio',
                                label: snap.periodLabel,
                              })
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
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
          ) : (
            <table className="w-full min-w-[660px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Total Bank Balance</th>
                  <th className="px-4 py-3 text-right">Oxygen Reserve</th>
                  <th className="px-4 py-3 text-right">Available Cash</th>
                  <th className="px-4 py-3 text-right">Oxygen %</th>
                  <th className="px-4 py-3 text-right">Growth</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBanks.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No {snapType} bank snapshots yet.
                    </td>
                  </tr>
                ) : (
                  filteredBanks.map((snap, idx) => {
                    const growth = bankSeries[idx];
                    return (
                      <tr key={snap.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-bold text-blue-800">{snap.periodLabel}</td>
                        <td className="px-4 py-3 text-xs text-slate-500">{snap.snapshotDate}</td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          {formatINR(snap.totalBankBalance, false)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-cyan-800">
                          {formatINR(snap.totalOxygenReserve, false)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                          {formatINR(snap.totalAvailableBalance, false)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs">
                          {formatPercent(snap.effectiveOxygenPercentage)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-semibold text-blue-700">
                          {idx === 0
                            ? '—'
                            : `${formatSignedINR(growth.periodGrowthAmount, false)} (${formatPercent(
                                growth.periodGrowthPercentage,
                                true
                              )})`}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                id: snap.id,
                                kind: 'bank',
                                label: snap.periodLabel,
                              })
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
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
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete Snapshot (${deleteTarget?.label ?? ''})?`}
        message="This permanently removes the selected historical snapshot record."
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'portfolio') {
            await deletePortfolioSnapshot(deleteTarget.id);
          } else {
            await deleteBankSnapshot(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
