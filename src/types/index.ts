export type NavigationTab =
  | 'dashboard'
  | 'portfolio'
  | 'assets'
  | 'banks'
  | 'oxygen'
  | 'transactions'
  | 'history'
  | 'reports'
  | 'settings';

export type TransactionType =
  | 'BANK_DEPOSIT'
  | 'BANK_WITHDRAWAL'
  | 'BANK_TRANSFER'
  | 'ASSET_BUY'
  | 'ASSET_SELL'
  | 'ASSET_VALUATION';

export type SnapshotType = 'MOM' | 'YOY';

export interface AssetCategory {
  id: string;
  portfolioId: string;
  name: string;
  colorHex: string;
  targetPercentage: number; // 0 to 100
  investedAmount: number; // INR rupees (2 decimal precision)
  currentValue: number; // INR rupees (2 decimal precision)
  sortOrder: number;
  notes?: string;
  updatedAt: string;
}

export interface ComputedAssetMetrics extends AssetCategory {
  actualPercentage: number;
  allocationDifference: number; // actual - target
  profitLoss: number; // currentValue - investedAmount
  returnPercentage: number; // (profitLoss / investedAmount) * 100
  rebalanceAmount: number; // targetValue - currentValue (+ means buy, - means trim)
}

export interface BankAccount {
  id: string;
  bankName: string;
  displayName: string;
  accountIdentifier: string;
  openingBalance: number;
  currentBalance: number;
  oxygenReservePercentage: number; // 0 to 100
  isActive: boolean;
  updatedAt: string;
}

export interface ComputedBankMetrics extends BankAccount {
  oxygenReserveAmount: number;
  availableBalance: number;
}

export interface TransactionRecord {
  id: string;
  transactionType: TransactionType;
  amount: number;
  transactionDate: string; // YYYY-MM-DD
  bankAccountId?: string | null;
  destinationBankAccountId?: string | null;
  assetCategoryId?: string | null;
  description: string;
  createdAt: string;
}

export interface AssetSnapshotItem {
  assetId: string;
  name: string;
  colorHex: string;
  investedAmount: number;
  currentValue: number;
  targetPercentage: number;
  actualPercentage: number;
  profitLoss: number;
}

export interface PortfolioSnapshot {
  id: string;
  snapshotType: SnapshotType;
  periodLabel: string; // 'YYYY-MM' for MOM, 'YYYY' for YOY
  snapshotDate: string; // 'YYYY-MM-DD'
  totalInvested: number;
  totalCurrentValue: number;
  totalProfitLoss: number;
  returnPercentage: number;
  totalBankBalance: number;
  totalOxygenReserve: number;
  availableBankBalance: number;
  assetBreakdown: AssetSnapshotItem[];
  createdAt: string;
}

export interface BankSnapshotItem {
  bankAccountId: string;
  bankName: string;
  displayName: string;
  balance: number;
  oxygenReservePercentage: number;
  oxygenReserveAmount: number;
  availableBalance: number;
}

export interface BankBalanceSnapshot {
  id: string;
  snapshotType: SnapshotType;
  periodLabel: string;
  snapshotDate: string;
  totalBankBalance: number;
  totalOxygenReserve: number;
  totalAvailableBalance: number;
  effectiveOxygenPercentage: number;
  bankBreakdown: BankSnapshotItem[];
  createdAt: string;
}

export interface ApplicationSettings {
  maskAccountNumbers: boolean;
  showPaise: boolean;
  defaultHistoryView: SnapshotType;
  themeMode: 'light' | 'dark';
}

export interface PortfolioSummary {
  totalInvested: number;
  totalCurrentValue: number;
  totalProfitLoss: number;
  returnPercentage: number;
  totalTargetPercentage: number;
  isTargetValid: boolean;
  totalBankBalance: number;
  totalOxygenReserve: number;
  availableInvestableBalance: number;
  effectiveOxygenPercentage: number;
  combinedNetWorth: number; // totalCurrentValue + totalBankBalance (Oxygen is inside bank balance — NEVER double-counted!)
  assets: ComputedAssetMetrics[];
  banks: ComputedBankMetrics[];
}

export interface SnapshotGrowthPoint {
  periodLabel: string;
  snapshotDate: string;
  value: number;
  invested: number;
  profitLoss: number;
  bankBalance: number;
  oxygenReserve: number;
  availableBank: number;
  periodGrowthAmount: number;
  periodGrowthPercentage: number;
}
