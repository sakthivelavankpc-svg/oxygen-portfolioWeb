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

/**
 * Top-level Asset Category (e.g. EQUITY, REIT, BOND, GOLD, US, or custom future categories).
 * Portfolio Target Allocation % & Rebalancing operate primarily at this level.
 * Sub-categories like REIT can set parentGroupId = EQUITY & deductFromParent = true
 * so REIT value is automatically subtracted from Equity's gross demat total (zero double-counting).
 */
export interface AssetGroup {
  id: string;
  portfolioId: string;
  name: string;
  colorHex: string;
  targetPercentage: number; // Portfolio target allocation % (0..100)
  parentGroupId?: string | null;
  deductFromParent: boolean;
  sortOrder: number;
  notes?: string;
  updatedAt: string;
}

/**
 * Individual Demat Account / Holding belonging to an AssetGroup (e.g. APPA ANGEL, PGINVIT, APPA BOND).
 * `targetPercentage` represents this Demat Account's desired Share % WITHIN its Asset Category (0..100).
 */
export interface AssetCategory {
  id: string;
  portfolioId: string;
  assetGroupId?: string | null;
  name: string;
  colorHex: string;
  targetPercentage: number; // Target share % within its Asset Category (0..100)
  investedAmount: number; // INR rupees (2 decimal precision)
  currentValue: number; // INR rupees (2 decimal precision)
  sortOrder: number;
  notes?: string;
  updatedAt: string;
}

export interface ComputedAssetMetrics extends AssetCategory {
  groupName: string;
  actualPercentage: number; // % of total portfolio
  allocationDifference: number;
  categorySharePercentage: number; // Actual share % within its Asset Category
  categoryShareDifference: number; // categorySharePercentage - targetPercentage
  categoryRebalanceAmount: number; // Add/Trim INR to reach target share % within its category
  profitLoss: number;
  returnPercentage: number;
  rebalanceAmount: number;
}

export interface ComputedAssetGroupMetrics extends AssetGroup {
  parentGroupName?: string | null;
  grossInvested: number; // Raw sum of demat accounts assigned to this category
  grossCurrentValue: number;
  deductedInvested: number; // Sub-category invested deducted (e.g. REIT deducted from EQUITY)
  deductedCurrentValue: number; // Sub-category current value deducted (e.g. REIT deducted from EQUITY)
  deductedChildNames: string[];
  netInvested: number; // grossInvested - deductedInvested (clamped >= 0)
  netCurrentValue: number; // grossCurrentValue - deductedCurrentValue (clamped >= 0)
  profitLoss: number; // netCurrentValue - netInvested
  returnPercentage: number;
  actualPercentage: number; // netCurrentValue / totalPortfolioValue * 100
  allocationDifference: number; // actualPercentage - targetPercentage
  rebalanceAmount: number; // (totalPortfolioValue * target% / 100) - netCurrentValue
  dematTargetShareSum: number; // Sum of target share % across demat accounts inside this category
  accounts: ComputedAssetMetrics[];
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
  periodLabel: string;
  snapshotDate: string;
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
  combinedNetWorth: number;
  assetGroups: ComputedAssetGroupMetrics[];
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
