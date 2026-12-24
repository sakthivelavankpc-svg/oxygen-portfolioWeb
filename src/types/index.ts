export type NavigationTab =
  | 'dashboard'
  | 'portfolio'
  | 'invest'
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

export type DataRetentionYears = 0 | 1 | 2;

export type InvestmentSplitMode = 'target_split' | 'smart_rebalance';

export type OxygenAllocationMode = 'percent' | 'amount';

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

export interface DematInvestmentAllocation {
  assetId: string;
  name: string;
  colorHex: string;
  currentValue: number;
  targetSharePercentage: number;
  splitPercentage: number;
  allocatedAmount: number;
  projectedValue: number;
}

export interface CategoryInvestmentAllocation {
  groupId: string;
  name: string;
  colorHex: string;
  currentNetValue: number;
  currentPercentage: number;
  targetPercentage: number;
  splitPercentage: number; // % of THIS month's new investment going to this category
  allocatedAmount: number; // Exact INR to invest in this category
  projectedValue: number;
  projectedPercentage: number;
  dematSplits: DematInvestmentAllocation[];
}

export interface OxygenInvestmentAllocation {
  currentOxygenReserve: number;
  currentNetWorthPercentage: number;
  targetOxygenAmount: number;
  targetNetWorthPercentage: number;
  shortfallBefore: number;
  splitPercentage: number; // % of THIS month's new money going to Oxygen
  allocatedAmount: number; // Exact INR to add to Oxygen Reserve
  projectedOxygenReserve: number;
  projectedNetWorthPercentage: number;
}

export interface NewInvestmentPlan {
  investmentAmount: number;
  mode: InvestmentSplitMode;
  includeOxygen: boolean;
  currentPortfolioValue: number;
  projectedPortfolioValue: number;
  oxygenAllocation: OxygenInvestmentAllocation | null;
  categories: CategoryInvestmentAllocation[];
}

export interface StorageRetentionReport {
  limitMb: number; // 500 MB Supabase Free Tier
  estimatedUsedMb: number;
  usagePercentage: number;
  totalRows: number;
  retentionYears: DataRetentionYears;
  autoDeleteOldData: boolean;
  cutoffDateIso: string | null;
  expiredTransactionsCount: number;
  expiredPortfolioSnapshotsCount: number;
  expiredBankSnapshotsCount: number;
  totalExpiredCount: number;
  expiringSoonCount: number; // Records within 30 days of reaching 1yr/2yr limit
  oldestRecordDate: string | null;
  shouldWarn: boolean;
}

export interface BankAccount {
  id: string;
  bankName: string;
  displayName: string;
  accountIdentifier: string;
  openingBalance: number;
  currentBalance: number;
  oxygenReservePercentage: number; // 0 to 100
  oxygenMode?: OxygenAllocationMode; // 'percent' (default) or 'amount'
  oxygenFixedAmount?: number; // Exact INR when oxygenMode === 'amount'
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
  dataRetentionYears: DataRetentionYears;
  autoDeleteOldData: boolean;
  oxygenTargetMode: OxygenAllocationMode;
  oxygenTargetPercent: number;
  oxygenTargetAmount: number;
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
  oxygenTargetAmount: number;
  oxygenTargetNetWorthPercent: number;
  oxygenActualNetWorthPercent: number;
  oxygenGapAmount: number;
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
