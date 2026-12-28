/**
 * ============================================================================
 * COFFERI SUPABASE CLIENT — LIVE DATABASE, AUTH, STORAGE, REALTIME & SERVER ORDER
 * - Menggunakan Publishable Key (aman untuk frontend publik GitHub Pages)
 * - Harga & stok diverifikasi ulang di Edge Function `create-order`
 * - Kunci Midtrans hanya berada di Supabase Edge Function Secrets
 * ============================================================================
 */

import { COFFERI_CONFIG, COFFERI_PRODUCTS } from '../data/cofferi-data.js';

export const SUPABASE_URL = 'https://uiygehrwhvzkvoexysue.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_S-tvgqLI7oiYFVgyAe-D5g_kkq8zdIk';
export const CREATE_ORDER_ENDPOINT = `${SUPABASE_URL}/functions/v1/create-order`;

let sbPromise = null;

export async function getSupabase() {
  if (!sbPromise) {
    sbPromise = import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/+esm')
      .then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }))
      .catch((err) => {
        console.warn('Supabase SDK gagal dimuat (mode offline fallback):', err);
        sbPromise = null;
        return null;
      });
  }
  return sbPromise;
}

function mapDbProductToLocal(row) {
  const isOut = Boolean(row.is_sold_out) || Number(row.stock) <= 0;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    categoryLabel: row.category_label,
    badge: isOut ? 'Habis' : (row.badge || null),
    isPoster: Boolean(row.is_poster),
    price: Number(row.price),
    originalPrice: row.original_price ? Number(row.original_price) : undefined,
    sizes: Array.isArray(row.sizes) && row.sizes.length ? row.sizes : undefined,
    origin: row.origin || '',
    originFull: row.origin_full || '',
    process: row.process || '',
    roastLevel: row.roast_level || '',
    roastScore: Number(row.roast_score || 3),
    roastDate: row.roast_date || '',
    flavors: Array.isArray(row.flavors) ? row.flavors : [],
    flavorNotes: Array.isArray(row.flavor_notes) ? row.flavor_notes : [],
    brewMethods: Array.isArray(row.brew_methods) ? row.brew_methods : [],
    allergens: Array.isArray(row.allergens) ? row.allergens : [],
    stock: isOut ? 0 : Number(row.stock || 0),
    isSoldOut: isOut,
    popularity: Number(row.popularity || 80),
    createdOrder: Number(row.created_order || 1),
    images: Array.isArray(row.images) && row.images.length ? row.images : ['./assets/images/prod-empat-lawang.webp'],
    shortDesc: row.short_desc || '',
    sensory: row.sensory || undefined,
    pairings: Array.isArray(row.pairings) ? row.pairings : [],
    defaultDrink: row.default_drink || undefined,
    quizProfile: row.quiz_profile || undefined
  };
}

/**
 * Sinkronkan katalog produk, voucher aktif, & pengaturan kedai live dari Supabase
 * Tetap fallback mulus ke data lokal jika jaringan offline.
 */
export async function syncCatalogFromSupabase(onLiveUpdate = null) {
  const sb = await getSupabase();
  if (!sb) return { synced: false };

  try {
    const [settingsRes, vouchersRes, productsRes] = await Promise.all([
      sb.from('store_settings').select('*').eq('id', 1).maybeSingle(),
      sb.from('vouchers').select('*').eq('is_active', true),
      sb.from('products').select('*').eq('is_active', true).order('popularity', { ascending: false })
    ]);

    if (settingsRes.data) {
      const s = settingsRes.data;
      COFFERI_CONFIG.hours.openHour = Number(s.open_hour ?? 8);
      COFFERI_CONFIG.hours.closeHour = Number(s.close_hour ?? 22);
      COFFERI_CONFIG.hours.display = s.hours_display || COFFERI_CONFIG.hours.display;
      COFFERI_CONFIG.isTempClosed = Boolean(s.is_temp_closed);
      COFFERI_CONFIG.tempClosedReason = s.temp_closed_reason || '';
      COFFERI_CONFIG.holidays = Array.isArray(s.holidays) ? s.holidays : [];
      COFFERI_CONFIG.promoBannerTitle = s.promo_banner_title || '';
      COFFERI_CONFIG.promoBannerSubtitle = s.promo_banner_subtitle || '';
      COFFERI_CONFIG.freeShippingMin = Number(s.free_shipping_min ?? 150000);
      if (s.whatsapp_number) COFFERI_CONFIG.whatsappNumber = s.whatsapp_number;
      if (s.address) COFFERI_CONFIG.address = s.address;
      if (Array.isArray(s.delivery_zones) && s.delivery_zones.length) COFFERI_CONFIG.deliveryZones = s.delivery_zones;
      if (Array.isArray(s.couriers) && s.couriers.length) COFFERI_CONFIG.couriers = s.couriers;
      COFFERI_CONFIG.midtransClientKey = s.midtrans_client_key || '';
      COFFERI_CONFIG.midtransIsProduction = Boolean(s.midtrans_is_production);
      COFFERI_CONFIG.happyHour = {
        enabled: s.happy_hour_enabled !== false,
        start: Number(s.happy_hour_start ?? 14),
        end: Number(s.happy_hour_end ?? 17),
        discountPct: Number(s.happy_hour_discount_pct ?? 15)
      };
      COFFERI_CONFIG.newBuyerDiscount = Number(s.new_buyer_discount_amount ?? 10000);
    }

    if (Array.isArray(vouchersRes.data)) {
      COFFERI_CONFIG.vouchers = vouchersRes.data.map((v) => ({
        code: v.code,
        type: v.type,
        value: Number(v.value),
        maxDiscount: Number(v.max_discount || 0),
        minSpend: Number(v.min_spend || 0),
        label: v.label
      }));
    }

    if (Array.isArray(productsRes.data) && productsRes.data.length) {
      const mapped = productsRes.data.map(mapDbProductToLocal);
      COFFERI_PRODUCTS.splice(0, COFFERI_PRODUCTS.length, ...mapped);
    }

    // Subscribe Realtime updates (1-click sold out, stock, temp closed, promo)
    if (typeof onLiveUpdate === 'function') {
      sb.channel('cofferi-public-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, async () => {
          const { data } = await sb.from('products').select('*').eq('is_active', true).order('popularity', { ascending: false });
          if (Array.isArray(data) && data.length) {
            COFFERI_PRODUCTS.splice(0, COFFERI_PRODUCTS.length, ...data.map(mapDbProductToLocal));
            onLiveUpdate('products');
          }
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'store_settings' }, async () => {
          const { data } = await sb.from('store_settings').select('*').eq('id', 1).maybeSingle();
          if (data) {
            COFFERI_CONFIG.hours.openHour = Number(data.open_hour ?? 8);
            COFFERI_CONFIG.hours.closeHour = Number(data.close_hour ?? 22);
            COFFERI_CONFIG.hours.display = data.hours_display || COFFERI_CONFIG.hours.display;
            COFFERI_CONFIG.isTempClosed = Boolean(data.is_temp_closed);
            COFFERI_CONFIG.tempClosedReason = data.temp_closed_reason || '';
            COFFERI_CONFIG.holidays = Array.isArray(data.holidays) ? data.holidays : [];
            COFFERI_CONFIG.promoBannerTitle = data.promo_banner_title || '';
            COFFERI_CONFIG.promoBannerSubtitle = data.promo_banner_subtitle || '';
            onLiveUpdate('settings');
          }
        })
        .subscribe();
    }

    return { synced: true, productCount: COFFERI_PRODUCTS.length };
  } catch (err) {
    console.warn('Sync katalog Supabase gagal (pakai data lokal):', err);
    return { synced: false };
  }
}

/**
 * Buat pesanan melalui Edge Function server-side (`create-order`)
 * Harga, stok, ongkir, voucher & Midtrans Snap token dihitung di server.
 */
export async function createServerOrder(payload) {
  const sb = await getSupabase();
  let accessToken = null;
  if (sb) {
    const { data } = await sb.auth.getSession();
    accessToken = data?.session?.access_token || null;
  }

  const headers = {
    'Content-Type': 'application/json',
    apikey: SUPABASE_PUBLISHABLE_KEY
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(CREATE_ORDER_ENDPOINT, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload)
  });
  const json = await res.json().catch(() => ({ ok: false, error: 'Respons server tidak valid.' }));
  return { status: res.status, ...json };
}

/**
 * Lacak pesanan publik (UU PDP safe: butuh Nomor Pesanan + 4 digit terakhir WA)
 */
export async function trackOrderPublic(orderNumber, waLast4) {
  const sb = await getSupabase();
  if (!sb) throw new Error('Koneksi server belum tersedia.');
  const { data, error } = await sb.rpc('track_order_public', {
    p_order_number: String(orderNumber || '').trim().toUpperCase(),
    p_wa_last4: String(waLast4 || '').replace(/\D/g, '').slice(-4)
  });
  if (error) throw new Error(error.message);
  return data;
}

/**
 * Ulasan Pembeli Asli
 */
export async function fetchProductReviews(productId) {
  const sb = await getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from('reviews')
    .select('id, reviewer_name, rating, comment, admin_reply, is_verified_buyer, created_at')
    .eq('product_id', productId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) return [];
  return data || [];
}

export async function submitVerifiedReview({ orderNumber, waLast4, productId, rating, comment }) {
  const sb = await getSupabase();
  if (!sb) throw new Error('Koneksi server belum tersedia.');
  const { data, error } = await sb.rpc('submit_verified_review', {
    p_order_number: String(orderNumber || '').trim().toUpperCase(),
    p_wa_last4: String(waLast4 || '').replace(/\D/g, '').slice(-4),
    p_product_id: productId,
    p_rating: Number(rating),
    p_comment: String(comment || '').trim()
  });
  if (error) throw new Error(error.message);
  return data;
}

/**
 * Auth Pelanggan & Staf (Email OTP tanpa kata sandi)
 */
export async function getCurrentUserWithProfile() {
  const sb = await getSupabase();
  if (!sb) return null;
  const { data: sessData } = await sb.auth.getSession();
  if (!sessData?.session) return null;
  const { data: uData } = await sb.auth.getUser();
  const user = uData?.user;
  if (!user) return null;
  const { data: profile } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  return { user, profile: profile || { id: user.id, email: user.email || '', full_name: '', phone_wa: '', default_address: '', role: 'customer' } };
}

export async function sendEmailOtp(email) {
  const sb = await getSupabase();
  if (!sb) throw new Error('Koneksi server belum tersedia.');
  const { error } = await sb.auth.signInWithOtp({
    email: String(email || '').trim().toLowerCase(),
    options: { shouldCreateUser: true }
  });
  if (error) throw new Error(error.message);
  return true;
}

export async function verifyEmailOtp(email, token) {
  const sb = await getSupabase();
  if (!sb) throw new Error('Koneksi server belum tersedia.');
  const { data, error } = await sb.auth.verifyOtp({
    email: String(email || '').trim().toLowerCase(),
    token: String(token || '').trim(),
    type: 'email'
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function signOutUser() {
  const sb = await getSupabase();
  if (!sb) return;
  await sb.auth.signOut();
}

export async function updateMyProfile({ full_name, phone_wa, default_address, birth_date }) {
  const sb = await getSupabase();
  if (!sb) throw new Error('Koneksi server belum tersedia.');
  const { data: uData } = await sb.auth.getUser();
  if (!uData?.user) throw new Error('Belum login.');
  const patch = { full_name, phone_wa, default_address };
  if (birth_date !== undefined) patch.birth_date = birth_date || null;
  const { data, error } = await sb
    .from('profiles')
    .update(patch)
    .eq('id', uData.user.id)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchMyOrders() {
  const sb = await getSupabase();
  if (!sb) return [];
  const { data: uData } = await sb.auth.getUser();
  if (!uData?.user) return [];
  const { data, error } = await sb
    .from('orders')
    .select('*, order_items(*)')
    .eq('user_id', uData.user.id)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) return [];
  return data || [];
}
