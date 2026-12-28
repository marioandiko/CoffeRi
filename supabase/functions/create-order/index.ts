import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const DRINK_DELTAS = {
  sizes: { reguler: 0, large: 6000 } as Record<string, number>,
  milks: { fresh: 0, oat: 9000, almond: 9000, none: -3000 } as Record<string, number>,
  shots: { normal: 0, "extra-1": 6000, "extra-2": 11000 } as Record<string, number>,
  toppings: { caramel: 5000, seasalt: 6000, jelly: 5000, whip: 5000 } as Record<string, number>
};

function jsonRes(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" }
  });
}

function getWibNow(): Date {
  return new Date(Date.now() + 7 * 3600 * 1000);
}

function genOrderNumber(): string {
  const now = getWibNow();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `CFR-${y}${m}${d}-${rand}`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonRes({ ok: false, error: "Method tidak diizinkan." }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || serviceRoleKey;

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    let userId: string | null = null;
    const authHeader = req.headers.get("Authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token && token.split(".").length === 3) {
        const userClient = createClient(supabaseUrl, anonKey, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false }
        });
        const { data: uData } = await userClient.auth.getUser();
        if (uData?.user?.id) userId = uData.user.id;
      }
    }

    const body = await req.json();
    const customerName = String(body.customer_name || "").trim().slice(0, 120);
    const customerWa = String(body.customer_wa || "").trim().slice(0, 32);
    const customerAddress = String(body.customer_address || "").trim().slice(0, 500);
    const mode = String(body.fulfillment_mode || "ambil");
    const tableNumber = String(body.table_number || "").trim().slice(0, 30);
    const scheduleLabel = String(body.schedule_label || "Secepatnya").trim().slice(0, 120);
    const zoneOrCourierId = String(body.zone_or_courier_id || "").trim();
    const voucherCodeRaw = String(body.voucher_code || "").trim().toUpperCase();
    const giftCardCodeRaw = String(body.gift_card_code || "").trim().toUpperCase();
    const referralCodeRaw = String(body.referral_code || "").trim().toUpperCase();
    const groupOrderCodeRaw = String(body.group_order_code || "").trim().toUpperCase();
    const redeemStampReq = Boolean(body.redeem_stamp);
    const redeemPointsReq = Math.max(0, parseInt(String(body.redeem_points || 0), 10) || 0);
    const paymentMethod = String(body.payment_method || "qris");
    const paymentChannel = String(body.payment_channel || "").trim().slice(0, 60);
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!customerName) return jsonRes({ ok: false, error: "Nama pemesan wajib diisi." }, 400);
    const waDigits = customerWa.replace(/\D/g, "");
    if (waDigits.length < 9) return jsonRes({ ok: false, error: "Nomor WhatsApp aktif wajib diisi minimal 9 digit." }, 400);
    if (!["ambil", "antar", "meja"].includes(mode)) return jsonRes({ ok: false, error: "Mode pengambilan tidak valid." }, 400);
    if (mode === "antar" && customerAddress.length < 5) return jsonRes({ ok: false, error: "Alamat lengkap wajib diisi untuk pengiriman." }, 400);
    if (mode === "meja" && !tableNumber) return jsonRes({ ok: false, error: "Nomor meja wajib diisi untuk Makan di Tempat." }, 400);
    if (!["midtrans", "qris", "bank", "ewallet", "cod"].includes(paymentMethod)) return jsonRes({ ok: false, error: "Metode pembayaran tidak valid." }, 400);
    if (!rawItems.length || rawItems.length > 60) return jsonRes({ ok: false, error: "Keranjang kosong atau melebihi batas item." }, 400);

    const midtransServerKey = (Deno.env.get("MIDTRANS_SERVER_KEY") || "").trim();
    const midtransIsProd = Deno.env.get("MIDTRANS_IS_PRODUCTION") === "true";
    if (paymentMethod === "midtrans" && !midtransServerKey) {
      return jsonRes({
        ok: false,
        code: "MIDTRANS_NOT_CONFIGURED",
        error: "Pembayaran otomatis Midtrans Sandbox belum aktif karena MIDTRANS_SERVER_KEY belum dipasang di Supabase Edge Function Secrets. Silakan gunakan QRIS/Transfer/E-Wallet/COD terlebih dahulu."
      }, 503);
    }

    const { data: settings, error: setErr } = await admin.from("store_settings").select("*").eq("id", 1).single();
    if (setErr || !settings) return jsonRes({ ok: false, error: "Pengaturan kedai tidak tersedia." }, 500);
    if (settings.is_temp_closed) {
      return jsonRes({ ok: false, code: "STORE_TEMP_CLOSED", error: settings.temp_closed_reason || "Kedai CoffeRi sedang tutup sementara." }, 400);
    }

    const productIds = [...new Set(rawItems.map((it: Record<string, unknown>) => String(it.product_id || "")))];
    const { data: dbProducts, error: prodErr } = await admin.from("products").select("*").in("id", productIds);
    if (prodErr || !dbProducts) return jsonRes({ ok: false, error: "Gagal membaca katalog produk." }, 500);

    const prodMap = new Map(dbProducts.map((p: Record<string, unknown>) => [p.id as string, p]));
    let subtotal = 0;
    let drinkSubtotal = 0;
    let lowestDrinkPrice = 0;
    let hasDrinks = false;
    let hasShippable = false;
    const stockRequested = new Map<string, number>();
    const computedItems: Array<Record<string, unknown>> = [];

    for (const raw of rawItems) {
      const pid = String(raw.product_id || "");
      const qty = Math.max(1, Math.min(50, parseInt(String(raw.qty || 1), 10) || 1));
      const p = prodMap.get(pid);
      if (!p || !p.is_active) return jsonRes({ ok: false, error: `Produk '${pid}' tidak ditemukan atau sudah nonaktif.` }, 400);
      if (p.is_sold_out || Number(p.stock) <= 0) return jsonRes({ ok: false, error: `Maaf, stok '${p.name}' sedang habis.` }, 400);
      const prevQty = stockRequested.get(pid) || 0;
      if (prevQty + qty > Number(p.stock)) return jsonRes({ ok: false, error: `Stok '${p.name}' tersisa ${p.stock}, tidak cukup untuk ${prevQty + qty} item.` }, 400);
      stockRequested.set(pid, prevQty + qty);

      let unitPrice = Number(p.price);
      const opts = (raw.options && typeof raw.options === "object") ? (raw.options as Record<string, unknown>) : {};
      let variantLabel = String(raw.variant_label || "").trim().slice(0, 200);

      if (p.category === "minuman") {
        hasDrinks = true;
        const sizeDelta = DRINK_DELTAS.sizes[String(opts.size || "reguler")] ?? 0;
        const reqMilk = String(opts.milk || (p.default_drink as Record<string, unknown> | null)?.milk || "fresh");
        const isDefaultNoMilk = (p.default_drink as Record<string, unknown> | null)?.milk === "none";
        const milkDelta = (isDefaultNoMilk && reqMilk === "none") ? 0 : (DRINK_DELTAS.milks[reqMilk] ?? 0);
        const shotDelta = DRINK_DELTAS.shots[String(opts.shot || "normal")] ?? 0;
        const tops = Array.isArray(opts.toppings) ? opts.toppings : [];
        const topDelta = tops.reduce((acc: number, t: unknown) => acc + (DRINK_DELTAS.toppings[String(t)] ?? 0), 0);
        unitPrice = Math.max(1000, unitPrice + sizeDelta + milkDelta + shotDelta + topDelta);
        drinkSubtotal += unitPrice * qty;
        if (lowestDrinkPrice === 0 || unitPrice < lowestDrinkPrice) lowestDrinkPrice = unitPrice;
      } else {
        hasShippable = true;
        if (Array.isArray(p.sizes) && p.sizes.length > 0 && opts.sizeId) {
          const foundSize = (p.sizes as Array<Record<string, unknown>>).find((s) => s.id === opts.sizeId);
          if (foundSize && typeof foundSize.price === "number") unitPrice = foundSize.price;
        }
      }

      if (!variantLabel) variantLabel = String(p.category_label || "Standar");
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;
      computedItems.push({
        product_id: pid,
        product_name: String(p.name),
        category: String(p.category),
        variant_label: variantLabel,
        options_json: opts,
        qty,
        unit_price: unitPrice,
        line_total: lineTotal,
        item_note: String(raw.note || "").trim().slice(0, 240)
      });
    }

    // Shipping
    let shippingFee = 0;
    let shippingLabel = mode === "ambil" ? "Ambil Sendiri (Rp 0)" : `Makan di Tempat · Meja ${tableNumber} (Rp 0)`;
    if (mode === "antar") {
      const zones = Array.isArray(settings.delivery_zones) ? settings.delivery_zones : [];
      const couriers = Array.isArray(settings.couriers) ? settings.couriers : [];
      if (hasDrinks) {
        const z = zones.find((x: Record<string, unknown>) => x.id === zoneOrCourierId) || zones[0];
        if (!z || z.inRange === false) return jsonRes({ ok: false, error: "Alamat di luar jangkauan antar minuman (> 10 km)." }, 400);
        shippingFee = Number(z.fee || 0);
        shippingLabel = hasShippable ? `${z.name} · Minuman & Kemasan` : String(z.name);
      } else {
        const c = couriers.find((x: Record<string, unknown>) => x.id === zoneOrCourierId) || couriers[0];
        shippingFee = Number(c?.fee || 0);
        shippingLabel = c ? `${c.name} (${c.eta})` : "Ekspedisi Reguler";
      }
      if (subtotal >= Number(settings.free_shipping_min || 150000)) {
        shippingFee = 0;
        shippingLabel = `${shippingLabel} · GRATIS ONGKIR`;
      }
    }

    // Voucher
    let appliedVoucherCode: string | null = null;
    let voucherDiscount = 0;
    if (voucherCodeRaw) {
      const { data: v } = await admin.from("vouchers").select("*").eq("code", voucherCodeRaw).eq("is_active", true).maybeSingle();
      if (v) {
        const notExpired = !v.expires_at || new Date(v.expires_at).getTime() > Date.now();
        const hasQuota = v.quota === null || Number(v.used_count) < Number(v.quota);
        if (notExpired && hasQuota && subtotal >= Number(v.min_spend || 0)) {
          appliedVoucherCode = v.code;
          if (v.type === "percent") voucherDiscount = Math.min(Number(v.max_discount || subtotal), Math.round((subtotal * Number(v.value)) / 100));
          else if (v.type === "fixed") voucherDiscount = Math.min(subtotal, Number(v.value));
          else if (v.type === "shipping") voucherDiscount = Math.min(shippingFee, Number(v.value));
        }
      }
    }

    // Tahap 3A: Happy Hour WIB (auto on drinks)
    let happyHourDiscount = 0;
    const wibHour = getWibNow().getUTCHours();
    if (settings.happy_hour_enabled && drinkSubtotal > 0 && wibHour >= Number(settings.happy_hour_start ?? 14) && wibHour < Number(settings.happy_hour_end ?? 17)) {
      happyHourDiscount = Math.round((drinkSubtotal * Number(settings.happy_hour_discount_pct ?? 15)) / 100);
    }

    // Tahap 3B: New Buyer & Referral validation (server-verified first order check)
    let newBuyerDiscount = 0;
    let validReferralCode: string | null = null;
    const last8 = waDigits.slice(-8);
    const { count: priorOrderCount } = await admin
      .from("orders")
      .select("id", { count: "exact", head: true })
      .neq("status", "dibatalkan")
      .ilike("customer_wa", `%${last8}`);
    const isFirstTimeBuyer = (priorOrderCount ?? 0) === 0;

    if (referralCodeRaw) {
      const { data: refProf } = await admin.from("profiles").select("id, referral_code").ilike("referral_code", referralCodeRaw).maybeSingle();
      if (refProf && refProf.id !== userId) {
        validReferralCode = refProf.referral_code;
      }
    }
    if (isFirstTimeBuyer && subtotal >= 30000 && Number(settings.new_buyer_discount_amount ?? 0) > 0) {
      newBuyerDiscount = Math.min(subtotal, Number(settings.new_buyer_discount_amount ?? 10000));
    }

    // Tahap 3C: Loyalty Stamp 9+1 & Points Redeem (authenticated user)
    let loyaltyDiscount = 0;
    let stampsRedeemed = false;
    let pointsRedeemed = 0;
    let userProfile: Record<string, unknown> | null = null;
    if (userId && (redeemStampReq || redeemPointsReq > 0)) {
      const { data: prof } = await admin.from("profiles").select("*").eq("id", userId).maybeSingle();
      userProfile = prof;
      if (prof) {
        if (redeemStampReq && Number(prof.stamps_count) >= 9 && hasDrinks) {
          stampsRedeemed = true;
          loyaltyDiscount += Math.min(26000, lowestDrinkPrice || 24000);
        }
        if (redeemPointsReq >= 50 && Number(prof.points_balance) >= redeemPointsReq) {
          const usablePts = Math.floor(redeemPointsReq / 50) * 50;
          const maxPtsNeeded = Math.ceil(Math.max(0, subtotal - voucherDiscount - happyHourDiscount - newBuyerDiscount - loyaltyDiscount) / 100);
          pointsRedeemed = Math.min(usablePts, Number(prof.points_balance), Math.max(0, maxPtsNeeded));
          loyaltyDiscount += pointsRedeemed * 100;
        }
      }
    }

    // Tahap 3D: Digital Gift Card deduction
    let giftCardCodeApplied: string | null = null;
    let giftCardDiscount = 0;
    let giftCardRow: Record<string, unknown> | null = null;
    const preGiftTotal = Math.max(0, subtotal + shippingFee - voucherDiscount - happyHourDiscount - newBuyerDiscount - loyaltyDiscount);
    if (giftCardCodeRaw && preGiftTotal > 0) {
      const { data: gc } = await admin.from("gift_cards").select("*").eq("code", giftCardCodeRaw).eq("status", "active").maybeSingle();
      if (gc && Number(gc.balance) > 0 && new Date(gc.expires_at).getTime() > Date.now()) {
        giftCardRow = gc;
        giftCardCodeApplied = gc.code;
        giftCardDiscount = Math.min(Number(gc.balance), preGiftTotal);
      }
    }

    const totalDiscount = voucherDiscount + happyHourDiscount + newBuyerDiscount + loyaltyDiscount + giftCardDiscount;
    const grandTotal = Math.max(0, subtotal + shippingFee - totalDiscount);

    let orderNumber = genOrderNumber();
    const initialStatus = paymentMethod === "midtrans" && grandTotal > 0 ? "pending_payment" : "diterima";
    const initialPayStatus = grandTotal === 0 ? "paid" : (paymentMethod === "midtrans" ? "pending" : "unpaid");

    let orderRow: Record<string, unknown> | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: inserted, error: insErr } = await admin
        .from("orders")
        .insert({
          order_number: orderNumber,
          user_id: userId,
          customer_name: customerName,
          customer_wa: customerWa,
          customer_address: customerAddress,
          fulfillment_mode: mode,
          table_number: tableNumber,
          schedule_label: scheduleLabel,
          shipping_label: shippingLabel,
          zone_or_courier_id: zoneOrCourierId,
          voucher_code: appliedVoucherCode,
          subtotal,
          shipping_fee: shippingFee,
          discount_amount: totalDiscount,
          happy_hour_discount: happyHourDiscount,
          new_buyer_discount: newBuyerDiscount,
          loyalty_discount: loyaltyDiscount,
          gift_card_code: giftCardCodeApplied,
          gift_card_discount: giftCardDiscount,
          referral_code_used: validReferralCode,
          stamps_redeemed: stampsRedeemed,
          points_redeemed: pointsRedeemed,
          group_order_code: groupOrderCodeRaw || null,
          grand_total: grandTotal,
          payment_method: paymentMethod,
          payment_channel: paymentChannel,
          payment_status: initialPayStatus,
          midtrans_order_id: paymentMethod === "midtrans" && grandTotal > 0 ? orderNumber : null,
          status: initialStatus
        })
        .select("*")
        .single();

      if (!insErr && inserted) {
        orderRow = inserted;
        break;
      }
      orderNumber = genOrderNumber();
    }

    if (!orderRow) return jsonRes({ ok: false, error: "Gagal menyimpan pesanan ke database." }, 500);

    const itemsToInsert = computedItems.map((it) => ({ ...it, order_id: orderRow!.id }));
    const { error: itemsErr } = await admin.from("order_items").insert(itemsToInsert);
    if (itemsErr) {
      await admin.from("orders").delete().eq("id", orderRow.id);
      return jsonRes({ ok: false, error: "Gagal menyimpan rincian item pesanan." }, 500);
    }

    // Apply side-effects (voucher usage, loyalty deductions, gift card balance, group order status)
    if (appliedVoucherCode) {
      const { data: vCur } = await admin.from("vouchers").select("used_count").eq("code", appliedVoucherCode).single();
      if (vCur) await admin.from("vouchers").update({ used_count: Number(vCur.used_count || 0) + 1 }).eq("code", appliedVoucherCode);
    }
    if (userId && userProfile && (stampsRedeemed || pointsRedeemed > 0)) {
      await admin.from("profiles").update({
        stamps_count: stampsRedeemed ? Math.max(0, Number(userProfile.stamps_count) - 9) : Number(userProfile.stamps_count),
        points_balance: Math.max(0, Number(userProfile.points_balance) - pointsRedeemed)
      }).eq("id", userId);
      if (stampsRedeemed) {
        await admin.from("loyalty_ledger").insert({ user_id: userId, order_id: orderRow.id, entry_type: "stamp_redeem", points_delta: 0, stamps_delta: -9, note: `Tukar 9 stempel gratis 1 minuman (${orderNumber})` });
      }
      if (pointsRedeemed > 0) {
        await admin.from("loyalty_ledger").insert({ user_id: userId, order_id: orderRow.id, entry_type: "points_redeem", points_delta: -pointsRedeemed, stamps_delta: 0, note: `Tukar ${pointsRedeemed} poin pada ${orderNumber}` });
      }
    }
    if (giftCardRow && giftCardDiscount > 0) {
      const nextBal = Math.max(0, Number(giftCardRow.balance) - giftCardDiscount);
      await admin.from("gift_cards").update({ balance: nextBal, status: nextBal === 0 ? "depleted" : "active" }).eq("code", giftCardRow.code);
    }
    if (groupOrderCodeRaw) {
      await admin.from("group_orders").update({ status: "checked_out" }).eq("code", groupOrderCodeRaw);
    }

    let midtransData: Record<string, unknown> | null = null;
    if (paymentMethod === "midtrans" && grandTotal > 0) {
      const snapEndpoint = midtransIsProd
        ? "https://app.midtrans.com/snap/v1/transactions"
        : "https://app.sandbox.midtrans.com/snap/v1/transactions";

      const snapItems = computedItems.map((it) => ({
        id: String(it.product_id).slice(0, 50),
        price: Number(it.unit_price),
        quantity: Number(it.qty),
        name: String(it.product_name).slice(0, 50)
      }));
      if (shippingFee > 0) snapItems.push({ id: "SHIPPING", price: shippingFee, quantity: 1, name: "Ongkos Kirim CoffeRi" });
      if (totalDiscount > 0) snapItems.push({ id: "DISCOUNT", price: -totalDiscount, quantity: 1, name: "Promo / Loyalty / Gift Card" });

      const authBasic = btoa(`${midtransServerKey}:`);
      const mRes = await fetch(snapEndpoint, {
        method: "POST",
        headers: { "Accept": "application/json", "Content-Type": "application/json", "Authorization": `Basic ${authBasic}` },
        body: JSON.stringify({
          transaction_details: { order_id: orderNumber, gross_amount: grandTotal },
          item_details: snapItems,
          customer_details: { first_name: customerName, phone: customerWa }
        })
      });
      const mJson = await mRes.json();
      if (!mRes.ok || !mJson.token) {
        await admin.from("orders").update({ status: "dibatalkan", payment_status: "failed" }).eq("id", orderRow.id);
        return jsonRes({ ok: false, error: `Midtrans menolak transaksi: ${mJson.error_messages?.join(", ") || "periksa MIDTRANS_SERVER_KEY"}` }, 502);
      }
      await admin.from("orders").update({ midtrans_snap_token: mJson.token, midtrans_redirect_url: mJson.redirect_url || "" }).eq("id", orderRow.id);
      midtransData = { snap_token: mJson.token, redirect_url: mJson.redirect_url || "", is_production: midtransIsProd, client_key: settings.midtrans_client_key || "" };
    } else {
      for (const [pid, decQty] of stockRequested.entries()) {
        const p = prodMap.get(pid);
        if (p) {
          const nextStock = Math.max(0, Number(p.stock) - decQty);
          await admin.from("products").update({ stock: nextStock, is_sold_out: nextStock === 0 ? true : p.is_sold_out, badge: nextStock === 0 ? "Habis" : p.badge }).eq("id", pid);
        }
      }
    }

    return jsonRes({
      ok: true,
      order: {
        id: orderRow.id,
        order_number: orderNumber,
        status: initialStatus,
        payment_status: initialPayStatus,
        subtotal,
        shipping_fee: shippingFee,
        shipping_label: shippingLabel,
        discount_amount: totalDiscount,
        voucher_code: appliedVoucherCode,
        happy_hour_discount: happyHourDiscount,
        new_buyer_discount: newBuyerDiscount,
        loyalty_discount: loyaltyDiscount,
        gift_card_code: giftCardCodeApplied,
        gift_card_discount: giftCardDiscount,
        grand_total: grandTotal,
        items: computedItems
      },
      midtrans: midtransData
    });
  } catch (err) {
    console.error("create-order v3 error:", err);
    return jsonRes({ ok: false, error: "Terjadi kendala server saat memproses pesanan." }, 500);
  }
});
