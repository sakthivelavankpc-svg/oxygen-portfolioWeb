import React from 'react';
import { FileDown, Printer, FileSpreadsheet, Database } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatPercent, formatSignedINR } from '../lib/finance';
import { generateA4PortfolioPdf } from '../lib/pdfReport';
import {
  exportBankHistoryCsv,
  exportFullBackupJson,
  exportPortfolioHistoryCsv,
  exportTransactionsCsv,
} from '../lib/csvExport';

export const ReportsPage: React.FC = () => {
  const {
    summary,
    assets,
    banks,
    transactions,
    portfolioSnapshots,
    bankSnapshots,
    settings,
  } = usePortfolio();
  const { displayName } = useAuth();

  const generatedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const handleDownloadPdf = () => {
    generateA4PortfolioPdf({
      userName: displayName,
      summary,
      portfolioSnapshots,
      bankSnapshots,
    });
  };

  return (
    <div className="space-y-5">
      {/* Action Bar */}
      <div className="no-print card-surface flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">A4 PDF Reports &amp; Data Exports</h2>
          <p className="text-xs text-slate-500">
            Generate print-ready A4 PDF reports with charts &amp; tables, or export CSV/JSON
            backups.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleDownloadPdf} className="btn-orange">
            <FileDown className="h-4 w-4" />
            Download A4 PDF Report
          </button>
          <button type="button" onClick={() => window.print()} className="btn-blue">
            <Printer className="h-4 w-4" />
            Print Report
          </button>
        </div>
      </div>

      {/* CSV & Backup Export Grid */}
      <div className="no-print grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => exportTransactionsCsv(transactions, banks, assets)}
          className="card-surface flex items-center gap-3 p-4 text-left transition hover:border-blue-300 hover:bg-blue-50/40"
        >
          <FileSpreadsheet className="h-8 w-8 shrink-0 text-blue-700" />
          <div>
            <p className="text-sm font-bold text-slate-900">Transactions CSV</p>
            <p className="text-xs text-slate-500">{transactions.length} records</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => exportPortfolioHistoryCsv(portfolioSnapshots)}
          className="card-surface flex items-center gap-3 p-4 text-left transition hover:border-blue-300 hover:bg-blue-50/40"
        >
          <FileSpreadsheet className="h-8 w-8 shrink-0 text-emerald-700" />
          <div>
            <p className="text-sm font-bold text-slate-900">Portfolio History CSV</p>
            <p className="text-xs text-slate-500">{portfolioSnapshots.length} YOY/MOM snapshots</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => exportBankHistoryCsv(bankSnapshots)}
          className="card-surface flex items-center gap-3 p-4 text-left transition hover:border-blue-300 hover:bg-blue-50/40"
        >
          <FileSpreadsheet className="h-8 w-8 shrink-0 text-cyan-700" />
          <div>
            <p className="text-sm font-bold text-slate-900">Bank History CSV</p>
            <p className="text-xs text-slate-500">{bankSnapshots.length} YOY/MOM snapshots</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            exportFullBackupJson({
              exportedAt: new Date().toISOString(),
              app: 'Oxygen Portfolio',
              assets,
              banks,
              transactions,
              portfolioSnapshots,
              bankSnapshots,
              settings,
            })
          }
          className="card-surface flex items-center gap-3 p-4 text-left transition hover:border-blue-300 hover:bg-blue-50/40"
        >
          <Database className="h-8 w-8 shrink-0 text-orange-600" />
          <div>
            <p className="text-sm font-bold text-slate-900">Full JSON Backup</p>
            <p className="text-xs text-slate-500">Complete portable snapshot</p>
          </div>
        </button>
      </div>

      {/* Live Printable A4 Preview Sheet */}
      <div className="card-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-blue-700 pb-4">
          <div>
            <h3 className="text-xl font-extrabold text-blue-800">
              Oxygen Portfolio — Financial Statement
            </h3>
            <p className="text-xs text-slate-500">
              Prepared for {displayName} • Generated on {generatedDate}
            </p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            A4 Print-Ready Preview
          </span>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3.5">
            <span className="text-[11px] font-semibold text-slate-500">Portfolio Value</span>
            <p className="mt-1 text-lg font-extrabold text-slate-900">
              {formatINR(summary.totalCurrentValue, settings.showPaise)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5">
            <span className="text-[11px] font-semibold text-slate-500">Profit / Loss</span>
            <p
              className={`mt-1 text-lg font-extrabold ${
                summary.totalProfitLoss >= 0 ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {formatSignedINR(summary.totalProfitLoss, false)} (
              {formatPercent(summary.returnPercentage, true)})
            </p>
          </div>
          <div className="rounded-xl bg-cyan-50 p-3.5">
            <span className="text-[11px] font-semibold text-cyan-800">Oxygen Reserve</span>
            <p className="mt-1 text-lg font-extrabold text-cyan-900">
              {formatINR(summary.totalOxygenReserve, settings.showPaise)}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3.5">
            <span className="text-[11px] font-semibold text-emerald-800">Available Bank Cash</span>
            <p className="mt-1 text-lg font-extrabold text-emerald-900">
              {formatINR(summary.availableInvestableBalance, settings.showPaise)}
            </p>
          </div>
        </div>

        {/* Asset Allocation Summary Table */}
        <div className="print-break-inside-avoid mt-6">
          <h4 className="mb-2 text-sm font-bold text-slate-900">
            Asset Allocation (Target vs Actual)
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Asset</th>
                  <th className="px-3 py-2 text-right">Invested</th>
                  <th className="px-3 py-2 text-right">Current</th>
                  <th className="px-3 py-2 text-right">P&amp;L</th>
                  <th className="px-3 py-2 text-right">Target %</th>
                  <th className="px-3 py-2 text-right">Actual %</th>
                  <th className="px-3 py-2 text-right">Diff %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.assets.map((a) => (
                  <tr key={a.id}>
                    <td className="px-3 py-2 font-semibold text-slate-900">{a.name}</td>
                    <td className="px-3 py-2 text-right">{formatINR(a.investedAmount, false)}</td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {formatINR(a.currentValue, false)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-semibold ${
                        a.profitLoss >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {formatSignedINR(a.profitLoss, false)}
                    </td>
                    <td className="px-3 py-2 text-right">{formatPercent(a.targetPercentage)}</td>
                    <td className="px-3 py-2 text-right font-bold text-blue-700">
                      {formatPercent(a.actualPercentage)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {formatPercent(a.allocationDifference, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Oxygen & Bank Reserve Table */}
        <div className="print-break-inside-avoid mt-6">
          <h4 className="mb-2 text-sm font-bold text-slate-900">
            Bank Accounts &amp; Oxygen Emergency Reserve Details
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Bank</th>
                  <th className="px-3 py-2">Account</th>
                  <th className="px-3 py-2 text-right">Balance</th>
                  <th className="px-3 py-2 text-right">Oxygen %</th>
                  <th className="px-3 py-2 text-right">Oxygen Reserve</th>
                  <th className="px-3 py-2 text-right">Available Cash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.banks.map((b) => (
                  <tr key={b.id}>
                    <td className="px-3 py-2 font-semibold">{b.bankName}</td>
                    <td className="px-3 py-2">{b.displayName}</td>
                    <td className="px-3 py-2 text-right font-semibold">
                      {formatINR(b.currentBalance, false)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {formatPercent(b.oxygenReservePercentage)}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-cyan-800">
                      {formatINR(b.oxygenReserveAmount, false)}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                      {formatINR(b.availableBalance, false)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
