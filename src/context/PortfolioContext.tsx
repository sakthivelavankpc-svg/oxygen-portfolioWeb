import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ApplicationSettings,
  AssetCategory,
  AssetGroup,
  BankAccount,
  BankBalanceSnapshot,
  PortfolioSnapshot,
  PortfolioSummary,
  DataRetentionYears,
  OxygenAllocationMode,
  SnapshotType,
  StorageRetentionReport,
  TransactionRecord,
} from '../types';
import {
  applyAssetBuy,
  applyAssetSell,
  applyAssetValuationUpdate,
  applyBankDeposit,
  applyBankTransfer,
  applyBankWithdrawal,
  analyzeStorageAndRetention,
  calculatePortfolioSummary,
  round2,
} from '../lib/finance';
import { exportFullBackupExcel } from '../lib/excelBackup';
import { createDefaultAssetGroups, createSampleDataset } from '../lib/sampleData';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'local_demo' | 'error';

interface LocalStorePayload {
  assetGroups: AssetGroup[];
  assets: AssetCategory[];
  banks: BankAccount[];
  transactions: TransactionRecord[];
  portfolioSnapshots: PortfolioSnapshot[];
  bankSnapshots: BankBalanceSnapshot[];
  settings: ApplicationSettings;
}

interface PortfolioContextValue {
  portfolioId: string;
  assetGroups: AssetGroup[];
  assets: AssetCategory[];
  banks: BankAccount[];
  transactions: TransactionRecord[];
  portfolioSnapshots: PortfolioSnapshot[];
  bankSnapshots: BankBalanceSnapshot[];
  settings: ApplicationSettings;
  summary: PortfolioSummary;
  storageReport: StorageRetentionReport;
  retentionNotice: string | null;
  dismissRetentionNotice: () => void;
  loading: boolean;
  isOnline: boolean;
  syncStatus: SyncStatus;
  errorMessage: string | null;
  clearError: () => void;
  refreshData: () => Promise<void>;

  // Top-level Asset Category (AssetGroup) actions
  addAssetGroup: (
    input: Omit<AssetGroup, 'id' | 'portfolioId' | 'updatedAt' | 'sortOrder'>
  ) => Promise<void>;
  updateAssetGroup: (id: string, patch: Partial<AssetGroup>) => Promise<void>;
  deleteAssetGroup: (id: string) => Promise<void>;

  // Demat Account (AssetCategory) actions
  addAsset: (
    input: Omit<AssetCategory, 'id' | 'portfolioId' | 'updatedAt' | 'sortOrder'>
  ) => Promise<void>;
  updateAsset: (id: string, patch: Partial<AssetCategory>) => Promise<void>;
  deleteAsset: (id: string) => Promise<void>;
  recordAssetTransaction: (params: {
    assetId: string;
    type: 'ASSET_BUY' | 'ASSET_SELL' | 'ASSET_VALUATION';
    amount: number;
    date: string;
    bankAccountId?: string;
    description: string;
  }) => Promise<void>;

  // Bank & Oxygen actions
  addBankAccount: (input: Omit<BankAccount, 'id' | 'updatedAt' | 'isActive'>) => Promise<void>;
  updateBankAccount: (id: string, patch: Partial<BankAccount>) => Promise<void>;
  deleteBankAccount: (id: string) => Promise<void>;
  recordBankDepositOrWithdrawal: (params: {
    bankAccountId: string;
    type: 'BANK_DEPOSIT' | 'BANK_WITHDRAWAL';
    amount: number;
    date: string;
    description: string;
  }) => Promise<void>;
  recordBankTransfer: (params: {
    sourceAccountId: string;
    destAccountId: string;
    amount: number;
    date: string;
    description: string;
  }) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;

  // Snapshot actions
  captureSnapshot: (type: SnapshotType, periodLabel?: string) => Promise<void>;
  deletePortfolioSnapshot: (id: string) => Promise<void>;
  deleteBankSnapshot: (id: string) => Promise<void>;

  // Settings & Data management
  updateSettings: (patch: Partial<ApplicationSettings>) => Promise<void>;
  loadSampleData: () => Promise<void>;
  clearAllData: () => Promise<void>;
  importBackupJson: (rawJson: string) => Promise<void>;
  purgeOldData: (years: 1 | 2) => Promise<{
    deletedTransactions: number;
    deletedPortfolioSnapshots: number;
    deletedBankSnapshots: number;
  }>;
  downloadFullExcelBackup: () => void;
}

const DEFAULT_SETTINGS: ApplicationSettings = {
  maskAccountNumbers: true,
  showPaise: true,
  defaultHistoryView: 'MOM',
  themeMode: 'light',
  dataRetentionYears: 2,
  autoDeleteOldData: false,
  oxygenTargetMode: 'percent',
  oxygenTargetPercent: 10,
  oxygenTargetAmount: 0,
};

const LOCAL_STORAGE_KEY = 'oxygen_portfolio_local_store_v2';
const RETENTION_PREFS_KEY = 'oxygen_portfolio_retention_v1';
const OXYGEN_PREFS_KEY = 'oxygen_portfolio_oxygen_prefs_v1';
const BANK_OXYGEN_MODES_KEY = 'oxygen_portfolio_bank_oxygen_modes_v1';

interface BankOxygenOverride {
  oxygenMode: OxygenAllocationMode;
  oxygenFixedAmount?: number;
}

function readOxygenPrefs(): {
  oxygenTargetMode: OxygenAllocationMode;
  oxygenTargetPercent: number;
  oxygenTargetAmount: number;
} {
  try {
    const raw = localStorage.getItem(OXYGEN_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        oxygenTargetMode?: string;
        oxygenTargetPercent?: number;
        oxygenTargetAmount?: number;
      };
      return {
        oxygenTargetMode: parsed.oxygenTargetMode === 'amount' ? 'amount' : 'percent',
        oxygenTargetPercent:
          typeof parsed.oxygenTargetPercent === 'number' && Number.isFinite(parsed.oxygenTargetPercent)
            ? Math.min(100, Math.max(0, parsed.oxygenTargetPercent))
            : 10,
        oxygenTargetAmount:
          typeof parsed.oxygenTargetAmount === 'number' && Number.isFinite(parsed.oxygenTargetAmount)
            ? Math.max(0, parsed.oxygenTargetAmount)
            : 0,
      };
    }
  } catch {
    // Fallback
  }
  return { oxygenTargetMode: 'percent', oxygenTargetPercent: 10, oxygenTargetAmount: 0 };
}

function saveOxygenPrefs(prefs: {
  oxygenTargetMode: OxygenAllocationMode;
  oxygenTargetPercent: number;
  oxygenTargetAmount: number;
}): void {
  try {
    localStorage.setItem(OXYGEN_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

function readBankOxygenModes(): Record<string, BankOxygenOverride> {
  try {
    const raw = localStorage.getItem(BANK_OXYGEN_MODES_KEY);
    if (raw) return JSON.parse(raw) as Record<string, BankOxygenOverride>;
  } catch {
    // Fallback
  }
  return {};
}

function saveBankOxygenMode(bankId: string, override: BankOxygenOverride): void {
  try {
    const map = readBankOxygenModes();
    map[bankId] = override;
    localStorage.setItem(BANK_OXYGEN_MODES_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

function readRetentionPrefs(): { dataRetentionYears: DataRetentionYears; autoDeleteOldData: boolean } {
  try {
    const raw = localStorage.getItem(RETENTION_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        dataRetentionYears?: number;
        autoDeleteOldData?: boolean;
      };
      const yrs: DataRetentionYears =
        parsed.dataRetentionYears === 0 || parsed.dataRetentionYears === 1 || parsed.dataRetentionYears === 2
          ? parsed.dataRetentionYears
          : 2;
      return {
        dataRetentionYears: yrs,
        autoDeleteOldData: Boolean(parsed.autoDeleteOldData),
      };
    }
  } catch {
    // Fallback
  }
  return { dataRetentionYears: 2, autoDeleteOldData: false };
}

function saveRetentionPrefs(prefs: {
  dataRetentionYears: DataRetentionYears;
  autoDeleteOldData: boolean;
}): void {
  try {
    localStorage.setItem(RETENTION_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

const PortfolioContext = createContext<PortfolioContextValue | undefined>(undefined);

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function readLocalStore(): LocalStorePayload {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalStorePayload>;
      return {
        assetGroups:
          parsed.assetGroups && parsed.assetGroups.length > 0
            ? parsed.assetGroups
            : createDefaultAssetGroups('local-portfolio'),
        assets: parsed.assets ?? [],
        banks: parsed.banks ?? [],
        transactions: parsed.transactions ?? [],
        portfolioSnapshots: parsed.portfolioSnapshots ?? [],
        bankSnapshots: parsed.bankSnapshots ?? [],
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      };
    }
  } catch {
    // Fallback
  }
  const sample = createSampleDataset('local-portfolio');
  return {
    ...sample,
    settings: DEFAULT_SETTINGS,
  };
}

function saveLocalStore(payload: LocalStorePayload): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
}

export const PortfolioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isDemoMode } = useAuth();
  const useCloud = Boolean(supabase && user && !isDemoMode);

  const [portfolioId, setPortfolioId] = useState<string>('local-portfolio');
  const [assetGroups, setAssetGroups] = useState<AssetGroup[]>([]);
  const [assets, setAssets] = useState<AssetCategory[]>([]);
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [portfolioSnapshots, setPortfolioSnapshots] = useState<PortfolioSnapshot[]>([]);
  const [bankSnapshots, setBankSnapshots] = useState<BankBalanceSnapshot[]>([]);
  const [settings, setSettings] = useState<ApplicationSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readRetentionPrefs(),
    ...readOxygenPrefs(),
  }));
  const [retentionNotice, setRetentionNotice] = useState<string | null>(null);
  const [autoPurgeRan, setAutoPurgeRan] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(useCloud ? 'synced' : 'local_demo');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setSyncStatus(useCloud ? 'synced' : 'local_demo');
    };
    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [useCloud]);

  const clearError = useCallback(() => setErrorMessage(null), []);

  const ensureOnlineForCloud = useCallback(() => {
    if (useCloud && !navigator.onLine) {
      const msg =
        'You are currently offline. Cloud changes are paused to prevent conflicting edits across devices. Please reconnect to save changes.';
      setErrorMessage(msg);
      setSyncStatus('offline');
      throw new Error(msg);
    }
  }, [useCloud]);

  const persistLocal = useCallback(
    (next: Partial<LocalStorePayload>) => {
      if (useCloud) return;
      saveLocalStore({
        assetGroups: next.assetGroups ?? assetGroups,
        assets: next.assets ?? assets,
        banks: next.banks ?? banks,
        transactions: next.transactions ?? transactions,
        portfolioSnapshots: next.portfolioSnapshots ?? portfolioSnapshots,
        bankSnapshots: next.bankSnapshots ?? bankSnapshots,
        settings: next.settings ?? settings,
      });
    },
    [useCloud, assetGroups, assets, banks, transactions, portfolioSnapshots, bankSnapshots, settings]
  );

  const refreshData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    if (!useCloud || !supabase || !user) {
      const local = readLocalStore();
      setPortfolioId('local-portfolio');
      setAssetGroups(local.assetGroups);
      setAssets(local.assets);
      setBanks(local.banks);
      setTransactions(local.transactions);
      setPortfolioSnapshots(local.portfolioSnapshots);
      setBankSnapshots(local.bankSnapshots);
      setSettings(local.settings);
      setSyncStatus(navigator.onLine ? 'local_demo' : 'offline');
      setLoading(false);
      return;
    }

    if (!navigator.onLine) {
      setSyncStatus('offline');
      setLoading(false);
      return;
    }

    try {
      setSyncStatus('syncing');

      let { data: portfoliosData, error: pErr } = await supabase
        .from('portfolios')
        .select('id')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
        .limit(1);

      if (pErr) throw pErr;

      let activePortfolioId = portfoliosData?.[0]?.id as string | undefined;
      if (!activePortfolioId) {
        const { data: created, error: createErr } = await supabase
          .from('portfolios')
          .insert({
            user_id: user.id,
            name: 'My Oxygen Portfolio',
            is_default: true,
          })
          .select('id')
          .single();
        if (createErr) throw createErr;
        activePortfolioId = created.id as string;
      }
      setPortfolioId(activePortfolioId);

      const [groupsRes, assetsRes, banksRes, txRes, psRes, bsRes, setRes] = await Promise.all([
        supabase.from('asset_groups').select('*').eq('user_id', user.id).order('sort_order'),
        supabase.from('asset_categories').select('*').eq('user_id', user.id).order('sort_order'),
        supabase.from('bank_accounts').select('*').eq('user_id', user.id).order('created_at'),
        supabase
          .from('transactions')
          .select('*')
          .eq('user_id', user.id)
          .order('transaction_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('portfolio_snapshots')
          .select('*')
          .eq('user_id', user.id)
          .order('snapshot_date', { ascending: true }),
        supabase
          .from('bank_balance_snapshots')
          .select('*')
          .eq('user_id', user.id)
          .order('snapshot_date', { ascending: true }),
        supabase.from('application_settings').select('*').eq('user_id', user.id).maybeSingle(),
      ]);

      if (assetsRes.error) throw assetsRes.error;
      if (banksRes.error) throw banksRes.error;
      if (txRes.error) throw txRes.error;
      if (psRes.error) throw psRes.error;
      if (bsRes.error) throw bsRes.error;

      // Graceful handling if migration 0004 hasn't been run yet in Supabase
      if (groupsRes.error) {
        setAssetGroups([]);
        setErrorMessage(
          'Run SQL Migration 0004 in Supabase SQL Editor to enable Asset Categories (EQUITY, REIT, BOND, GOLD, US) and REIT deduction.'
        );
      } else {
        setAssetGroups(
          (groupsRes.data ?? []).map((row) => ({
            id: row.id,
            portfolioId: row.portfolio_id,
            name: row.name,
            colorHex: row.color_hex,
            targetPercentage: Number(row.target_percentage),
            parentGroupId: row.parent_group_id ?? null,
            deductFromParent: Boolean(row.deduct_from_parent),
            sortOrder: Number(row.sort_order),
            notes: row.notes ?? '',
            updatedAt: row.updated_at,
          }))
        );
      }

      setAssets(
        (assetsRes.data ?? []).map((row) => ({
          id: row.id,
          portfolioId: row.portfolio_id,
          assetGroupId: row.asset_group_id ?? null,
          name: row.name,
          colorHex: row.color_hex,
          targetPercentage: Number(row.target_percentage),
          investedAmount: Number(row.invested_amount),
          currentValue: Number(row.current_value),
          sortOrder: Number(row.sort_order),
          notes: row.notes ?? '',
          updatedAt: row.updated_at,
        }))
      );

      const bankOverrides = readBankOxygenModes();
      setBanks(
        (banksRes.data ?? []).map((row) => {
          const ov = bankOverrides[row.id];
          return {
            id: row.id,
            bankName: row.bank_name,
            displayName: row.display_name,
            accountIdentifier: row.account_identifier ?? '',
            openingBalance: Number(row.opening_balance),
            currentBalance: Number(row.current_balance),
            oxygenReservePercentage: Number(row.oxygen_reserve_percentage),
            oxygenMode: ov?.oxygenMode ?? 'percent',
            oxygenFixedAmount: ov?.oxygenFixedAmount,
            isActive: Boolean(row.is_active),
            updatedAt: row.updated_at,
          };
        })
      );

      setTransactions(
        (txRes.data ?? []).map((row) => ({
          id: row.id,
          transactionType: row.transaction_type,
          amount: Number(row.amount),
          transactionDate: row.transaction_date,
          bankAccountId: row.bank_account_id,
          destinationBankAccountId: row.destination_bank_account_id,
          assetCategoryId: row.asset_category_id,
          description: row.description ?? '',
          createdAt: row.created_at,
        }))
      );

      setPortfolioSnapshots(
        (psRes.data ?? []).map((row) => ({
          id: row.id,
          snapshotType: row.snapshot_type,
          periodLabel: row.period_label,
          snapshotDate: row.snapshot_date,
          totalInvested: Number(row.total_invested),
          totalCurrentValue: Number(row.total_current_value),
          totalProfitLoss: Number(row.total_profit_loss),
          returnPercentage: Number(row.return_percentage),
          totalBankBalance: Number(row.total_bank_balance),
          totalOxygenReserve: Number(row.total_oxygen_reserve),
          availableBankBalance: Number(row.available_bank_balance),
          assetBreakdown: Array.isArray(row.asset_breakdown) ? row.asset_breakdown : [],
          createdAt: row.created_at,
        }))
      );

      setBankSnapshots(
        (bsRes.data ?? []).map((row) => ({
          id: row.id,
          snapshotType: row.snapshot_type,
          periodLabel: row.period_label,
          snapshotDate: row.snapshot_date,
          totalBankBalance: Number(row.total_bank_balance),
          totalOxygenReserve: Number(row.total_oxygen_reserve),
          totalAvailableBalance: Number(row.total_available_balance),
          effectiveOxygenPercentage: Number(row.effective_oxygen_percentage),
          bankBreakdown: Array.isArray(row.bank_breakdown) ? row.bank_breakdown : [],
          createdAt: row.created_at,
        }))
      );

      if (setRes.data) {
        const retPrefs = readRetentionPrefs();
        const oxPrefs = readOxygenPrefs();
        setSettings({
          maskAccountNumbers: Boolean(setRes.data.mask_account_numbers),
          showPaise: Boolean(setRes.data.show_paise),
          defaultHistoryView: setRes.data.default_history_view === 'YOY' ? 'YOY' : 'MOM',
          themeMode: setRes.data.theme_mode === 'dark' ? 'dark' : 'light',
          dataRetentionYears: retPrefs.dataRetentionYears,
          autoDeleteOldData: retPrefs.autoDeleteOldData,
          oxygenTargetMode: oxPrefs.oxygenTargetMode,
          oxygenTargetPercent: oxPrefs.oxygenTargetPercent,
          oxygenTargetAmount: oxPrefs.oxygenTargetAmount,
        });
      }

      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load financial records.');
    } finally {
      setLoading(false);
    }
  }, [useCloud, user]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  const summary = useMemo(
    () =>
      calculatePortfolioSummary(assets, banks, assetGroups, {
        mode: settings.oxygenTargetMode,
        targetPercent: settings.oxygenTargetPercent,
        targetAmount: settings.oxygenTargetAmount,
      }),
    [
      assets,
      banks,
      assetGroups,
      settings.oxygenTargetMode,
      settings.oxygenTargetPercent,
      settings.oxygenTargetAmount,
    ]
  );

  const storageReport = useMemo(
    () =>
      analyzeStorageAndRetention({
        assetGroups,
        assets,
        banks,
        transactions,
        portfolioSnapshots,
        bankSnapshots,
        retentionYears: settings.dataRetentionYears,
        autoDeleteOldData: settings.autoDeleteOldData,
      }),
    [
      assetGroups,
      assets,
      banks,
      transactions,
      portfolioSnapshots,
      bankSnapshots,
      settings.dataRetentionYears,
      settings.autoDeleteOldData,
    ]
  );

  // ── TOP-LEVEL ASSET CATEGORY (AssetGroup) MUTATIONS ────────────────────────
  const addAssetGroup = async (
    input: Omit<AssetGroup, 'id' | 'portfolioId' | 'updatedAt' | 'sortOrder'>
  ) => {
    if (input.name.trim().toLowerCase() === 'oxygen') {
      const msg = 'Oxygen is emergency bank cash and cannot be added as an investment category.';
      setErrorMessage(msg);
      throw new Error(msg);
    }
    ensureOnlineForCloud();
    const now = new Date().toISOString();
    const nextSort = assetGroups.length + 1;

    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const { data, error } = await supabase
        .from('asset_groups')
        .insert({
          user_id: user.id,
          portfolio_id: portfolioId,
          name: input.name.trim(),
          color_hex: input.colorHex,
          target_percentage: round2(input.targetPercentage),
          parent_group_id: input.parentGroupId || null,
          deduct_from_parent: Boolean(input.deductFromParent && input.parentGroupId),
          sort_order: nextSort,
          notes: input.notes ?? '',
        })
        .select('*')
        .single();
      if (error) {
        setSyncStatus('error');
        setErrorMessage(error.message);
        throw error;
      }
      const created: AssetGroup = {
        id: data.id,
        portfolioId: data.portfolio_id,
        name: data.name,
        colorHex: data.color_hex,
        targetPercentage: Number(data.target_percentage),
        parentGroupId: data.parent_group_id ?? null,
        deductFromParent: Boolean(data.deduct_from_parent),
        sortOrder: Number(data.sort_order),
        notes: data.notes ?? '',
        updatedAt: data.updated_at,
      };
      setAssetGroups((prev) => [...prev, created]);
      setSyncStatus('synced');
      return;
    }

    const created: AssetGroup = {
      id: generateId(),
      portfolioId,
      name: input.name.trim(),
      colorHex: input.colorHex,
      targetPercentage: round2(input.targetPercentage),
      parentGroupId: input.parentGroupId || null,
      deductFromParent: Boolean(input.deductFromParent && input.parentGroupId),
      sortOrder: nextSort,
      notes: input.notes ?? '',
      updatedAt: now,
    };
    const nextGroups = [...assetGroups, created];
    setAssetGroups(nextGroups);
    persistLocal({ assetGroups: nextGroups });
  };

  const updateAssetGroup = async (id: string, patch: Partial<AssetGroup>) => {
    if (patch.name && patch.name.trim().toLowerCase() === 'oxygen') {
      const msg = 'Oxygen cannot be named as an investment category.';
      setErrorMessage(msg);
      throw new Error(msg);
    }
    ensureOnlineForCloud();
    const existing = assetGroups.find((g) => g.id === id);
    if (!existing) return;

    const parentId =
      patch.parentGroupId !== undefined ? patch.parentGroupId : existing.parentGroupId;
    const safeParentId = parentId === id ? null : parentId || null;
    const merged: AssetGroup = {
      ...existing,
      ...patch,
      name: (patch.name ?? existing.name).trim(),
      targetPercentage: round2(patch.targetPercentage ?? existing.targetPercentage),
      parentGroupId: safeParentId,
      deductFromParent: Boolean(
        (patch.deductFromParent ?? existing.deductFromParent) && safeParentId
      ),
      updatedAt: new Date().toISOString(),
    };

    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const { data, error } = await supabase
        .from('asset_groups')
        .update({
          name: merged.name,
          color_hex: merged.colorHex,
          target_percentage: merged.targetPercentage,
          parent_group_id: merged.parentGroupId,
          deduct_from_parent: merged.deductFromParent,
          notes: merged.notes ?? '',
        })
        .eq('id', id)
        .eq('user_id', user.id)
        .select('updated_at')
        .single();
      if (error) {
        setSyncStatus('error');
        setErrorMessage(error.message);
        throw error;
      }
      merged.updatedAt = data.updated_at;
      setSyncStatus('synced');
    }

    const nextGroups = assetGroups.map((g) => (g.id === id ? merged : g));
    setAssetGroups(nextGroups);
    persistLocal({ assetGroups: nextGroups });
  };

  const deleteAssetGroup = async (id: string) => {
    ensureOnlineForCloud();
    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const { error } = await supabase
        .from('asset_groups')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) {
        setSyncStatus('error');
        setErrorMessage(error.message);
        throw error;
      }
      setSyncStatus('synced');
    }
    const nextGroups = assetGroups.filter((g) => g.id !== id);
    const nextAssets = assets.map((a) => (a.assetGroupId === id ? { ...a, assetGroupId: null } : a));
    setAssetGroups(nextGroups);
    setAssets(nextAssets);
    persistLocal({ assetGroups: nextGroups, assets: nextAssets });
  };

  // ── DEMAT ACCOUNT (AssetCategory) MUTATIONS ────────────────────────────────
  const addAsset = async (
    input: Omit<AssetCategory, 'id' | 'portfolioId' | 'updatedAt' | 'sortOrder'>
  ) => {
    if (input.name.trim().toLowerCase() === 'oxygen') {
      const msg =
        'Oxygen cannot be added as an investment asset. Configure Oxygen inside Bank Accounts or Oxygen Management.';
      setErrorMessage(msg);
      throw new Error(msg);
    }
    ensureOnlineForCloud();
    const now = new Date().toISOString();
    const nextSort = assets.length + 1;

    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const { data, error } = await supabase
        .from('asset_categories')
        .insert({
          user_id: user.id,
          portfolio_id: portfolioId,
          asset_group_id: input.assetGroupId || null,
          name: input.name.trim(),
          color_hex: input.colorHex,
          target_percentage: round2(input.targetPercentage),
          invested_amount: round2(input.investedAmount),
          current_value: round2(input.currentValue),
          sort_order: nextSort,
          notes: input.notes ?? '',
        })
        .select('*')
        .single();
      if (error) {
        setSyncStatus('error');
        setErrorMessage(error.message);
        throw error;
      }
      const created: AssetCategory = {
        id: data.id,
        portfolioId: data.portfolio_id,
        assetGroupId: data.asset_group_id ?? null,
        name: data.name,
        colorHex: data.color_hex,
        targetPercentage: Number(data.target_percentage),
        investedAmount: Number(data.invested_amount),
        currentValue: Number(data.current_value),
        sortOrder: Number(data.sort_order),
        notes: data.notes ?? '',
        updatedAt: data.updated_at,
      };
      setAssets((prev) => [...prev, created]);
      setSyncStatus('synced');
      return;
    }

    const created: AssetCategory = {
      id: generateId(),
      portfolioId,
      assetGroupId: input.assetGroupId || null,
      name: input.name.trim(),
      colorHex: input.colorHex,
      targetPercentage: round2(input.targetPercentage),
      investedAmount: round2(input.investedAmount),
      currentValue: round2(input.currentValue),
      sortOrder: nextSort,
      notes: input.notes ?? '',
      updatedAt: now,
    };
    const nextAssets = [...assets, created];
    setAssets(nextAssets);
    persistLocal({ assets: nextAssets });
  };

  const updateAsset = async (id: string, patch: Partial<AssetCategory>) => {
    if (patch.name && patch.name.trim().toLowerCase() === 'oxygen') {
      const msg = 'Oxygen is emergency bank cash and cannot be named as an investment asset.';
      setErrorMessage(msg);
      throw new Error(msg);
    }
    ensureOnlineForCloud();
    const existing = assets.find((a) => a.id === id);
    if (!existing) return;

    const merged: AssetCategory = {
      ...existing,
      ...patch,
      assetGroupId:
        patch.assetGroupId !== undefined ? patch.assetGroupId : existing.assetGroupId ?? null,
      name: (patch.name ?? existing.name).trim(),
      targetPercentage: round2(patch.targetPercentage ?? existing.targetPercentage),
      investedAmount: round2(patch.investedAmount ?? existing.investedAmount),
      currentValue: round2(patch.currentValue ?? existing.currentValue),
      updatedAt: new Date().toISOString(),
    };

    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const { data, error } = await supabase
        .from('asset_categories')
        .update({
          asset_group_id: merged.assetGroupId,
          name: merged.name,
          color_hex: merged.colorHex,
          target_percentage: merged.targetPercentage,
          invested_amount: merged.investedAmount,
          current_value: merged.currentValue,
          notes: merged.notes ?? '',
        })
        .eq('id', id)
        .eq('user_id', user.id)
        .select('updated_at')
        .single();
      if (error) {
        setSyncStatus('error');
        setErrorMessage(error.message);
        throw error;
      }
      merged.updatedAt = data.updated_at;
      setSyncStatus('synced');
    }

    const nextAssets = assets.map((a) => (a.id === id ? merged : a));
    setAssets(nextAssets);
    persistLocal({ assets: nextAssets });
  };

  const deleteAsset = async (id: string) => {
    ensureOnlineForCloud();
    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const { error } = await supabase
        .from('asset_categories')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) {
        setSyncStatus('error');
        setErrorMessage(error.message);
        throw error;
      }
      setSyncStatus('synced');
    }
    const nextAssets = assets.filter((a) => a.id !== id);
    setAssets(nextAssets);
    persistLocal({ assets: nextAssets });
  };

  const recordAssetTransaction = async (params: {
    assetId: string;
    type: 'ASSET_BUY' | 'ASSET_SELL' | 'ASSET_VALUATION';
    amount: number;
    date: string;
    bankAccountId?: string;
    description: string;
  }) => {
    ensureOnlineForCloud();
    const asset = assets.find((a) => a.id === params.assetId);
    if (!asset) throw new Error('Demat account not found.');

    let updatedAsset = asset;
    if (params.type === 'ASSET_BUY') {
      updatedAsset = applyAssetBuy(asset, params.amount);
    } else if (params.type === 'ASSET_SELL') {
      updatedAsset = applyAssetSell(asset, params.amount);
    } else {
      updatedAsset = applyAssetValuationUpdate(asset, params.amount);
    }

    let nextBanks = banks;
    if (params.bankAccountId && (params.type === 'ASSET_BUY' || params.type === 'ASSET_SELL')) {
      const targetBank = banks.find((b) => b.id === params.bankAccountId);
      if (targetBank) {
        const updatedBank =
          params.type === 'ASSET_BUY'
            ? applyBankWithdrawal(targetBank, params.amount)
            : applyBankDeposit(targetBank, params.amount);
        await updateBankAccount(targetBank.id, { currentBalance: updatedBank.currentBalance });
        nextBanks = banks.map((b) => (b.id === targetBank.id ? updatedBank : b));
      }
    }

    await updateAsset(asset.id, {
      investedAmount: updatedAsset.investedAmount,
      currentValue: updatedAsset.currentValue,
    });

    const txRecord: TransactionRecord = {
      id: generateId(),
      transactionType: params.type,
      amount: round2(params.amount),
      transactionDate: params.date,
      bankAccountId: params.bankAccountId || null,
      assetCategoryId: params.assetId,
      description: params.description.trim() || `${params.type.replace('_', ' ')} — ${asset.name}`,
      createdAt: new Date().toISOString(),
    };

    if (useCloud && supabase && user) {
      const { data, error } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          transaction_type: txRecord.transactionType,
          amount: txRecord.amount,
          transaction_date: txRecord.transactionDate,
          bank_account_id: txRecord.bankAccountId,
          asset_category_id: txRecord.assetCategoryId,
          description: txRecord.description,
        })
        .select('id, created_at')
        .single();
      if (error) {
        setErrorMessage(error.message);
        throw error;
      }
      txRecord.id = data.id;
      txRecord.createdAt = data.created_at;
    }

    const nextAssets = assets.map((a) => (a.id === asset.id ? updatedAsset : a));
    const nextTxs = [txRecord, ...transactions];
    setTransactions(nextTxs);
    persistLocal({ assets: nextAssets, banks: nextBanks, transactions: nextTxs });
  };

  // ── BANK & OXYGEN MUTATIONS ────────────────────────────────────────────────
  const addBankAccount = async (input: Omit<BankAccount, 'id' | 'updatedAt' | 'isActive'>) => {
    ensureOnlineForCloud();
    const now = new Date().toISOString();
    const curBal = round2(input.currentBalance);
    const oxMode: OxygenAllocationMode = input.oxygenMode === 'amount' ? 'amount' : 'percent';
    const oxFixed =
      oxMode === 'amount' ? Math.max(0, round2(input.oxygenFixedAmount ?? 0)) : undefined;
    const syncedPct =
      oxMode === 'amount'
        ? curBal > 0
          ? Math.min(100, round2((Math.min(curBal, oxFixed ?? 0) / curBal) * 100))
          : 0
        : Math.min(100, Math.max(0, round2(input.oxygenReservePercentage)));

    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const { data, error } = await supabase
        .from('bank_accounts')
        .insert({
          user_id: user.id,
          bank_name: input.bankName.trim(),
          display_name: input.displayName.trim(),
          account_identifier: input.accountIdentifier.trim(),
          opening_balance: round2(input.openingBalance),
          current_balance: curBal,
          oxygen_reserve_percentage: syncedPct,
          is_active: true,
        })
        .select('*')
        .single();
      if (error) {
        setSyncStatus('error');
        setErrorMessage(error.message);
        throw error;
      }
      saveBankOxygenMode(data.id, { oxygenMode: oxMode, oxygenFixedAmount: oxFixed });
      const created: BankAccount = {
        id: data.id,
        bankName: data.bank_name,
        displayName: data.display_name,
        accountIdentifier: data.account_identifier ?? '',
        openingBalance: Number(data.opening_balance),
        currentBalance: Number(data.current_balance),
        oxygenReservePercentage: Number(data.oxygen_reserve_percentage),
        oxygenMode: oxMode,
        oxygenFixedAmount: oxFixed,
        isActive: Boolean(data.is_active),
        updatedAt: data.updated_at,
      };
      setBanks((prev) => [...prev, created]);
      setSyncStatus('synced');
      return;
    }

    const newId = generateId();
    saveBankOxygenMode(newId, { oxygenMode: oxMode, oxygenFixedAmount: oxFixed });
    const created: BankAccount = {
      id: newId,
      bankName: input.bankName.trim(),
      displayName: input.displayName.trim(),
      accountIdentifier: input.accountIdentifier.trim(),
      openingBalance: round2(input.openingBalance),
      currentBalance: curBal,
      oxygenReservePercentage: syncedPct,
      oxygenMode: oxMode,
      oxygenFixedAmount: oxFixed,
      isActive: true,
      updatedAt: now,
    };
    const nextBanks = [...banks, created];
    setBanks(nextBanks);
    persistLocal({ banks: nextBanks });
  };

  const updateBankAccount = async (id: string, patch: Partial<BankAccount>) => {
    ensureOnlineForCloud();
    const existing = banks.find((b) => b.id === id);
    if (!existing) return;

    const nextBalance = round2(patch.currentBalance ?? existing.currentBalance);
    const nextMode: OxygenAllocationMode =
      patch.oxygenMode ?? existing.oxygenMode ?? 'percent';
    const nextFixed =
      nextMode === 'amount'
        ? Math.max(0, round2(patch.oxygenFixedAmount ?? existing.oxygenFixedAmount ?? 0))
        : undefined;
    const syncedPct =
      nextMode === 'amount'
        ? nextBalance > 0
          ? Math.min(100, round2((Math.min(nextBalance, nextFixed ?? 0) / nextBalance) * 100))
          : 0
        : Math.min(
            100,
            Math.max(0, round2(patch.oxygenReservePercentage ?? existing.oxygenReservePercentage))
          );

    saveBankOxygenMode(id, { oxygenMode: nextMode, oxygenFixedAmount: nextFixed });

    const merged: BankAccount = {
      ...existing,
      ...patch,
      bankName: (patch.bankName ?? existing.bankName).trim(),
      displayName: (patch.displayName ?? existing.displayName).trim(),
      accountIdentifier: (patch.accountIdentifier ?? existing.accountIdentifier).trim(),
      openingBalance: round2(patch.openingBalance ?? existing.openingBalance),
      currentBalance: nextBalance,
      oxygenReservePercentage: syncedPct,
      oxygenMode: nextMode,
      oxygenFixedAmount: nextFixed,
      updatedAt: new Date().toISOString(),
    };

    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const { data, error } = await supabase
        .from('bank_accounts')
        .update({
          bank_name: merged.bankName,
          display_name: merged.displayName,
          account_identifier: merged.accountIdentifier,
          opening_balance: merged.openingBalance,
          current_balance: merged.currentBalance,
          oxygen_reserve_percentage: merged.oxygenReservePercentage,
        })
        .eq('id', id)
        .eq('user_id', user.id)
        .select('updated_at')
        .single();
      if (error) {
        setSyncStatus('error');
        setErrorMessage(error.message);
        throw error;
      }
      merged.updatedAt = data.updated_at;
      setSyncStatus('synced');
    }

    const nextBanks = banks.map((b) => (b.id === id ? merged : b));
    setBanks(nextBanks);
    persistLocal({ banks: nextBanks });
  };

  const deleteBankAccount = async (id: string) => {
    ensureOnlineForCloud();
    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const { error } = await supabase
        .from('bank_accounts')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) {
        setSyncStatus('error');
        setErrorMessage(error.message);
        throw error;
      }
      setSyncStatus('synced');
    }
    const nextBanks = banks.filter((b) => b.id !== id);
    setBanks(nextBanks);
    persistLocal({ banks: nextBanks });
  };

  const recordBankDepositOrWithdrawal = async (params: {
    bankAccountId: string;
    type: 'BANK_DEPOSIT' | 'BANK_WITHDRAWAL';
    amount: number;
    date: string;
    description: string;
  }) => {
    ensureOnlineForCloud();
    const bank = banks.find((b) => b.id === params.bankAccountId);
    if (!bank) throw new Error('Bank account not found.');

    const updatedBank =
      params.type === 'BANK_DEPOSIT'
        ? applyBankDeposit(bank, params.amount)
        : applyBankWithdrawal(bank, params.amount);

    await updateBankAccount(bank.id, { currentBalance: updatedBank.currentBalance });

    const txRecord: TransactionRecord = {
      id: generateId(),
      transactionType: params.type,
      amount: round2(params.amount),
      transactionDate: params.date,
      bankAccountId: params.bankAccountId,
      description:
        params.description.trim() ||
        (params.type === 'BANK_DEPOSIT' ? 'Bank Deposit' : 'Bank Withdrawal'),
      createdAt: new Date().toISOString(),
    };

    if (useCloud && supabase && user) {
      const { data, error } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          transaction_type: txRecord.transactionType,
          amount: txRecord.amount,
          transaction_date: txRecord.transactionDate,
          bank_account_id: txRecord.bankAccountId,
          description: txRecord.description,
        })
        .select('id, created_at')
        .single();
      if (error) {
        setErrorMessage(error.message);
        throw error;
      }
      txRecord.id = data.id;
      txRecord.createdAt = data.created_at;
    }

    const nextBanks = banks.map((b) => (b.id === bank.id ? updatedBank : b));
    const nextTxs = [txRecord, ...transactions];
    setTransactions(nextTxs);
    persistLocal({ banks: nextBanks, transactions: nextTxs });
  };

  const recordBankTransfer = async (params: {
    sourceAccountId: string;
    destAccountId: string;
    amount: number;
    date: string;
    description: string;
  }) => {
    ensureOnlineForCloud();
    const nextBanks = applyBankTransfer(
      banks,
      params.sourceAccountId,
      params.destAccountId,
      params.amount
    );

    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const { data: txId, error } = await supabase.rpc('execute_bank_transfer', {
        p_source_account_id: params.sourceAccountId,
        p_dest_account_id: params.destAccountId,
        p_amount: round2(params.amount),
        p_date: params.date,
        p_description: params.description.trim() || 'Bank Transfer',
      });
      if (error) {
        setSyncStatus('error');
        setErrorMessage(error.message);
        throw error;
      }
      const txRecord: TransactionRecord = {
        id: String(txId),
        transactionType: 'BANK_TRANSFER',
        amount: round2(params.amount),
        transactionDate: params.date,
        bankAccountId: params.sourceAccountId,
        destinationBankAccountId: params.destAccountId,
        description: params.description.trim() || 'Bank Transfer',
        createdAt: new Date().toISOString(),
      };
      setBanks(nextBanks);
      setTransactions((prev) => [txRecord, ...prev]);
      setSyncStatus('synced');
      return;
    }

    const txRecord: TransactionRecord = {
      id: generateId(),
      transactionType: 'BANK_TRANSFER',
      amount: round2(params.amount),
      transactionDate: params.date,
      bankAccountId: params.sourceAccountId,
      destinationBankAccountId: params.destAccountId,
      description: params.description.trim() || 'Bank Transfer',
      createdAt: new Date().toISOString(),
    };
    const nextTxs = [txRecord, ...transactions];
    setBanks(nextBanks);
    setTransactions(nextTxs);
    persistLocal({ banks: nextBanks, transactions: nextTxs });
  };

  const deleteTransaction = async (id: string) => {
    ensureOnlineForCloud();
    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) {
        setSyncStatus('error');
        setErrorMessage(error.message);
        throw error;
      }
      setSyncStatus('synced');
    }
    const nextTxs = transactions.filter((t) => t.id !== id);
    setTransactions(nextTxs);
    persistLocal({ transactions: nextTxs });
  };

  // ── IMMUTABLE SNAPSHOTS (MOM & YOY) ────────────────────────────────────────
  const captureSnapshot = async (type: SnapshotType, customPeriodLabel?: string) => {
    ensureOnlineForCloud();
    const today = new Date().toISOString().slice(0, 10);
    const periodLabel = customPeriodLabel || (type === 'MOM' ? today.slice(0, 7) : today.slice(0, 4));
    const now = new Date().toISOString();

    const breakdownSource =
      summary.assetGroups.length > 0
        ? summary.assetGroups.map((g) => ({
            assetId: g.id,
            name: g.name,
            colorHex: g.colorHex,
            investedAmount: g.netInvested,
            currentValue: g.netCurrentValue,
            targetPercentage: g.targetPercentage,
            actualPercentage: g.actualPercentage,
            profitLoss: g.profitLoss,
          }))
        : summary.assets.map((a) => ({
            assetId: a.id,
            name: a.name,
            colorHex: a.colorHex,
            investedAmount: a.investedAmount,
            currentValue: a.currentValue,
            targetPercentage: a.targetPercentage,
            actualPercentage: a.actualPercentage,
            profitLoss: a.profitLoss,
          }));

    const pSnap: PortfolioSnapshot = {
      id: generateId(),
      snapshotType: type,
      periodLabel,
      snapshotDate: today,
      totalInvested: summary.totalInvested,
      totalCurrentValue: summary.totalCurrentValue,
      totalProfitLoss: summary.totalProfitLoss,
      returnPercentage: summary.returnPercentage,
      totalBankBalance: summary.totalBankBalance,
      totalOxygenReserve: summary.totalOxygenReserve,
      availableBankBalance: summary.availableInvestableBalance,
      assetBreakdown: breakdownSource,
      createdAt: now,
    };

    const bSnap: BankBalanceSnapshot = {
      id: generateId(),
      snapshotType: type,
      periodLabel,
      snapshotDate: today,
      totalBankBalance: summary.totalBankBalance,
      totalOxygenReserve: summary.totalOxygenReserve,
      totalAvailableBalance: summary.availableInvestableBalance,
      effectiveOxygenPercentage: summary.effectiveOxygenPercentage,
      bankBreakdown: summary.banks.map((b) => ({
        bankAccountId: b.id,
        bankName: b.bankName,
        displayName: b.displayName,
        balance: b.currentBalance,
        oxygenReservePercentage: b.oxygenReservePercentage,
        oxygenReserveAmount: b.oxygenReserveAmount,
        availableBalance: b.availableBalance,
      })),
      createdAt: now,
    };

    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      const [pRes, bRes] = await Promise.all([
        supabase
          .from('portfolio_snapshots')
          .upsert(
            {
              user_id: user.id,
              portfolio_id: portfolioId,
              snapshot_type: pSnap.snapshotType,
              period_label: pSnap.periodLabel,
              snapshot_date: pSnap.snapshotDate,
              total_invested: pSnap.totalInvested,
              total_current_value: pSnap.totalCurrentValue,
              total_profit_loss: pSnap.totalProfitLoss,
              return_percentage: pSnap.returnPercentage,
              total_bank_balance: pSnap.totalBankBalance,
              total_oxygen_reserve: pSnap.totalOxygenReserve,
              available_bank_balance: pSnap.availableBankBalance,
              asset_breakdown: pSnap.assetBreakdown,
            },
            { onConflict: 'user_id,snapshot_type,period_label' }
          )
          .select('id, created_at')
          .single(),
        supabase
          .from('bank_balance_snapshots')
          .upsert(
            {
              user_id: user.id,
              snapshot_type: bSnap.snapshotType,
              period_label: bSnap.periodLabel,
              snapshot_date: bSnap.snapshotDate,
              total_bank_balance: bSnap.totalBankBalance,
              total_oxygen_reserve: bSnap.totalOxygenReserve,
              total_available_balance: bSnap.totalAvailableBalance,
              effective_oxygen_percentage: bSnap.effectiveOxygenPercentage,
              bank_breakdown: bSnap.bankBreakdown,
            },
            { onConflict: 'user_id,snapshot_type,period_label' }
          )
          .select('id, created_at')
          .single(),
      ]);

      if (pRes.error) {
        setSyncStatus('error');
        setErrorMessage(pRes.error.message);
        throw pRes.error;
      }
      if (bRes.error) {
        setSyncStatus('error');
        setErrorMessage(bRes.error.message);
        throw bRes.error;
      }
      pSnap.id = pRes.data.id;
      pSnap.createdAt = pRes.data.created_at;
      bSnap.id = bRes.data.id;
      bSnap.createdAt = bRes.data.created_at;
      setSyncStatus('synced');
    }

    const nextPs = [
      ...portfolioSnapshots.filter(
        (s) => !(s.snapshotType === type && s.periodLabel === periodLabel)
      ),
      pSnap,
    ].sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));

    const nextBs = [
      ...bankSnapshots.filter((s) => !(s.snapshotType === type && s.periodLabel === periodLabel)),
      bSnap,
    ].sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));

    setPortfolioSnapshots(nextPs);
    setBankSnapshots(nextBs);
    persistLocal({ portfolioSnapshots: nextPs, bankSnapshots: nextBs });
  };

  const deletePortfolioSnapshot = async (id: string) => {
    ensureOnlineForCloud();
    if (useCloud && supabase && user) {
      const { error } = await supabase
        .from('portfolio_snapshots')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) {
        setErrorMessage(error.message);
        throw error;
      }
    }
    const nextPs = portfolioSnapshots.filter((s) => s.id !== id);
    setPortfolioSnapshots(nextPs);
    persistLocal({ portfolioSnapshots: nextPs });
  };

  const deleteBankSnapshot = async (id: string) => {
    ensureOnlineForCloud();
    if (useCloud && supabase && user) {
      const { error } = await supabase
        .from('bank_balance_snapshots')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);
      if (error) {
        setErrorMessage(error.message);
        throw error;
      }
    }
    const nextBs = bankSnapshots.filter((s) => s.id !== id);
    setBankSnapshots(nextBs);
    persistLocal({ bankSnapshots: nextBs });
  };

  const updateSettings = async (patch: Partial<ApplicationSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveRetentionPrefs({
      dataRetentionYears: next.dataRetentionYears,
      autoDeleteOldData: next.autoDeleteOldData,
    });
    saveOxygenPrefs({
      oxygenTargetMode: next.oxygenTargetMode,
      oxygenTargetPercent: next.oxygenTargetPercent,
      oxygenTargetAmount: next.oxygenTargetAmount,
    });
    if (useCloud && supabase && user && navigator.onLine) {
      await supabase.from('application_settings').upsert(
        {
          user_id: user.id,
          mask_account_numbers: next.maskAccountNumbers,
          show_paise: next.showPaise,
          default_history_view: next.defaultHistoryView,
          theme_mode: next.themeMode,
        },
        { onConflict: 'user_id' }
      );
    } else {
      persistLocal({ settings: next });
    }
  };

  const loadSampleData = async () => {
    ensureOnlineForCloud();
    const sample = createSampleDataset(portfolioId);

    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      for (const a of sample.assets) {
        await addAsset({
          name: a.name,
          colorHex: a.colorHex,
          targetPercentage: a.targetPercentage,
          investedAmount: a.investedAmount,
          currentValue: a.currentValue,
          notes: a.notes,
        });
      }
      for (const b of sample.banks) {
        await addBankAccount({
          bankName: b.bankName,
          displayName: b.displayName,
          accountIdentifier: b.accountIdentifier,
          openingBalance: b.openingBalance,
          currentBalance: b.currentBalance,
          oxygenReservePercentage: b.oxygenReservePercentage,
        });
      }
      await refreshData();
      return;
    }

    setAssetGroups(sample.assetGroups);
    setAssets(sample.assets);
    setBanks(sample.banks);
    setTransactions(sample.transactions);
    setPortfolioSnapshots(sample.portfolioSnapshots);
    setBankSnapshots(sample.bankSnapshots);
    persistLocal({
      assetGroups: sample.assetGroups,
      assets: sample.assets,
      banks: sample.banks,
      transactions: sample.transactions,
      portfolioSnapshots: sample.portfolioSnapshots,
      bankSnapshots: sample.bankSnapshots,
    });
  };

  const clearAllData = async () => {
    ensureOnlineForCloud();
    if (useCloud && supabase && user) {
      setSyncStatus('syncing');
      await Promise.all([
        supabase.from('transactions').delete().eq('user_id', user.id),
        supabase.from('portfolio_snapshots').delete().eq('user_id', user.id),
        supabase.from('bank_balance_snapshots').delete().eq('user_id', user.id),
        supabase.from('asset_categories').delete().eq('user_id', user.id),
        supabase.from('bank_accounts').delete().eq('user_id', user.id),
      ]);
      setSyncStatus('synced');
    }
    setAssets([]);
    setBanks([]);
    setTransactions([]);
    setPortfolioSnapshots([]);
    setBankSnapshots([]);
    persistLocal({
      assets: [],
      banks: [],
      transactions: [],
      portfolioSnapshots: [],
      bankSnapshots: [],
    });
  };

  const importBackupJson = async (rawJson: string) => {
    const parsed = JSON.parse(rawJson) as Partial<LocalStorePayload>;
    if (!Array.isArray(parsed.assets) || !Array.isArray(parsed.banks)) {
      throw new Error('Invalid Oxygen Portfolio backup file format.');
    }
    if (useCloud) {
      await clearAllData();
      for (const a of parsed.assets) {
        await addAsset({
          assetGroupId: a.assetGroupId ?? null,
          name: a.name,
          colorHex: a.colorHex,
          targetPercentage: a.targetPercentage,
          investedAmount: a.investedAmount,
          currentValue: a.currentValue,
          notes: a.notes,
        });
      }
      for (const b of parsed.banks) {
        await addBankAccount({
          bankName: b.bankName,
          displayName: b.displayName,
          accountIdentifier: b.accountIdentifier,
          openingBalance: b.openingBalance,
          currentBalance: b.currentBalance,
          oxygenReservePercentage: b.oxygenReservePercentage,
        });
      }
      await refreshData();
      return;
    }

    const nextGroups = Array.isArray(parsed.assetGroups) ? parsed.assetGroups : assetGroups;
    const nextAssets = parsed.assets;
    const nextBanks = parsed.banks;
    const nextTxs = Array.isArray(parsed.transactions) ? parsed.transactions : [];
    const nextPs = Array.isArray(parsed.portfolioSnapshots) ? parsed.portfolioSnapshots : [];
    const nextBs = Array.isArray(parsed.bankSnapshots) ? parsed.bankSnapshots : [];
    setAssetGroups(nextGroups);
    setAssets(nextAssets);
    setBanks(nextBanks);
    setTransactions(nextTxs);
    setPortfolioSnapshots(nextPs);
    setBankSnapshots(nextBs);
    persistLocal({
      assetGroups: nextGroups,
      assets: nextAssets,
      banks: nextBanks,
      transactions: nextTxs,
      portfolioSnapshots: nextPs,
      bankSnapshots: nextBs,
    });
  };

  const purgeOldData = useCallback(
    async (years: 1 | 2) => {
      const cutoff = new Date();
      cutoff.setFullYear(cutoff.getFullYear() - years);
      const cutoffIso = cutoff.toISOString().slice(0, 10);

      const expiredTxs = transactions.filter(
        (t) => t.transactionDate && t.transactionDate < cutoffIso
      );
      const expiredPs = portfolioSnapshots.filter(
        (s) => s.snapshotDate && s.snapshotDate < cutoffIso
      );
      const expiredBs = bankSnapshots.filter(
        (s) => s.snapshotDate && s.snapshotDate < cutoffIso
      );

      if (useCloud && supabase && user && navigator.onLine) {
        setSyncStatus('syncing');
        const ops = [];
        if (expiredTxs.length > 0) {
          ops.push(
            supabase
              .from('transactions')
              .delete()
              .eq('user_id', user.id)
              .lt('transaction_date', cutoffIso)
          );
        }
        if (expiredPs.length > 0) {
          ops.push(
            supabase
              .from('portfolio_snapshots')
              .delete()
              .eq('user_id', user.id)
              .lt('snapshot_date', cutoffIso)
          );
        }
        if (expiredBs.length > 0) {
          ops.push(
            supabase
              .from('bank_balance_snapshots')
              .delete()
              .eq('user_id', user.id)
              .lt('snapshot_date', cutoffIso)
          );
        }
        await Promise.all(ops);
        setSyncStatus('synced');
      }

      const nextTxs = transactions.filter(
        (t) => !t.transactionDate || t.transactionDate >= cutoffIso
      );
      const nextPs = portfolioSnapshots.filter(
        (s) => !s.snapshotDate || s.snapshotDate >= cutoffIso
      );
      const nextBs = bankSnapshots.filter(
        (s) => !s.snapshotDate || s.snapshotDate >= cutoffIso
      );

      setTransactions(nextTxs);
      setPortfolioSnapshots(nextPs);
      setBankSnapshots(nextBs);
      if (!useCloud) {
        persistLocal({
          transactions: nextTxs,
          portfolioSnapshots: nextPs,
          bankSnapshots: nextBs,
        });
      }

      return {
        deletedTransactions: expiredTxs.length,
        deletedPortfolioSnapshots: expiredPs.length,
        deletedBankSnapshots: expiredBs.length,
      };
    },
    [transactions, portfolioSnapshots, bankSnapshots, useCloud, user, persistLocal]
  );

  // Automatic cleanup when user enables Auto-Delete Old Data (1 Year or 2 Years)
  useEffect(() => {
    if (
      loading ||
      autoPurgeRan ||
      !settings.autoDeleteOldData ||
      settings.dataRetentionYears === 0 ||
      storageReport.totalExpiredCount === 0
    ) {
      return;
    }
    setAutoPurgeRan(true);
    const yrs = settings.dataRetentionYears;
    void purgeOldData(yrs).then((res) => {
      const total =
        res.deletedTransactions +
        res.deletedPortfolioSnapshots +
        res.deletedBankSnapshots;
      if (total > 0) {
        setRetentionNotice(
          `Auto-cleanup removed ${total} old history record${total === 1 ? '' : 's'} older than ${yrs} year${yrs === 1 ? '' : 's'} to keep your 500 MB Supabase storage light. Download an Excel backup anytime.`
        );
      }
    });
  }, [
    loading,
    autoPurgeRan,
    settings.autoDeleteOldData,
    settings.dataRetentionYears,
    storageReport.totalExpiredCount,
    purgeOldData,
  ]);

  const downloadFullExcelBackup = useCallback(() => {
    exportFullBackupExcel({
      summary,
      assetGroups,
      assets,
      banks,
      transactions,
      portfolioSnapshots,
      bankSnapshots,
    });
  }, [summary, assetGroups, assets, banks, transactions, portfolioSnapshots, bankSnapshots]);

  const dismissRetentionNotice = useCallback(() => setRetentionNotice(null), []);

  return (
    <PortfolioContext.Provider
      value={{
        portfolioId,
        assetGroups,
        assets,
        banks,
        transactions,
        portfolioSnapshots,
        bankSnapshots,
        settings,
        summary,
        storageReport,
        retentionNotice,
        dismissRetentionNotice,
        loading,
        isOnline,
        syncStatus,
        errorMessage,
        clearError,
        refreshData,
        addAssetGroup,
        updateAssetGroup,
        deleteAssetGroup,
        addAsset,
        updateAsset,
        deleteAsset,
        recordAssetTransaction,
        addBankAccount,
        updateBankAccount,
        deleteBankAccount,
        recordBankDepositOrWithdrawal,
        recordBankTransfer,
        deleteTransaction,
        captureSnapshot,
        deletePortfolioSnapshot,
        deleteBankSnapshot,
        updateSettings,
        loadSampleData,
        clearAllData,
        importBackupJson,
        purgeOldData,
        downloadFullExcelBackup,
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
};

export function usePortfolio(): PortfolioContextValue {
  const ctx = useContext(PortfolioContext);
  if (!ctx) throw new Error('usePortfolio must be used inside PortfolioProvider');
  return ctx;
}
