import {
  AssetCategory,
  AssetGroup,
  BankAccount,
  BankBalanceSnapshot,
  CategoryInvestmentAllocation,
  ComputedAssetGroupMetrics,
  ComputedAssetMetrics,
  ComputedBankMetrics,
  DataRetentionYears,
  DematInvestmentAllocation,
  InvestmentSplitMode,
  NewInvestmentPlan,
  OxygenAllocationMode,
  OxygenInvestmentAllocation,
  PortfolioSnapshot,
  PortfolioSummary,
  SnapshotGrowthPoint,
  StorageRetentionReport,
  TransactionRecord,
} from '../types';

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

export function calculateBankMetrics(bank: BankAccount): ComputedBankMetrics {
  const balancePaise = toPaise(bank.currentBalance);
  const mode: OxygenAllocationMode = bank.oxygenMode === 'amount' ? 'amount' : 'percent';

  let reservePaise = 0;
  let effectivePct = 0;

  if (mode === 'amount' && typeof bank.oxygenFixedAmount === 'number') {
    const requestedPaise = Math.max(0, toPaise(bank.oxygenFixedAmount));
    reservePaise = balancePaise > 0 ? Math.min(balancePaise, requestedPaise) : 0;
    effectivePct = balancePaise > 0 ? round2((reservePaise / balancePaise) * 100) : 0;
  } else {
    effectivePct = Math.min(100, Math.max(0, round2(bank.oxygenReservePercentage)));
    reservePaise = balancePaise > 0 ? Math.round((balancePaise * effectivePct) / 100) : 0;
  }

  const availablePaise = balancePaise - reservePaise;

  return {
    ...bank,
    oxygenMode: mode,
    oxygenFixedAmount:
      mode === 'amount' ? fromPaise(reservePaise) : bank.oxygenFixedAmount,
    currentBalance: fromPaise(balancePaise),
    oxygenReservePercentage: effectivePct,
    oxygenReserveAmount: fromPaise(reservePaise),
    availableBalance: fromPaise(availablePaise),
  };
}

function computeNetWorthOxygenMetrics(
  combinedNetWorthPaise: number,
  totalOxygenPaise: number,
  oxygenConfig: { mode: OxygenAllocationMode; targetPercent: number; targetAmount: number }
) {
  let targetPaise = 0;
  if (oxygenConfig.mode === 'amount') {
    targetPaise = Math.max(0, toPaise(oxygenConfig.targetAmount));
  } else {
    const pct = Math.min(100, Math.max(0, round2(oxygenConfig.targetPercent)));
    targetPaise =
      combinedNetWorthPaise > 0 ? Math.round((combinedNetWorthPaise * pct) / 100) : 0;
  }

  const oxygenTargetNetWorthPercent =
    combinedNetWorthPaise > 0
      ? round2((targetPaise / combinedNetWorthPaise) * 100)
      : oxygenConfig.mode === 'percent'
        ? round2(oxygenConfig.targetPercent)
        : 0;
  const oxygenActualNetWorthPercent =
    combinedNetWorthPaise > 0 ? round2((totalOxygenPaise / combinedNetWorthPaise) * 100) : 0;

  return {
    oxygenTargetAmount: fromPaise(targetPaise),
    oxygenTargetNetWorthPercent,
    oxygenActualNetWorthPercent,
    oxygenGapAmount: fromPaise(totalOxygenPaise - targetPaise),
  };
}

/**
 * Helper to infer a matching Asset Group ID for legacy/unassigned demat accounts
 * when groups exist.
 */
export function inferGroupIdForAccount(
  accountName: string,
  groups: AssetGroup[]
): string | null {
  if (groups.length === 0) return null;
  const upper = accountName.trim().toUpperCase();
  const findByName = (key: string) =>
    groups.find((g) => g.name.trim().toUpperCase() === key)?.id ?? null;

  if (upper.includes('REIT') || upper.includes('INVIT')) {
    return findByName('REIT') ?? groups[0].id;
  }
  if (upper.includes('BOND')) {
    return findByName('BOND') ?? groups[0].id;
  }
  if (upper.includes('GOLD') || upper.includes('SGB')) {
    return findByName('GOLD') ?? groups[0].id;
  }
  if (
    upper.includes('US') ||
    upper.includes('IND MONEY') ||
    upper.includes('INDMONEY') ||
    upper.includes('FOREIGN')
  ) {
    return findByName('US') ?? groups[0].id;
  }
  return findByName('EQUITY') ?? groups[0].id;
}

/**
 * Calculate portfolio summary across:
 * 1) Top-level Asset Categories (AssetGroup: EQUITY, REIT, BOND, GOLD, US, + custom)
 *    - Sub-categories with deductFromParent = true (e.g. REIT -> EQUITY) are automatically
 *      subtracted from their parent category's gross total to prevent double-counting.
 *    - Portfolio Target % & Rebalancing operate on these net Asset Category values.
 * 2) Demat Accounts (AssetCategory) inside each Asset Category
 *    - Each Demat Account tracks its own Target Share % & Rebalance amount within its category.
 * 3) Bank Accounts & Oxygen Emergency Reserve (strictly separated from investments).
 */
export function calculatePortfolioSummary(
  assets: AssetCategory[],
  banks: BankAccount[],
  assetGroups: AssetGroup[] = [],
  oxygenConfig: {
    mode: OxygenAllocationMode;
    targetPercent: number;
    targetAmount: number;
  } = { mode: 'percent', targetPercent: 10, targetAmount: 0 }
): PortfolioSummary {
  const investmentAccounts = assets.filter(
    (a) => a.name.trim().toLowerCase() !== 'oxygen'
  );
  const validGroups = assetGroups
    .filter((g) => g.name.trim().toLowerCase() !== 'oxygen')
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  // Bank & Oxygen calculations — strictly NO double-counting
  const computedBanks = banks.map(calculateBankMetrics);
  const totalBankPaise = computedBanks.reduce((sum, b) => sum + toPaise(b.currentBalance), 0);
  const totalOxygenPaise = computedBanks.reduce(
    (sum, b) => sum + toPaise(b.oxygenReserveAmount),
    0
  );
  const totalAvailablePaise = totalBankPaise - totalOxygenPaise;
  const effectiveOxygenPercentage =
    totalBankPaise > 0 ? round2((totalOxygenPaise / totalBankPaise) * 100) : 0;

  // Backward-compatible flat mode when no AssetGroups are provided
  if (validGroups.length === 0) {
    const totalInvestedPaise = investmentAccounts.reduce(
      (sum, a) => sum + toPaise(a.investedAmount),
      0
    );
    const totalCurrentPaise = investmentAccounts.reduce(
      (sum, a) => sum + toPaise(a.currentValue),
      0
    );
    const totalProfitLossPaise = totalCurrentPaise - totalInvestedPaise;
    const returnPercentage =
      totalInvestedPaise > 0 ? round2((totalProfitLossPaise / totalInvestedPaise) * 100) : 0;
    const totalTargetPercentage = round2(
      investmentAccounts.reduce((sum, a) => sum + round2(a.targetPercentage), 0)
    );

    const computedAssets: ComputedAssetMetrics[] = investmentAccounts
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((asset) => {
        const investedPaise = toPaise(asset.investedAmount);
        const currentPaise = toPaise(asset.currentValue);
        const profitLossPaise = currentPaise - investedPaise;
        const actualPercentage =
          totalCurrentPaise > 0 ? round2((currentPaise / totalCurrentPaise) * 100) : 0;
        const targetPct = round2(asset.targetPercentage);
        const targetValuePaise = Math.round((totalCurrentPaise * targetPct) / 100);
        return {
          ...asset,
          groupName: 'Uncategorized',
          investedAmount: fromPaise(investedPaise),
          currentValue: fromPaise(currentPaise),
          targetPercentage: targetPct,
          actualPercentage,
          allocationDifference: round2(actualPercentage - targetPct),
          categorySharePercentage: actualPercentage,
          categoryShareDifference: round2(actualPercentage - targetPct),
          categoryRebalanceAmount: fromPaise(targetValuePaise - currentPaise),
          profitLoss: fromPaise(profitLossPaise),
          returnPercentage:
            investedPaise > 0 ? round2((profitLossPaise / investedPaise) * 100) : 0,
          rebalanceAmount: fromPaise(targetValuePaise - currentPaise),
        };
      });

    return {
      totalInvested: fromPaise(totalInvestedPaise),
      totalCurrentValue: fromPaise(totalCurrentPaise),
      totalProfitLoss: fromPaise(totalProfitLossPaise),
      returnPercentage,
      totalTargetPercentage,
      isTargetValid: Math.abs(totalTargetPercentage - 100) < 0.01,
      totalBankBalance: fromPaise(totalBankPaise),
      totalOxygenReserve: fromPaise(totalOxygenPaise),
      availableInvestableBalance: fromPaise(totalAvailablePaise),
      effectiveOxygenPercentage,
      combinedNetWorth: fromPaise(totalCurrentPaise + totalBankPaise),
      ...computeNetWorthOxygenMetrics(
        totalCurrentPaise + totalBankPaise,
        totalOxygenPaise,
        oxygenConfig
      ),
      assetGroups: [],
      assets: computedAssets,
      banks: computedBanks,
    };
  }

  // ── HIERARCHICAL MODE: Asset Categories + Demat Accounts + Sub-Category Deduction ──
  const groupMap = new Map(validGroups.map((g) => [g.id, g]));
  const accountsByGroup = new Map<string, AssetCategory[]>();
  validGroups.forEach((g) => accountsByGroup.set(g.id, []));

  for (const acc of investmentAccounts) {
    const resolvedGroupId =
      acc.assetGroupId && groupMap.has(acc.assetGroupId)
        ? acc.assetGroupId
        : inferGroupIdForAccount(acc.name, validGroups);
    if (resolvedGroupId && accountsByGroup.has(resolvedGroupId)) {
      accountsByGroup.get(resolvedGroupId)!.push(acc);
    }
  }

  // Pass 1: Compute gross totals per Asset Group
  const grossByGroup = new Map<string, { investedPaise: number; currentPaise: number }>();
  for (const g of validGroups) {
    const list = accountsByGroup.get(g.id) ?? [];
    const investedPaise = list.reduce((s, a) => s + toPaise(a.investedAmount), 0);
    const currentPaise = list.reduce((s, a) => s + toPaise(a.currentValue), 0);
    grossByGroup.set(g.id, { investedPaise, currentPaise });
  }

  // Pass 2: Accumulate sub-category deductions (e.g. REIT deducted from EQUITY)
  const deductionsByParent = new Map<
    string,
    { investedPaise: number; currentPaise: number; childNames: string[] }
  >();
  for (const g of validGroups) {
    if (g.deductFromParent && g.parentGroupId && groupMap.has(g.parentGroupId)) {
      const childGross = grossByGroup.get(g.id) ?? { investedPaise: 0, currentPaise: 0 };
      const existing = deductionsByParent.get(g.parentGroupId) ?? {
        investedPaise: 0,
        currentPaise: 0,
        childNames: [],
      };
      existing.investedPaise += childGross.investedPaise;
      existing.currentPaise += childGross.currentPaise;
      existing.childNames.push(g.name);
      deductionsByParent.set(g.parentGroupId, existing);
    }
  }

  // Pass 3: Compute Net totals per Asset Group & Overall Portfolio Totals (zero double-counting!)
  const netByGroup = new Map<
    string,
    {
      grossInvestedPaise: number;
      grossCurrentPaise: number;
      deductedInvestedPaise: number;
      deductedCurrentPaise: number;
      netInvestedPaise: number;
      netCurrentPaise: number;
      childNames: string[];
    }
  >();

  let totalInvestedPaise = 0;
  let totalCurrentPaise = 0;

  for (const g of validGroups) {
    const gross = grossByGroup.get(g.id) ?? { investedPaise: 0, currentPaise: 0 };
    const ded = deductionsByParent.get(g.id) ?? {
      investedPaise: 0,
      currentPaise: 0,
      childNames: [],
    };
    const netInvestedPaise = Math.max(0, gross.investedPaise - ded.investedPaise);
    const netCurrentPaise = Math.max(0, gross.currentPaise - ded.currentPaise);

    netByGroup.set(g.id, {
      grossInvestedPaise: gross.investedPaise,
      grossCurrentPaise: gross.currentPaise,
      deductedInvestedPaise: ded.investedPaise,
      deductedCurrentPaise: ded.currentPaise,
      netInvestedPaise,
      netCurrentPaise,
      childNames: ded.childNames,
    });

    totalInvestedPaise += netInvestedPaise;
    totalCurrentPaise += netCurrentPaise;
  }

  const totalProfitLossPaise = totalCurrentPaise - totalInvestedPaise;
  const returnPercentage =
    totalInvestedPaise > 0 ? round2((totalProfitLossPaise / totalInvestedPaise) * 100) : 0;
  const totalTargetPercentage = round2(
    validGroups.reduce((sum, g) => sum + round2(g.targetPercentage), 0)
  );
  const isTargetValid = Math.abs(totalTargetPercentage - 100) < 0.01;

  // Pass 4: Build ComputedAssetGroupMetrics & per-Demat ComputedAssetMetrics
  const allComputedAssets: ComputedAssetMetrics[] = [];
  const computedGroups: ComputedAssetGroupMetrics[] = validGroups.map((g) => {
    const net = netByGroup.get(g.id)!;
    const groupPLPaise = net.netCurrentPaise - net.netInvestedPaise;
    const groupReturnPct =
      net.netInvestedPaise > 0 ? round2((groupPLPaise / net.netInvestedPaise) * 100) : 0;
    const actualPct =
      totalCurrentPaise > 0 ? round2((net.netCurrentPaise / totalCurrentPaise) * 100) : 0;
    const targetPct = round2(g.targetPercentage);
    const targetValuePaise = Math.round((totalCurrentPaise * targetPct) / 100);
    const rebalancePaise = targetValuePaise - net.netCurrentPaise;

    const groupAccountsRaw = (accountsByGroup.get(g.id) ?? [])
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const dematTargetShareSum = round2(
      groupAccountsRaw.reduce((sum, a) => sum + round2(a.targetPercentage), 0)
    );

    const computedGroupAccounts: ComputedAssetMetrics[] = groupAccountsRaw.map((acc) => {
      const invPaise = toPaise(acc.investedAmount);
      const curPaise = toPaise(acc.currentValue);
      const plPaise = curPaise - invPaise;
      const portfolioPct =
        totalCurrentPaise > 0 ? round2((curPaise / totalCurrentPaise) * 100) : 0;
      const catSharePct =
        net.grossCurrentPaise > 0 ? round2((curPaise / net.grossCurrentPaise) * 100) : 0;
      const dematTargetPct = round2(acc.targetPercentage);
      const dematTargetValPaise = Math.round((net.grossCurrentPaise * dematTargetPct) / 100);
      const dematRebalancePaise = dematTargetValPaise - curPaise;

      const computed: ComputedAssetMetrics = {
        ...acc,
        assetGroupId: g.id,
        groupName: g.name,
        investedAmount: fromPaise(invPaise),
        currentValue: fromPaise(curPaise),
        targetPercentage: dematTargetPct,
        actualPercentage: portfolioPct,
        allocationDifference: round2(catSharePct - dematTargetPct),
        categorySharePercentage: catSharePct,
        categoryShareDifference: round2(catSharePct - dematTargetPct),
        categoryRebalanceAmount: fromPaise(dematRebalancePaise),
        profitLoss: fromPaise(plPaise),
        returnPercentage: invPaise > 0 ? round2((plPaise / invPaise) * 100) : 0,
        rebalanceAmount: fromPaise(dematRebalancePaise),
      };
      allComputedAssets.push(computed);
      return computed;
    });

    return {
      ...g,
      parentGroupName: g.parentGroupId ? groupMap.get(g.parentGroupId)?.name ?? null : null,
      grossInvested: fromPaise(net.grossInvestedPaise),
      grossCurrentValue: fromPaise(net.grossCurrentPaise),
      deductedInvested: fromPaise(net.deductedInvestedPaise),
      deductedCurrentValue: fromPaise(net.deductedCurrentPaise),
      deductedChildNames: net.childNames,
      netInvested: fromPaise(net.netInvestedPaise),
      netCurrentValue: fromPaise(net.netCurrentPaise),
      profitLoss: fromPaise(groupPLPaise),
      returnPercentage: groupReturnPct,
      targetPercentage: targetPct,
      actualPercentage: actualPct,
      allocationDifference: round2(actualPct - targetPct),
      rebalanceAmount: fromPaise(rebalancePaise),
      dematTargetShareSum,
      accounts: computedGroupAccounts,
    };
  });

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
    combinedNetWorth: fromPaise(totalCurrentPaise + totalBankPaise),
    ...computeNetWorthOxygenMetrics(
      totalCurrentPaise + totalBankPaise,
      totalOxygenPaise,
      oxygenConfig
    ),
    assetGroups: computedGroups,
    assets: allComputedAssets,
    banks: computedBanks,
  };
}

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

export function applyAssetBuy(asset: AssetCategory, amount: number): AssetCategory {
  const deltaPaise = toPaise(amount);
  return {
    ...asset,
    investedAmount: fromPaise(toPaise(asset.investedAmount) + deltaPaise),
    currentValue: fromPaise(toPaise(asset.currentValue) + deltaPaise),
  };
}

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

export function applyAssetValuationUpdate(
  asset: AssetCategory,
  newCurrentValue: number
): AssetCategory {
  return {
    ...asset,
    currentValue: fromPaise(Math.max(0, toPaise(newCurrentValue))),
  };
}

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


/**
 * Distributes a total integer-paise amount across weighted items so the sum of
 * allocated paise matches `totalPaise` exactly (zero rounding drift).
 */
function distributePaiseByWeights(totalPaise: number, weights: number[]): number[] {
  if (totalPaise <= 0 || weights.length === 0) {
    return weights.map(() => 0);
  }
  const safeWeights = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const sumWeights = safeWeights.reduce((s, w) => s + w, 0);
  if (sumWeights <= 0) {
    return weights.map(() => 0);
  }

  const raw = safeWeights.map((w) => (totalPaise * w) / sumWeights);
  const floors = raw.map((r) => Math.floor(r));
  let remainder = totalPaise - floors.reduce((s, v) => s + v, 0);

  const remainders = raw
    .map((r, idx) => ({ idx, frac: r - floors[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder && i < remainders.length; i++) {
    floors[remainders[i].idx] += 1;
  }
  return floors;
}

/**
 * Calculates how a new monthly investment amount should be split across
 * Asset Categories (EQUITY, REIT, BOND, GOLD, US, + custom) and down into
 * each Demat Account inside each category.
 *
 * Modes:
 * - 'target_split': Splits new money strictly by each category's Target Allocation %.
 * - 'smart_rebalance': Directs new money toward underweight categories first so the
 *   portfolio moves toward its target split without selling existing holdings.
 */
export function calculateNewInvestmentPlan(
  summary: PortfolioSummary,
  newInvestmentAmount: number,
  mode: InvestmentSplitMode = 'target_split',
  includeOxygen = true
): NewInvestmentPlan {
  const safeAmountPaise = Math.max(0, toPaise(newInvestmentAmount));
  const currentTotalPaise = toPaise(summary.totalCurrentValue);
  const currentNetWorthPaise = toPaise(summary.combinedNetWorth);
  const projectedNetWorthPaise = currentNetWorthPaise + safeAmountPaise;
  const currentOxygenPaise = toPaise(summary.totalOxygenReserve);
  const targetOxygenNowPaise = toPaise(summary.oxygenTargetAmount);
  const oxygenTargetNwPct = Math.min(100, Math.max(0, round2(summary.oxygenTargetNetWorthPercent)));
  const groups = summary.assetGroups;

  const shouldIncludeOxygen =
    includeOxygen && (targetOxygenNowPaise > 0 || oxygenTargetNwPct > 0);

  if (groups.length === 0 && !shouldIncludeOxygen) {
    return {
      investmentAmount: fromPaise(safeAmountPaise),
      mode,
      includeOxygen: shouldIncludeOxygen,
      currentPortfolioValue: summary.totalCurrentValue,
      projectedPortfolioValue: fromPaise(currentTotalPaise + safeAmountPaise),
      oxygenAllocation: null,
      categories: [],
    };
  }

  let allocatedOxygenPaise = 0;
  let allocatedGroupPaise: number[] = groups.map(() => 0);

  if (safeAmountPaise > 0) {
    if (shouldIncludeOxygen) {
      if (mode === 'smart_rebalance') {
        // Compute projected Net Worth targets for Oxygen AND each investment category
        const projectedTargetOxygenPaise =
          oxygenTargetNwPct > 0
            ? Math.max(
                targetOxygenNowPaise,
                Math.round((projectedNetWorthPaise * oxygenTargetNwPct) / 100)
              )
            : targetOxygenNowPaise;
        const oxygenShortfall = Math.max(0, projectedTargetOxygenPaise - currentOxygenPaise);
        const targetInvestmentPoolPaise = Math.max(
          0,
          projectedNetWorthPaise - projectedTargetOxygenPaise
        );
        const catShortfalls = groups.map((g) => {
          const catTarget = Math.round(
            (targetInvestmentPoolPaise * round2(g.targetPercentage)) / 100
          );
          return Math.max(0, catTarget - toPaise(g.netCurrentValue));
        });
        const allShortfalls = [oxygenShortfall, ...catShortfalls];
        const totalShortfall = allShortfalls.reduce((s, v) => s + v, 0);

        if (totalShortfall > 0) {
          const dist = distributePaiseByWeights(safeAmountPaise, allShortfalls);
          allocatedOxygenPaise = dist[0] ?? 0;
          allocatedGroupPaise = dist.slice(1);
        } else {
          // Everything already at target -> fall back to pure split
          const oxSharePaise = Math.round((safeAmountPaise * oxygenTargetNwPct) / 100);
          allocatedOxygenPaise = oxSharePaise;
          const remainingForCats = Math.max(0, safeAmountPaise - allocatedOxygenPaise);
          const catWeights = groups.map((g) => Math.max(0, round2(g.targetPercentage)));
          allocatedGroupPaise = distributePaiseByWeights(remainingForCats, catWeights);
        }
      } else {
        // Target Split % mode:
        // Allocate Oxygen's Net Worth Target % (capped at remaining shortfall so Oxygen is not over-funded)
        const projectedTargetOxygenPaise =
          oxygenTargetNwPct > 0
            ? Math.max(
                targetOxygenNowPaise,
                Math.round((projectedNetWorthPaise * oxygenTargetNwPct) / 100)
              )
            : targetOxygenNowPaise;
        const remainingShortfall = Math.max(0, projectedTargetOxygenPaise - currentOxygenPaise);
        const rawOxPaise = Math.round((safeAmountPaise * oxygenTargetNwPct) / 100);
        allocatedOxygenPaise = remainingShortfall > 0 ? Math.min(rawOxPaise, remainingShortfall) : 0;

        const remainingForCats = Math.max(0, safeAmountPaise - allocatedOxygenPaise);
        const catWeights = groups.map((g) => Math.max(0, round2(g.targetPercentage)));
        allocatedGroupPaise = distributePaiseByWeights(remainingForCats, catWeights);
      }
    } else {
      // Investment-only mode (Oxygen toggle OFF)
      let weights: number[];
      if (mode === 'smart_rebalance') {
        const projectedPortfolioOnlyPaise = currentTotalPaise + safeAmountPaise;
        const shortfalls = groups.map((g) => {
          const targetProjectedPaise = Math.round(
            (projectedPortfolioOnlyPaise * round2(g.targetPercentage)) / 100
          );
          return Math.max(0, targetProjectedPaise - toPaise(g.netCurrentValue));
        });
        const totalShortfall = shortfalls.reduce((s, v) => s + v, 0);
        weights =
          totalShortfall > 0
            ? shortfalls
            : groups.map((g) => Math.max(0, round2(g.targetPercentage)));
      } else {
        weights = groups.map((g) => Math.max(0, round2(g.targetPercentage)));
      }
      allocatedGroupPaise = distributePaiseByWeights(safeAmountPaise, weights);
    }
  }

  const totalInvestmentAllocPaise = allocatedGroupPaise.reduce((s, v) => s + v, 0);
  const projectedPortfolioPaise = currentTotalPaise + totalInvestmentAllocPaise;

  const oxygenAllocation: OxygenInvestmentAllocation | null = shouldIncludeOxygen
    ? {
        currentOxygenReserve: summary.totalOxygenReserve,
        currentNetWorthPercentage: summary.oxygenActualNetWorthPercent,
        targetOxygenAmount: summary.oxygenTargetAmount,
        targetNetWorthPercentage: oxygenTargetNwPct,
        shortfallBefore: fromPaise(Math.max(0, targetOxygenNowPaise - currentOxygenPaise)),
        splitPercentage:
          safeAmountPaise > 0 ? round2((allocatedOxygenPaise / safeAmountPaise) * 100) : 0,
        allocatedAmount: fromPaise(allocatedOxygenPaise),
        projectedOxygenReserve: fromPaise(currentOxygenPaise + allocatedOxygenPaise),
        projectedNetWorthPercentage:
          projectedNetWorthPaise > 0
            ? round2(((currentOxygenPaise + allocatedOxygenPaise) / projectedNetWorthPaise) * 100)
            : 0,
      }
    : null;

  const categories: CategoryInvestmentAllocation[] = groups.map((g, idx) => {
    const allocPaise = allocatedGroupPaise[idx] ?? 0;
    const currentNetPaise = toPaise(g.netCurrentValue);
    const projectedNetPaise = currentNetPaise + allocPaise;
    const splitPct = safeAmountPaise > 0 ? round2((allocPaise / safeAmountPaise) * 100) : 0;
    const projectedPct =
      projectedPortfolioPaise > 0
        ? round2((projectedNetPaise / projectedPortfolioPaise) * 100)
        : 0;

    // Split this category's new investment across its Demat Accounts
    const accounts = g.accounts;
    const hasCustomDematTargets = accounts.some((a) => round2(a.targetPercentage) > 0);
    const dematWeights = hasCustomDematTargets
      ? accounts.map((a) => Math.max(0, round2(a.targetPercentage)))
      : accounts.map(() => 1);
    const dematAllocPaise = distributePaiseByWeights(allocPaise, dematWeights);

    const dematSplits: DematInvestmentAllocation[] = accounts.map((acc, aIdx) => {
      const dAllocPaise = dematAllocPaise[aIdx] ?? 0;
      const dCurPaise = toPaise(acc.currentValue);
      return {
        assetId: acc.id,
        name: acc.name,
        colorHex: acc.colorHex,
        currentValue: acc.currentValue,
        targetSharePercentage: round2(acc.targetPercentage),
        splitPercentage: allocPaise > 0 ? round2((dAllocPaise / allocPaise) * 100) : 0,
        allocatedAmount: fromPaise(dAllocPaise),
        projectedValue: fromPaise(dCurPaise + dAllocPaise),
      };
    });

    return {
      groupId: g.id,
      name: g.name,
      colorHex: g.colorHex,
      currentNetValue: g.netCurrentValue,
      currentPercentage: g.actualPercentage,
      targetPercentage: g.targetPercentage,
      splitPercentage: splitPct,
      allocatedAmount: fromPaise(allocPaise),
      projectedValue: fromPaise(projectedNetPaise),
      projectedPercentage: projectedPct,
      dematSplits,
    };
  });

  return {
    investmentAmount: fromPaise(safeAmountPaise),
    mode,
    includeOxygen: shouldIncludeOxygen,
    currentPortfolioValue: summary.totalCurrentValue,
    projectedPortfolioValue: fromPaise(projectedPortfolioPaise),
    oxygenAllocation,
    categories,
  };
}

/**
 * Estimates Supabase Free Tier (500 MB) storage usage and identifies old historical
 * transactions & snapshots older than 1 year or 2 years (or expiring within 30 days)
 * so the user receives a proactive warning and can download an Excel backup before cleanup.
 */
export function analyzeStorageAndRetention(params: {
  assetGroups: AssetGroup[];
  assets: AssetCategory[];
  banks: BankAccount[];
  transactions: TransactionRecord[];
  portfolioSnapshots: PortfolioSnapshot[];
  bankSnapshots: BankBalanceSnapshot[];
  retentionYears: DataRetentionYears;
  autoDeleteOldData: boolean;
  referenceDate?: Date;
}): StorageRetentionReport {
  const {
    assetGroups,
    assets,
    banks,
    transactions,
    portfolioSnapshots,
    bankSnapshots,
    retentionYears,
    autoDeleteOldData,
    referenceDate = new Date(),
  } = params;

  const limitMb = 500;
  const totalRows =
    assetGroups.length +
    assets.length +
    banks.length +
    transactions.length +
    portfolioSnapshots.length +
    bankSnapshots.length;

  // Estimate PostgreSQL footprint (JSON payload + ~2.5x index/WAL overhead + ~2.4 MB base schema)
  const payloadBytes = JSON.stringify({
    assetGroups,
    assets,
    banks,
    transactions,
    portfolioSnapshots,
    bankSnapshots,
  }).length;
  const estimatedUsedMb = round2(2.4 + (payloadBytes * 2.5) / (1024 * 1024));
  const usagePercentage = round2(Math.min(100, (estimatedUsedMb / limitMb) * 100));

  const datedRecords: string[] = [
    ...transactions.map((t) => t.transactionDate),
    ...portfolioSnapshots.map((s) => s.snapshotDate),
    ...bankSnapshots.map((s) => s.snapshotDate),
  ]
    .filter((d) => Boolean(d))
    .sort();

  const oldestRecordDate = datedRecords.length > 0 ? datedRecords[0] : null;

  if (retentionYears === 0) {
    return {
      limitMb,
      estimatedUsedMb,
      usagePercentage,
      totalRows,
      retentionYears,
      autoDeleteOldData: false,
      cutoffDateIso: null,
      expiredTransactionsCount: 0,
      expiredPortfolioSnapshotsCount: 0,
      expiredBankSnapshotsCount: 0,
      totalExpiredCount: 0,
      expiringSoonCount: 0,
      oldestRecordDate,
      shouldWarn: usagePercentage >= 75,
    };
  }

  const cutoff = new Date(referenceDate);
  cutoff.setFullYear(cutoff.getFullYear() - retentionYears);
  const cutoffDateIso = cutoff.toISOString().slice(0, 10);

  const soonCutoff = new Date(cutoff);
  soonCutoff.setDate(soonCutoff.getDate() + 30);
  const soonDateIso = soonCutoff.toISOString().slice(0, 10);

  const expiredTransactionsCount = transactions.filter(
    (t) => t.transactionDate && t.transactionDate < cutoffDateIso
  ).length;
  const expiredPortfolioSnapshotsCount = portfolioSnapshots.filter(
    (s) => s.snapshotDate && s.snapshotDate < cutoffDateIso
  ).length;
  const expiredBankSnapshotsCount = bankSnapshots.filter(
    (s) => s.snapshotDate && s.snapshotDate < cutoffDateIso
  ).length;

  const totalExpiredCount =
    expiredTransactionsCount + expiredPortfolioSnapshotsCount + expiredBankSnapshotsCount;

  const expiringSoonCount = datedRecords.filter(
    (d) => d >= cutoffDateIso && d <= soonDateIso
  ).length;

  return {
    limitMb,
    estimatedUsedMb,
    usagePercentage,
    totalRows,
    retentionYears,
    autoDeleteOldData,
    cutoffDateIso,
    expiredTransactionsCount,
    expiredPortfolioSnapshotsCount,
    expiredBankSnapshotsCount,
    totalExpiredCount,
    expiringSoonCount,
    oldestRecordDate,
    shouldWarn: totalExpiredCount > 0 || expiringSoonCount > 0 || usagePercentage >= 75,
  };
}
