-- ============================================================================
-- OXYGEN PORTFOLIO — COMPLETE SUPABASE POSTGRESQL SCHEMA
-- Run this single file in Supabase SQL Editor for a fresh setup,
-- OR run the sequential files in supabase/migrations/ in order.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USERS (Profile table linked to auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  currency_code TEXT NOT NULL DEFAULT 'INR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. PORTFOLIOS
CREATE TABLE IF NOT EXISTS public.portfolios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Primary Portfolio',
  description TEXT DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ASSET CATEGORIES (Investment assets ONLY — Oxygen is NOT an investment asset)
CREATE TABLE IF NOT EXISTS public.asset_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  portfolio_id UUID NOT NULL REFERENCES public.portfolios(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color_hex TEXT NOT NULL DEFAULT '#3B82F6',
  target_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (target_percentage >= 0 AND target_percentage <= 100),
  invested_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (invested_amount >= 0),
  current_value NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (current_value >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT asset_not_oxygen CHECK (LOWER(TRIM(name)) <> 'oxygen')
);

-- 4. PORTFOLIO ALLOCATIONS (Target vs Actual allocation tracking & history log)
CREATE TABLE IF NOT EXISTS public.portfolio_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  portfolio_id UUID NOT NULL REFERENCES public.portfolios(id) ON DELETE CASCADE,
  asset_category_id UUID NOT NULL REFERENCES public.asset_categories(id) ON DELETE CASCADE,
  target_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (target_percentage >= 0 AND target_percentage <= 100),
  actual_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (actual_percentage >= 0 AND actual_percentage <= 100),
  allocation_difference NUMERIC(6,2) NOT NULL DEFAULT 0.00,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (portfolio_id, asset_category_id)
);

-- 5. BANK ACCOUNTS
CREATE TABLE IF NOT EXISTS public.bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  bank_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  account_identifier TEXT NOT NULL DEFAULT '',
  opening_balance NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  current_balance NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  oxygen_reserve_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (oxygen_reserve_percentage >= 0 AND oxygen_reserve_percentage <= 100),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. OXYGEN RESERVES (Per-bank emergency cash reserve — strictly inside bank accounts, never double-counted)
CREATE TABLE IF NOT EXISTS public.oxygen_reserves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  bank_account_id UUID NOT NULL UNIQUE REFERENCES public.bank_accounts(id) ON DELETE CASCADE,
  reserve_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (reserve_percentage >= 0 AND reserve_percentage <= 100),
  reserved_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (reserved_amount >= 0),
  available_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. TRANSACTIONS (Bank deposits/withdrawals/transfers & Investment buys/sells/valuations)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  transaction_type TEXT NOT NULL CHECK (
    transaction_type IN (
      'BANK_DEPOSIT',
      'BANK_WITHDRAWAL',
      'BANK_TRANSFER',
      'ASSET_BUY',
      'ASSET_SELL',
      'ASSET_VALUATION'
    )
  ),
  amount NUMERIC(15,2) NOT NULL CHECK (amount >= 0),
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  bank_account_id UUID REFERENCES public.bank_accounts(id) ON DELETE SET NULL,
  destination_bank_account_id UUID REFERENCES public.bank_accounts(id) ON DELETE SET NULL,
  asset_category_id UUID REFERENCES public.asset_categories(id) ON DELETE SET NULL,
  description TEXT NOT NULL DEFAULT '',
  reference_group_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT transfer_distinct_accounts CHECK (
    transaction_type <> 'BANK_TRANSFER'
    OR (bank_account_id IS NOT NULL AND destination_bank_account_id IS NOT NULL AND bank_account_id <> destination_bank_account_id)
  )
);

-- 8. PORTFOLIO SNAPSHOTS (Immutable MOM & YOY Portfolio History)
CREATE TABLE IF NOT EXISTS public.portfolio_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  portfolio_id UUID REFERENCES public.portfolios(id) ON DELETE SET NULL,
  snapshot_type TEXT NOT NULL CHECK (snapshot_type IN ('MOM', 'YOY')),
  period_label TEXT NOT NULL, -- e.g. '2026-03' for MOM or '2026' for YOY
  snapshot_date DATE NOT NULL,
  total_invested NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_current_value NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_profit_loss NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  return_percentage NUMERIC(7,2) NOT NULL DEFAULT 0.00,
  total_bank_balance NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_oxygen_reserve NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  available_bank_balance NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  asset_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, snapshot_type, period_label)
);

-- 9. BANK BALANCE SNAPSHOTS (Immutable MOM & YOY Bank & Oxygen History)
CREATE TABLE IF NOT EXISTS public.bank_balance_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  snapshot_type TEXT NOT NULL CHECK (snapshot_type IN ('MOM', 'YOY')),
  period_label TEXT NOT NULL,
  snapshot_date DATE NOT NULL,
  total_bank_balance NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_oxygen_reserve NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  total_available_balance NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  effective_oxygen_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  bank_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, snapshot_type, period_label)
);

-- 10. APPLICATION SETTINGS
CREATE TABLE IF NOT EXISTS public.application_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  mask_account_numbers BOOLEAN NOT NULL DEFAULT TRUE,
  show_paise BOOLEAN NOT NULL DEFAULT TRUE,
  default_history_view TEXT NOT NULL DEFAULT 'MOM' CHECK (default_history_view IN ('MOM', 'YOY')),
  theme_mode TEXT NOT NULL DEFAULT 'light' CHECK (theme_mode IN ('light', 'dark')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INDEXES FOR PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_asset_categories_user ON public.asset_categories(user_id);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_user ON public.bank_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON public.transactions(user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_portfolio_snapshots_user ON public.portfolio_snapshots(user_id, snapshot_type, snapshot_date DESC);
CREATE INDEX IF NOT EXISTS idx_bank_snapshots_user ON public.bank_balance_snapshots(user_id, snapshot_type, snapshot_date DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — STRICT PER-USER ISOLATION
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.oxygen_reserves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_balance_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_settings ENABLE ROW LEVEL SECURITY;

-- Policies for users
DROP POLICY IF EXISTS "users_select_own" ON public.users;
CREATE POLICY "users_select_own" ON public.users FOR SELECT USING (auth.uid() = id);
DROP POLICY IF EXISTS "users_insert_own" ON public.users;
CREATE POLICY "users_insert_own" ON public.users FOR INSERT WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "users_update_own" ON public.users;
CREATE POLICY "users_update_own" ON public.users FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Helper macro pattern for all user_id owned tables
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'portfolios',
    'asset_categories',
    'portfolio_allocations',
    'bank_accounts',
    'oxygen_reserves',
    'transactions',
    'portfolio_snapshots',
    'bank_balance_snapshots',
    'application_settings'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS "%s_select_own" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_select_own" ON public.%I FOR SELECT USING (auth.uid() = user_id);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_insert_own" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_insert_own" ON public.%I FOR INSERT WITH CHECK (auth.uid() = user_id);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_update_own" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_update_own" ON public.%I FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%s_delete_own" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_delete_own" ON public.%I FOR DELETE USING (auth.uid() = user_id);', tbl, tbl);
  END LOOP;
END $$;

-- ============================================================================
-- FUNCTIONS & TRIGGERS (Auto-Provision User, Sync Oxygen, Atomic Bank Transfer)
-- ============================================================================

-- Automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_portfolios_updated_at ON public.portfolios;
CREATE TRIGGER trg_portfolios_updated_at BEFORE UPDATE ON public.portfolios FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_assets_updated_at ON public.asset_categories;
CREATE TRIGGER trg_assets_updated_at BEFORE UPDATE ON public.asset_categories FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_banks_updated_at ON public.bank_accounts;
CREATE TRIGGER trg_banks_updated_at BEFORE UPDATE ON public.bank_accounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_settings_updated_at ON public.application_settings;
CREATE TRIGGER trg_settings_updated_at BEFORE UPDATE ON public.application_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Automatically sync oxygen_reserves whenever a bank_account is inserted or updated
CREATE OR REPLACE FUNCTION public.sync_oxygen_reserve()
RETURNS TRIGGER AS $$
DECLARE
  v_reserved NUMERIC(15,2);
  v_available NUMERIC(15,2);
BEGIN
  v_reserved := ROUND(GREATEST(NEW.current_balance, 0) * (NEW.oxygen_reserve_percentage / 100.0), 2);
  v_available := ROUND(NEW.current_balance - v_reserved, 2);

  INSERT INTO public.oxygen_reserves (
    user_id, bank_account_id, reserve_percentage, reserved_amount, available_amount, updated_at
  ) VALUES (
    NEW.user_id, NEW.id, NEW.oxygen_reserve_percentage, v_reserved, v_available, NOW()
  )
  ON CONFLICT (bank_account_id) DO UPDATE SET
    reserve_percentage = EXCLUDED.reserve_percentage,
    reserved_amount = EXCLUDED.reserved_amount,
    available_amount = EXCLUDED.available_amount,
    updated_at = NOW();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_sync_oxygen_reserve ON public.bank_accounts;
CREATE TRIGGER trg_sync_oxygen_reserve
AFTER INSERT OR UPDATE OF current_balance, oxygen_reserve_percentage
ON public.bank_accounts
FOR EACH ROW EXECUTE FUNCTION public.sync_oxygen_reserve();

-- Auto-create user profile, default portfolio, and settings on Supabase Auth signup
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', ''))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.portfolios (user_id, name, description, is_default)
  VALUES (NEW.id, 'My Oxygen Portfolio', 'Primary personal investment portfolio', TRUE);

  INSERT INTO public.application_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Atomic Bank-to-Bank Transfer RPC (Prevents duplicate balance entries & partial writes)
CREATE OR REPLACE FUNCTION public.execute_bank_transfer(
  p_source_account_id UUID,
  p_dest_account_id UUID,
  p_amount NUMERIC(15,2),
  p_date DATE,
  p_description TEXT DEFAULT 'Bank Transfer'
)
RETURNS UUID AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tx_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_source_account_id = p_dest_account_id THEN
    RAISE EXCEPTION 'Source and destination bank accounts must be different';
  END IF;
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Transfer amount must be greater than zero';
  END IF;

  -- Lock and update both accounts atomically inside a single transaction
  UPDATE public.bank_accounts
  SET current_balance = current_balance - p_amount
  WHERE id = p_source_account_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Source bank account not found';
  END IF;

  UPDATE public.bank_accounts
  SET current_balance = current_balance + p_amount
  WHERE id = p_dest_account_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Destination bank account not found';
  END IF;

  INSERT INTO public.transactions (
    user_id,
    transaction_type,
    amount,
    transaction_date,
    bank_account_id,
    destination_bank_account_id,
    description
  ) VALUES (
    v_uid,
    'BANK_TRANSFER',
    p_amount,
    p_date,
    p_source_account_id,
    p_dest_account_id,
    COALESCE(NULLIF(TRIM(p_description), ''), 'Bank Transfer')
  )
  RETURNING id INTO v_tx_id;

  RETURN v_tx_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
