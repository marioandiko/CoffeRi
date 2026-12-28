/**
 * ============================================================================
 * COFFERI TAHAP 2 — FITUR PEMBELI LIVE
 * 1. Lacak Pesanan Real-Time (?lacak=CFR-... + 4 digit terakhir WA)
 * 2. Ulasan Pembeli Asli Terverifikasi di Detail Produk (Zero Fake Reviews)
 * 3. Masuk Opsional via Email OTP (Profil WA, Alamat, Riwayat Pesanan)
 * ============================================================================
 */

import { store, formatRp, showToast } from './store.js';
import {
  trackOrderPublic,
  fetchProductReviews,
  submitVerifiedReview,
  getCurrentUserWithProfile,
  sendEmailOtp,
  verifyEmailOtp,
  signOutUser,
  updateMyProfile,
  fetchMyOrders
} from './supabase-client.js';

let modalCtrl = null;
let currentAuthState = null;

export function setTahap2ModalController(ctrl) {
  modalCtrl = ctrl;
}

export function getCachedAuthState() {
  return currentAuthState;
}

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const STATUS_STEPS = [
  { key: 'diterima', label: 'Diterima' },
  { key: 'dibuat', label: 'Dibuat' },
  { key: 'siap_atau_dikirim', label: 'Siap / Dikirim' },
  { key: 'selesai', label: 'Selesai' }
];

const STATUS_BADGE = {
  pending_payment: { text: 'Menunggu Pembayaran', cls: 'pbadge--musiman' },
  diterima: { text: 'Pesanan Diterima', cls: 'pbadge--baru' },
  dibuat: { text: 'Sedang Diracik / Disiapkan', cls: 'pbadge--terlaris' },
  siap_atau_dikirim: { text: 'Siap Diambil / Dalam Pengiriman', cls: 'pbadge--match' },
  selesai: { text: 'Pesanan Selesai', cls: 'pbadge--match' },
  dibatalkan: { text: 'Dibatalkan', cls: 'pbadge--habis' }
};

const PAY_LABEL = {
  paid: 'Lunas Terverifikasi',
  pending: 'Menunggu Pembayaran',
  unpaid: 'Bayar di Tempat / Verifikasi WA',
  failed: 'Pembayaran Gagal',
  expired: 'Kedaluwarsa',
  refunded: 'Dikembalikan'
};

export async function refreshAuthIndicator() {
  try {
    currentAuthState = await getCurrentUserWithProfile();
  } catch {
    currentAuthState = null;
  }
  const btn = document.getElementById('openAuthBtn');
  const mobBtn = document.getElementById('mobileNavAuthBtn');
  const label = currentAuthState?.profile?.full_name
    ? currentAuthState.profile.full_name.split(' ')[0]
    : (currentAuthState?.user?.email ? currentAuthState.user.email.split('@')[0] : 'Masuk');

  if (btn) {
    btn.title = currentAuthState ? `Akun: ${currentAuthState.user.email}` : 'Masuk (Opsional · Email OTP)';
    const span = btn.querySelector('.auth-btn-label');
    if (span) span.textContent = currentAuthState ? label : 'Masuk';
  }
  if (mobBtn) {
    mobBtn.textContent = currentAuthState ? `Akun Saya (${label})` : 'Masuk / Riwayat Pesanan';
  }
  return currentAuthState;
}

/* ==================== 1. LACAK PESANAN REAL-TIME ==================== */
export function openOrderTrackerModal(prefillOrder = '', prefillLast4 = '') {
  if (!modalCtrl) return;

  const savedLast = store.lastOrder;
  let orderNo = prefillOrder || savedLast?.orderNumber || '';
  let waLast4 = prefillLast4 || (savedLast?.waLast4 || '');
  let tracked = null;
  let errMsg = '';
  let loading = false;
  let pollTimer = null;

  function stopPoll() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  async function doLookup(silent = false) {
    if (!orderNo.trim() || waLast4.replace(/\D/g, '').length < 4) {
      if (!silent) {
        errMsg = 'Masukkan Nomor Pesanan (CFR-...) dan 4 digit terakhir nomor WhatsApp.';
        render();
      }
      return;
    }
    if (!silent) { loading = true; errMsg = ''; render(); }
    try {
      const res = await trackOrderPublic(orderNo, waLast4);
      if (!res) {
        tracked = null;
        errMsg = 'Pesanan tidak ditemukan atau 4 digit terakhir WA tidak cocok. Cek kembali nomor pesananmu.';
      } else {
        tracked = res;
        errMsg = '';
        if (!pollTimer && res.status !== 'selesai' && res.status !== 'dibatalkan') {
          pollTimer = setInterval(() => {
            const bd = document.getElementById('modalBackdrop');
            if (!bd || bd.hidden) { stopPoll(); return; }
            doLookup(true);
          }, 12000);
        }
      }
    } catch (e) {
      errMsg = e.message || 'Gagal melacak pesanan.';
    } finally {
      loading = false;
    }
    render();
  }

  function renderOrderResult(ord) {
    const badge = STATUS_BADGE[ord.status] || { text: ord.status, cls: 'pbadge--baru' };
    const stepIdx = STATUS_STEPS.findIndex((s) => s.key === ord.status);
    const createdStr = new Date(ord.created_at).toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    }) + ' WIB';

    return `
      <div class="tracker-card">
        <div class="tracker-head">
          <div>
            <small style="font-weight:800;letter-spacing:0.08em;text-transform:uppercase;opacity:0.7">Nomor Pesanan</small>
            <h4 style="margin:2px 0 0;font-family:var(--display);font-size:1.7rem;letter-spacing:0.03em">${esc(ord.order_number)}</h4>
            <small style="opacity:0.78">Atas nama ${esc(ord.customer_first_name)} · ${createdStr}</small>
          </div>
          <span class="pbadge ${badge.cls}">${badge.text}</span>
        </div>

        ${ord.status !== 'dibatalkan' ? `
          <ol class="tracker-steps" aria-label="Tahapan pesanan">
            ${STATUS_STEPS.map((st, idx) => {
              const done = stepIdx >= idx;
              const current = stepIdx === idx;
              return `
                <li class="tracker-step ${done ? 'is-done' : ''} ${current ? 'is-current' : ''}">
                  <span class="tracker-dot">${done ? '✓' : idx + 1}</span>
                  <strong>${st.label}</strong>
                </li>
              `;
            }).join('')}
          </ol>
        ` : `<div class="alert-box alert-box--danger">Pesanan ini berstatus <strong>Dibatalkan</strong>. Hubungi WhatsApp CoffeRi jika butuh bantuan.</div>`}

        ${ord.status === 'pending_payment' && ord.midtrans_redirect_url ? `
          <div class="alert-box" style="margin-top:10px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <span>Menunggu pembayaran otomatis Midtrans.</span>
            <a href="${esc(ord.midtrans_redirect_url)}" target="_blank" rel="noopener noreferrer" class="btn btn--primary btn--sm">Bayar Sekarang</a>
          </div>
        ` : ''}

        <div class="pd-specs-list" style="margin-top:12px">
          <div class="pd-spec"><small>Pengambilan &amp; Jadwal</small><strong>${esc(ord.shipping_label)} · ${esc(ord.schedule_label)}</strong></div>
          <div class="pd-spec"><small>Status Pembayaran</small><strong>${esc(ord.payment_method.toUpperCase())} · ${esc(PAY_LABEL[ord.payment_status] || ord.payment_status)}</strong></div>
        </div>

        <div style="margin-top:12px;border-top:2px dashed var(--line);padding-top:10px">
          <strong style="font-size:0.8rem;letter-spacing:0.06em;text-transform:uppercase">Rincian Menu</strong>
          ${(ord.items || []).map((it) => `
            <div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px dashed var(--line);font-size:0.85rem">
              <div>
                <strong>${it.qty}× ${esc(it.product_name)}</strong>
                <div style="font-size:0.75rem;opacity:0.78">${esc(it.variant_label)}</div>
              </div>
              <strong style="white-space:nowrap">${formatRp(it.line_total)}</strong>
            </div>
          `).join('')}
          <div class="summary-row summary-row--total" style="margin-top:8px">
            <span>Total</span>
            <span>${formatRp(ord.grand_total)}</span>
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
          <button type="button" class="btn btn--outline btn--sm" id="trackerRefreshBtn">↻ Muat Ulang Status</button>
          ${ord.status === 'selesai' && ord.items?.length ? `
            <button type="button" class="btn btn--olive btn--sm" id="trackerReviewBtn">★ Tulis Ulasan Pembeli Asli</button>
          ` : ''}
        </div>
      </div>
    `;
  }

  function render() {
    const bodyHtml = `
      <p style="margin:0 0 12px;font-size:0.88rem">
        Pantau status pesanan CoffeRi secara langsung tanpa wajib login. Demi perlindungan data (<strong>UU PDP</strong>), masukkan nomor pesanan dan <strong>4 digit terakhir nomor WhatsApp</strong> yang dipakai saat memesan.
      </p>
      <form id="trackerForm" class="tracker-form">
        <div class="form-block" style="margin:0">
          <label for="trkOrderNo">Nomor Pesanan</label>
          <input type="text" id="trkOrderNo" class="field-input" value="${esc(orderNo)}" placeholder="Contoh: CFR-20261228-4821" required>
        </div>
        <div class="form-block" style="margin:0">
          <label for="trkWaLast4">4 Digit Terakhir WA</label>
          <input type="tel" id="trkWaLast4" class="field-input" maxlength="4" value="${esc(waLast4)}" placeholder="Contoh: 4003" required>
        </div>
        <button type="submit" class="btn btn--primary btn--sm" ${loading ? 'disabled' : ''}>
          ${loading ? 'Mencari...' : 'Lacak Pesanan'}
        </button>
      </form>
      ${errMsg ? `<div class="alert-box alert-box--danger" style="margin-top:12px">${esc(errMsg)}</div>` : ''}
      ${tracked ? renderOrderResult(tracked) : ''}
    `;

    modalCtrl.open({
      title: 'Lacak Status Pesanan Live',
      size: 'md',
      bodyHtml,
      footHtml: `<button type="button" class="btn btn--outline btn--sm" id="trackerCloseBtn">Tutup</button>`,
      onReady: (bEl, fEl) => {
        bEl.querySelector('#trackerForm')?.addEventListener('submit', (e) => {
          e.preventDefault();
          orderNo = bEl.querySelector('#trkOrderNo')?.value.trim() || '';
          waLast4 = bEl.querySelector('#trkWaLast4')?.value.trim() || '';
          stopPoll();
          doLookup(false);
        });
        bEl.querySelector('#trackerRefreshBtn')?.addEventListener('click', () => doLookup(false));
        bEl.querySelector('#trackerReviewBtn')?.addEventListener('click', () => {
          stopPoll();
          openQuickReviewModal(tracked, waLast4);
        });
        fEl.querySelector('#trackerCloseBtn')?.addEventListener('click', () => {
          stopPoll();
          modalCtrl.close();
        });
      }
    });
  }

  render();
  if (orderNo && waLast4.replace(/\D/g, '').length >= 4) {
    doLookup(false);
  }
}

function openQuickReviewModal(trackedOrder, waLast4) {
  if (!modalCtrl || !trackedOrder?.items?.length) return;
  const items = trackedOrder.items;
  let selectedProd = items[0].product_id;
  let rating = 5;

  const bodyHtml = `
    <div class="alert-box alert-box--green">
      Pesanan <strong>${esc(trackedOrder.order_number)}</strong> sudah <strong>Selesai</strong>. Ulasanmu akan ditandai sebagai <strong>Pembeli Terverifikasi</strong>.
    </div>
    <form id="quickReviewForm">
      <div class="form-block">
        <label for="qrProd">Pilih Menu yang Diulas</label>
        <select id="qrProd" class="field-select">
          ${items.map((it) => `<option value="${esc(it.product_id)}">${esc(it.product_name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-block">
        <label>Rating</label>
        <div class="opt-pills" id="qrStars">
          ${[5, 4, 3, 2, 1].map((n) => `<button type="button" class="opt-pill ${n === 5 ? 'is-selected' : ''}" data-star="${n}">${'★'.repeat(n)} (${n})</button>`).join('')}
        </div>
      </div>
      <div class="form-block">
        <label for="qrComment">Ceritakan Rasanya *</label>
        <textarea id="qrComment" required minlength="5" placeholder="Bagaimana aroma, body, atau rasa racikan CoffeRi ini menurutmu?"></textarea>
      </div>
      <button type="submit" class="btn btn--primary" style="width:100%" id="qrSubmitBtn">Kirim Ulasan Terverifikasi</button>
    </form>
  `;

  modalCtrl.open({
    title: 'Tulis Ulasan Pembeli Asli',
    size: 'sm',
    bodyHtml,
    onReady: (bEl) => {
      bEl.querySelector('#qrProd')?.addEventListener('change', (e) => { selectedProd = e.target.value; });
      bEl.querySelectorAll('[data-star]').forEach((btn) => {
        btn.addEventListener('click', () => {
          rating = Number(btn.dataset.star);
          bEl.querySelectorAll('[data-star]').forEach((x) => x.classList.toggle('is-selected', Number(x.dataset.star) === rating));
        });
      });
      bEl.querySelector('#quickReviewForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = bEl.querySelector('#qrSubmitBtn');
        const comment = bEl.querySelector('#qrComment')?.value || '';
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Mengirim...'; }
        try {
          await submitVerifiedReview({
            orderNumber: trackedOrder.order_number,
            waLast4,
            productId: selectedProd,
            rating,
            comment
          });
          showToast('Terima kasih! Ulasan pembeli aslimu sudah tayang.');
          modalCtrl.close();
        } catch (err) {
          showToast(err.message || 'Gagal mengirim ulasan.');
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Kirim Ulasan Terverifikasi'; }
        }
      });
    }
  });
}

/* ==================== 2. ULASAN PEMBELI ASLI DI DETAIL PRODUK ==================== */
export async function mountProductReviewsInModal(bodyEl, product) {
  const slot = bodyEl?.querySelector('#pdReviewsSlot');
  if (!slot || !product) return;

  slot.innerHTML = `<div style="font-size:0.82rem;opacity:0.72">Memuat ulasan pembeli asli...</div>`;
  const reviews = await fetchProductReviews(product.id);

  const avg = reviews.length
    ? (reviews.reduce((a, r) => a + Number(r.rating), 0) / reviews.length).toFixed(1)
    : null;

  const savedLast = store.lastOrder;
  let formOpen = false;
  let pickedStar = 5;

  function paint() {
    slot.innerHTML = `
      <div class="reviews-box">
        <div class="reviews-box__head">
          <div>
            <span class="opt-group__label" style="margin:0">Ulasan Pembeli Asli (Terverifikasi)</span>
            <div style="font-size:0.82rem;margin-top:2px;opacity:0.82">
              ${reviews.length ? `<strong>★ ${avg} / 5.0</strong> dari ${reviews.length} pembeli asli` : 'Belum ada ulasan pembeli asli untuk menu ini.'}
            </div>
          </div>
          <button type="button" class="btn btn--outline btn--sm" id="toggleReviewFormBtn">
            ${formOpen ? 'Tutup Form' : '+ Tulis Ulasan'}
          </button>
        </div>

        ${formOpen ? `
          <form id="pdReviewForm" class="review-form-box">
            <small style="display:block;margin-bottom:8px;opacity:0.82">
              Hanya pembeli dengan pesanan berstatus <strong>Selesai</strong> untuk menu ini yang dapat memberi ulasan.
            </small>
            <div style="display:grid;grid-template-columns:1fr 120px;gap:8px;margin-bottom:8px">
              <input type="text" id="rvOrderNo" class="field-input" value="${esc(savedLast?.orderNumber || '')}" placeholder="No. Pesanan (CFR-...)" required>
              <input type="tel" id="rvWa4" class="field-input" maxlength="4" value="${esc(savedLast?.waLast4 || '')}" placeholder="4 digit WA" required>
            </div>
            <div class="opt-pills" style="margin-bottom:8px">
              ${[5, 4, 3, 2, 1].map((s) => `<button type="button" class="opt-pill ${pickedStar === s ? 'is-selected' : ''}" data-rv-star="${s}">${'★'.repeat(s)}</button>`).join('')}
            </div>
            <textarea id="rvText" class="field-input" style="min-height:68px;padding:10px" minlength="5" placeholder="Tulis pengalaman aslimu tentang ${esc(product.name)}..." required></textarea>
            <button type="submit" class="btn btn--olive btn--sm" id="rvSubmitBtn" style="margin-top:8px">Verifikasi &amp; Kirim Ulasan</button>
          </form>
        ` : ''}

        ${reviews.length ? `
          <div class="reviews-list">
            ${reviews.map((r) => `
              <article class="review-item">
                <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
                  <strong>${esc(r.reviewer_name)} <span class="verified-chip">✓ Pembeli Asli</span></strong>
                  <span style="letter-spacing:1px;font-weight:800">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
                </div>
                <p style="margin:5px 0 0;font-size:0.84rem">${esc(r.comment)}</p>
                ${r.admin_reply ? `<div class="review-reply"><strong>Balasan CoffeRi:</strong> ${esc(r.admin_reply)}</div>` : ''}
              </article>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;

    slot.querySelector('#toggleReviewFormBtn')?.addEventListener('click', () => {
      formOpen = !formOpen;
      paint();
    });
    slot.querySelectorAll('[data-rv-star]').forEach((b) => {
      b.addEventListener('click', () => {
        pickedStar = Number(b.dataset.rvStar);
        paint();
      });
    });
    slot.querySelector('#pdReviewForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = slot.querySelector('#rvSubmitBtn');
      const orderNo = slot.querySelector('#rvOrderNo')?.value || '';
      const wa4 = slot.querySelector('#rvWa4')?.value || '';
      const text = slot.querySelector('#rvText')?.value || '';
      if (btn) { btn.disabled = true; btn.textContent = 'Memverifikasi...'; }
      try {
        const created = await submitVerifiedReview({
          orderNumber: orderNo,
          waLast4: wa4,
          productId: product.id,
          rating: pickedStar,
          comment: text
        });
        reviews.unshift({ ...created, is_verified_buyer: true, admin_reply: null });
        formOpen = false;
        showToast('Ulasan terverifikasi berhasil ditambahkan!');
        paint();
      } catch (err) {
        showToast(err.message || 'Ulasan belum bisa diverifikasi.');
        if (btn) { btn.disabled = false; btn.textContent = 'Verifikasi & Kirim Ulasan'; }
      }
    });
  }

  paint();
}

/* ==================== 3. LOGIN OPSIONAL (EMAIL OTP + RIWAYAT PESANAN) ==================== */
export function openBuyerAuthModal() {
  if (!modalCtrl) return;
  const auth = currentAuthState;
  if (!auth?.user) {
    // Open immediately (0ms), while refreshing session in background in case user already signed in
    renderGuestAuthForm();
    refreshAuthIndicator().then((fresh) => {
      if (fresh?.user) renderSignedInAuthModal(fresh);
    });
    return;
  }
  renderSignedInAuthModal(auth);
}

async function renderSignedInAuthModal(auth) {
  if (!modalCtrl || !auth?.user) return;
  const orders = await fetchMyOrders();
  const p = auth.profile || {};
  const isStaff = p.role === 'owner' || p.role === 'cashier';

  const bodyHtml = `
    <div class="alert-box alert-box--green" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
      <div>
        <strong>${esc(p.full_name || auth.user.email)}</strong>
        <div style="font-size:0.8rem">${esc(auth.user.email)} · Peran: <strong>${esc(p.role || 'customer')}</strong></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${isStaff ? `<a href="./admin.html" class="btn btn--olive btn--sm">Buka Panel Admin</a>` : ''}
        <button type="button" class="btn btn--outline btn--sm" id="authLogoutBtn">Keluar</button>
      </div>
    </div>

    <form id="profileUpdateForm" style="margin-top:14px">
      <strong style="font-family:var(--display);font-size:1.25rem;text-transform:uppercase">Data Pengiriman Cepat (UU PDP)</strong>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px">
        <div class="form-block" style="margin:0">
          <label for="pfName">Nama Lengkap</label>
          <input type="text" id="pfName" class="field-input" value="${esc(p.full_name || '')}">
        </div>
        <div class="form-block" style="margin:0">
          <label for="pfWa">Nomor WhatsApp</label>
          <input type="tel" id="pfWa" class="field-input" value="${esc(p.phone_wa || '')}" placeholder="0822...">
        </div>
      </div>
      <div class="form-block" style="margin-top:8px">
        <label for="pfAddr">Alamat Default</label>
        <textarea id="pfAddr" style="min-height:58px">${esc(p.default_address || '')}</textarea>
      </div>
      <button type="submit" class="btn btn--primary btn--sm" id="pfSaveBtn">Simpan Profil</button>
    </form>

    <div style="margin-top:18px;border-top:2px dashed var(--line);padding-top:14px">
      <strong style="font-family:var(--display);font-size:1.25rem;text-transform:uppercase">Riwayat Pesanan Saya (${orders.length})</strong>
      ${orders.length ? `
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px;max-height:240px;overflow-y:auto">
          ${orders.map((o) => `
            <div style="padding:10px 12px;border-radius:14px;border:2px solid var(--line);background:var(--sand-soft);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <div>
                <strong>${esc(o.order_number)}</strong> · <span>${formatRp(o.grand_total)}</span>
                <div style="font-size:0.76rem;opacity:0.8">Status: <strong>${esc(STATUS_BADGE[o.status]?.text || o.status)}</strong> · ${new Date(o.created_at).toLocaleDateString('id-ID')}</div>
              </div>
              <button type="button" class="btn btn--outline btn--sm" data-my-track="${esc(o.order_number)}" data-my-wa="${esc(String(o.customer_wa || '').replace(/\D/g, '').slice(-4))}">Lacak</button>
            </div>
          `).join('')}
        </div>
      ` : `<p style="font-size:0.84rem;opacity:0.78;margin-top:6px">Belum ada pesanan yang terhubung ke akun ini.</p>`}
    </div>
  `;

  modalCtrl.open({
    title: 'Akun CoffeRi Saya',
    size: 'md',
    bodyHtml,
    onReady: (bEl) => {
      bEl.querySelector('#authLogoutBtn')?.addEventListener('click', async () => {
        await signOutUser();
        await refreshAuthIndicator();
        showToast('Kamu telah keluar dari akun.');
        modalCtrl.close();
      });
      bEl.querySelector('#profileUpdateForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = bEl.querySelector('#pfSaveBtn');
        if (btn) btn.disabled = true;
        try {
          await updateMyProfile({
            full_name: bEl.querySelector('#pfName')?.value.trim() || '',
            phone_wa: bEl.querySelector('#pfWa')?.value.trim() || '',
            default_address: bEl.querySelector('#pfAddr')?.value.trim() || ''
          });
          await refreshAuthIndicator();
          showToast('Profil tersimpan! Checkout otomatis lebih cepat.');
        } catch (err) {
          showToast(err.message || 'Gagal menyimpan profil.');
        } finally {
          if (btn) btn.disabled = false;
        }
      });
      bEl.querySelectorAll('[data-my-track]').forEach((btn) => {
        btn.addEventListener('click', () => {
          openOrderTrackerModal(btn.dataset.myTrack, btn.dataset.myWa);
        });
      });
    }
  });
}

function renderGuestAuthForm() {
  let step = 'email';
  let emailVal = '';
  let infoMsg = '';

  function renderAuthForm() {
    const bodyHtml = `
      <p style="margin:0 0 12px;font-size:0.88rem">
        <strong>Belanja tetap bisa tanpa daftar akun.</strong> Masuk opsional via <strong>Kode OTP Email (gratis)</strong> bila ingin menyimpan alamat, riwayat pesanan, dan melacak transaksi lintas perangkat.
      </p>
      ${infoMsg ? `<div class="alert-box alert-box--green">${esc(infoMsg)}</div>` : ''}
      ${step === 'email' ? `
        <form id="otpEmailForm">
          <div class="form-block">
            <label for="authEmailInput">Alamat Email Aktif *</label>
            <input type="email" id="authEmailInput" class="field-input" value="${esc(emailVal)}" placeholder="nama@email.com" required>
          </div>
          <button type="submit" class="btn btn--primary" style="width:100%" id="sendOtpBtn">Kirim Kode OTP ke Email</button>
        </form>
      ` : `
        <form id="otpVerifyForm">
          <div class="form-block">
            <label for="authOtpInput">Kode OTP 6 Digit dari Email (${esc(emailVal)})</label>
            <input type="text" id="authOtpInput" class="field-input" inputmode="numeric" maxlength="8" placeholder="Masukkan 6 digit kode OTP" required>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="submit" class="btn btn--primary" style="flex:1" id="verifyOtpBtn">Verifikasi &amp; Masuk</button>
            <button type="button" class="btn btn--outline btn--sm" id="backEmailBtn">Ganti Email</button>
          </div>
        </form>
      `}
      <p style="margin:14px 0 0;font-size:0.76rem;opacity:0.78">
        <em>Catatan jujur:</em> Login OTP WhatsApp (via API Fonnte/Wablas) belum diaktifkan di tahap ini; verifikasi nomor WA tetap bekerja otomatis pada Lacak Pesanan &amp; Ulasan Pembeli Asli.
      </p>
    `;

    modalCtrl.open({
      title: 'Masuk Pelanggan (Opsional)',
      size: 'sm',
      bodyHtml,
      onReady: (bEl) => {
        bEl.querySelector('#otpEmailForm')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          emailVal = bEl.querySelector('#authEmailInput')?.value.trim() || '';
          const btn = bEl.querySelector('#sendOtpBtn');
          if (btn) { btn.disabled = true; btn.textContent = 'Mengirim kode...'; }
          try {
            await sendEmailOtp(emailVal);
            step = 'verify';
            infoMsg = `Kode OTP (atau tautan masuk) sudah dikirim ke ${emailVal}. Cek kotak masuk atau folder spam.`;
            renderAuthForm();
          } catch (err) {
            showToast(err.message || 'Gagal mengirim OTP.');
            if (btn) { btn.disabled = false; btn.textContent = 'Kirim Kode OTP ke Email'; }
          }
        });

        bEl.querySelector('#backEmailBtn')?.addEventListener('click', () => {
          step = 'email'; infoMsg = ''; renderAuthForm();
        });

        bEl.querySelector('#otpVerifyForm')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          const code = bEl.querySelector('#authOtpInput')?.value.trim() || '';
          const btn = bEl.querySelector('#verifyOtpBtn');
          if (btn) { btn.disabled = true; btn.textContent = 'Memverifikasi...'; }
          try {
            await verifyEmailOtp(emailVal, code);
            const fresh = await refreshAuthIndicator();
            showToast('Berhasil masuk ke akun CoffeRi!');
            if (fresh?.user) renderSignedInAuthModal(fresh);
          } catch (err) {
            showToast(err.message || 'Kode OTP salah atau kedaluwarsa.');
            if (btn) { btn.disabled = false; btn.textContent = 'Verifikasi & Masuk'; }
          }
        });
      }
    });
  }

  renderAuthForm();
}
