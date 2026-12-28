-- ============================================================================
-- COFFERI TAHAP 2 — POSTGRESQL SCHEMA, RLS, STORAGE, REALTIME & VERIFIED RPCS
-- Project: CoffeRi (Robusta Empat Lawang Autentik)
-- Security: RLS enabled on every public table; private schema helpers;
--           server-side price/order/review integrity; UU PDP compliant.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;

-- ==================== 1. PROFILES (RBAC: owner, cashier, customer) ====================
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL DEFAULT '',
  full_name text NOT NULL DEFAULT '',
  phone_wa text NOT NULL DEFAULT '',
  default_address text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('owner', 'cashier', 'customer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS profiles_role_idx ON public.profiles (role);
CREATE INDEX IF NOT EXISTS profiles_email_idx ON public.profiles (lower(email));

-- Helper functions inside private schema (never exposed as PostgREST endpoints)
CREATE OR REPLACE FUNCTION private.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT role FROM public.profiles WHERE id = (SELECT auth.uid());
$$;

CREATE OR REPLACE FUNCTION private.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role IN ('owner', 'cashier')
  );
$$;

CREATE OR REPLACE FUNCTION private.is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role = 'owner'
  );
$$;

GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON FUNCTION private.get_my_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_staff() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.get_my_role() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_owner() TO authenticated;

-- Auto-create profile when a user registers via Supabase Auth (Email OTP / Magic Link)
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone_wa, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, 'Pelanggan'), '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'phone_wa', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- Auto-touch updated_at helper
CREATE OR REPLACE FUNCTION private.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ==================== 2. STORE SETTINGS (SINGLETON id = 1) ====================
CREATE TABLE IF NOT EXISTS public.store_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  open_hour int NOT NULL DEFAULT 8 CHECK (open_hour BETWEEN 0 AND 23),
  close_hour int NOT NULL DEFAULT 22 CHECK (close_hour BETWEEN 1 AND 24),
  hours_display text NOT NULL DEFAULT 'Setiap Hari · 08.00 – 22.00 WIB',
  is_temp_closed boolean NOT NULL DEFAULT false,
  temp_closed_reason text NOT NULL DEFAULT '',
  holidays jsonb NOT NULL DEFAULT '[]'::jsonb,
  promo_banner_title text NOT NULL DEFAULT 'Gratis Ongkir Belanja Minimal Rp 150.000',
  promo_banner_subtitle text NOT NULL DEFAULT 'Salin kode voucher atau bayar otomatis via Midtrans Sandbox & WhatsApp.',
  free_shipping_min int NOT NULL DEFAULT 150000 CHECK (free_shipping_min >= 0),
  whatsapp_number text NOT NULL DEFAULT '6282282154003',
  address text NOT NULL DEFAULT 'Kota Bengkulu [Placeholder — isi alamat jalan lengkap kedai CoffeRi]',
  delivery_zones jsonb NOT NULL DEFAULT '[]'::jsonb,
  couriers jsonb NOT NULL DEFAULT '[]'::jsonb,
  midtrans_client_key text NOT NULL DEFAULT '',
  midtrans_is_production boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS store_settings_touch ON public.store_settings;
CREATE TRIGGER store_settings_touch
  BEFORE UPDATE ON public.store_settings
  FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

-- ==================== 3. PRODUCTS ====================
CREATE TABLE IF NOT EXISTS public.products (
  id text PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('minuman', 'kopi-kemasan', 'camilan', 'alat-seduh', 'paket-hadiah')),
  category_label text NOT NULL,
  badge text,
  is_poster boolean NOT NULL DEFAULT false,
  price int NOT NULL CHECK (price >= 0),
  original_price int CHECK (original_price IS NULL OR original_price >= 0),
  sizes jsonb,
  origin text NOT NULL DEFAULT '',
  origin_full text NOT NULL DEFAULT '',
  process text NOT NULL DEFAULT '',
  roast_level text NOT NULL DEFAULT '',
  roast_score int NOT NULL DEFAULT 3 CHECK (roast_score BETWEEN 1 AND 5),
  roast_date text NOT NULL DEFAULT '',
  flavors jsonb NOT NULL DEFAULT '[]'::jsonb,
  flavor_notes jsonb NOT NULL DEFAULT '[]'::jsonb,
  brew_methods jsonb NOT NULL DEFAULT '[]'::jsonb,
  allergens jsonb NOT NULL DEFAULT '[]'::jsonb,
  stock int NOT NULL DEFAULT 0 CHECK (stock >= 0),
  is_sold_out boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  popularity int NOT NULL DEFAULT 80,
  created_order int NOT NULL DEFAULT 1,
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  short_desc text NOT NULL DEFAULT '',
  sensory jsonb,
  pairings jsonb NOT NULL DEFAULT '[]'::jsonb,
  default_drink jsonb,
  quiz_profile jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_category_active_idx ON public.products (category, is_active);
CREATE INDEX IF NOT EXISTS products_popularity_idx ON public.products (popularity DESC);

DROP TRIGGER IF EXISTS products_touch ON public.products;
CREATE TRIGGER products_touch
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

-- ==================== 4. VOUCHERS ====================
CREATE TABLE IF NOT EXISTS public.vouchers (
  code text PRIMARY KEY,
  type text NOT NULL CHECK (type IN ('percent', 'fixed', 'shipping')),
  value int NOT NULL CHECK (value > 0),
  max_discount int NOT NULL DEFAULT 0 CHECK (max_discount >= 0),
  min_spend int NOT NULL DEFAULT 0 CHECK (min_spend >= 0),
  label text NOT NULL,
  quota int CHECK (quota IS NULL OR quota >= 0),
  used_count int NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS vouchers_touch ON public.vouchers;
CREATE TRIGGER vouchers_touch
  BEFORE UPDATE ON public.vouchers
  FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

-- ==================== 5. ORDERS & ORDER ITEMS ====================
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  customer_wa text NOT NULL,
  customer_address text NOT NULL DEFAULT '',
  fulfillment_mode text NOT NULL CHECK (fulfillment_mode IN ('ambil', 'antar', 'meja')),
  table_number text NOT NULL DEFAULT '',
  schedule_label text NOT NULL DEFAULT '',
  shipping_label text NOT NULL DEFAULT '',
  zone_or_courier_id text NOT NULL DEFAULT '',
  voucher_code text REFERENCES public.vouchers(code) ON DELETE SET NULL,
  subtotal int NOT NULL CHECK (subtotal >= 0),
  shipping_fee int NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  discount_amount int NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  grand_total int NOT NULL CHECK (grand_total >= 0),
  payment_method text NOT NULL CHECK (payment_method IN ('midtrans', 'qris', 'bank', 'ewallet', 'cod')),
  payment_channel text NOT NULL DEFAULT '',
  payment_status text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'pending', 'paid', 'failed', 'expired', 'refunded')),
  midtrans_order_id text,
  midtrans_snap_token text,
  midtrans_redirect_url text,
  status text NOT NULL DEFAULT 'diterima' CHECK (status IN ('pending_payment', 'diterima', 'dibuat', 'siap_atau_dikirim', 'selesai', 'dibatalkan')),
  admin_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_user_id_idx ON public.orders (user_id);
CREATE INDEX IF NOT EXISTS orders_status_created_idx ON public.orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_created_at_idx ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS orders_voucher_code_idx ON public.orders (voucher_code);
CREATE INDEX IF NOT EXISTS orders_midtrans_id_idx ON public.orders (midtrans_order_id) WHERE midtrans_order_id IS NOT NULL;

DROP TRIGGER IF EXISTS orders_touch ON public.orders;
CREATE TRIGGER orders_touch
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name text NOT NULL,
  category text NOT NULL,
  variant_label text NOT NULL DEFAULT '',
  options_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  qty int NOT NULL CHECK (qty > 0),
  unit_price int NOT NULL CHECK (unit_price >= 0),
  line_total int NOT NULL CHECK (line_total >= 0),
  item_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS order_items_product_id_idx ON public.order_items (product_id);

-- ==================== 6. VERIFIED BUYER REVIEWS ====================
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id text NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewer_name text NOT NULL,
  rating int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL,
  admin_reply text,
  is_verified_buyer boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, product_id)
);

CREATE INDEX IF NOT EXISTS reviews_product_id_idx ON public.reviews (product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reviews_order_id_idx ON public.reviews (order_id);
CREATE INDEX IF NOT EXISTS reviews_user_id_idx ON public.reviews (user_id);

-- ==================== 7. ENABLE ROW LEVEL SECURITY ====================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- PROFILES policies
CREATE POLICY "profiles_select_own_or_owner"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid()) OR (SELECT private.is_owner()));

CREATE POLICY "profiles_update_own_or_owner"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = (SELECT auth.uid()) OR (SELECT private.is_owner()))
  WITH CHECK (
    (SELECT private.is_owner())
    OR (id = (SELECT auth.uid()) AND role = (SELECT private.get_my_role()))
  );

-- STORE SETTINGS policies
CREATE POLICY "store_settings_public_read"
  ON public.store_settings FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "store_settings_owner_insert"
  ON public.store_settings FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_owner()));

CREATE POLICY "store_settings_owner_update"
  ON public.store_settings FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_owner()))
  WITH CHECK ((SELECT private.is_owner()));

CREATE POLICY "store_settings_owner_delete"
  ON public.store_settings FOR DELETE
  TO authenticated
  USING ((SELECT private.is_owner()));

-- PRODUCTS policies
CREATE POLICY "products_anon_read"
  ON public.products FOR SELECT
  TO anon
  USING (is_active = true);

CREATE POLICY "products_public_read"
  ON public.products FOR SELECT
  TO authenticated
  USING (is_active = true OR (SELECT private.is_staff()));

CREATE POLICY "products_owner_insert"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_owner()));

CREATE POLICY "products_owner_update"
  ON public.products FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_owner()))
  WITH CHECK ((SELECT private.is_owner()));

CREATE POLICY "products_owner_delete"
  ON public.products FOR DELETE
  TO authenticated
  USING ((SELECT private.is_owner()));

-- VOUCHERS policies (public can read active vouchers for promo box; only owner manages)
CREATE POLICY "vouchers_anon_read"
  ON public.vouchers FOR SELECT
  TO anon
  USING (is_active = true);

CREATE POLICY "vouchers_public_read_active"
  ON public.vouchers FOR SELECT
  TO authenticated
  USING (is_active = true OR (SELECT private.is_owner()));

CREATE POLICY "vouchers_owner_insert"
  ON public.vouchers FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_owner()));

CREATE POLICY "vouchers_owner_update"
  ON public.vouchers FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_owner()))
  WITH CHECK ((SELECT private.is_owner()));

CREATE POLICY "vouchers_owner_delete"
  ON public.vouchers FOR DELETE
  TO authenticated
  USING ((SELECT private.is_owner()));

-- ORDERS policies (no direct anon SELECT to protect UU PDP; public tracks via safe RPC)
CREATE POLICY "orders_select_own_or_staff"
  ON public.orders FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT private.is_staff()));

CREATE POLICY "orders_staff_update"
  ON public.orders FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_staff()))
  WITH CHECK ((SELECT private.is_staff()));

-- ORDER ITEMS policies
CREATE POLICY "order_items_select_own_or_staff"
  ON public.order_items FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_staff())
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.user_id = (SELECT auth.uid())
    )
  );

-- REVIEWS policies (public reads verified reviews; inserts strictly via verified RPC; owner can reply/moderate)
CREATE POLICY "reviews_public_read"
  ON public.reviews FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "reviews_owner_moderate"
  ON public.reviews FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_owner()))
  WITH CHECK ((SELECT private.is_owner()));

CREATE POLICY "reviews_owner_delete"
  ON public.reviews FOR DELETE
  TO authenticated
  USING ((SELECT private.is_owner()));

-- ==================== 8. SAFE RPCS (CASHIER 1-CLICK SOLD OUT, OWNER CLAIM, TRACKING, REVIEWS, ANALYTICS) ====================

-- A. Cashier & Owner 1-click toggle sold-out / stock (prevents cashier from changing prices!)
CREATE OR REPLACE FUNCTION public.staff_toggle_sold_out(p_product_id text, p_is_sold_out boolean, p_new_stock int DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.products;
BEGIN
  IF NOT (SELECT private.is_staff()) THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Kasir atau Pemilik CoffeRi.';
  END IF;

  UPDATE public.products
  SET
    is_sold_out = p_is_sold_out,
    stock = CASE
      WHEN p_new_stock IS NOT NULL THEN GREATEST(0, p_new_stock)
      WHEN p_is_sold_out = true THEN 0
      WHEN stock = 0 THEN 10
      ELSE stock
    END,
    badge = CASE
      WHEN p_is_sold_out = true THEN 'Habis'
      WHEN badge = 'Habis' THEN NULL
      ELSE badge
    END
  WHERE id = p_product_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produk tidak ditemukan.';
  END IF;

  RETURN jsonb_build_object('id', v_row.id, 'stock', v_row.stock, 'is_sold_out', v_row.is_sold_out, 'badge', v_row.badge);
END;
$$;

REVOKE ALL ON FUNCTION public.staff_toggle_sold_out(text, boolean, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_toggle_sold_out(text, boolean, int) TO authenticated;

-- B. One-time initial Owner bootstrap (locks itself permanently once 1 owner exists)
CREATE OR REPLACE FUNCTION public.claim_initial_owner()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_owner_exists boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Silakan masuk terlebih dahulu.';
  END IF;

  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'owner') INTO v_owner_exists;
  IF v_owner_exists THEN
    RAISE EXCEPTION 'Pemilik CoffeRi sudah terdaftar. Hubungi pemilik untuk mendapatkan akses Kasir.';
  END IF;

  UPDATE public.profiles SET role = 'owner' WHERE id = v_uid;
  RETURN jsonb_build_object('ok', true, 'role', 'owner');
END;
$$;

REVOKE ALL ON FUNCTION public.claim_initial_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_initial_owner() TO authenticated;

-- Check whether an owner has been claimed yet (safe boolean for Admin onboarding UI)
CREATE OR REPLACE FUNCTION public.has_registered_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'owner');
$$;

REVOKE ALL ON FUNCTION public.has_registered_owner() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_registered_owner() FROM anon;
GRANT EXECUTE ON FUNCTION public.has_registered_owner() TO authenticated;

-- C. Owner assigns Cashier / Customer role by email
CREATE OR REPLACE FUNCTION public.owner_set_user_role(p_email text, p_role text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_target public.profiles;
BEGIN
  IF NOT (SELECT private.is_owner()) THEN
    RAISE EXCEPTION 'Hanya Pemilik yang dapat mengatur peran staf.';
  END IF;
  IF p_role NOT IN ('owner', 'cashier', 'customer') THEN
    RAISE EXCEPTION 'Peran tidak valid.';
  END IF;

  UPDATE public.profiles
  SET role = p_role
  WHERE lower(email) = lower(trim(p_email))
  RETURNING * INTO v_target;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Akun dengan email % belum terdaftar. Minta staf login sekali dulu via Email OTP.', p_email;
  END IF;

  RETURN jsonb_build_object('id', v_target.id, 'email', v_target.email, 'role', v_target.role);
END;
$$;

REVOKE ALL ON FUNCTION public.owner_set_user_role(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.owner_set_user_role(text, text) TO authenticated;

-- D. Public UU-PDP-Safe Order Tracking (requires order_number + last 4 digits of WA)
CREATE OR REPLACE FUNCTION public.track_order_public(p_order_number text, p_wa_last4 text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders;
  v_items jsonb;
  v_clean_last4 text := regexp_replace(COALESCE(p_wa_last4, ''), '\D', '', 'g');
  v_order_digits text;
BEGIN
  IF length(v_clean_last4) < 4 THEN
    RETURN NULL;
  END IF;
  v_clean_last4 := right(v_clean_last4, 4);

  SELECT * INTO v_order
  FROM public.orders
  WHERE upper(trim(order_number)) = upper(trim(p_order_number))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_order_digits := regexp_replace(v_order.customer_wa, '\D', '', 'g');
  IF right(v_order_digits, 4) <> v_clean_last4 THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'product_id', oi.product_id,
    'product_name', oi.product_name,
    'variant_label', oi.variant_label,
    'qty', oi.qty,
    'unit_price', oi.unit_price,
    'line_total', oi.line_total,
    'item_note', oi.item_note
  ) ORDER BY oi.created_at), '[]'::jsonb)
  INTO v_items
  FROM public.order_items oi
  WHERE oi.order_id = v_order.id;

  RETURN jsonb_build_object(
    'order_number', v_order.order_number,
    'customer_first_name', split_part(v_order.customer_name, ' ', 1),
    'fulfillment_mode', v_order.fulfillment_mode,
    'table_number', v_order.table_number,
    'schedule_label', v_order.schedule_label,
    'shipping_label', v_order.shipping_label,
    'subtotal', v_order.subtotal,
    'shipping_fee', v_order.shipping_fee,
    'discount_amount', v_order.discount_amount,
    'grand_total', v_order.grand_total,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status,
    'midtrans_redirect_url', v_order.midtrans_redirect_url,
    'status', v_order.status,
    'created_at', v_order.created_at,
    'updated_at', v_order.updated_at,
    'items', v_items
  );
END;
$$;

REVOKE ALL ON FUNCTION public.track_order_public(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_order_public(text, text) TO anon, authenticated;

-- E. Verified-Buyer Review Submission (only completed orders that actually bought the product)
CREATE OR REPLACE FUNCTION public.submit_verified_review(
  p_order_number text,
  p_wa_last4 text,
  p_product_id text,
  p_rating int,
  p_comment text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders;
  v_clean_last4 text := right(regexp_replace(COALESCE(p_wa_last4, ''), '\D', '', 'g'), 4);
  v_order_digits text;
  v_bought boolean;
  v_review public.reviews;
  v_masked_name text;
BEGIN
  IF p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating harus antara 1 sampai 5 bintang.';
  END IF;
  IF length(trim(COALESCE(p_comment, ''))) < 5 THEN
    RAISE EXCEPTION 'Tulis ulasan minimal 5 karakter ya.';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE upper(trim(order_number)) = upper(trim(p_order_number))
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Nomor pesanan tidak ditemukan.';
  END IF;

  v_order_digits := regexp_replace(v_order.customer_wa, '\D', '', 'g');
  IF v_order.user_id IS DISTINCT FROM (SELECT auth.uid()) AND (length(v_clean_last4) < 4 OR right(v_order_digits, 4) <> v_clean_last4) THEN
    RAISE EXCEPTION 'Verifikasi 4 digit terakhir WhatsApp tidak cocok dengan pesanan ini.';
  END IF;

  IF v_order.status <> 'selesai' THEN
    RAISE EXCEPTION 'Ulasan hanya dapat dikirim setelah pesanan berstatus Selesai (status saat ini: %).', v_order.status;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.order_items
    WHERE order_id = v_order.id AND product_id = p_product_id
  ) INTO v_bought;

  IF NOT v_bought THEN
    RAISE EXCEPTION 'Produk ini tidak terdapat pada pesanan %.', v_order.order_number;
  END IF;

  v_masked_name := split_part(trim(v_order.customer_name), ' ', 1);
  IF position(' ' in trim(v_order.customer_name)) > 0 THEN
    v_masked_name := v_masked_name || ' ' || left(split_part(trim(v_order.customer_name), ' ', 2), 1) || '.';
  END IF;

  INSERT INTO public.reviews (product_id, order_id, user_id, reviewer_name, rating, comment, is_verified_buyer)
  VALUES (p_product_id, v_order.id, (SELECT auth.uid()), v_masked_name, p_rating, left(trim(p_comment), 800), true)
  RETURNING * INTO v_review;

  RETURN jsonb_build_object(
    'id', v_review.id,
    'reviewer_name', v_review.reviewer_name,
    'rating', v_review.rating,
    'comment', v_review.comment,
    'created_at', v_review.created_at
  );
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Kamu sudah mengirim ulasan untuk produk ini pada pesanan %.', p_order_number;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_verified_review(text, text, text, int, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_verified_review(text, text, text, int, text) TO anon, authenticated;

-- F. Owner-Only Sales, Top Products, Peak Hours (WIB) & Customers Analytics RPC
CREATE OR REPLACE FUNCTION public.owner_sales_analytics(p_days int DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_since timestamptz := now() - make_interval(days => GREATEST(1, LEAST(365, COALESCE(p_days, 30))));
  v_summary jsonb;
  v_top_products jsonb;
  v_peak_hours jsonb;
  v_customers jsonb;
BEGIN
  IF NOT (SELECT private.is_owner()) THEN
    RAISE EXCEPTION 'Hanya Pemilik CoffeRi yang dapat melihat laporan penjualan.';
  END IF;

  SELECT jsonb_build_object(
    'total_orders', COUNT(*),
    'completed_orders', COUNT(*) FILTER (WHERE status = 'selesai'),
    'active_orders', COUNT(*) FILTER (WHERE status IN ('pending_payment', 'diterima', 'dibuat', 'siap_atau_dikirim')),
    'cancelled_orders', COUNT(*) FILTER (WHERE status = 'dibatalkan'),
    'gross_revenue', COALESCE(SUM(grand_total) FILTER (WHERE status <> 'dibatalkan'), 0),
    'paid_revenue', COALESCE(SUM(grand_total) FILTER (WHERE payment_status = 'paid' OR status = 'selesai'), 0),
    'avg_order_value', COALESCE(ROUND(AVG(grand_total) FILTER (WHERE status <> 'dibatalkan')), 0)
  ) INTO v_summary
  FROM public.orders
  WHERE created_at >= v_since;

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_top_products
  FROM (
    SELECT
      oi.product_id,
      oi.product_name,
      SUM(oi.qty)::int AS total_qty,
      SUM(oi.line_total)::int AS total_revenue
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE o.created_at >= v_since AND o.status <> 'dibatalkan'
    GROUP BY oi.product_id, oi.product_name
    ORDER BY total_qty DESC, total_revenue DESC
    LIMIT 10
  ) t;

  SELECT COALESCE(jsonb_agg(row_to_json(h)), '[]'::jsonb) INTO v_peak_hours
  FROM (
    SELECT
      EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Jakarta'))::int AS hour_wib,
      COUNT(*)::int AS order_count,
      COALESCE(SUM(grand_total), 0)::int AS revenue
    FROM public.orders
    WHERE created_at >= v_since AND status <> 'dibatalkan'
    GROUP BY 1
    ORDER BY 1
  ) h;

  SELECT COALESCE(jsonb_agg(row_to_json(c)), '[]'::jsonb) INTO v_customers
  FROM (
    SELECT
      regexp_replace(customer_wa, '\D', '', 'g') AS wa_clean,
      MAX(customer_name) AS customer_name,
      MAX(customer_wa) AS customer_wa,
      COUNT(*)::int AS order_count,
      COALESCE(SUM(grand_total) FILTER (WHERE status <> 'dibatalkan'), 0)::int AS total_spent,
      MAX(created_at) AS last_order_at
    FROM public.orders
    GROUP BY 1
    ORDER BY total_spent DESC, order_count DESC
    LIMIT 100
  ) c;

  RETURN jsonb_build_object(
    'days', p_days,
    'summary', v_summary,
    'top_products', v_top_products,
    'peak_hours', v_peak_hours,
    'customers', v_customers
  );
END;
$$;

REVOKE ALL ON FUNCTION public.owner_sales_analytics(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.owner_sales_analytics(int) TO authenticated;

-- ==================== 9. STORAGE BUCKET FOR PRODUCT PHOTOS ====================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/webp', 'image/png', 'image/jpeg']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies (per Supabase skill: upsert requires INSERT + SELECT + UPDATE)
DROP POLICY IF EXISTS "product_images_public_select" ON storage.objects;
CREATE POLICY "product_images_public_select"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "product_images_owner_insert" ON storage.objects;
CREATE POLICY "product_images_owner_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND (SELECT private.is_owner()));

DROP POLICY IF EXISTS "product_images_owner_update" ON storage.objects;
CREATE POLICY "product_images_owner_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'product-images' AND (SELECT private.is_owner()))
  WITH CHECK (bucket_id = 'product-images' AND (SELECT private.is_owner()));

DROP POLICY IF EXISTS "product_images_owner_delete" ON storage.objects;
CREATE POLICY "product_images_owner_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'product-images' AND (SELECT private.is_owner()));

-- ==================== 10. REALTIME PUBLICATION ====================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'orders') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'products') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'store_settings') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.store_settings;
  END IF;
END $$;
