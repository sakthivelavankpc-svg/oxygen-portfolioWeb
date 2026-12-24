-- Migration 0003: Triggers, Auto-Provisioning, Oxygen Sync & Atomic Bank Transfer RPC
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
