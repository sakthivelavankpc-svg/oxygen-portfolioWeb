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
  calculatePortfolioSummary,
  formatINR,
  formatIndianInteger,
  formatSignedINR,
  fromPaise,
  maskAccountNumber,
  toPaise,
} from '../finance';
import { AssetCategory, BankAccount, BankBalanceSnapshot, PortfolioSnapshot } from '../../types';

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
    const sum = fromPaise(toPaise(0.1) + toPaise(0.2));
    expect(sum).toBe(0.3);
    const precise = fromPaise(toPaise(19999.99) + toPaise(0.01));
    expect(precise).toBe(20000);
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

    const resA = calculateBankMetrics(bankA);
    expect(resA.oxygenReserveAmount).toBe(20000);
    expect(resA.availableBalance).toBe(80000);

    const resB = calculateBankMetrics(bankB);
    expect(resB.oxygenReserveAmount).toBe(5000);
    expect(resB.availableBalance).toBe(45000);

    const summary = calculatePortfolioSummary([], [bankA, bankB]);
    expect(summary.totalBankBalance).toBe(150000);
    expect(summary.totalOxygenReserve).toBe(25000);
    expect(summary.availableInvestableBalance).toBe(125000);
    expect(summary.effectiveOxygenPercentage).toBe(16.67);
    // No double counting: net worth with 0 investments equals totalBankBalance (150,000), NOT 175,000
    expect(summary.combinedNetWorth).toBe(150000);
  });

  it('excludes Oxygen from investment asset allocation and never double-counts it', () => {
    const assets: AssetCategory[] = [
      {
        id: 'a1',
        portfolioId: 'p1',
        name: 'Indian Equity',
        colorHex: '#4F86F7',
        targetPercentage: 60,
        investedAmount: 600000,
        currentValue: 750000,
        sortOrder: 1,
        updatedAt: now,
      },
      {
        id: 'a2',
        portfolioId: 'p1',
        name: 'Bonds',
        colorHex: '#F2B452',
        targetPercentage: 40,
        investedAmount: 250000,
        currentValue: 250000,
        sortOrder: 2,
        updatedAt: now,
      },
      {
        id: 'a-illegal',
        portfolioId: 'p1',
        name: 'Oxygen',
        colorHex: '#000000',
        targetPercentage: 10,
        investedAmount: 50000,
        currentValue: 50000,
        sortOrder: 3,
        updatedAt: now,
      },
    ];

    const banks: BankAccount[] = [
      {
        id: 'b1',
        bankName: 'SBI',
        displayName: 'Savings',
        accountIdentifier: '4455',
        openingBalance: 100000,
        currentBalance: 100000,
        oxygenReservePercentage: 25,
        isActive: true,
        updatedAt: now,
      },
    ];

    const summary = calculatePortfolioSummary(assets, banks);
    expect(summary.assets.length).toBe(2);
    expect(summary.totalCurrentValue).toBe(1000000);
    expect(summary.totalInvested).toBe(850000);
    expect(summary.totalProfitLoss).toBe(150000);
    expect(summary.returnPercentage).toBe(17.65);
    expect(summary.isTargetValid).toBe(true);

    const equity = summary.assets.find((a) => a.id === 'a1')!;
    expect(equity.actualPercentage).toBe(75);
    expect(equity.allocationDifference).toBe(15);
    expect(equity.profitLoss).toBe(150000);
    expect(equity.returnPercentage).toBe(25);

    // Combined Net Worth = 10,00,000 (investments) + 1,00,000 (bank) = 11,00,000
    expect(summary.combinedNetWorth).toBe(1100000);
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

    const beforeTotal = calculatePortfolioSummary([], banks).totalBankBalance;
    const afterTotal = calculatePortfolioSummary([], updated).totalBankBalance;
    expect(afterTotal).toBe(beforeTotal);

    expect(() => applyBankTransfer(banks, 'b1', 'b1', 1000)).toThrow();
  });

  it('does not treat deposits, withdrawals, or asset buys as investment profit or loss', () => {
    const baseAsset: AssetCategory = {
      id: 'a1',
      portfolioId: 'p1',
      name: 'Gold',
      colorHex: '#F8DC4E',
      targetPercentage: 100,
      investedAmount: 100000,
      currentValue: 110000, // +10,000 profit
      sortOrder: 1,
      updatedAt: now,
    };

    // Buying ₹50,000 more adds to both invested and current — profit stays exactly ₹10,000
    const afterBuy = applyAssetBuy(baseAsset, 50000);
    expect(afterBuy.investedAmount).toBe(150000);
    expect(afterBuy.currentValue).toBe(160000);
    expect(afterBuy.currentValue - afterBuy.investedAmount).toBe(10000);

    // Market valuation update changes ONLY currentValue — true investment return changes
    const afterGain = applyAssetValuationUpdate(afterBuy, 175000);
    expect(afterGain.investedAmount).toBe(150000);
    expect(afterGain.currentValue).toBe(175000);
    expect(afterGain.currentValue - afterGain.investedAmount).toBe(25000);

    // Selling ₹35,000 reduces currentValue and proportionally trims cost basis
    const afterSell = applyAssetSell(afterGain, 35000);
    expect(afterSell.currentValue).toBe(140000);
    expect(afterSell.investedAmount).toBe(120000);

    // Bank deposit/withdrawal does not touch investment P&L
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
    const afterDep = applyBankDeposit(bank, 25000);
    const afterWdr = applyBankWithdrawal(afterDep, 10000);
    expect(afterWdr.currentBalance).toBe(65000);
    const summary = calculatePortfolioSummary([baseAsset], [afterWdr]);
    expect(summary.totalProfitLoss).toBe(10000);
  });

  it('computes MOM and YOY growth accurately from immutable historical snapshots', () => {
    const portfolioSnaps: PortfolioSnapshot[] = [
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

    const series = calculatePortfolioGrowthSeries(portfolioSnaps);
    expect(series[0].periodGrowthAmount).toBe(0);
    expect(series[1].periodGrowthAmount).toBe(500000);
    expect(series[1].periodGrowthPercentage).toBe(25);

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

    const bankSeries = calculateBankGrowthSeries(bankSnaps);
    expect(bankSeries[1].periodGrowthAmount).toBe(40000);
    expect(bankSeries[1].periodGrowthPercentage).toBe(20);
  });

  it('masks sensitive bank account identifiers safely', () => {
    expect(maskAccountNumber('123456789012', true)).toBe('•••• 9012');
    expect(maskAccountNumber('123456789012', false)).toBe('123456789012');
  });
});
