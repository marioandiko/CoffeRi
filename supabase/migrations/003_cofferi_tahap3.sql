-- ============================================================================
-- COFFERI TAHAP 3 — LOYALTY 9+1, POIN & TIER, ULANG TAHUN, HAPPY HOUR,
-- REFERRAL, KARTU HADIAH DIGITAL, PESANAN GRUP REALTIME, & LANGGANAN 1-4 MINGGU
-- ============================================================================

-- 1. EXTEND PROFILES (Loyalty, Birthday, Tier, Referral)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS birth_date date,
  ADD COLUMN IF NOT EXISTS points_balance int NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  ADD COLUMN IF NOT EXISTS lifetime_points int NOT NULL DEFAULT 0 CHECK (lifetime_points >= 0),
  ADD COLUMN IF NOT EXISTS member_tier text NOT NULL DEFAULT 'seed' CHECK (member_tier IN ('seed', 'roast', 'reserve')),
  ADD COLUMN IF NOT EXISTS stamps_count int NOT NULL DEFAULT 0 CHECK (stamps_count BETWEEN 0 AND 9),
  ADD COLUMN IF NOT EXISTS referral_code text UNIQUE,
  ADD COLUMN IF NOT EXISTS referred_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS birthday_claimed_year int;

CREATE INDEX IF NOT EXISTS profiles_referred_by_idx ON public.profiles (referred_by);

UPDATE public.profiles
SET referral_code = 'CFR-' || upper(substr(replace(id::text, '-', ''), 1, 6))
WHERE referral_code IS NULL;

CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone_wa, role, referral_code)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, 'Pelanggan'), '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'phone_wa', ''),
    'customer',
    'CFR-' || upper(substr(replace(NEW.id::text, '-', ''), 1, 6))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Protect loyalty/role columns from client-side tampering via PostgREST
CREATE OR REPLACE FUNCTION private.protect_profile_loyalty_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND NOT (SELECT private.is_owner()) THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.points_balance IS DISTINCT FROM OLD.points_balance
       OR NEW.lifetime_points IS DISTINCT FROM OLD.lifetime_points
       OR NEW.member_tier IS DISTINCT FROM OLD.member_tier
       OR NEW.stamps_count IS DISTINCT FROM OLD.stamps_count
       OR NEW.referral_code IS DISTINCT FROM OLD.referral_code
       OR NEW.birthday_claimed_year IS DISTINCT FROM OLD.birthday_claimed_year THEN
      RAISE EXCEPTION 'Kolom loyalitas dan peran hanya dapat diperbarui oleh sistem server CoffeRi.';
    END IF;
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER profiles_protect_loyalty
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.protect_profile_loyalty_columns();

-- 2. EXTEND STORE SETTINGS (Happy Hour WIB & New Buyer Promo)
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS happy_hour_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS happy_hour_start int NOT NULL DEFAULT 14 CHECK (happy_hour_start BETWEEN 0 AND 23),
  ADD COLUMN IF NOT EXISTS happy_hour_end int NOT NULL DEFAULT 17 CHECK (happy_hour_end BETWEEN 1 AND 24),
  ADD COLUMN IF NOT EXISTS happy_hour_discount_pct int NOT NULL DEFAULT 15 CHECK (happy_hour_discount_pct BETWEEN 0 AND 50),
  ADD COLUMN IF NOT EXISTS new_buyer_discount_amount int NOT NULL DEFAULT 10000 CHECK (new_buyer_discount_amount >= 0);

-- 3. EXTEND ORDERS (Tahap 3 Discounts, Loyalty, Referral, Gift Card, Group Order)
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS happy_hour_discount int NOT NULL DEFAULT 0 CHECK (happy_hour_discount >= 0),
  ADD COLUMN IF NOT EXISTS new_buyer_discount int NOT NULL DEFAULT 0 CHECK (new_buyer_discount >= 0),
  ADD COLUMN IF NOT EXISTS loyalty_discount int NOT NULL DEFAULT 0 CHECK (loyalty_discount >= 0),
  ADD COLUMN IF NOT EXISTS gift_card_code text,
  ADD COLUMN IF NOT EXISTS gift_card_discount int NOT NULL DEFAULT 0 CHECK (gift_card_discount >= 0),
  ADD COLUMN IF NOT EXISTS referral_code_used text,
  ADD COLUMN IF NOT EXISTS stamps_redeemed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS points_redeemed int NOT NULL DEFAULT 0 CHECK (points_redeemed >= 0),
  ADD COLUMN IF NOT EXISTS loyalty_awarded boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS group_order_code text;

-- 4. LOYALTY LEDGER
CREATE TABLE IF NOT EXISTS public.loyalty_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('order_reward', 'stamp_redeem', 'points_redeem', 'referral_bonus', 'birthday_gift')),
  points_delta int NOT NULL DEFAULT 0,
  stamps_delta int NOT NULL DEFAULT 0,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS loyalty_ledger_user_idx ON public.loyalty_ledger (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS loyalty_ledger_order_idx ON public.loyalty_ledger (order_id);

ALTER TABLE public.loyalty_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "loyalty_ledger_select_own_or_owner"
  ON public.loyalty_ledger FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT private.is_owner()));

-- 5. DIGITAL GIFT CARDS
CREATE TABLE IF NOT EXISTS public.gift_cards (
  code text PRIMARY KEY,
  purchaser_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  sender_name text NOT NULL,
  recipient_name text NOT NULL,
  message text NOT NULL DEFAULT '',
  initial_amount int NOT NULL CHECK (initial_amount >= 25000 AND initial_amount <= 5000000),
  balance int NOT NULL CHECK (balance >= 0),
  status text NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment', 'active', 'depleted', 'cancelled')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '1 year'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gift_cards_purchaser_idx ON public.gift_cards (purchaser_user_id);
CREATE INDEX IF NOT EXISTS gift_cards_status_idx ON public.gift_cards (status, created_at DESC);

CREATE OR REPLACE TRIGGER gift_cards_touch
  BEFORE UPDATE ON public.gift_cards
  FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

ALTER TABLE public.gift_cards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "gift_cards_auth_select"
  ON public.gift_cards FOR SELECT
  TO authenticated
  USING (purchaser_user_id = (SELECT auth.uid()) OR (SELECT private.is_owner()));

CREATE POLICY "gift_cards_owner_insert"
  ON public.gift_cards FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_owner()));

CREATE POLICY "gift_cards_owner_update"
  ON public.gift_cards FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_owner()))
  WITH CHECK ((SELECT private.is_owner()));

CREATE POLICY "gift_cards_owner_delete"
  ON public.gift_cards FOR DELETE
  TO authenticated
  USING ((SELECT private.is_owner()));

-- 6. GROUP ORDERS (REALTIME SHARED LINK)
CREATE TABLE IF NOT EXISTS public.group_orders (
  code text PRIMARY KEY,
  host_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  host_name text NOT NULL,
  title text NOT NULL DEFAULT 'Pesanan Grup CoffeRi',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'checked_out', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS group_orders_host_idx ON public.group_orders (host_user_id);

CREATE OR REPLACE TRIGGER group_orders_touch
  BEFORE UPDATE ON public.group_orders
  FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.group_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_code text NOT NULL REFERENCES public.group_orders(code) ON DELETE CASCADE,
  participant_name text NOT NULL,
  product_id text NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name text NOT NULL,
  category text NOT NULL,
  image text NOT NULL DEFAULT '',
  variant_label text NOT NULL DEFAULT '',
  options_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  qty int NOT NULL DEFAULT 1 CHECK (qty > 0 AND qty <= 20),
  unit_price int NOT NULL CHECK (unit_price >= 0),
  item_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS group_order_items_group_idx ON public.group_order_items (group_code, created_at);
CREATE INDEX IF NOT EXISTS group_order_items_prod_idx ON public.group_order_items (product_id);

ALTER TABLE public.group_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "group_orders_anon_read" ON public.group_orders FOR SELECT TO anon USING (true);
CREATE POLICY "group_orders_auth_read" ON public.group_orders FOR SELECT TO authenticated USING (true);
CREATE POLICY "group_order_items_anon_read" ON public.group_order_items FOR SELECT TO anon USING (true);
CREATE POLICY "group_order_items_auth_read" ON public.group_order_items FOR SELECT TO authenticated USING (true);

-- 7. COFFEE SUBSCRIPTIONS (1-4 WEEKS: SKIP / PAUSE / SWAP / CANCEL)
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sub_code text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_wa text NOT NULL,
  delivery_address text NOT NULL,
  product_id text NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name text NOT NULL,
  size_id text NOT NULL DEFAULT '250g',
  grind_id text NOT NULL DEFAULT 'biji-utuh',
  interval_weeks int NOT NULL DEFAULT 2 CHECK (interval_weeks BETWEEN 1 AND 4),
  price_per_delivery int NOT NULL CHECK (price_per_delivery >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'cancelled')),
  next_delivery_date date NOT NULL DEFAULT (CURRENT_DATE + 7),
  skipped_count int NOT NULL DEFAULT 0 CHECK (skipped_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subscriptions_user_idx ON public.subscriptions (user_id);
CREATE INDEX IF NOT EXISTS subscriptions_product_idx ON public.subscriptions (product_id);
CREATE INDEX IF NOT EXISTS subscriptions_status_next_idx ON public.subscriptions (status, next_delivery_date);

CREATE OR REPLACE TRIGGER subscriptions_touch
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subscriptions_auth_select"
  ON public.subscriptions FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT private.is_owner()));

CREATE POLICY "subscriptions_owner_update"
  ON public.subscriptions FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_owner()))
  WITH CHECK ((SELECT private.is_owner()));

-- 8. REALTIME FOR GROUP ORDERS
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'group_orders') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.group_orders;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'group_order_items') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.group_order_items;
  END IF;
END $$;

-- 9. AUTO-REWARD LOYALTY & REFERRAL TRIGGER WHEN ORDER COMPLETES
CREATE OR REPLACE FUNCTION private.award_loyalty_on_order_complete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof public.profiles;
  v_mult numeric := 1.0;
  v_pts int := 0;
  v_stamp_inc int := 1;
  v_next_lifetime int;
  v_next_tier text;
  v_referrer public.profiles;
BEGIN
  IF NEW.status = 'selesai' AND OLD.status IS DISTINCT FROM 'selesai' AND NEW.loyalty_awarded = false THEN
    UPDATE public.orders SET loyalty_awarded = true WHERE id = NEW.id;

    IF NEW.user_id IS NOT NULL THEN
      SELECT * INTO v_prof FROM public.profiles WHERE id = NEW.user_id FOR UPDATE;
      IF FOUND THEN
        v_mult := CASE v_prof.member_tier WHEN 'reserve' THEN 1.5 WHEN 'roast' THEN 1.25 ELSE 1.0 END;
        v_pts := GREATEST(1, floor((NEW.grand_total::numeric / 1000.0) * v_mult)::int);
        v_stamp_inc := CASE WHEN NEW.stamps_redeemed THEN 0 ELSE 1 END;
        v_next_lifetime := v_prof.lifetime_points + v_pts;
        v_next_tier := CASE
          WHEN v_next_lifetime >= 1500 THEN 'reserve'
          WHEN v_next_lifetime >= 500 THEN 'roast'
          ELSE 'seed'
        END;

        UPDATE public.profiles
        SET
          points_balance = points_balance + v_pts,
          lifetime_points = v_next_lifetime,
          member_tier = v_next_tier,
          stamps_count = LEAST(9, stamps_count + v_stamp_inc)
        WHERE id = v_prof.id;

        INSERT INTO public.loyalty_ledger (user_id, order_id, entry_type, points_delta, stamps_delta, note)
        VALUES (
          v_prof.id,
          NEW.id,
          'order_reward',
          v_pts,
          v_stamp_inc,
          'Hadiah belanja pesanan ' || NEW.order_number || ' (' || v_next_tier || ')'
        );
      END IF;
    END IF;

    IF COALESCE(NEW.referral_code_used, '') <> '' THEN
      SELECT * INTO v_referrer
      FROM public.profiles
      WHERE upper(referral_code) = upper(trim(NEW.referral_code_used))
        AND (NEW.user_id IS NULL OR id <> NEW.user_id)
      LIMIT 1;

      IF FOUND THEN
        UPDATE public.profiles
        SET
          points_balance = points_balance + 150,
          lifetime_points = lifetime_points + 150,
          member_tier = CASE
            WHEN lifetime_points + 150 >= 1500 THEN 'reserve'
            WHEN lifetime_points + 150 >= 500 THEN 'roast'
            ELSE member_tier
          END
        WHERE id = v_referrer.id;

        INSERT INTO public.loyalty_ledger (user_id, order_id, entry_type, points_delta, stamps_delta, note)
        VALUES (v_referrer.id, NEW.id, 'referral_bonus', 150, 0, 'Bonus ajak teman dari pesanan ' || NEW.order_number);
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER orders_award_loyalty
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION private.award_loyalty_on_order_complete();

-- 10. SAFE RPCS FOR TAHAP 3

-- A. Birthday Bonus Claim (authenticated only, 1x per year in birth month)
CREATE OR REPLACE FUNCTION public.claim_birthday_bonus()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_prof public.profiles;
  v_now_wib timestamp := now() AT TIME ZONE 'Asia/Jakarta';
  v_cur_year int := EXTRACT(YEAR FROM v_now_wib)::int;
  v_cur_month int := EXTRACT(MONTH FROM v_now_wib)::int;
  v_code text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Silakan masuk terlebih dahulu untuk klaim bonus ulang tahun.';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND OR v_prof.birth_date IS NULL THEN
    RAISE EXCEPTION 'Simpan tanggal lahirmu di profil dulu untuk mengaktifkan bonus ulang tahun.';
  END IF;

  IF EXTRACT(MONTH FROM v_prof.birth_date)::int <> v_cur_month THEN
    RAISE EXCEPTION 'Bonus ulang tahun hanya dapat diklaim pada bulan lahirmu (bulan ke-%).', EXTRACT(MONTH FROM v_prof.birth_date)::int;
  END IF;

  IF v_prof.birthday_claimed_year = v_cur_year THEN
    RAISE EXCEPTION 'Bonus ulang tahun untuk tahun % sudah kamu klaim.', v_cur_year;
  END IF;

  v_code := 'BDAY-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  INSERT INTO public.vouchers (code, type, value, max_discount, min_spend, label, quota, is_active, expires_at)
  VALUES (
    v_code,
    'fixed',
    20000,
    20000,
    25000,
    'Hadiah Ulang Tahun CoffeRi · Potongan Rp 20.000',
    1,
    true,
    now() + interval '30 days'
  );

  UPDATE public.profiles SET birthday_claimed_year = v_cur_year WHERE id = v_uid;

  INSERT INTO public.loyalty_ledger (user_id, entry_type, points_delta, stamps_delta, note)
  VALUES (v_uid, 'birthday_gift', 0, 0, 'Klaim voucher ulang tahun ' || v_code);

  RETURN jsonb_build_object('ok', true, 'voucher_code', v_code, 'discount', 20000);
END;
$$;
REVOKE ALL ON FUNCTION public.claim_birthday_bonus() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.claim_birthday_bonus() FROM anon;
GRANT EXECUTE ON FUNCTION public.claim_birthday_bonus() TO authenticated;

-- B. Digital Gift Cards (Create request & Public Balance Check)
CREATE OR REPLACE FUNCTION public.create_gift_card_request(
  p_sender_name text,
  p_recipient_name text,
  p_amount int,
  p_message text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code text := 'GIFT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_row public.gift_cards;
BEGIN
  IF length(trim(COALESCE(p_sender_name, ''))) < 2 OR length(trim(COALESCE(p_recipient_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Nama pengirim dan penerima wajib diisi.';
  END IF;
  IF p_amount NOT IN (50000, 100000, 200000, 300000) THEN
    RAISE EXCEPTION 'Pilih nominal kartu hadiah: Rp 50.000, Rp 100.000, Rp 200.000, atau Rp 300.000.';
  END IF;

  INSERT INTO public.gift_cards (code, purchaser_user_id, sender_name, recipient_name, message, initial_amount, balance, status)
  VALUES (
    v_code,
    (SELECT auth.uid()),
    left(trim(p_sender_name), 80),
    left(trim(p_recipient_name), 80),
    left(trim(COALESCE(p_message, '')), 260),
    p_amount,
    p_amount,
    'pending_payment'
  )
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'code', v_row.code,
    'sender_name', v_row.sender_name,
    'recipient_name', v_row.recipient_name,
    'message', v_row.message,
    'initial_amount', v_row.initial_amount,
    'balance', v_row.balance,
    'status', v_row.status,
    'expires_at', v_row.expires_at
  );
END;
$$;
REVOKE ALL ON FUNCTION public.create_gift_card_request(text, text, int, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_gift_card_request(text, text, int, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_gift_card_public(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.gift_cards;
BEGIN
  SELECT * INTO v_row FROM public.gift_cards WHERE upper(code) = upper(trim(p_code)) LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN jsonb_build_object(
    'code', v_row.code,
    'sender_name', v_row.sender_name,
    'recipient_name', v_row.recipient_name,
    'message', v_row.message,
    'initial_amount', v_row.initial_amount,
    'balance', v_row.balance,
    'status', v_row.status,
    'expires_at', v_row.expires_at
  );
END;
$$;
REVOKE ALL ON FUNCTION public.check_gift_card_public(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_gift_card_public(text) TO anon, authenticated;

-- C. Group Order RPCs (Shared Link Collaborative Cart)
CREATE OR REPLACE FUNCTION public.create_group_order(p_host_name text, p_title text DEFAULT 'Pesanan Grup CoffeRi')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code text := 'GRP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_row public.group_orders;
BEGIN
  IF length(trim(COALESCE(p_host_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Nama pembuat grup wajib diisi.';
  END IF;
  INSERT INTO public.group_orders (code, host_user_id, host_name, title, status)
  VALUES (v_code, (SELECT auth.uid()), left(trim(p_host_name), 80), left(COALESCE(NULLIF(trim(p_title), ''), 'Pesanan Grup CoffeRi'), 100), 'open')
  RETURNING * INTO v_row;
  RETURN jsonb_build_object('code', v_row.code, 'host_name', v_row.host_name, 'title', v_row.title, 'status', v_row.status);
END;
$$;
REVOKE ALL ON FUNCTION public.create_group_order(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_group_order(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.add_group_order_item(
  p_group_code text,
  p_participant_name text,
  p_product_id text,
  p_variant_label text DEFAULT '',
  p_options_json jsonb DEFAULT '{}'::jsonb,
  p_qty int DEFAULT 1,
  p_item_note text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_grp public.group_orders;
  v_prod public.products;
  v_unit int;
  v_item public.group_order_items;
  v_size_rec jsonb;
BEGIN
  SELECT * INTO v_grp FROM public.group_orders WHERE upper(code) = upper(trim(p_group_code)) LIMIT 1;
  IF NOT FOUND OR v_grp.status <> 'open' THEN
    RAISE EXCEPTION 'Sesi pesanan grup tidak ditemukan atau sudah ditutup.';
  END IF;
  IF length(trim(COALESCE(p_participant_name, ''))) < 1 THEN
    RAISE EXCEPTION 'Tulis namamu agar pesanan tidak tertukar.';
  END IF;

  SELECT * INTO v_prod FROM public.products WHERE id = p_product_id AND is_active = true LIMIT 1;
  IF NOT FOUND OR v_prod.is_sold_out OR v_prod.stock <= 0 THEN
    RAISE EXCEPTION 'Menu tidak tersedia atau stok habis.';
  END IF;

  v_unit := v_prod.price;
  IF v_prod.category = 'kopi-kemasan' AND v_prod.sizes IS NOT NULL AND p_options_json ? 'sizeId' THEN
    SELECT elem INTO v_size_rec
    FROM jsonb_array_elements(v_prod.sizes) elem
    WHERE elem->>'id' = p_options_json->>'sizeId'
    LIMIT 1;
    IF v_size_rec IS NOT NULL THEN
      v_unit := COALESCE((v_size_rec->>'price')::int, v_prod.price);
    END IF;
  END IF;

  INSERT INTO public.group_order_items (
    group_code, participant_name, product_id, product_name, category, image, variant_label, options_json, qty, unit_price, item_note
  )
  VALUES (
    v_grp.code,
    left(trim(p_participant_name), 60),
    v_prod.id,
    v_prod.name,
    v_prod.category,
    COALESCE(v_prod.images->>0, './assets/images/prod-empat-lawang.webp'),
    left(COALESCE(NULLIF(trim(p_variant_label), ''), v_prod.category_label), 180),
    COALESCE(p_options_json, '{}'::jsonb),
    GREATEST(1, LEAST(20, COALESCE(p_qty, 1))),
    v_unit,
    left(trim(COALESCE(p_item_note, '')), 180)
  )
  RETURNING * INTO v_item;

  RETURN row_to_json(v_item)::jsonb;
END;
$$;
REVOKE ALL ON FUNCTION public.add_group_order_item(text, text, text, text, jsonb, int, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_group_order_item(text, text, text, text, jsonb, int, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.remove_group_order_item(p_group_code text, p_item_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.group_order_items
  WHERE id = p_item_id AND upper(group_code) = upper(trim(p_group_code));
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.remove_group_order_item(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.remove_group_order_item(text, uuid) TO anon, authenticated;

-- D. Subscriptions RPCs (Create, Lookup, Skip / Pause / Resume / Swap / Cancel)
CREATE OR REPLACE FUNCTION public.create_subscription(
  p_customer_name text,
  p_customer_wa text,
  p_delivery_address text,
  p_product_id text,
  p_size_id text DEFAULT '250g',
  p_grind_id text DEFAULT 'biji-utuh',
  p_interval_weeks int DEFAULT 2
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prod public.products;
  v_base int;
  v_price int;
  v_size_rec jsonb;
  v_code text := 'SUB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_row public.subscriptions;
BEGIN
  IF length(trim(COALESCE(p_customer_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Nama pelanggan wajib diisi.';
  END IF;
  IF length(regexp_replace(COALESCE(p_customer_wa, ''), '\D', '', 'g')) < 9 THEN
    RAISE EXCEPTION 'Nomor WhatsApp aktif wajib diisi.';
  END IF;
  IF length(trim(COALESCE(p_delivery_address, ''))) < 6 THEN
    RAISE EXCEPTION 'Alamat pengiriman rutin wajib diisi lengkap.';
  END IF;
  IF p_interval_weeks < 1 OR p_interval_weeks > 4 THEN
    RAISE EXCEPTION 'Frekuensi langganan harus antara 1 sampai 4 minggu.';
  END IF;

  SELECT * INTO v_prod FROM public.products WHERE id = p_product_id AND category = 'kopi-kemasan' AND is_active = true LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Biji kopi kemasan tidak ditemukan.';
  END IF;

  v_base := v_prod.price;
  IF v_prod.sizes IS NOT NULL THEN
    SELECT elem INTO v_size_rec FROM jsonb_array_elements(v_prod.sizes) elem WHERE elem->>'id' = p_size_id LIMIT 1;
    IF v_size_rec IS NOT NULL THEN
      v_base := COALESCE((v_size_rec->>'price')::int, v_prod.price);
    END IF;
  END IF;
  -- 10% subscription savings calculated on server
  v_price := round(v_base * 0.90)::int;

  INSERT INTO public.subscriptions (
    sub_code, user_id, customer_name, customer_wa, delivery_address,
    product_id, product_name, size_id, grind_id, interval_weeks,
    price_per_delivery, status, next_delivery_date
  )
  VALUES (
    v_code, (SELECT auth.uid()), left(trim(p_customer_name), 100), left(trim(p_customer_wa), 30), left(trim(p_delivery_address), 400),
    v_prod.id, v_prod.name, p_size_id, p_grind_id, p_interval_weeks,
    v_price, 'active', CURRENT_DATE + (p_interval_weeks * 7)
  )
  RETURNING * INTO v_row;

  RETURN row_to_json(v_row)::jsonb;
END;
$$;
REVOKE ALL ON FUNCTION public.create_subscription(text, text, text, text, text, text, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_subscription(text, text, text, text, text, text, int) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.lookup_subscription_public(p_sub_code text, p_wa_last4 text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.subscriptions;
  v_last4 text := right(regexp_replace(COALESCE(p_wa_last4, ''), '\D', '', 'g'), 4);
  v_digits text;
BEGIN
  IF length(v_last4) < 4 THEN RETURN NULL; END IF;
  SELECT * INTO v_row FROM public.subscriptions WHERE upper(sub_code) = upper(trim(p_sub_code)) LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  v_digits := regexp_replace(v_row.customer_wa, '\D', '', 'g');
  IF right(v_digits, 4) <> v_last4 THEN RETURN NULL; END IF;
  RETURN jsonb_build_object(
    'sub_code', v_row.sub_code,
    'customer_first_name', split_part(v_row.customer_name, ' ', 1),
    'product_id', v_row.product_id,
    'product_name', v_row.product_name,
    'size_id', v_row.size_id,
    'grind_id', v_row.grind_id,
    'interval_weeks', v_row.interval_weeks,
    'price_per_delivery', v_row.price_per_delivery,
    'status', v_row.status,
    'next_delivery_date', v_row.next_delivery_date,
    'skipped_count', v_row.skipped_count
  );
END;
$$;
REVOKE ALL ON FUNCTION public.lookup_subscription_public(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_subscription_public(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.manage_subscription(
  p_sub_code text,
  p_wa_last4 text,
  p_action text,
  p_product_id text DEFAULT NULL,
  p_size_id text DEFAULT NULL,
  p_grind_id text DEFAULT NULL,
  p_interval_weeks int DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.subscriptions;
  v_last4 text := right(regexp_replace(COALESCE(p_wa_last4, ''), '\D', '', 'g'), 4);
  v_digits text;
  v_prod public.products;
  v_base int;
  v_size_rec jsonb;
  v_next_size text;
  v_next_interval int;
BEGIN
  SELECT * INTO v_row FROM public.subscriptions WHERE upper(sub_code) = upper(trim(p_sub_code)) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kode langganan tidak ditemukan.';
  END IF;

  v_digits := regexp_replace(v_row.customer_wa, '\D', '', 'g');
  IF v_row.user_id IS DISTINCT FROM (SELECT auth.uid()) AND NOT (SELECT private.is_owner()) THEN
    IF length(v_last4) < 4 OR right(v_digits, 4) <> v_last4 THEN
      RAISE EXCEPTION 'Verifikasi 4 digit terakhir WhatsApp tidak cocok.';
    END IF;
  END IF;

  IF p_action = 'skip' THEN
    UPDATE public.subscriptions
    SET next_delivery_date = next_delivery_date + (interval_weeks * 7), skipped_count = skipped_count + 1
    WHERE id = v_row.id
    RETURNING * INTO v_row;
  ELSIF p_action = 'pause' THEN
    UPDATE public.subscriptions SET status = 'paused' WHERE id = v_row.id RETURNING * INTO v_row;
  ELSIF p_action = 'resume' THEN
    UPDATE public.subscriptions
    SET status = 'active', next_delivery_date = GREATEST(next_delivery_date, CURRENT_DATE + 3)
    WHERE id = v_row.id RETURNING * INTO v_row;
  ELSIF p_action = 'cancel' THEN
    UPDATE public.subscriptions SET status = 'cancelled' WHERE id = v_row.id RETURNING * INTO v_row;
  ELSIF p_action = 'swap' THEN
    SELECT * INTO v_prod FROM public.products WHERE id = COALESCE(p_product_id, v_row.product_id) AND category = 'kopi-kemasan' AND is_active = true LIMIT 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'Biji kopi pengganti tidak ditemukan.'; END IF;
    v_next_size := COALESCE(p_size_id, v_row.size_id);
    v_next_interval := GREATEST(1, LEAST(4, COALESCE(p_interval_weeks, v_row.interval_weeks)));
    v_base := v_prod.price;
    IF v_prod.sizes IS NOT NULL THEN
      SELECT elem INTO v_size_rec FROM jsonb_array_elements(v_prod.sizes) elem WHERE elem->>'id' = v_next_size LIMIT 1;
      IF v_size_rec IS NOT NULL THEN v_base := COALESCE((v_size_rec->>'price')::int, v_prod.price); END IF;
    END IF;
    UPDATE public.subscriptions
    SET
      product_id = v_prod.id,
      product_name = v_prod.name,
      size_id = v_next_size,
      grind_id = COALESCE(p_grind_id, v_row.grind_id),
      interval_weeks = v_next_interval,
      price_per_delivery = round(v_base * 0.90)::int
    WHERE id = v_row.id RETURNING * INTO v_row;
  ELSE
    RAISE EXCEPTION 'Aksi langganan tidak dikenali.';
  END IF;

  RETURN jsonb_build_object(
    'sub_code', v_row.sub_code,
    'product_id', v_row.product_id,
    'product_name', v_row.product_name,
    'size_id', v_row.size_id,
    'grind_id', v_row.grind_id,
    'interval_weeks', v_row.interval_weeks,
    'price_per_delivery', v_row.price_per_delivery,
    'status', v_row.status,
    'next_delivery_date', v_row.next_delivery_date,
    'skipped_count', v_row.skipped_count
  );
END;
$$;
REVOKE ALL ON FUNCTION public.manage_subscription(text, text, text, text, text, text, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.manage_subscription(text, text, text, text, text, text, int) TO anon, authenticated;
