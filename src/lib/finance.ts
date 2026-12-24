import {
  AssetCategory,
  BankAccount,
  BankBalanceSnapshot,
  ComputedAssetMetrics,
  ComputedBankMetrics,
  PortfolioSnapshot,
  PortfolioSummary,
  SnapshotGrowthPoint,
} from '../types';

/**
 * Exact fixed-point integer paise helpers to prevent IEEE-754 floating-point drift.
 * 1 Rupee = 100 Paise.
 */
export function toPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.round(rupees * 100);
}

export function fromPaise(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return Math.round(paise) / 100;
}

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Format INR using Indian numbering system: ₹1,00,000.00
 */
export function formatINR(amount: number, showPaise = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isNegative = safe < 0;
  const absPaise = Math.abs(toPaise(safe));
  const rupeesInt = Math.floor(absPaise / 100);
  const paiseInt = absPaise % 100;

  const formattedInt = formatIndianInteger(rupeesInt);
  const decimalPart = showPaise ? `.${String(paiseInt).padStart(2, '0')}` : '';
  return `${isNegative ? '-' : ''}₹${formattedInt}${decimalPart}`;
}

export function formatSignedINR(amount: number, showPaise = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (safe > 0) return `+${formatINR(safe, showPaise)}`;
  return formatINR(safe, showPaise);
}

export function formatIndianInteger(num: number): string {
  const str = String(Math.floor(Math.abs(num)));
  if (str.length <= 3) return str;
  const lastThree = str.slice(-3);
  const remaining = str.slice(0, -3);
  const grouped = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${grouped},${lastThree}`;
}

export function formatPercent(value: number, showSign = false): string {
  const safe = round2(value);
  const sign = showSign && safe > 0 ? '+' : '';
  return `${sign}${safe.toFixed(2)}%`;
}

export function maskAccountNumber(identifier: string, shouldMask: boolean): string {
  const trimmed = identifier.trim();
  if (!trimmed) return '—';
  if (!shouldMask || trimmed.length <= 4) return trimmed;
  return `•••• ${trimmed.slice(-4)}`;
}

/**
 * Calculate Oxygen Reserve & Available Balance for a single bank account.
 * Oxygen is ALWAYS emergency cash inside bank accounts, never an investment asset.
 */
export function calculateBankMetrics(bank: BankAccount): ComputedBankMetrics {
  const balancePaise = toPaise(bank.currentBalance);
  const clampedPct = Math.min(100, Math.max(0, round2(bank.oxygenReservePercentage)));
  const reservePaise = balancePaise > 0 ? Math.round((balancePaise * clampedPct) / 100) : 0;
  const availablePaise = balancePaise - reservePaise;

  return {
    ...bank,
    currentBalance: fromPaise(balancePaise),
    oxygenReservePercentage: clampedPct,
    oxygenReserveAmount: fromPaise(reservePaise),
    availableBalance: fromPaise(availablePaise),
  };
}

/**
 * Calculate portfolio asset allocation & performance metrics.
 * Portfolio Percentage = Individual Asset Value / Total Portfolio Value * 100
 * Profit/Loss = Current Value - Invested Value (deposits/withdrawals update investedValue, not P&L)
 */
export function calculatePortfolioSummary(
  assets: AssetCategory[],
  banks: BankAccount[]
): PortfolioSummary {
  // Defensive exclusion: Oxygen is NEVER an investment asset
  const investmentAssets = assets.filter(
    (a) => a.name.trim().toLowerCase() !== 'oxygen'
  );

  const totalInvestedPaise = investmentAssets.reduce(
    (sum, a) => sum + toPaise(a.investedAmount),
    0
  );
  const totalCurrentPaise = investmentAssets.reduce(
    (sum, a) => sum + toPaise(a.currentValue),
    0
  );
  const totalProfitLossPaise = totalCurrentPaise - totalInvestedPaise;
  const returnPercentage =
    totalInvestedPaise > 0
      ? round2((totalProfitLossPaise / totalInvestedPaise) * 100)
      : 0;

  const totalTargetPercentage = round2(
    investmentAssets.reduce((sum, a) => sum + round2(a.targetPercentage), 0)
  );
  const isTargetValid = Math.abs(totalTargetPercentage - 100) < 0.01;

  const computedAssets: ComputedAssetMetrics[] = investmentAssets
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((asset) => {
      const investedPaise = toPaise(asset.investedAmount);
      const currentPaise = toPaise(asset.currentValue);
      const profitLossPaise = currentPaise - investedPaise;
      const actualPercentage =
        totalCurrentPaise > 0
          ? round2((currentPaise / totalCurrentPaise) * 100)
          : 0;
      const targetPct = round2(asset.targetPercentage);
      const allocationDifference = round2(actualPercentage - targetPct);
      const assetReturnPct =
        investedPaise > 0 ? round2((profitLossPaise / investedPaise) * 100) : 0;

      const targetValuePaise = Math.round((totalCurrentPaise * targetPct) / 100);
      const rebalancePaise = targetValuePaise - currentPaise;

      return {
        ...asset,
        investedAmount: fromPaise(investedPaise),
        currentValue: fromPaise(currentPaise),
        targetPercentage: targetPct,
        actualPercentage,
        allocationDifference,
        profitLoss: fromPaise(profitLossPaise),
        returnPercentage: assetReturnPct,
        rebalanceAmount: fromPaise(rebalancePaise),
      };
    });

  // Bank & Oxygen calculations — strictly NO double-counting
  const computedBanks = banks.map(calculateBankMetrics);
  const totalBankPaise = computedBanks.reduce(
    (sum, b) => sum + toPaise(b.currentBalance),
    0
  );
  const totalOxygenPaise = computedBanks.reduce(
    (sum, b) => sum + toPaise(b.oxygenReserveAmount),
    0
  );
  const totalAvailablePaise = totalBankPaise - totalOxygenPaise;
  const effectiveOxygenPercentage =
    totalBankPaise > 0 ? round2((totalOxygenPaise / totalBankPaise) * 100) : 0;

  // Combined Net Worth = Investment Portfolio + Total Bank Balance
  // (Oxygen is already a reserved slice of Total Bank Balance, so it is NEVER added again)
  const combinedNetWorthPaise = totalCurrentPaise + totalBankPaise;

  return {
    totalInvested: fromPaise(totalInvestedPaise),
    totalCurrentValue: fromPaise(totalCurrentPaise),
    totalProfitLoss: fromPaise(totalProfitLossPaise),
    returnPercentage,
    totalTargetPercentage,
    isTargetValid,
    totalBankBalance: fromPaise(totalBankPaise),
    totalOxygenReserve: fromPaise(totalOxygenPaise),
    availableInvestableBalance: fromPaise(totalAvailablePaise),
    effectiveOxygenPercentage,
    combinedNetWorth: fromPaise(combinedNetWorthPaise),
    assets: computedAssets,
    banks: computedBanks,
  };
}

/**
 * Pure state transitions for transactions — ensures deposits/withdrawals/transfers
 * NEVER fabricate investment profit or loss.
 */
export function applyBankDeposit(bank: BankAccount, amount: number): BankAccount {
  const newBalancePaise = toPaise(bank.currentBalance) + toPaise(amount);
  return { ...bank, currentBalance: fromPaise(newBalancePaise) };
}

export function applyBankWithdrawal(bank: BankAccount, amount: number): BankAccount {
  const newBalancePaise = toPaise(bank.currentBalance) - toPaise(amount);
  return { ...bank, currentBalance: fromPaise(newBalancePaise) };
}

export function applyBankTransfer(
  banks: BankAccount[],
  sourceId: string,
  destId: string,
  amount: number
): BankAccount[] {
  if (sourceId === destId) {
    throw new Error('Source and destination bank accounts must be different.');
  }
  const amountPaise = toPaise(amount);
  if (amountPaise <= 0) {
    throw new Error('Transfer amount must be greater than zero.');
  }
  const hasSource = banks.some((b) => b.id === sourceId);
  const hasDest = banks.some((b) => b.id === destId);
  if (!hasSource || !hasDest) {
    throw new Error('Both source and destination bank accounts must exist.');
  }

  return banks.map((b) => {
    if (b.id === sourceId) {
      return { ...b, currentBalance: fromPaise(toPaise(b.currentBalance) - amountPaise) };
    }
    if (b.id === destId) {
      return { ...b, currentBalance: fromPaise(toPaise(b.currentBalance) + amountPaise) };
    }
    return b;
  });
}

/**
 * Investment Buy: adds equal amount to BOTH investedAmount AND currentValue,
 * so the act of depositing/buying does NOT create artificial profit or loss.
 */
export function applyAssetBuy(asset: AssetCategory, amount: number): AssetCategory {
  const deltaPaise = toPaise(amount);
  return {
    ...asset,
    investedAmount: fromPaise(toPaise(asset.investedAmount) + deltaPaise),
    currentValue: fromPaise(toPaise(asset.currentValue) + deltaPaise),
  };
}

/**
 * Investment Sell: reduces currentValue by sold amount and proportionally reduces
 * investedAmount (or caps at 0) so realized withdrawal doesn't distort remaining cost basis.
 */
export function applyAssetSell(asset: AssetCategory, amount: number): AssetCategory {
  const sellPaise = toPaise(amount);
  const currentPaise = toPaise(asset.currentValue);
  const investedPaise = toPaise(asset.investedAmount);
  const newCurrentPaise = Math.max(0, currentPaise - sellPaise);

  let newInvestedPaise = investedPaise;
  if (currentPaise > 0) {
    const soldFraction = Math.min(1, sellPaise / currentPaise);
    newInvestedPaise = Math.max(0, Math.round(investedPaise * (1 - soldFraction)));
  } else {
    newInvestedPaise = Math.max(0, investedPaise - sellPaise);
  }

  return {
    ...asset,
    investedAmount: fromPaise(newInvestedPaise),
    currentValue: fromPaise(newCurrentPaise),
  };
}

/**
 * Market Valuation Update: changes ONLY currentValue, leaving investedAmount untouched,
 * which accurately measures true investment profit or loss.
 */
export function applyAssetValuationUpdate(
  asset: AssetCategory,
  newCurrentValue: number
): AssetCategory {
  return {
    ...asset,
    currentValue: fromPaise(Math.max(0, toPaise(newCurrentValue))),
  };
}

/**
 * Calculate MOM / YOY period-over-period growth from immutable snapshots.
 */
export function calculatePortfolioGrowthSeries(
  snapshots: PortfolioSnapshot[]
): SnapshotGrowthPoint[] {
  const sorted = snapshots
    .slice()
    .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));

  return sorted.map((snap, idx) => {
    const prev = idx > 0 ? sorted[idx - 1] : null;
    const currPaise = toPaise(snap.totalCurrentValue);
    const prevPaise = prev ? toPaise(prev.totalCurrentValue) : currPaise;
    const growthPaise = prev ? currPaise - prevPaise : 0;
    const growthPct =
      prev && prevPaise > 0 ? round2((growthPaise / prevPaise) * 100) : 0;

    return {
      periodLabel: snap.periodLabel,
      snapshotDate: snap.snapshotDate,
      value: snap.totalCurrentValue,
      invested: snap.totalInvested,
      profitLoss: snap.totalProfitLoss,
      bankBalance: snap.totalBankBalance,
      oxygenReserve: snap.totalOxygenReserve,
      availableBank: snap.availableBankBalance,
      periodGrowthAmount: fromPaise(growthPaise),
      periodGrowthPercentage: growthPct,
    };
  });
}

export function calculateBankGrowthSeries(
  snapshots: BankBalanceSnapshot[]
): SnapshotGrowthPoint[] {
  const sorted = snapshots
    .slice()
    .sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));

  return sorted.map((snap, idx) => {
    const prev = idx > 0 ? sorted[idx - 1] : null;
    const currPaise = toPaise(snap.totalBankBalance);
    const prevPaise = prev ? toPaise(prev.totalBankBalance) : currPaise;
    const growthPaise = prev ? currPaise - prevPaise : 0;
    const growthPct =
      prev && prevPaise > 0 ? round2((growthPaise / prevPaise) * 100) : 0;

    return {
      periodLabel: snap.periodLabel,
      snapshotDate: snap.snapshotDate,
      value: snap.totalBankBalance,
      invested: 0,
      profitLoss: 0,
      bankBalance: snap.totalBankBalance,
      oxygenReserve: snap.totalOxygenReserve,
      availableBank: snap.totalAvailableBalance,
      periodGrowthAmount: fromPaise(growthPaise),
      periodGrowthPercentage: growthPct,
    };
  });
}
