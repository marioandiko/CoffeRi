/**
 * ============================================================================
 * COFFERI CART, WHATSAPP CHECKOUT, SERVICE FORMS & LEGAL MODALS
 * - Keranjang persisten (localStorage), catatan per item, "Pesan Lagi", upsell
 * - Checkout tanpa wajib daftar akun: Ambil Sendiri / Diantar / Makan di Tempat
 * - Auto jadwal hari buka berikutnya saat di luar jam WIB
 * - Ongkir per zona (deteksi luar jangkauan >10km) + ekspedisi JNE/J&T/SiCepat
 * - Gratis ongkir otomatis min. Rp 150.000 + Validasi kode voucher
 * - Pembayaran QRIS (tampil gambar QRIS), Transfer Bank, E-Wallet, COD
 * - Form Pesanan Kantor/Acara, Reseller, Reservasi, Komplain, Privasi UU PDP
 * ============================================================================
 */

import { COFFERI_CONFIG, COFFERI_PRODUCTS } from '../data/cofferi-data.js';
import { store, formatRp, showToast } from './store.js';
import { getStoreOpenStatus } from './interactive.js';
import { quickAddProduct } from './catalog.js';
import { createServerOrder } from './supabase-client.js';
import { openOrderTrackerModal, getCachedAuthState } from './buyer-tahap2.js';
import {
  getHappyHourStatus,
  getActiveGiftCardCode,
  setActiveGiftCardCode,
  getActiveReferralCode,
  getActiveGroupCode,
  setActiveGroupCode
} from './tahap3.js';

function loadMidtransSnapScript(clientKey, isProduction) {
  return new Promise((resolve) => {
    if (window.snap && typeof window.snap.pay === 'function') { resolve(true); return; }
    if (!clientKey) { resolve(false); return; }
    const existing = document.getElementById('midtransSnapScript');
    if (existing) { resolve(Boolean(window.snap)); return; }
    const s = document.createElement('script');
    s.id = 'midtransSnapScript';
    s.src = isProduction
      ? 'https://app.midtrans.com/snap/snap.js'
      : 'https://app.sandbox.midtrans.com/snap/snap.js';
    s.setAttribute('data-client-key', clientKey);
    s.onload = () => resolve(Boolean(window.snap));
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
}

let modalCtrl = null;
export function setCheckoutModalController(ctrl) {
  modalCtrl = ctrl;
}

/* ==================== CART DRAWER UI ==================== */

export function openCartDrawer() {
  const bd = document.getElementById('cartDrawerBackdrop');
  if (!bd) return;
  bd.hidden = false;
  document.body.style.overflow = 'hidden';
  renderCartDrawer();
}

export function closeCartDrawer() {
  const bd = document.getElementById('cartDrawerBackdrop');
  if (!bd) return;
  bd.hidden = true;
  document.body.style.overflow = '';
}

export function syncCartBadges() {
  const { count, subtotal } = store.getCartTotals();
  const cartBadge = document.getElementById('cartCountBadge');
  const dockCartBadge = document.getElementById('dockCartBadge');
  const favBadge = document.getElementById('favCountBadge');
  const mobileBar = document.getElementById('mobileCartBar');
  const mobileQty = document.getElementById('mobileCartQty');
  const mobileTotal = document.getElementById('mobileCartTotal');

  if (cartBadge) cartBadge.textContent = String(count);
  if (dockCartBadge) dockCartBadge.textContent = String(count);
  if (favBadge) favBadge.textContent = String(store.favorites.length);

  if (mobileBar) {
    mobileBar.hidden = count === 0;
    document.body.classList.toggle('has-mobile-cart', count > 0);
  }
  if (mobileQty) mobileQty.textContent = `${count} Item di Keranjang`;
  if (mobileTotal) mobileTotal.textContent = formatRp(subtotal);
}

export function renderCartDrawer() {
  const banner = document.getElementById('freeShipBanner');
  const body = document.getElementById('cartDrawerBody');
  const foot = document.getElementById('cartDrawerFoot');
  if (!body || !foot) return;

  const { count, subtotal } = store.getCartTotals();
  const minFree = COFFERI_CONFIG.freeShippingMin;
  const remain = Math.max(0, minFree - subtotal);
  const pct = Math.min(100, Math.round((subtotal / minFree) * 100));

  if (banner) {
    banner.innerHTML = remain > 0
      ? `Tambah <strong>${formatRp(remain)}</strong> lagi untuk dapat <strong>Gratis Ongkir</strong>!
         <div class="free-ship-bar"><div class="free-ship-bar__fill" style="width:${pct}%"></div></div>`
      : `<strong>Selamat!</strong> Pesananmu sudah memenuhi syarat <strong>Gratis Ongkir</strong>!
         <div class="free-ship-bar"><div class="free-ship-bar__fill" style="width:100%"></div></div>`;
  }

  const lastOrderBanner = store.lastOrder ? `
    <div class="alert-box alert-box--green" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
      <span>Pesanan terakhir: <strong>${store.lastOrder.orderNumber}</strong> (${store.lastOrder.items.length} menu)</span>
      <button type="button" class="btn btn--olive btn--sm" id="cartReorderBtn">Pesan Lagi</button>
    </div>
  ` : '';

  if (count === 0) {
    body.innerHTML = `
      ${lastOrderBanner}
      <div style="text-align:center;padding:34px 12px">
        <p style="font-family:var(--font-display);font-size:1.8rem;margin:0 0 6px">Keranjang Masih Kosong</p>
        <p style="margin:0 0 18px;color:var(--jotun-coffee);font-size:0.9rem">Pilih kopi kemasan, minuman racikan, atau camilan hangat dulu ya!</p>
        <a href="#menu" class="btn btn--primary btn--sm" id="cartGoMenuBtn">Lihat Menu CoffeRi</a>
      </div>
    `;
    foot.innerHTML = '';
    body.querySelector('#cartGoMenuBtn')?.addEventListener('click', closeCartDrawer);
    body.querySelector('#cartReorderBtn')?.addEventListener('click', () => {
      if (store.reorderLast()) {
        showToast('Pesanan terakhir berhasil dimasukkan kembali ke keranjang!');
        renderCartDrawer();
      }
    });
    return;
  }

  // Upsell items ("Cocok dengan ini")
  const inCartIds = new Set(store.cart.map((c) => c.productId));
  const upsells = COFFERI_PRODUCTS
    .filter((p) => ['butter-croissant', 'almond-brownies', 'v60-dripper-kit'].includes(p.id) && !inCartIds.has(p.id) && p.stock > 0)
    .slice(0, 2);

  body.innerHTML = `
    ${lastOrderBanner}
    ${store.cart.map((it) => `
      <div class="cart-item" data-uid="${it.uid}">
        <img src="${it.image}" alt="${it.name}">
        <div>
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
            <div class="cart-item__title">${it.name}</div>
            <button type="button" class="icon-btn" style="min-width:34px;min-height:34px;font-size:0.8rem" data-cart-rm="${it.uid}" aria-label="Hapus ${it.name}">✕</button>
          </div>
          <div class="cart-item__meta">${it.variantLabel}</div>
          <input type="text" class="cart-item__note" data-cart-note="${it.uid}" value="${escapeAttr(it.note || '')}" placeholder="Catatan opsional (misal: es dipisah, tulis kartu ucapan)">
          <div class="cart-item__bottom">
            <div class="qty-stepper">
              <button type="button" data-cart-qty="${it.uid}" data-delta="-1" aria-label="Kurangi">−</button>
              <span>${it.qty}</span>
              <button type="button" data-cart-qty="${it.uid}" data-delta="1" aria-label="Tambah">+</button>
            </div>
            <strong>${formatRp(it.unitPrice * it.qty)}</strong>
          </div>
        </div>
      </div>
    `).join('')}

    ${upsells.length ? `
      <div class="pairing-box">
        <span class="opt-group__label">Cocok Dengan Pesananmu</span>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">
          ${upsells.map((u) => `
            <div class="pairing-item">
              <img src="${u.images[0]}" alt="${u.name}">
              <div class="pairing-item__info">
                <strong>${u.name}</strong>
                <small>${formatRp(u.price)}</small>
              </div>
              <button type="button" class="btn btn--outline btn--sm" data-upsell-add="${u.id}">+ Tambah</button>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}
  `;

  const st = getStoreOpenStatus();
  foot.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:baseline;width:100%">
      <span style="font-weight:700;font-size:0.9rem">Subtotal (${count} item)</span>
      <strong style="font-family:var(--font-display);font-size:1.75rem">${formatRp(subtotal)}</strong>
    </div>
    <button type="button" class="btn btn--primary" id="proceedCheckoutBtn" style="width:100%">
      ${st.isOpen ? 'Lanjut ke Checkout WhatsApp' : 'Jadwalkan untuk Hari Buka Berikutnya'}
    </button>
  `;

  body.querySelector('#cartReorderBtn')?.addEventListener('click', () => {
    if (store.reorderLast()) {
      showToast('Pesanan terakhir ditambahkan lagi.');
      renderCartDrawer();
    }
  });
  body.querySelectorAll('[data-cart-qty]').forEach((b) => {
    b.addEventListener('click', () => {
      store.updateQty(b.dataset.cartQty, Number(b.dataset.delta));
      renderCartDrawer();
    });
  });
  body.querySelectorAll('[data-cart-rm]').forEach((b) => {
    b.addEventListener('click', () => {
      store.removeFromCart(b.dataset.cartRm);
      renderCartDrawer();
    });
  });
  body.querySelectorAll('[data-cart-note]').forEach((inp) => {
    inp.addEventListener('input', () => {
      store.updateNote(inp.dataset.cartNote, inp.value);
    });
  });
  body.querySelectorAll('[data-upsell-add]').forEach((b) => {
    b.addEventListener('click', () => {
      quickAddProduct(b.dataset.upsellAdd);
      renderCartDrawer();
    });
  });
  foot.querySelector('#proceedCheckoutBtn')?.addEventListener('click', () => {
    closeCartDrawer();
    openCheckoutModal();
  });
}

function escapeAttr(str) {
  return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* ==================== WHATSAPP CHECKOUT MODAL ==================== */

export function openCheckoutModal() {
  if (!modalCtrl) return;
  const totals = store.getCartTotals();
  if (totals.count === 0) {
    showToast('Keranjang masih kosong. Pilih menu dulu ya!');
    return;
  }

  const storeStatus = getStoreOpenStatus();
  const profile = getCachedAuthState()?.profile || {};
  const state = {
    mode: store.tableNumber ? 'meja' : (totals.hasDrinks ? 'antar' : 'antar'),
    schedule: storeStatus.isOpen ? 'Secepatnya (20–35 menit)' : 'Besok · 08.30 WIB (Hari Buka Berikutnya)',
    name: profile.full_name || '',
    wa: profile.phone_wa || '',
    address: profile.default_address || '',
    tableNo: store.tableNumber || '',
    zoneId: 'zona-1',
    courierId: 'jne',
    voucherInput: '',
    appliedVoucher: null,
    voucherMsg: '',
    giftCardInput: getActiveGiftCardCode(),
    referralInput: getActiveReferralCode(),
    redeemStamp: false,
    redeemPoints: 0,
    payment: 'qris',
    ewallet: 'GoPay'
  };

  function calcShipping() {
    if (state.mode !== 'antar') {
      return { fee: 0, label: state.mode === 'ambil' ? 'Ambil Sendiri (Rp 0)' : `Makan di Tempat (Rp 0)`, blocked: false };
    }
    const { subtotal, hasDrinks, hasShippable } = store.getCartTotals();
    let fee = 0;
    let label = '';
    let blocked = false;

    if (hasDrinks) {
      const z = COFFERI_CONFIG.deliveryZones.find((x) => x.id === state.zoneId) || COFFERI_CONFIG.deliveryZones[0];
      if (!z.inRange) {
        return { fee: 0, label: z.name, blocked: true };
      }
      fee += z.fee;
      label = z.name;
    }
    if (hasShippable && !hasDrinks) {
      const c = COFFERI_CONFIG.couriers.find((x) => x.id === state.courierId) || COFFERI_CONFIG.couriers[0];
      fee += c.fee;
      label = `${c.name} (${c.eta})`;
    } else if (hasShippable && hasDrinks) {
      // Dikirim bersama kurir lokal zona kedai
      label = `${label} · Minuman & Kopi Kemasan`;
    }

    if (subtotal >= COFFERI_CONFIG.freeShippingMin) {
      return { fee: 0, originalFee: fee, label: `${label} · GRATIS ONGKIR`, blocked: false };
    }
    return { fee, originalFee: fee, label, blocked };
  }

  function calcDiscount(subtotal, shipFee) {
    const v = state.appliedVoucher;
    if (!v) return 0;
    if (subtotal < v.minSpend) return 0;
    if (v.type === 'percent') {
      return Math.min(v.maxDiscount, Math.round((subtotal * v.value) / 100));
    }
    if (v.type === 'fixed') {
      return Math.min(subtotal, v.value);
    }
    if (v.type === 'shipping') {
      return Math.min(shipFee, v.value);
    }
    return 0;
  }

  function generateOrderNumber() {
    const d = new Date();
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `CFR-${ymd}-${rand}`;
  }

  function renderCheckout() {
    const { subtotal, hasDrinks, hasShippable } = store.getCartTotals();
    const ship = calcShipping();
    const discount = calcDiscount(subtotal, ship.fee);
    const grandTotal = Math.max(0, subtotal + ship.fee - discount);

    const scheduleOptions = storeStatus.isOpen
      ? [
          'Secepatnya (20–35 menit)',
          'Hari ini · 12.00 WIB',
          'Hari ini · 15.00 WIB',
          'Hari ini · 18.30 WIB',
          'Hari ini · 20.30 WIB'
        ]
      : [
          'Besok · 08.30 WIB (Hari Buka Berikutnya)',
          'Besok · 11.00 WIB (Hari Buka Berikutnya)',
          'Besok · 15.00 WIB (Hari Buka Berikutnya)',
          'Besok · 19.00 WIB (Hari Buka Berikutnya)'
        ];

    let paymentDetailHtml = '';
    if (state.payment === 'midtrans') {
      paymentDetailHtml = `
        <div class="payment-detail-box">
          <strong>Pembayaran Otomatis Midtrans (QRIS · VA Bank · GoPay · ShopeePay)</strong>
          <p style="margin:6px 0 0;font-size:0.8rem;opacity:0.86">
            Total harga dihitung dan diverifikasi langsung di server Supabase Edge Function, lalu diteruskan ke <strong>Midtrans Snap (${COFFERI_CONFIG.midtransIsProduction ? 'Produksi' : 'Mode Sandbox'})</strong>. Status pesanan otomatis berubah menjadi <em>Diterima</em> begitu pembayaran sukses.
          </p>
        </div>
      `;
    } else if (state.payment === 'qris') {
      paymentDetailHtml = `
        <div class="payment-detail-box">
          <strong>Pembayaran QRIS CoffeRi</strong>
          <img class="qris-preview" src="${COFFERI_CONFIG.payments.qris.image}" alt="Gambar QRIS CoffeRi">
          <p style="margin:6px 0 0;font-size:0.8rem;color:var(--jotun-coffee)">${COFFERI_CONFIG.payments.qris.note}</p>
        </div>
      `;
    } else if (state.payment === 'bank') {
      paymentDetailHtml = `
        <div class="payment-detail-box">
          <strong>Transfer Bank (Verifikasi Mutasi Manual)</strong>
          ${COFFERI_CONFIG.payments.bank.map((b) => `<div style="margin-top:6px"><strong>${b.bank}:</strong> ${b.number} (${b.holder})</div>`).join('')}
        </div>
      `;
    } else if (state.payment === 'ewallet') {
      paymentDetailHtml = `
        <div class="payment-detail-box">
          <strong>Pilih E-Wallet:</strong>
          <div class="opt-pills" style="margin-top:8px">
            ${COFFERI_CONFIG.payments.ewallets.map((ew) => `
              <button type="button" class="opt-pill ${state.ewallet === ew.name ? 'is-selected' : ''}" data-ew="${ew.name}">${ew.name}</button>
            `).join('')}
          </div>
          <p style="margin:8px 0 0;font-size:0.82rem">Tujuan ${state.ewallet}: <strong>${COFFERI_CONFIG.payments.ewallets.find((x) => x.name === state.ewallet)?.number}</strong></p>
        </div>
      `;
    } else {
      paymentDetailHtml = `
        <div class="payment-detail-box">
          <strong>Bayar di Tempat (COD / Kasir Kedai)</strong>
          <p style="margin:4px 0 0;font-size:0.82rem;color:var(--jotun-coffee)">Bayar tunai atau scan QRIS langsung saat mengambil pesanan atau di meja kasir CoffeRi.</p>
        </div>
      `;
    }

    const bodyHtml = `
      ${!storeStatus.isOpen ? `
        <div class="alert-box">
          <strong>Kedai sedang di luar jam buka (${storeStatus.timeLabel}).</strong> Pesananmu tetap bisa dikirim sekarang dan otomatis dijadwalkan untuk <strong>hari buka berikutnya</strong> (${COFFERI_CONFIG.hours.display}).
        </div>
      ` : ''}

      <div class="checkout-grid">
        <div>
          <!-- Mode Pesanan -->
          <div class="form-block">
            <label>1. Pilih Cara Pengambilan</label>
            <div class="opt-pills">
              <button type="button" class="opt-pill ${state.mode === 'ambil' ? 'is-selected' : ''}" data-mode="ambil">Ambil Sendiri</button>
              <button type="button" class="opt-pill ${state.mode === 'antar' ? 'is-selected' : ''}" data-mode="antar">Diantar</button>
              <button type="button" class="opt-pill ${state.mode === 'meja' ? 'is-selected' : ''}" data-mode="meja">Makan di Tempat</button>
            </div>
          </div>

          <!-- Jadwal -->
          <div class="form-block">
            <label for="chkSchedule">2. ${state.mode === 'ambil' ? 'Jam Ambil' : (state.mode === 'meja' ? 'Waktu Saji di Meja' : 'Jadwal Pengiriman')}</label>
            <select id="chkSchedule" class="field-select">
              ${scheduleOptions.map((opt) => `<option value="${opt}" ${state.schedule === opt ? 'selected' : ''}>${opt}</option>`).join('')}
            </select>
          </div>

          <!-- Ongkir Zona / Ekspedisi -->
          ${state.mode === 'antar' && hasDrinks ? `
            <div class="form-block">
              <label for="chkZone">3. Zona Antar Minuman (dari Kedai CoffeRi)</label>
              <select id="chkZone" class="field-select">
                ${COFFERI_CONFIG.deliveryZones.map((z) => `
                  <option value="${z.id}" ${state.zoneId === z.id ? 'selected' : ''}>
                    ${z.name}${z.inRange ? ` — ${formatRp(z.fee)} (${z.eta})` : ''}
                  </option>
                `).join('')}
              </select>
            </div>
            ${ship.blocked ? `
              <div class="alert-box alert-box--danger">
                <strong>Alamat di luar jangkauan antar minuman (&gt; 10 km).</strong> Untuk menjaga kualitas rasa &amp; suhu, minuman tidak dapat diantar ke luar radius. Pilih <strong>Ambil Sendiri</strong> atau pesan <strong>Kopi Kemasan</strong> yang bisa dikirim seluruh Indonesia lewat JNE/J&amp;T/SiCepat.
              </div>
            ` : ''}
          ` : ''}

          ${state.mode === 'antar' && hasShippable && !hasDrinks ? `
            <div class="form-block">
              <label for="chkCourier">3. Pilih Ekspedisi Kopi Kemasan</label>
              <select id="chkCourier" class="field-select">
                ${COFFERI_CONFIG.couriers.map((c) => `
                  <option value="${c.id}" ${state.courierId === c.id ? 'selected' : ''}>
                    ${c.name} — ${formatRp(c.fee)} (${c.eta})
                  </option>
                `).join('')}
              </select>
            </div>
          ` : ''}

          <!-- Identitas Pelanggan (Tanpa Wajib Akun) -->
          <div class="form-block">
            <label for="chkName">Nama Pemesan *</label>
            <input type="text" id="chkName" class="field-input" value="${escapeAttr(state.name)}" placeholder="Contoh: Raka Pratama" required>
          </div>

          <div class="form-block">
            <label for="chkWa">Nomor WhatsApp Aktif *</label>
            <input type="tel" id="chkWa" class="field-input" value="${escapeAttr(state.wa)}" placeholder="Contoh: 081234567890" required>
          </div>

          ${state.mode === 'antar' ? `
            <div class="form-block">
              <label for="chkAddress">Alamat Lengkap &amp; Patokan *</label>
              <textarea id="chkAddress" placeholder="Nama jalan, nomor rumah/kost, patokan warna pagar/gedung...">${escapeAttr(state.address)}</textarea>
            </div>
          ` : ''}

          ${state.mode === 'meja' ? `
            <div class="form-block">
              <label for="chkTable">Nomor Meja *</label>
              <input type="text" id="chkTable" class="field-input" value="${escapeAttr(state.tableNo)}" placeholder="Contoh: Meja 05">
            </div>
          ` : ''}

          <!-- Metode Pembayaran -->
          <div class="form-block">
            <label>Metode Pembayaran</label>
            <div class="opt-pills">
              <button type="button" class="opt-pill ${state.payment === 'midtrans' ? 'is-selected' : ''}" data-pay="midtrans">Bayar Otomatis (Midtrans)</button>
              <button type="button" class="opt-pill ${state.payment === 'qris' ? 'is-selected' : ''}" data-pay="qris">QRIS</button>
              <button type="button" class="opt-pill ${state.payment === 'bank' ? 'is-selected' : ''}" data-pay="bank">Transfer Bank</button>
              <button type="button" class="opt-pill ${state.payment === 'ewallet' ? 'is-selected' : ''}" data-pay="ewallet">E-Wallet</button>
              <button type="button" class="opt-pill ${state.payment === 'cod' ? 'is-selected' : ''}" data-pay="cod">Bayar di Tempat</button>
            </div>
            ${paymentDetailHtml}
          </div>
        </div>

        <!-- Ringkasan & Voucher -->
        <div>
          <div class="summary-box">
            <h4 style="margin:0 0 12px;font-family:var(--font-display);font-size:1.55rem">Ringkasan Pesanan</h4>
            <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;max-height:220px;overflow-y:auto">
              ${store.cart.map((it) => `
                <div style="font-size:0.84rem;padding-bottom:8px;border-bottom:1px dashed var(--border-soft)">
                  <div style="display:flex;justify-content:space-between;gap:8px">
                    <strong>${it.qty}× ${it.name}</strong>
                    <span>${formatRp(it.unitPrice * it.qty)}</span>
                  </div>
                  <div style="font-size:0.75rem;color:var(--jotun-coffee)">${it.variantLabel}</div>
                  ${it.note ? `<div style="font-size:0.74rem;font-style:italic">Catatan: ${it.note}</div>` : ''}
                </div>
              `).join('')}
            </div>

            <!-- Voucher -->
            <div class="form-block">
              <label for="chkVoucher">Kode Voucher (COFFERI10 / NGOPIHEMAT / GRATISONGKIR / BDAY-...)</label>
              <div style="display:flex;gap:8px">
                <input type="text" id="chkVoucher" class="field-input" value="${escapeAttr(state.voucherInput)}" placeholder="Ketik kode voucher">
                <button type="button" class="btn btn--dark btn--sm" id="applyVoucherBtn">Pakai</button>
              </div>
              ${state.voucherMsg ? `<small style="display:block;margin-top:6px;font-weight:700;color:${state.appliedVoucher ? 'var(--jotun-green)' : '#B9382C'}">${state.voucherMsg}</small>` : ''}
            </div>

            <!-- Tahap 3: Kartu Hadiah, Referral & Stempel/Poin -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
              <div class="form-block" style="margin:0">
                <label for="chkGiftCard">Kartu Hadiah (GIFT-...)</label>
                <input type="text" id="chkGiftCard" class="field-input" value="${escapeAttr(state.giftCardInput)}" placeholder="GIFT-XXXXXX">
              </div>
              <div class="form-block" style="margin:0">
                <label for="chkReferral">Kode Referral Teman</label>
                <input type="text" id="chkReferral" class="field-input" value="${escapeAttr(state.referralInput)}" placeholder="CFR-XXXXXX">
              </div>
            </div>

            ${(profile.stamps_count >= 9 && hasDrinks) || profile.points_balance >= 50 ? `
              <div style="padding:10px;border-radius:12px;border:1.5px solid var(--brown);background:var(--paper);margin-bottom:10px;font-size:0.8rem">
                ${profile.stamps_count >= 9 && hasDrinks ? `
                  <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-bottom:6px">
                    <input type="checkbox" id="chkRedeemStamp" ${state.redeemStamp ? 'checked' : ''}>
                    <strong>Pakai 9 Stempel (Gratis 1 Minuman s.d. Rp 26.000)</strong>
                  </label>
                ` : ''}
                ${profile.points_balance >= 50 ? `
                  <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
                    <input type="checkbox" id="chkRedeemPts" ${state.redeemPoints > 0 ? 'checked' : ''}>
                    <strong>Tukar ${Math.floor(profile.points_balance / 50) * 50} Poin (−${formatRp(Math.floor(profile.points_balance / 50) * 5000)})</strong>
                  </label>
                ` : ''}
              </div>
            ` : ''}

            ${getHappyHourStatus().isActive && hasDrinks ? `
              <div class="alert-box alert-box--green" style="margin-bottom:8px;padding:8px 10px;font-size:0.78rem">
                ⚡ <strong>Happy Hour WIB Aktif!</strong> Diskon ${getHappyHourStatus().discountPct}% minuman otomatis diterapkan oleh server saat kirim pesanan.
              </div>
            ` : ''}

            <div class="summary-row"><span>Subtotal</span><strong>${formatRp(subtotal)}</strong></div>
            <div class="summary-row"><span>Ongkir (${ship.label})</span><strong>${ship.blocked ? 'Luar Jangkauan' : formatRp(ship.fee)}</strong></div>
            ${discount > 0 ? `<div class="summary-row" style="color:var(--jotun-green)"><span>Diskon Voucher (${state.appliedVoucher.code})</span><strong>−${formatRp(discount)}</strong></div>` : ''}
            <div class="summary-row summary-row--total"><span>Estimasi Total Bayar</span><span>${formatRp(grandTotal)}</span></div>

            <p style="margin:10px 0 0;font-size:0.75rem;color:var(--jotun-coffee)">
              Data nama, WhatsApp, dan alamat hanya dipakai untuk memproses pesananmu sesuai UU PDP. Tim CoffeRi memverifikasi ulang rincian &amp; mutasi di WhatsApp.
            </p>
          </div>
        </div>
      </div>
    `;

    const submitLabel = state.payment === 'midtrans'
      ? `Bayar Otomatis via Midtrans · ${formatRp(grandTotal)}`
      : `${storeStatus.isOpen ? 'Kirim Pesanan & Simpan ke Server' : 'Jadwalkan Pesanan'} · ${formatRp(grandTotal)}`;

    const footHtml = `
      <button type="button" class="btn btn--outline btn--sm" id="chkBackCartBtn">← Ubah Keranjang</button>
      <button type="button" class="btn btn--primary" id="submitWaOrderBtn" ${ship.blocked || storeStatus.isTempClosed ? 'disabled' : ''}>
        ${storeStatus.isTempClosed ? 'Kedai Tutup Sementara' : submitLabel}
      </button>
    `;

    modalCtrl.open({
      title: 'Checkout Cepat Tanpa Daftar Akun',
      size: 'lg',
      bodyHtml,
      footHtml,
      onReady: (bodyEl, footEl) => {
        const syncInputs = () => {
          state.name = bodyEl.querySelector('#chkName')?.value || '';
          state.wa = bodyEl.querySelector('#chkWa')?.value || '';
          const addr = bodyEl.querySelector('#chkAddress');
          if (addr) state.address = addr.value;
          const tbl = bodyEl.querySelector('#chkTable');
          if (tbl) state.tableNo = tbl.value;
          const vInp = bodyEl.querySelector('#chkVoucher');
          if (vInp) state.voucherInput = vInp.value;
          const gcInp = bodyEl.querySelector('#chkGiftCard');
          if (gcInp) state.giftCardInput = gcInp.value;
          const rfInp = bodyEl.querySelector('#chkReferral');
          if (rfInp) state.referralInput = rfInp.value;
          const stCb = bodyEl.querySelector('#chkRedeemStamp');
          if (stCb) state.redeemStamp = stCb.checked;
          const ptCb = bodyEl.querySelector('#chkRedeemPts');
          if (ptCb) state.redeemPoints = ptCb.checked ? Math.floor((profile.points_balance || 0) / 50) * 50 : 0;
        };

        bodyEl.querySelectorAll('[data-mode]').forEach((b) => {
          b.addEventListener('click', () => { syncInputs(); state.mode = b.dataset.mode; renderCheckout(); });
        });
        bodyEl.querySelector('#chkSchedule')?.addEventListener('change', (e) => { state.schedule = e.target.value; });
        bodyEl.querySelector('#chkZone')?.addEventListener('change', (e) => { syncInputs(); state.zoneId = e.target.value; renderCheckout(); });
        bodyEl.querySelector('#chkCourier')?.addEventListener('change', (e) => { syncInputs(); state.courierId = e.target.value; renderCheckout(); });
        bodyEl.querySelectorAll('[data-pay]').forEach((b) => {
          b.addEventListener('click', () => { syncInputs(); state.payment = b.dataset.pay; renderCheckout(); });
        });
        bodyEl.querySelectorAll('[data-ew]').forEach((b) => {
          b.addEventListener('click', () => { syncInputs(); state.ewallet = b.dataset.ew; renderCheckout(); });
        });

        bodyEl.querySelector('#applyVoucherBtn')?.addEventListener('click', () => {
          syncInputs();
          const code = state.voucherInput.trim().toUpperCase();
          const found = COFFERI_CONFIG.vouchers.find((v) => v.code === code);
          if (!found) {
            state.appliedVoucher = null;
            state.voucherMsg = 'Kode voucher tidak ditemukan. Coba COFFERI10, NGOPIHEMAT, atau GRATISONGKIR.';
          } else if (subtotal < found.minSpend) {
            state.appliedVoucher = null;
            state.voucherMsg = `Minimal belanja ${formatRp(found.minSpend)} untuk memakai ${found.code}.`;
          } else {
            state.appliedVoucher = found;
            state.voucherMsg = `Voucher ${found.code} aktif! (${found.label})`;
          }
          renderCheckout();
        });

        footEl.querySelector('#chkBackCartBtn')?.addEventListener('click', () => {
          modalCtrl.close();
          openCartDrawer();
        });

        footEl.querySelector('#submitWaOrderBtn')?.addEventListener('click', async () => {
          syncInputs();
          if (!state.name.trim()) { showToast('Mohon isi nama pemesan.'); bodyEl.querySelector('#chkName')?.focus(); return; }
          if (!state.wa.trim() || state.wa.replace(/\D/g, '').length < 9) { showToast('Mohon isi nomor WhatsApp aktif.'); bodyEl.querySelector('#chkWa')?.focus(); return; }
          if (state.mode === 'antar' && !state.address.trim()) { showToast('Mohon isi alamat lengkap pengiriman.'); bodyEl.querySelector('#chkAddress')?.focus(); return; }
          if (state.mode === 'meja' && !state.tableNo.trim()) { showToast('Mohon isi nomor meja.'); bodyEl.querySelector('#chkTable')?.focus(); return; }
          if (ship.blocked || storeStatus.isTempClosed) return;

          const submitBtn = footEl.querySelector('#submitWaOrderBtn');
          const origBtnText = submitBtn?.textContent || '';
          if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Memverifikasi harga di server...'; }

          const waDigits = state.wa.replace(/\D/g, '');
          const waLast4 = waDigits.slice(-4);
          const payload = {
            customer_name: state.name.trim(),
            customer_wa: state.wa.trim(),
            customer_address: state.address.trim(),
            fulfillment_mode: state.mode,
            table_number: state.tableNo.trim(),
            schedule_label: state.schedule,
            zone_or_courier_id: hasDrinks ? state.zoneId : state.courierId,
            voucher_code: state.appliedVoucher?.code || state.voucherInput.trim().toUpperCase(),
            gift_card_code: state.giftCardInput.trim().toUpperCase(),
            referral_code: state.referralInput.trim().toUpperCase(),
            group_order_code: getActiveGroupCode(),
            redeem_stamp: state.redeemStamp,
            redeem_points: state.redeemPoints,
            payment_method: state.payment,
            payment_channel: state.payment === 'ewallet' ? state.ewallet : state.payment,
            items: store.cart.map((it) => ({
              product_id: it.productId,
              qty: it.qty,
              variant_label: it.variantLabel,
              options: it.options || {},
              note: it.note || ''
            }))
          };

          let serverRes = null;
          try {
            serverRes = await createServerOrder(payload);
          } catch {
            serverRes = null;
          }

          if (state.payment === 'midtrans') {
            if (!serverRes || !serverRes.ok) {
              if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origBtnText; }
              showToast(serverRes?.error || 'Midtrans belum aktif. Pilih QRIS / Transfer / COD via WhatsApp.');
              return;
            }
            const ord = serverRes.order;
            const mt = serverRes.midtrans;
            store.saveLastOrder({
              orderNumber: ord.order_number,
              waLast4,
              createdAt: new Date().toISOString(),
              total: ord.grand_total,
              items: store.cart.map((x) => ({ ...x }))
            });
            store.clearCart();

            const snapReady = await loadMidtransSnapScript(mt?.client_key || COFFERI_CONFIG.midtransClientKey, Boolean(mt?.is_production));
            if (snapReady && window.snap && mt?.snap_token) {
              modalCtrl.close();
              window.snap.pay(mt.snap_token, {
                onSuccess: () => { showToast('Pembayaran Midtrans berhasil! Pesananmu langsung diproses.'); openOrderTrackerModal(ord.order_number, waLast4); },
                onPending: () => { showToast('Menunggu penyelesaian pembayaran Midtrans.'); openOrderTrackerModal(ord.order_number, waLast4); },
                onError: () => { showToast('Pembayaran gagal. Kamu bisa coba lagi dari menu Lacak Pesanan.'); openOrderTrackerModal(ord.order_number, waLast4); },
                onClose: () => { openOrderTrackerModal(ord.order_number, waLast4); }
              });
              return;
            }
            if (mt?.redirect_url) {
              window.open(mt.redirect_url, '_blank', 'noopener,noreferrer');
            }
            openOrderTrackerModal(ord.order_number, waLast4);
            return;
          }

          // Non-Midtrans (QRIS / Bank / E-Wallet / COD): server-recorded + WhatsApp confirmation
          if (serverRes && serverRes.ok === false && serverRes.status === 400) {
            if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origBtnText; }
            showToast(serverRes.error || 'Pesanan ditolak oleh validasi server.');
            return;
          }

          const isSyncedServer = Boolean(serverRes && serverRes.ok && serverRes.order);
          const finalOrder = isSyncedServer ? serverRes.order : null;
          const orderNumber = finalOrder ? finalOrder.order_number : generateOrderNumber();
          const finalSubtotal = finalOrder ? finalOrder.subtotal : subtotal;
          const finalShipFee = finalOrder ? finalOrder.shipping_fee : ship.fee;
          const finalShipLabel = finalOrder ? finalOrder.shipping_label : ship.label;
          const finalDiscount = finalOrder ? finalOrder.discount_amount : discount;
          const finalTotal = finalOrder ? finalOrder.grand_total : grandTotal;

          const modeLabel = state.mode === 'ambil' ? 'Ambil Sendiri' : (state.mode === 'meja' ? `Makan di Tempat (${state.tableNo})` : 'Diantar');
          const payLabel = state.payment === 'qris' ? 'QRIS CoffeRi' : (state.payment === 'bank' ? 'Transfer Bank' : (state.payment === 'ewallet' ? `E-Wallet (${state.ewallet})` : 'Bayar di Tempat (COD/Kasir)'));
          const trackUrl = window.location.origin && window.location.origin !== 'null'
            ? `${window.location.origin}${window.location.pathname}?lacak=${orderNumber}`
            : '';

          const lines = [
            `Halo *CoffeRi*! Saya ingin memesan:`,
            `No. Pesanan: *${orderNumber}*`,
            `--------------------------------`,
            ...store.cart.map((it, i) =>
              `${i + 1}. *${it.name}* (${it.qty}×)\n   Racikan/Varian: ${it.variantLabel}\n   Subtotal: ${formatRp(it.unitPrice * it.qty)}${it.note ? `\n   Catatan: ${it.note}` : ''}`
            ),
            `--------------------------------`,
            `Subtotal: ${formatRp(finalSubtotal)}`,
            `Ongkir (${finalShipLabel}): ${formatRp(finalShipFee)}`,
            ...(finalDiscount > 0 ? [`Diskon (${finalOrder?.voucher_code || state.appliedVoucher?.code || 'Promo'}): -${formatRp(finalDiscount)}`] : []),
            `*TOTAL BAYAR: ${formatRp(finalTotal)}*`,
            `--------------------------------`,
            `Nama: ${state.name.trim()}`,
            `WhatsApp: ${state.wa.trim()}`,
            `Pengambilan: ${modeLabel}`,
            `Jadwal: ${state.schedule}`,
            ...(state.mode === 'antar' ? [`Alamat: ${state.address.trim()}`] : []),
            `Pembayaran: ${payLabel}`,
            ...(isSyncedServer && trackUrl ? [`Lacak Live: ${trackUrl}`] : []),
            `Mohon konfirmasi pesanan ini ya. Terima kasih!`
          ];

          const waText = lines.join('\n');
          const waHref = `https://wa.me/${COFFERI_CONFIG.whatsappNumber}?text=${encodeURIComponent(waText)}`;

          store.saveLastOrder({
            orderNumber,
            waLast4,
            createdAt: new Date().toISOString(),
            total: finalTotal,
            items: store.cart.map((x) => ({ ...x }))
          });
          if (finalOrder?.gift_card_code) setActiveGiftCardCode('');
          if (getActiveGroupCode()) setActiveGroupCode('');

          window.open(waHref, '_blank', 'noopener,noreferrer');

          modalCtrl.open({
            title: `Pesanan Tercatat · ${orderNumber}`,
            size: 'sm',
            bodyHtml: `
              <div class="alert-box alert-box--green">
                <strong>Nomor Pesanan: ${orderNumber}</strong><br>
                ${isSyncedServer
                  ? 'Pesananmu sudah tercatat langsung di sistem kasir <strong>CoffeRi (Supabase)</strong> dengan harga terverifikasi server! Pantau statusnya secara langsung atau lanjutkan kirim bukti bayar lewat WhatsApp.'
                  : 'Mode offline aktif: rincian pesanan sudah siap dikirim lewat WhatsApp CoffeRi.'}
              </div>
              <pre style="white-space:pre-wrap;background:var(--sand-soft);padding:14px;border-radius:12px;border:2px solid var(--line);font-family:var(--body);font-size:0.84rem;max-height:240px;overflow-y:auto">${waText.replace(/</g, '&lt;')}</pre>
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px">
                ${isSyncedServer ? `<button type="button" class="btn btn--olive" style="flex:1" id="openLiveTrackAfterOrderBtn">Lacak Status Live</button>` : ''}
                <a href="${waHref}" target="_blank" rel="noopener noreferrer" class="btn btn--primary" style="flex:1">Buka WhatsApp</a>
                <button type="button" class="btn btn--outline btn--sm" id="copyReceiptBtn">Salin Struk</button>
              </div>
            `,
            footHtml: `<button type="button" class="btn btn--dark btn--sm" id="finishClearCartBtn">Selesai &amp; Kosongkan Keranjang</button>`,
            onReady: (bEl, fEl) => {
              bEl.querySelector('#openLiveTrackAfterOrderBtn')?.addEventListener('click', () => {
                store.clearCart();
                openOrderTrackerModal(orderNumber, waLast4);
              });
              bEl.querySelector('#copyReceiptBtn')?.addEventListener('click', () => {
                navigator.clipboard?.writeText(waText).catch(() => {});
                showToast('Struk pesanan disalin!');
              });
              fEl.querySelector('#finishClearCartBtn')?.addEventListener('click', () => {
                store.clearCart();
                modalCtrl.close();
                showToast('Terima kasih telah memesan di CoffeRi!');
              });
            }
          });
        });
      }
    });
  }

  renderCheckout();
}

/* ==================== SERVICE FORMS (B2B, RESELLER, RESERVASI, KOMPLAIN) & LEGAL ==================== */

export function openServiceModal(type) {
  if (!modalCtrl) return;

  if (type === 'privacy') {
    modalCtrl.open({
      title: 'Kebijakan Privasi CoffeRi (UU PDP)',
      size: 'md',
      bodyHtml: `
        <p><strong>CoffeRi</strong> berkomitmen melindungi data pribadi pelanggan sesuai <strong>Undang-Undang No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)</strong>.</p>
        <h4>1. Data yang Dikumpulkan (Seperlunya)</h4>
        <p>Pada Tahap 1 tanpa server, data keranjang, favorit, dan riwayat pesanan terakhir hanya disimpan secara lokal di browser perangkat Anda (<code>localStorage</code>). Saat Anda mengirim pesanan, nama, nomor WhatsApp, dan alamat dikirim langsung ke WhatsApp resmi CoffeRi semata-mata untuk memproses pesanan dan pengiriman.</p>
        <h4>2. Pengelolaan &amp; Penghapusan Data</h4>
        <p>Kami tidak menjual atau membagikan data Anda kepada pihak ketiga selain kebutuhan pengiriman kurir yang Anda pilih. Anda berhak meminta penghapusan riwayat percakapan/data pesanan kapan saja melalui WhatsApp resmi CoffeRi.</p>
        <button type="button" class="btn btn--outline btn--sm" id="wipeLocalDataBtn">Hapus Data Lokal di Browser Ini</button>
      `,
      onReady: (bEl) => {
        bEl.querySelector('#wipeLocalDataBtn')?.addEventListener('click', () => {
          localStorage.clear();
          store.cart = [];
          store.favorites = [];
          store.compare = [];
          store.lastOrder = null;
          store.notify('wipe');
          showToast('Seluruh data lokal CoffeRi di browser ini telah dihapus.');
          modalCtrl.close();
        });
      }
    });
    return;
  }

  if (type === 'terms') {
    modalCtrl.open({
      title: 'Syarat Layanan CoffeRi',
      size: 'md',
      bodyHtml: `
        <p>Dengan memesan melalui website <strong>CoffeRi</strong>, Anda menyetujui ketentuan berikut:</p>
        <ul>
          <li>Harga yang tertera dalam Rupiah (IDR). Pada Tahap 1, tim CoffeRi akan mengonfirmasi ulang total pesanan, ongkir aktual, dan stok sebelum pembayaran diverifikasi lewat mutasi rekening.</li>
          <li>Pesanan minuman yang masuk di luar jam operasional (${COFFERI_CONFIG.hours.display}) otomatis dijadwalkan untuk hari buka berikutnya.</li>
          <li>Garansi ganti baru berlaku jika minuman tumpah parah, salah racikan, atau kemasan rusak saat diterima (sertakan foto/video maksimal 2 jam untuk minuman atau 2×24 jam untuk pengiriman ekspedisi).</li>
        </ul>
      `
    });
    return;
  }

  const formSpecs = {
    b2b: {
      title: 'Formulir Pesanan Kantor & Acara',
      intro: 'Cocok untuk rapat kantor, seminar, wisuda, atau coffee bar acara. Kami balas dengan penawaran khusus via WhatsApp.',
      fields: [
        { id: 'fName', label: 'Nama / Instansi', placeholder: 'Contoh: Panitia Seminar UNIB / PT Maju' },
        { id: 'fDate', label: 'Tanggal Acara', type: 'date' },
        { id: 'fQty', label: 'Perkiraan Jumlah (Gelas / Liter / Kg Biji)', placeholder: 'Contoh: 50 gelas Es Kopi Aren + 50 croissant' },
        { id: 'fBudget', label: 'Kisaran Anggaran (Opsional)', placeholder: 'Contoh: Rp 1.500.000' }
      ],
      prefix: 'Halo *CoffeRi*! Saya ingin meminta penawaran *Pesanan Kantor / Acara*:'
    },
    reseller: {
      title: 'Formulir Mitra Reseller & Grosir Biji Kopi',
      intro: 'Dapatkan harga khusus grosir untuk kafe, kedai, atau reseller kopi kemasan Nusantara CoffeRi.',
      fields: [
        { id: 'fName', label: 'Nama Pemilik / Usaha', placeholder: 'Contoh: Kedai Senja Bengkulu' },
        { id: 'fCity', label: 'Kota & Alamat Usaha', placeholder: 'Contoh: Bengkulu / Jakarta Selatan' },
        { id: 'fQty', label: 'Kebutuhan per Bulan (kg)', placeholder: 'Contoh: 10 kg/bulan (Gayo & House Blend)' },
        { id: 'fRoast', label: 'Profil Sangrai / Gilingan yang Dicari', placeholder: 'Contoh: Medium-Dark biji utuh untuk espresso' }
      ],
      prefix: 'Halo *CoffeRi*! Saya tertarik mendaftar *Reseller / Grosir Biji Kopi*:'
    },
    reserve: {
      title: 'Reservasi Meja atau Sewa Tempat',
      intro: `Pesan meja untuk diskusi kelompok, kerja bareng, atau sewa area kedai CoffeRi (${COFFERI_CONFIG.hours.display}).`,
      fields: [
        { id: 'fName', label: 'Nama Pemesan', placeholder: 'Nama lengkap' },
        { id: 'fDate', label: 'Tanggal & Jam', placeholder: 'Contoh: Sabtu, 16.00 WIB' },
        { id: 'fGuests', label: 'Jumlah Orang', placeholder: 'Contoh: 8 orang (butuh colokan & Wi-Fi)' },
        { id: 'fPurpose', label: 'Keperluan', placeholder: 'Contoh: Rapat komunitas / Nugas bareng / Sewa private' }
      ],
      prefix: 'Halo *CoffeRi*! Saya ingin mengajukan *Reservasi Meja / Sewa Tempat*:'
    },
    complaint: {
      title: 'Formulir Komplain & Garansi Ganti Pesanan',
      intro: `Jam balas: ${COFFERI_CONFIG.hours.replyHours}. Jika pesanan salah racikan, tumpah, atau kemasan rusak, laporkan di sini agar segera kami ganti.`,
      fields: [
        { id: 'fOrder', label: 'Nomor Pesanan / Nama Pemesan', placeholder: 'Contoh: CFR-20261228-xxxx' },
        { id: 'fIssue', label: 'Jenis Kendala', placeholder: 'Salah racikan / Minuman tumpah / Kemasan rusak / Salah giling' },
        { id: 'fDetail', label: 'Ceritakan Kronologi Singkat', placeholder: 'Jelaskan kendala (siapkan foto/video di WhatsApp)' }
      ],
      prefix: 'Halo *CoffeRi*, saya ingin menyampaikan *Laporan Komplain / Garansi Pesanan*:'
    }
  };

  const spec = formSpecs[type];
  if (!spec) return;

  modalCtrl.open({
    title: spec.title,
    size: 'sm',
    bodyHtml: `
      <p style="margin:0 0 14px;font-size:0.9rem;color:var(--jotun-coffee)">${spec.intro}</p>
      <form id="serviceWaForm">
        ${spec.fields.map((f) => `
          <div class="form-block">
            <label for="${f.id}">${f.label}</label>
            <input type="${f.type || 'text'}" id="${f.id}" class="field-input" placeholder="${f.placeholder || ''}" required>
          </div>
        `).join('')}
        <button type="submit" class="btn btn--primary" style="width:100%">Kirim Lewat WhatsApp CoffeRi</button>
      </form>
    `,
    onReady: (bEl) => {
      bEl.querySelector('#serviceWaForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const details = spec.fields.map((f) => {
          const val = bEl.querySelector(`#${f.id}`)?.value?.trim() || '-';
          return `• ${f.label}: ${val}`;
        });
        const msg = [spec.prefix, ...details].join('\n');
        const url = `https://wa.me/${COFFERI_CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
        showToast('Formulir siap dikirim melalui WhatsApp CoffeRi!');
        modalCtrl.close();
      });
    }
  });
}

export function initCartEvents() {
  syncCartBadges();
  store.subscribe(() => {
    syncCartBadges();
    const bd = document.getElementById('cartDrawerBackdrop');
    if (bd && !bd.hidden) renderCartDrawer();
  });

  document.getElementById('openCartBtn')?.addEventListener('click', openCartDrawer);
  document.getElementById('dockCartBtn')?.addEventListener('click', openCartDrawer);
  document.getElementById('mobileCartOpenBtn')?.addEventListener('click', openCartDrawer);
  document.getElementById('closeCartBtn')?.addEventListener('click', closeCartDrawer);
  document.getElementById('cartDrawerBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'cartDrawerBackdrop') closeCartDrawer();
  });

  document.getElementById('heroOrderBtn')?.addEventListener('click', () => {
    const { count } = store.getCartTotals();
    if (count > 0) openCartDrawer();
    else document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('nightReorderBtn')?.addEventListener('click', () => {
    if (store.reorderLast()) {
      openCartDrawer();
      showToast('Pesanan terakhirmu siap diulang!');
    } else {
      showToast('Belum ada pesanan sebelumnya — yuk pilih menu pertamamu!');
      document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
    }
  });
}
