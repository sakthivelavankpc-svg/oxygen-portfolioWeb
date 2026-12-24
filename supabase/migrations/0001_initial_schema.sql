-- Migration 0001: Initial Schema (All 10 core tables + indexes)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  currency_code TEXT NOT NULL DEFAULT 'INR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.portfolios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Primary Portfolio',
  description TEXT DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE TABLE IF NOT EXISTS public.oxygen_reserves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  bank_account_id UUID NOT NULL UNIQUE REFERENCES public.bank_accounts(id) ON DELETE CASCADE,
  reserve_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (reserve_percentage >= 0 AND reserve_percentage <= 100),
  reserved_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00 CHECK (reserved_amount >= 0),
  available_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE TABLE IF NOT EXISTS public.portfolio_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  portfolio_id UUID REFERENCES public.portfolios(id) ON DELETE SET NULL,
  snapshot_type TEXT NOT NULL CHECK (snapshot_type IN ('MOM', 'YOY')),
  period_label TEXT NOT NULL,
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

CREATE INDEX IF NOT EXISTS idx_asset_categories_user ON public.asset_categories(user_id);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_user ON public.bank_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON public.transactions(user_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_portfolio_snapshots_user ON public.portfolio_snapshots(user_id, snapshot_type, snapshot_date DESC);
CREATE INDEX IF NOT EXISTS idx_bank_snapshots_user ON public.bank_balance_snapshots(user_id, snapshot_type, snapshot_date DESC);
