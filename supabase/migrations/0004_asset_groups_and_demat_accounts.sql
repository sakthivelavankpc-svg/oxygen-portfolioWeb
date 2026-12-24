-- ============================================================================
-- Migration 0004: Asset Categories (asset_groups) + Demat Account Mapping
-- + REIT Sub-Category Deduction from EQUITY + Full Authenticated Grants
-- Safe to run on an existing Supabase database with ZERO data loss!
-- ============================================================================

-- 1. Create top-level Asset Categories table (EQUITY, REIT, BOND, GOLD, US, + custom future categories)
CREATE TABLE IF NOT EXISTS public.asset_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  portfolio_id UUID NOT NULL REFERENCES public.portfolios(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color_hex TEXT NOT NULL DEFAULT '#3B82F6',
  target_percentage NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (target_percentage >= 0 AND target_percentage <= 100),
  parent_group_id UUID REFERENCES public.asset_groups(id) ON DELETE SET NULL,
  deduct_from_parent BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT asset_group_not_oxygen CHECK (LOWER(TRIM(name)) <> 'oxygen')
);

CREATE INDEX IF NOT EXISTS idx_asset_groups_user ON public.asset_groups(user_id);

-- 2. Link each Demat Account (asset_categories) to a top-level Asset Category (asset_groups)
ALTER TABLE public.asset_categories
ADD COLUMN IF NOT EXISTS asset_group_id UUID REFERENCES public.asset_groups(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_asset_categories_group ON public.asset_categories(asset_group_id);

-- 3. Enable Row Level Security on asset_groups
ALTER TABLE public.asset_groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "asset_groups_select_own" ON public.asset_groups;
CREATE POLICY "asset_groups_select_own" ON public.asset_groups FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "asset_groups_insert_own" ON public.asset_groups;
CREATE POLICY "asset_groups_insert_own" ON public.asset_groups FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "asset_groups_update_own" ON public.asset_groups;
CREATE POLICY "asset_groups_update_own" ON public.asset_groups FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "asset_groups_delete_own" ON public.asset_groups;
CREATE POLICY "asset_groups_delete_own" ON public.asset_groups FOR DELETE USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS trg_asset_groups_updated_at ON public.asset_groups;
CREATE TRIGGER trg_asset_groups_updated_at
BEFORE UPDATE ON public.asset_groups
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Grant permissions to authenticated users (RLS strictly isolates every user's rows)
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_bank_transfer(UUID, UUID, NUMERIC, DATE, TEXT) TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;

-- 5. Auto-seed the 5 default Asset Categories (EQUITY, REIT, BOND, GOLD, US) for every existing user
--    and automatically categorize existing Demat Accounts without losing any data!
DO $$
DECLARE
  rec RECORD;
  v_equity_id UUID;
  v_reit_id UUID;
  v_bond_id UUID;
  v_gold_id UUID;
  v_us_id UUID;
BEGIN
  FOR rec IN
    SELECT p.id AS portfolio_id, p.user_id
    FROM public.portfolios p
  LOOP
    -- EQUITY
    SELECT id INTO v_equity_id FROM public.asset_groups
    WHERE user_id = rec.user_id AND UPPER(TRIM(name)) = 'EQUITY' LIMIT 1;
    IF v_equity_id IS NULL THEN
      INSERT INTO public.asset_groups (user_id, portfolio_id, name, color_hex, target_percentage, deduct_from_parent, sort_order, notes)
      VALUES (rec.user_id, rec.portfolio_id, 'EQUITY', '#4F86F7', 40, FALSE, 1, 'Indian Equity Demat Accounts (Net of REIT)')
      RETURNING id INTO v_equity_id;
    END IF;

    -- REIT (Sub-category of EQUITY: REIT value is deducted from EQUITY total)
    SELECT id INTO v_reit_id FROM public.asset_groups
    WHERE user_id = rec.user_id AND UPPER(TRIM(name)) = 'REIT' LIMIT 1;
    IF v_reit_id IS NULL THEN
      INSERT INTO public.asset_groups (user_id, portfolio_id, name, color_hex, target_percentage, parent_group_id, deduct_from_parent, sort_order, notes)
      VALUES (rec.user_id, rec.portfolio_id, 'REIT', '#B589F6', 10, v_equity_id, TRUE, 2, 'REIT / InvIT holdings (Sub-category of Equity — deducted from Equity total)')
      RETURNING id INTO v_reit_id;
    END IF;

    -- BOND
    SELECT id INTO v_bond_id FROM public.asset_groups
    WHERE user_id = rec.user_id AND UPPER(TRIM(name)) = 'BOND' LIMIT 1;
    IF v_bond_id IS NULL THEN
      INSERT INTO public.asset_groups (user_id, portfolio_id, name, color_hex, target_percentage, deduct_from_parent, sort_order, notes)
      VALUES (rec.user_id, rec.portfolio_id, 'BOND', '#F2B452', 25, FALSE, 3, 'Fixed Income & Bond Accounts')
      RETURNING id INTO v_bond_id;
    END IF;

    -- GOLD
    SELECT id INTO v_gold_id FROM public.asset_groups
    WHERE user_id = rec.user_id AND UPPER(TRIM(name)) = 'GOLD' LIMIT 1;
    IF v_gold_id IS NULL THEN
      INSERT INTO public.asset_groups (user_id, portfolio_id, name, color_hex, target_percentage, deduct_from_parent, sort_order, notes)
      VALUES (rec.user_id, rec.portfolio_id, 'GOLD', '#EAB308', 10, FALSE, 4, 'Gold ETFs & Sovereign Gold Bonds')
      RETURNING id INTO v_gold_id;
    END IF;

    -- US
    SELECT id INTO v_us_id FROM public.asset_groups
    WHERE user_id = rec.user_id AND UPPER(TRIM(name)) = 'US' LIMIT 1;
    IF v_us_id IS NULL THEN
      INSERT INTO public.asset_groups (user_id, portfolio_id, name, color_hex, target_percentage, deduct_from_parent, sort_order, notes)
      VALUES (rec.user_id, rec.portfolio_id, 'US', '#14B8A6', 15, FALSE, 5, 'US / Foreign Equity Accounts')
      RETURNING id INTO v_us_id;
    END IF;

    -- Auto-assign existing uncategorized Demat Accounts into the right category
    UPDATE public.asset_categories
    SET asset_group_id = CASE
      WHEN UPPER(name) LIKE '%REIT%' OR UPPER(name) LIKE '%INVIT%' THEN v_reit_id
      WHEN UPPER(name) LIKE '%BOND%' THEN v_bond_id
      WHEN UPPER(name) LIKE '%GOLD%' OR UPPER(name) LIKE '%SGB%' THEN v_gold_id
      WHEN UPPER(name) LIKE '%US%' OR UPPER(name) LIKE '%IND MONEY%' OR UPPER(name) LIKE '%INDMONEY%' OR UPPER(name) LIKE '%FOREIGN%' THEN v_us_id
      ELSE v_equity_id
    END
    WHERE user_id = rec.user_id AND asset_group_id IS NULL;
  END LOOP;
END $$;
