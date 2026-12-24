import {
  AssetCategory,
  BankAccount,
  BankBalanceSnapshot,
  PortfolioSnapshot,
  TransactionRecord,
} from '../types';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportTransactionsCsv(
  transactions: TransactionRecord[],
  banks: BankAccount[],
  assets: AssetCategory[]
): void {
  const bankMap = new Map(banks.map((b) => [b.id, `${b.bankName} - ${b.displayName}`]));
  const assetMap = new Map(assets.map((a) => [a.id, a.name]));

  const headers = [
    'Date',
    'Type',
    'Amount (INR)',
    'Source Bank',
    'Destination Bank',
    'Asset Category',
    'Description',
  ];

  const rows = transactions.map((tx) => [
    tx.transactionDate,
    tx.transactionType,
    tx.amount.toFixed(2),
    tx.bankAccountId ? bankMap.get(tx.bankAccountId) ?? '' : '',
    tx.destinationBankAccountId ? bankMap.get(tx.destinationBankAccountId) ?? '' : '',
    tx.assetCategoryId ? assetMap.get(tx.assetCategoryId) ?? '' : '',
    tx.description,
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const dateTag = new Date().toISOString().slice(0, 10);
  triggerDownload(csv, `oxygen-portfolio-transactions-${dateTag}.csv`, 'text/csv;charset=utf-8;');
}

export function exportPortfolioHistoryCsv(snapshots: PortfolioSnapshot[]): void {
  const headers = [
    'Snapshot Type',
    'Period',
    'Date',
    'Total Invested (INR)',
    'Total Current Value (INR)',
    'Profit / Loss (INR)',
    'Return (%)',
    'Total Bank Balance (INR)',
    'Oxygen Reserve (INR)',
    'Available Bank Balance (INR)',
  ];

  const rows = snapshots.map((s) => [
    s.snapshotType,
    s.periodLabel,
    s.snapshotDate,
    s.totalInvested.toFixed(2),
    s.totalCurrentValue.toFixed(2),
    s.totalProfitLoss.toFixed(2),
    s.returnPercentage.toFixed(2),
    s.totalBankBalance.toFixed(2),
    s.totalOxygenReserve.toFixed(2),
    s.availableBankBalance.toFixed(2),
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const dateTag = new Date().toISOString().slice(0, 10);
  triggerDownload(csv, `oxygen-portfolio-history-${dateTag}.csv`, 'text/csv;charset=utf-8;');
}

export function exportBankHistoryCsv(snapshots: BankBalanceSnapshot[]): void {
  const headers = [
    'Snapshot Type',
    'Period',
    'Date',
    'Total Bank Balance (INR)',
    'Total Oxygen Reserve (INR)',
    'Total Available Balance (INR)',
    'Effective Oxygen (%)',
  ];

  const rows = snapshots.map((s) => [
    s.snapshotType,
    s.periodLabel,
    s.snapshotDate,
    s.totalBankBalance.toFixed(2),
    s.totalOxygenReserve.toFixed(2),
    s.totalAvailableBalance.toFixed(2),
    s.effectiveOxygenPercentage.toFixed(2),
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const dateTag = new Date().toISOString().slice(0, 10);
  triggerDownload(csv, `oxygen-bank-history-${dateTag}.csv`, 'text/csv;charset=utf-8;');
}

export function exportFullBackupJson(payload: Record<string, unknown>): void {
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `oxygen-portfolio-backup-${dateTag}.json`,
    'application/json;charset=utf-8;'
  );
}
