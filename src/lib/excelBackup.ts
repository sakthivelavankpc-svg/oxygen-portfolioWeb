import * as XLSX from 'xlsx';
import {
  AssetCategory,
  AssetGroup,
  BankAccount,
  BankBalanceSnapshot,
  NewInvestmentPlan,
  PortfolioSnapshot,
  PortfolioSummary,
  TransactionRecord,
} from '../types';

export interface FullExcelBackupParams {
  summary: PortfolioSummary;
  assetGroups: AssetGroup[];
  assets: AssetCategory[];
  banks: BankAccount[];
  transactions: TransactionRecord[];
  portfolioSnapshots: PortfolioSnapshot[];
  bankSnapshots: BankBalanceSnapshot[];
  investmentPlan?: NewInvestmentPlan | null;
}

function autoFitColumns(rows: Record<string, unknown>[]): { wch: number }[] {
  if (rows.length === 0) return [{ wch: 18 }];
  const headers = Object.keys(rows[0]);
  return headers.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const val = row[key];
      const str = val === null || val === undefined ? '' : String(val);
      if (str.length > maxLen) maxLen = str.length;
    }
    return { wch: Math.min(42, Math.max(12, maxLen + 3)) };
  });
}

function appendSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  rows: Record<string, unknown>[]
): void {
  const safeRows = rows.length > 0 ? rows : [{ Status: 'No records yet' }];
  const ws = XLSX.utils.json_to_sheet(safeRows);
  ws['!cols'] = autoFitColumns(safeRows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
}

/**
 * Generates and downloads a complete multi-sheet Excel (.xlsx) backup
 * of the entire Oxygen Portfolio website: Summary, Asset Categories,
 * Demat Accounts, Bank & Oxygen Accounts, Transactions, and MOM/YOY History.
 */
export function exportFullBackupExcel(params: FullExcelBackupParams): void {
  const {
    summary,
    assetGroups,
    assets,
    banks,
    transactions,
    portfolioSnapshots,
    bankSnapshots,
    investmentPlan,
  } = params;

  const wb = XLSX.utils.book_new();
  const today = new Date().toISOString().slice(0, 10);

  // Sheet 1: Portfolio Summary
  const summaryRows = [
    { Metric: 'Backup Date', Value: new Date().toLocaleString('en-IN') },
    { Metric: 'Total Portfolio Current Value (INR)', Value: summary.totalCurrentValue },
    { Metric: 'Total Portfolio Invested Value (INR)', Value: summary.totalInvested },
    { Metric: 'Total Portfolio Profit / Loss (INR)', Value: summary.totalProfitLoss },
    { Metric: 'Portfolio Return (%)', Value: summary.returnPercentage },
    { Metric: 'Total Target Allocation (%)', Value: summary.totalTargetPercentage },
    { Metric: 'Total Bank Balance (INR)', Value: summary.totalBankBalance },
    { Metric: 'Total Oxygen Emergency Reserve (INR)', Value: summary.totalOxygenReserve },
    { Metric: 'Effective Oxygen Reserve (%)', Value: summary.effectiveOxygenPercentage },
    { Metric: 'Available Investable Bank Balance (INR)', Value: summary.availableInvestableBalance },
    { Metric: 'Combined Net Worth (Portfolio + Bank) (INR)', Value: summary.combinedNetWorth },
    { Metric: 'Asset Categories Count', Value: assetGroups.length },
    { Metric: 'Demat Accounts Count', Value: assets.length },
    { Metric: 'Bank Accounts Count', Value: banks.length },
    { Metric: 'Transactions Count', Value: transactions.length },
    { Metric: 'Portfolio Snapshots Count', Value: portfolioSnapshots.length },
    { Metric: 'Bank Snapshots Count', Value: bankSnapshots.length },
  ];
  appendSheet(wb, 'Portfolio Summary', summaryRows);

  // Sheet 2: Asset Categories (with REIT Deduction & Rebalance)
  const categoryRows = summary.assetGroups.map((g) => ({
    Category: g.name,
    'Parent Category': g.parentGroupName ?? '',
    'Deducted From Parent': g.deductFromParent ? 'Yes' : 'No',
    'Target Allocation (%)': g.targetPercentage,
    'Actual Allocation (%)': g.actualPercentage,
    'Allocation Diff (%)': g.allocationDifference,
    'Gross Current Value (INR)': g.grossCurrentValue,
    'Sub-Category Deducted (INR)': g.deductedCurrentValue,
    'Net Current Value (INR)': g.netCurrentValue,
    'Net Invested (INR)': g.netInvested,
    'Profit / Loss (INR)': g.profitLoss,
    'Return (%)': g.returnPercentage,
    'Rebalance Add/Trim (INR)': g.rebalanceAmount,
    'Demat Accounts Count': g.accounts.length,
    Notes: g.notes ?? '',
  }));
  appendSheet(wb, 'Asset Categories', categoryRows);

  // Sheet 3: Demat Accounts
  const dematRows = summary.assets.map((a) => ({
    'Demat Account': a.name,
    'Asset Category': a.groupName,
    'Target Share % (in Category)': a.targetPercentage,
    'Actual Share % (in Category)': a.categorySharePercentage,
    'Share Diff (%)': a.categoryShareDifference,
    'Category Rebalance (INR)': a.categoryRebalanceAmount,
    'Invested (INR)': a.investedAmount,
    'Current Value (INR)': a.currentValue,
    'Profit / Loss (INR)': a.profitLoss,
    'Return (%)': a.returnPercentage,
    Notes: a.notes ?? '',
  }));
  appendSheet(wb, 'Demat Accounts', dematRows);

  // Sheet 4: Bank Accounts & Oxygen Reserve
  const bankRows = summary.banks.map((b) => ({
    'Bank Name': b.bankName,
    'Account Display Name': b.displayName,
    Identifier: b.accountIdentifier,
    'Opening Balance (INR)': b.openingBalance,
    'Current Balance (INR)': b.currentBalance,
    'Oxygen Reserve (%)': b.oxygenReservePercentage,
    'Reserved Oxygen (INR)': b.oxygenReserveAmount,
    'Available Balance (INR)': b.availableBalance,
  }));
  appendSheet(wb, 'Bank & Oxygen', bankRows);

  // Sheet 5: Transactions Ledger
  const bankMap = new Map(banks.map((b) => [b.id, b.displayName]));
  const assetMap = new Map(assets.map((a) => [a.id, a.name]));
  const txRows = transactions.map((t) => ({
    Date: t.transactionDate,
    Type: t.transactionType,
    'Amount (INR)': t.amount,
    'Demat / Asset': t.assetCategoryId ? assetMap.get(t.assetCategoryId) ?? '' : '',
    'Bank Account': t.bankAccountId ? bankMap.get(t.bankAccountId) ?? '' : '',
    'Destination Bank': t.destinationBankAccountId
      ? bankMap.get(t.destinationBankAccountId) ?? ''
      : '',
    Description: t.description,
  }));
  appendSheet(wb, 'Transactions', txRows);

  // Sheet 6: Portfolio History (MOM / YOY)
  const pSnapRows = portfolioSnapshots.map((s) => ({
    Period: s.periodLabel,
    Type: s.snapshotType,
    Date: s.snapshotDate,
    'Invested (INR)': s.totalInvested,
    'Current Value (INR)': s.totalCurrentValue,
    'Profit / Loss (INR)': s.totalProfitLoss,
    'Return (%)': s.returnPercentage,
    'Bank Balance (INR)': s.totalBankBalance,
    'Oxygen Reserve (INR)': s.totalOxygenReserve,
    'Available Bank (INR)': s.availableBankBalance,
  }));
  appendSheet(wb, 'Portfolio History', pSnapRows);

  // Sheet 7: Bank History
  const bSnapRows = bankSnapshots.map((s) => ({
    Period: s.periodLabel,
    Type: s.snapshotType,
    Date: s.snapshotDate,
    'Total Bank Balance (INR)': s.totalBankBalance,
    'Total Oxygen Reserve (INR)': s.totalOxygenReserve,
    'Available Balance (INR)': s.totalAvailableBalance,
    'Effective Oxygen (%)': s.effectiveOxygenPercentage,
  }));
  appendSheet(wb, 'Bank History', bSnapRows);

  // Optional Sheet 8: Monthly Investment Plan
  if (investmentPlan && investmentPlan.investmentAmount > 0) {
    const planRows = investmentPlan.categories.map((c) => ({
      Category: c.name,
      Mode: investmentPlan.mode === 'smart_rebalance' ? 'Smart Rebalance' : 'Target Split %',
      'Target Allocation (%)': c.targetPercentage,
      'Current Allocation (%)': c.currentPercentage,
      'This Month Split (%)': c.splitPercentage,
      'Invest Amount (INR)': c.allocatedAmount,
      'Current Value (INR)': c.currentNetValue,
      'Projected Value (INR)': c.projectedValue,
      'Projected Allocation (%)': c.projectedPercentage,
    }));
    appendSheet(wb, 'Monthly Invest Plan', planRows);
  }

  XLSX.writeFile(wb, `Oxygen_Portfolio_Full_Backup_${today}.xlsx`);
}

/**
 * Exports just the Monthly New Investment Split Plan as a clean 2-sheet Excel workbook
 * (Category Split + Demat Account Split).
 */
export function exportInvestmentPlanExcel(plan: NewInvestmentPlan): void {
  const wb = XLSX.utils.book_new();
  const today = new Date().toISOString().slice(0, 10);

  const catRows: Record<string, unknown>[] = [];
  if (plan.oxygenAllocation) {
    catRows.push({
      'Asset Category': 'OXYGEN RESERVE (Emergency Cash)',
      'Strategy Mode': plan.mode === 'smart_rebalance' ? 'Smart Rebalance' : 'Target Split %',
      'Current Value (INR)': plan.oxygenAllocation.currentOxygenReserve,
      'Current %': plan.oxygenAllocation.currentNetWorthPercentage,
      'Target %': plan.oxygenAllocation.targetNetWorthPercentage,
      'New Investment Split %': plan.oxygenAllocation.splitPercentage,
      'Amount to Invest (INR)': plan.oxygenAllocation.allocatedAmount,
      'Projected Value (INR)': plan.oxygenAllocation.projectedOxygenReserve,
      'Projected %': plan.oxygenAllocation.projectedNetWorthPercentage,
    });
  }
  for (const c of plan.categories) {
    catRows.push({
      'Asset Category': c.name,
      'Strategy Mode': plan.mode === 'smart_rebalance' ? 'Smart Rebalance' : 'Target Split %',
      'Current Value (INR)': c.currentNetValue,
      'Current %': c.currentPercentage,
      'Target %': c.targetPercentage,
      'New Investment Split %': c.splitPercentage,
      'Amount to Invest (INR)': c.allocatedAmount,
      'Projected Value (INR)': c.projectedValue,
      'Projected %': c.projectedPercentage,
    });
  }
  appendSheet(wb, 'Category Invest Split', catRows);

  const dematRows: Record<string, unknown>[] = [];
  for (const cat of plan.categories) {
    for (const d of cat.dematSplits) {
      dematRows.push({
        'Asset Category': cat.name,
        'Demat Account': d.name,
        'Category Invest Total (INR)': cat.allocatedAmount,
        'Demat Target Share %': d.targetSharePercentage,
        'Demat Split %': d.splitPercentage,
        'Amount to Invest (INR)': d.allocatedAmount,
        'Current Value (INR)': d.currentValue,
        'Projected Value (INR)': d.projectedValue,
      });
    }
  }
  appendSheet(wb, 'Demat Account Split', dematRows);

  XLSX.writeFile(wb, `Oxygen_Monthly_Invest_Plan_${today}.xlsx`);
}
