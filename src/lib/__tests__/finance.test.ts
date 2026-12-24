import { describe, expect, it } from 'vitest';
import {
  applyAssetBuy,
  applyAssetSell,
  applyAssetValuationUpdate,
  applyBankDeposit,
  applyBankTransfer,
  applyBankWithdrawal,
  calculateBankGrowthSeries,
  calculateBankMetrics,
  calculatePortfolioGrowthSeries,
  analyzeStorageAndRetention,
  calculateNewInvestmentPlan,
  calculatePortfolioSummary,
  formatINR,
  formatIndianInteger,
  formatSignedINR,
  fromPaise,
  maskAccountNumber,
  toPaise,
} from '../finance';
import {
  AssetCategory,
  AssetGroup,
  BankAccount,
  BankBalanceSnapshot,
  PortfolioSnapshot,
} from '../../types';

const now = '2026-12-24T00:00:00Z';

describe('Oxygen Portfolio — Financial Calculation Engine', () => {
  it('formats Indian Rupees accurately with Indian number grouping', () => {
    expect(formatINR(100000)).toBe('₹1,00,000.00');
    expect(formatINR(2763800, false)).toBe('₹27,63,800');
    expect(formatINR(12345678.9)).toBe('₹1,23,45,678.90');
    expect(formatINR(-40955, false)).toBe('-₹40,955');
    expect(formatSignedINR(47535, false)).toBe('+₹47,535');
    expect(formatIndianInteger(10000000)).toBe('1,00,00,000');
  });

  it('avoids IEEE-754 floating-point rounding errors using integer paise', () => {
    expect(fromPaise(toPaise(0.1) + toPaise(0.2))).toBe(0.3);
    expect(fromPaise(toPaise(19999.99) + toPaise(0.01))).toBe(20000);
  });

  it('calculates per-bank Oxygen reserve and available balance exactly as specified', () => {
    const bankA: BankAccount = {
      id: 'bank-a',
      bankName: 'SBI',
      displayName: 'Bank Account A',
      accountIdentifier: '1234567890',
      openingBalance: 100000,
      currentBalance: 100000,
      oxygenReservePercentage: 20,
      isActive: true,
      updatedAt: now,
    };
    const bankB: BankAccount = {
      id: 'bank-b',
      bankName: 'HDFC',
      displayName: 'Bank Account B',
      accountIdentifier: '9876543210',
      openingBalance: 50000,
      currentBalance: 50000,
      oxygenReservePercentage: 10,
      isActive: true,
      updatedAt: now,
    };

    expect(calculateBankMetrics(bankA).oxygenReserveAmount).toBe(20000);
    expect(calculateBankMetrics(bankA).availableBalance).toBe(80000);
    expect(calculateBankMetrics(bankB).oxygenReserveAmount).toBe(5000);
    expect(calculateBankMetrics(bankB).availableBalance).toBe(45000);

    const summary = calculatePortfolioSummary([], [bankA, bankB]);
    expect(summary.totalBankBalance).toBe(150000);
    expect(summary.totalOxygenReserve).toBe(25000);
    expect(summary.availableInvestableBalance).toBe(125000);
    expect(summary.combinedNetWorth).toBe(150000);
  });

  it('deducts REIT sub-category value from EQUITY total with zero double-counting and computes per-demat share %', () => {
    const groups: AssetGroup[] = [
      {
        id: 'g-eq',
        portfolioId: 'p1',
        name: 'EQUITY',
        colorHex: '#4F86F7',
        targetPercentage: 50,
        deductFromParent: false,
        sortOrder: 1,
        updatedAt: now,
      },
      {
        id: 'g-reit',
        portfolioId: 'p1',
        name: 'REIT',
        colorHex: '#B589F6',
        targetPercentage: 20,
        parentGroupId: 'g-eq',
        deductFromParent: true,
        sortOrder: 2,
        updatedAt: now,
      },
      {
        id: 'g-bond',
        portfolioId: 'p1',
        name: 'BOND',
        colorHex: '#F2B452',
        targetPercentage: 30,
        deductFromParent: false,
        sortOrder: 3,
        updatedAt: now,
      },
    ];

    const demats: AssetCategory[] = [
      {
        id: 'd-pginvit',
        portfolioId: 'p1',
        assetGroupId: 'g-reit',
        name: 'PGINVIT',
        colorHex: '#B589F6',
        targetPercentage: 100,
        investedAmount: 600000,
        currentValue: 500000,
        sortOrder: 1,
        updatedAt: now,
      },
      {
        id: 'd-appa-angel',
        portfolioId: 'p1',
        assetGroupId: 'g-eq',
        name: 'APPA ANGEL',
        colorHex: '#4F86F7',
        targetPercentage: 40,
        investedAmount: 800000,
        currentValue: 900000,
        sortOrder: 2,
        updatedAt: now,
      },
      {
        id: 'd-amma-angel',
        portfolioId: 'p1',
        assetGroupId: 'g-eq',
        name: 'AMMA ANGEL',
        colorHex: '#2563EB',
        targetPercentage: 60,
        investedAmount: 1000000,
        currentValue: 1100000,
        sortOrder: 3,
        updatedAt: now,
      },
      {
        id: 'd-appa-bond',
        portfolioId: 'p1',
        assetGroupId: 'g-bond',
        name: 'APPA BOND',
        colorHex: '#F2B452',
        targetPercentage: 100,
        investedAmount: 500000,
        currentValue: 500000,
        sortOrder: 4,
        updatedAt: now,
      },
    ];

    const summary = calculatePortfolioSummary(demats, [], groups);
    const eq = summary.assetGroups.find((g) => g.id === 'g-eq')!;
    const reit = summary.assetGroups.find((g) => g.id === 'g-reit')!;
    const bond = summary.assetGroups.find((g) => g.id === 'g-bond')!;

    // Gross Equity = 9,00,000 + 11,00,000 = 20,00,000; minus REIT 5,00,000 = Net Equity 15,00,000
    expect(eq.grossCurrentValue).toBe(2000000);
    expect(eq.deductedCurrentValue).toBe(500000);
    expect(eq.netCurrentValue).toBe(1500000);
    expect(reit.netCurrentValue).toBe(500000);
    expect(bond.netCurrentValue).toBe(500000);

    // Total Portfolio = 15L (Net Equity) + 5L (REIT) + 5L (Bond) = 25,00,000 (NO double counting!)
    expect(summary.totalCurrentValue).toBe(2500000);
    expect(eq.actualPercentage).toBe(60); // 15L / 25L
    expect(reit.actualPercentage).toBe(20); // 5L / 25L
    expect(bond.actualPercentage).toBe(20); // 5L / 25L

    // Category rebalance: Equity target 50% of 25L = 12.5L -> Trim 2.5L
    expect(eq.rebalanceAmount).toBe(-250000);
    expect(bond.rebalanceAmount).toBe(250000);

    // Per-Demat share % within EQUITY (gross 20L): APPA ANGEL = 9L/20L = 45% (target 40% -> trim 1L)
    const appaAngel = eq.accounts.find((a) => a.id === 'd-appa-angel')!;
    expect(appaAngel.categorySharePercentage).toBe(45);
    expect(appaAngel.categoryShareDifference).toBe(5);
    expect(appaAngel.categoryRebalanceAmount).toBe(-100000);
  });

  it('prevents duplicate balance entries during bank-to-bank transfers', () => {
    const banks: BankAccount[] = [
      {
        id: 'b1',
        bankName: 'SBI',
        displayName: 'Primary',
        accountIdentifier: '1111',
        openingBalance: 100000,
        currentBalance: 100000,
        oxygenReservePercentage: 20,
        isActive: true,
        updatedAt: now,
      },
      {
        id: 'b2',
        bankName: 'ICICI',
        displayName: 'Secondary',
        accountIdentifier: '2222',
        openingBalance: 50000,
        currentBalance: 50000,
        oxygenReservePercentage: 10,
        isActive: true,
        updatedAt: now,
      },
    ];

    const updated = applyBankTransfer(banks, 'b1', 'b2', 30000);
    expect(updated[0].currentBalance).toBe(70000);
    expect(updated[1].currentBalance).toBe(80000);
    expect(calculatePortfolioSummary([], updated).totalBankBalance).toBe(150000);
    expect(() => applyBankTransfer(banks, 'b1', 'b1', 1000)).toThrow();
  });

  it('does not treat deposits, withdrawals, or buys as investment profit or loss', () => {
    const baseAsset: AssetCategory = {
      id: 'a1',
      portfolioId: 'p1',
      name: 'Gold',
      colorHex: '#F8DC4E',
      targetPercentage: 100,
      investedAmount: 100000,
      currentValue: 110000,
      sortOrder: 1,
      updatedAt: now,
    };

    const afterBuy = applyAssetBuy(baseAsset, 50000);
    expect(afterBuy.currentValue - afterBuy.investedAmount).toBe(10000);

    const afterGain = applyAssetValuationUpdate(afterBuy, 175000);
    expect(afterGain.currentValue - afterGain.investedAmount).toBe(25000);

    const afterSell = applyAssetSell(afterGain, 35000);
    expect(afterSell.currentValue).toBe(140000);
    expect(afterSell.investedAmount).toBe(120000);

    const bank: BankAccount = {
      id: 'b1',
      bankName: 'SBI',
      displayName: 'Main',
      accountIdentifier: '9999',
      openingBalance: 50000,
      currentBalance: 50000,
      oxygenReservePercentage: 20,
      isActive: true,
      updatedAt: now,
    };
    const afterWdr = applyBankWithdrawal(applyBankDeposit(bank, 25000), 10000);
    expect(afterWdr.currentBalance).toBe(65000);
  });

  it('computes MOM/YOY growth and masks account numbers', () => {
    const snaps: PortfolioSnapshot[] = [
      {
        id: 's1',
        snapshotType: 'YOY',
        periodLabel: '2025',
        snapshotDate: '2025-12-31',
        totalInvested: 1800000,
        totalCurrentValue: 2000000,
        totalProfitLoss: 200000,
        returnPercentage: 11.11,
        totalBankBalance: 200000,
        totalOxygenReserve: 40000,
        availableBankBalance: 160000,
        assetBreakdown: [],
        createdAt: now,
      },
      {
        id: 's2',
        snapshotType: 'YOY',
        periodLabel: '2026',
        snapshotDate: '2026-12-24',
        totalInvested: 2200000,
        totalCurrentValue: 2500000,
        totalProfitLoss: 300000,
        returnPercentage: 13.64,
        totalBankBalance: 260000,
        totalOxygenReserve: 52000,
        availableBankBalance: 208000,
        assetBreakdown: [],
        createdAt: now,
      },
    ];
    expect(calculatePortfolioGrowthSeries(snaps)[1].periodGrowthPercentage).toBe(25);

    const bankSnaps: BankBalanceSnapshot[] = [
      {
        id: 'bs1',
        snapshotType: 'MOM',
        periodLabel: '2026-11',
        snapshotDate: '2026-11-30',
        totalBankBalance: 200000,
        totalOxygenReserve: 40000,
        totalAvailableBalance: 160000,
        effectiveOxygenPercentage: 20,
        bankBreakdown: [],
        createdAt: now,
      },
      {
        id: 'bs2',
        snapshotType: 'MOM',
        periodLabel: '2026-12',
        snapshotDate: '2026-12-24',
        totalBankBalance: 240000,
        totalOxygenReserve: 48000,
        totalAvailableBalance: 192000,
        effectiveOxygenPercentage: 20,
        bankBreakdown: [],
        createdAt: now,
      },
    ];
    expect(calculateBankGrowthSeries(bankSnaps)[1].periodGrowthPercentage).toBe(20);
    expect(maskAccountNumber('123456789012', true)).toBe('•••• 9012');
  });
});


describe('New Monthly Investment Split & Retention Analysis', () => {
  it('splits a new monthly investment accurately by target % and smart rebalance', () => {
    const groups = [
      { id: 'g-eq', portfolioId: 'p1', name: 'EQUITY', colorHex: '#4F86F7', targetPercentage: 40, deductFromParent: false, sortOrder: 1, updatedAt: '' },
      { id: 'g-reit', portfolioId: 'p1', name: 'REIT', colorHex: '#B589F6', targetPercentage: 10, parentGroupId: 'g-eq', deductFromParent: true, sortOrder: 2, updatedAt: '' },
      { id: 'g-bond', portfolioId: 'p1', name: 'BOND', colorHex: '#F2B452', targetPercentage: 25, deductFromParent: false, sortOrder: 3, updatedAt: '' },
      { id: 'g-gold', portfolioId: 'p1', name: 'GOLD', colorHex: '#EAB308', targetPercentage: 10, deductFromParent: false, sortOrder: 4, updatedAt: '' },
      { id: 'g-us', portfolioId: 'p1', name: 'US', colorHex: '#14B8A6', targetPercentage: 15, deductFromParent: false, sortOrder: 5, updatedAt: '' },
    ];
    const assets = [
      { id: 'a1', portfolioId: 'p1', assetGroupId: 'g-eq', name: 'APPA ANGEL', colorHex: '#4F86F7', targetPercentage: 60, investedAmount: 500000, currentValue: 600000, sortOrder: 1, updatedAt: '' },
      { id: 'a2', portfolioId: 'p1', assetGroupId: 'g-eq', name: 'KS ANGEL', colorHex: '#4F86F7', targetPercentage: 40, investedAmount: 400000, currentValue: 400000, sortOrder: 2, updatedAt: '' },
      { id: 'a3', portfolioId: 'p1', assetGroupId: 'g-reit', name: 'PGINVIT', colorHex: '#B589F6', targetPercentage: 100, investedAmount: 200000, currentValue: 200000, sortOrder: 3, updatedAt: '' },
    ];

    const summary = calculatePortfolioSummary(assets, [], groups);
    const targetPlan = calculateNewInvestmentPlan(summary, 100000, 'target_split', false);
    expect(targetPlan.categories.find((c) => c.name === 'EQUITY')?.allocatedAmount).toBe(40000);
    expect(targetPlan.categories.find((c) => c.name === 'REIT')?.allocatedAmount).toBe(10000);
    expect(targetPlan.categories.find((c) => c.name === 'BOND')?.allocatedAmount).toBe(25000);
    expect(targetPlan.categories.find((c) => c.name === 'GOLD')?.allocatedAmount).toBe(10000);
    expect(targetPlan.categories.find((c) => c.name === 'US')?.allocatedAmount).toBe(15000);

    // Per-demat split inside EQUITY (60% / 40% of 40,000)
    const eqSplits = targetPlan.categories.find((c) => c.name === 'EQUITY')?.dematSplits ?? [];
    expect(eqSplits[0]?.allocatedAmount).toBe(24000);
    expect(eqSplits[1]?.allocatedAmount).toBe(16000);

    // Smart rebalance should direct new money to underweight BOND/GOLD/US first
    const smartPlan = calculateNewInvestmentPlan(summary, 100000, 'smart_rebalance', false);
    const smartSum = smartPlan.categories.reduce((s, c) => s + c.allocatedAmount, 0);
    expect(smartSum).toBe(100000);
    expect(smartPlan.categories.find((c) => c.name === 'BOND')?.allocatedAmount).toBeGreaterThan(0);
  });

  it('detects old transactions older than 1 year and triggers warning', () => {
    const report = analyzeStorageAndRetention({
      assetGroups: [],
      assets: [],
      banks: [],
      transactions: [
        { id: 't1', transactionType: 'BANK_DEPOSIT', amount: 1000, transactionDate: '2024-01-10', description: 'Old', createdAt: '' },
        { id: 't2', transactionType: 'BANK_DEPOSIT', amount: 2000, transactionDate: '2026-12-01', description: 'Recent', createdAt: '' },
      ],
      portfolioSnapshots: [],
      bankSnapshots: [],
      retentionYears: 1,
      autoDeleteOldData: false,
      referenceDate: new Date('2026-12-24T00:00:00Z'),
    });
    expect(report.limitMb).toBe(500);
    expect(report.expiredTransactionsCount).toBe(1);
    expect(report.totalExpiredCount).toBe(1);
    expect(report.shouldWarn).toBe(true);
  });
});


describe('Net Worth Oxygen Target & Per-Bank Amount/Percent Allocation', () => {
  it('calculates Oxygen target from Total Net Worth (% and fixed ₹) and supports per-bank fixed ₹ reserves', () => {
    const groups = [
      { id: 'g-eq', portfolioId: 'p1', name: 'EQUITY', colorHex: '#4F86F7', targetPercentage: 100, deductFromParent: false, sortOrder: 1, updatedAt: '' },
    ];
    const assets = [
      { id: 'a1', portfolioId: 'p1', assetGroupId: 'g-eq', name: 'APPA ANGEL', colorHex: '#4F86F7', targetPercentage: 100, investedAmount: 2000000, currentValue: 2500000, sortOrder: 1, updatedAt: '' },
    ];
    const banks = [
      {
        id: 'b1',
        bankName: 'SBI',
        displayName: 'SBI Salary',
        accountIdentifier: '1234',
        openingBalance: 300000,
        currentBalance: 300000,
        oxygenReservePercentage: 0,
        oxygenMode: 'amount' as const,
        oxygenFixedAmount: 150000,
        isActive: true,
        updatedAt: '',
      },
      {
        id: 'b2',
        bankName: 'HDFC',
        displayName: 'HDFC Savings',
        accountIdentifier: '5678',
        openingBalance: 200000,
        currentBalance: 200000,
        oxygenReservePercentage: 25,
        oxygenMode: 'percent' as const,
        isActive: true,
        updatedAt: '',
      },
    ];

    // Total Net Worth = 25,00,000 (Portfolio) + 5,00,000 (Banks) = 30,00,000
    // 10% of Total Net Worth = 3,00,000 target
    // Bank Oxygen = 1,50,000 (SBI fixed) + 50,000 (HDFC 25%) = 2,00,000 -> Gap = -1,00,000
    const s1 = calculatePortfolioSummary(assets, banks, groups, {
      mode: 'percent',
      targetPercent: 10,
      targetAmount: 0,
    });
    expect(s1.combinedNetWorth).toBe(3000000);
    expect(s1.oxygenTargetAmount).toBe(300000);
    expect(s1.totalOxygenReserve).toBe(200000);
    expect(s1.oxygenGapAmount).toBe(-100000);
    expect(s1.banks[0].oxygenReserveAmount).toBe(150000);
    expect(s1.banks[0].oxygenReservePercentage).toBe(50);
    expect(s1.banks[1].oxygenReserveAmount).toBe(50000);

    // Fixed ₹ Target mode: ₹1,80,000 -> Surplus = +₹20,000, Target % of NW = 6%
    const s2 = calculatePortfolioSummary(assets, banks, groups, {
      mode: 'amount',
      targetPercent: 10,
      targetAmount: 180000,
    });
    expect(s2.oxygenTargetAmount).toBe(180000);
    expect(s2.oxygenTargetNetWorthPercent).toBe(6);
    expect(s2.oxygenGapAmount).toBe(20000);
  });
});


describe('New Investment Split Including Oxygen Money (from Oxygen Tab)', () => {
  it('splits new monthly money across Oxygen Reserve and EQUITY/REIT/BOND/GOLD/US', () => {
    const groups = [
      { id: 'g-eq', portfolioId: 'p1', name: 'EQUITY', colorHex: '#4F86F7', targetPercentage: 18, deductFromParent: false, sortOrder: 1, updatedAt: '' },
      { id: 'g-reit', portfolioId: 'p1', name: 'REIT', colorHex: '#B589F6', targetPercentage: 6, parentGroupId: 'g-eq', deductFromParent: true, sortOrder: 2, updatedAt: '' },
      { id: 'g-bond', portfolioId: 'p1', name: 'BOND', colorHex: '#F2B452', targetPercentage: 50, deductFromParent: false, sortOrder: 3, updatedAt: '' },
      { id: 'g-gold', portfolioId: 'p1', name: 'GOLD', colorHex: '#EAB308', targetPercentage: 8, deductFromParent: false, sortOrder: 4, updatedAt: '' },
      { id: 'g-us', portfolioId: 'p1', name: 'US', colorHex: '#14B8A6', targetPercentage: 18, deductFromParent: false, sortOrder: 5, updatedAt: '' },
    ];
    const assets = [
      { id: 'a1', portfolioId: 'p1', assetGroupId: 'g-eq', name: 'EQUITY TOTAL', colorHex: '#4F86F7', targetPercentage: 100, investedAmount: 1800000, currentValue: 1840769, sortOrder: 1, updatedAt: '' },
      { id: 'a2', portfolioId: 'p1', assetGroupId: 'g-reit', name: 'PGINVIT', colorHex: '#B589F6', targetPercentage: 100, investedAmount: 610900, currentValue: 574294.2, sortOrder: 2, updatedAt: '' },
      { id: 'a3', portfolioId: 'p1', assetGroupId: 'g-bond', name: 'BOND TOTAL', colorHex: '#F2B452', targetPercentage: 100, investedAmount: 566080.87, currentValue: 566080.87, sortOrder: 3, updatedAt: '' },
      { id: 'a4', portfolioId: 'p1', assetGroupId: 'g-us', name: 'KS IND MONEY US', colorHex: '#14B8A6', targetPercentage: 100, investedAmount: 41713, currentValue: 38827, sortOrder: 4, updatedAt: '' },
    ];
    const banks = [
      {
        id: 'b1',
        bankName: 'SBI',
        displayName: 'Primary Bank',
        accountIdentifier: '1234',
        openingBalance: 28513,
        currentBalance: 28513,
        oxygenReservePercentage: 78.87,
        oxygenMode: 'amount' as const,
        oxygenFixedAmount: 22488.5,
        isActive: true,
        updatedAt: '',
      },
    ];

    const summary = calculatePortfolioSummary(assets, banks, groups, {
      mode: 'percent',
      targetPercent: 20,
      targetAmount: 0,
    });

    // ₹50,000 new money with 20% Oxygen target -> ₹10,000 Oxygen + ₹40,000 across 5 categories
    const plan = calculateNewInvestmentPlan(summary, 50000, 'target_split', true);
    expect(plan.oxygenAllocation?.allocatedAmount).toBe(10000);
    expect(plan.oxygenAllocation?.splitPercentage).toBe(20);
    expect(plan.categories.find((c) => c.name === 'EQUITY')?.allocatedAmount).toBe(7200);
    expect(plan.categories.find((c) => c.name === 'REIT')?.allocatedAmount).toBe(2400);
    expect(plan.categories.find((c) => c.name === 'BOND')?.allocatedAmount).toBe(20000);
    expect(plan.categories.find((c) => c.name === 'GOLD')?.allocatedAmount).toBe(3200);
    expect(plan.categories.find((c) => c.name === 'US')?.allocatedAmount).toBe(7200);

    const totalSum =
      (plan.oxygenAllocation?.allocatedAmount ?? 0) +
      plan.categories.reduce((s, c) => s + c.allocatedAmount, 0);
    expect(totalSum).toBe(50000);

    // Smart Rebalance mode also sums to exact ₹50,000 and allocates heavily to underweight Oxygen
    const smart = calculateNewInvestmentPlan(summary, 50000, 'smart_rebalance', true);
    const smartSum =
      (smart.oxygenAllocation?.allocatedAmount ?? 0) +
      smart.categories.reduce((s, c) => s + c.allocatedAmount, 0);
    expect(smartSum).toBe(50000);
    expect(smart.oxygenAllocation?.allocatedAmount).toBeGreaterThan(10000);
  });
});
