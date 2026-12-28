/**
 * ============================================================================
 * COFFERI PANEL ADMIN — PEMILIK (OWNER) & KASIR (CASHIER)
 * - Auth Email OTP Supabase + Klaim Pemilik Pertama (sekali pakai)
 * - Pesanan Live (Supabase Realtime + Web Audio Chime) + Cetak Struk Termal
 * - Tandai Habis 1-Klik & Stok (Kasir & Owner)
 * - Owner-Only: CRUD Produk + Upload Foto Storage, Voucher & Banner,
 *   Jam Buka / Hari Libur / Tutup Sementara / Midtrans Client Key,
 *   Laporan Penjualan + Produk Terlaris + Jam Ramai WIB + Ekspor Excel (.xlsx),
 *   Balas Ulasan Pembeli Asli & Manajemen Staf Kasir.
 * ============================================================================
 */

import {
  getSupabase,
  getCurrentUserWithProfile,
  sendEmailOtp,
  verifyEmailOtp,
  signOutUser
} from './supabase-client.js';
import { formatRp, showToast } from './store.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const state = {
  user: null,
  profile: null,
  role: null,
  activeTab: 'orders',
  soundOn: true,
  orderFilter: 'semua',
  reportDays: 30,
  orders: [],
  products: [],
  vouchers: [],
  settings: null,
  analytics: null,
  reviews: [],
  staffList: [],
  giftCards: [],
  subscriptions: [],
  recentOrderIds: new Set()
};

/* ==================== WEB AUDIO NOTIFICATION CHIME ==================== */
function playOrderChime() {
  if (!state.soundOn) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880, 1174.66]; // D5 - A5 - D6 warm cafe bell
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.46);
    });
  } catch {
    // Abaikan jika browser memblokir autoplay audio sebelum interaksi
  }
}

/* ==================== THEME & MODAL HELPERS ==================== */
function initAdminTheme() {
  const saved = localStorage.getItem('cofferi-theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  const btn = document.getElementById('adminThemeBtn');
  if (btn) {
    btn.textContent = saved === 'dark' ? '☀' : '☾';
    btn.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('cofferi-theme', next);
      btn.textContent = next === 'dark' ? '☀' : '☾';
    });
  }
}

function openAdminModal(title, bodyHtml, onReady) {
  const bd = document.getElementById('adminModalBackdrop');
  const titleEl = document.getElementById('adminModalTitle');
  const bodyEl = document.getElementById('adminModalBody');
  if (!bd || !bodyEl) return;
  if (titleEl) titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  bd.hidden = false;
  document.body.style.overflow = 'hidden';
  if (typeof onReady === 'function') onReady(bodyEl);
}

function closeAdminModal() {
  const bd = document.getElementById('adminModalBackdrop');
  if (bd) bd.hidden = true;
  document.body.style.overflow = '';
}

/* ==================== THERMAL RECEIPT PRINT ==================== */
function printThermalReceipt(order) {
  const area = document.getElementById('printReceiptArea');
  if (!area) return;
  const dt = new Date(order.created_at).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
  const items = order.order_items || [];
  area.innerHTML = `
    <div class="rcp-center">
      <strong style="font-size:15px">CoffeRi</strong><br>
      Robusta Empat Lawang · Kebun Sendiri<br>
      WA: +62 822-8215-4003
    </div>
    <div class="rcp-hr"></div>
    <div>No: <strong>${esc(order.order_number)}</strong></div>
    <div>Tgl: ${dt} WIB</div>
    <div>Nama: ${esc(order.customer_name)}</div>
    <div>WA: ${esc(order.customer_wa)}</div>
    <div>Mode: ${esc(order.fulfillment_mode.toUpperCase())}${order.table_number ? ` (Meja ${esc(order.table_number)})` : ''}</div>
    <div>Jadwal: ${esc(order.schedule_label)}</div>
    ${order.customer_address ? `<div>Alamat: ${esc(order.customer_address)}</div>` : ''}
    <div class="rcp-hr"></div>
    ${items.map((it) => `
      <div style="margin-bottom:4px">
        <div>${it.qty}x ${esc(it.product_name)}</div>
        <div class="rcp-row">
          <span>${esc(it.variant_label)}</span>
          <span>${formatRp(it.line_total)}</span>
        </div>
        ${it.item_note ? `<div>* ${esc(it.item_note)}</div>` : ''}
      </div>
    `).join('')}
    <div class="rcp-hr"></div>
    <div class="rcp-row"><span>Subtotal</span><span>${formatRp(order.subtotal)}</span></div>
    <div class="rcp-row"><span>Ongkir</span><span>${formatRp(order.shipping_fee)}</span></div>
    ${order.discount_amount > 0 ? `<div class="rcp-row"><span>Diskon (${esc(order.voucher_code || '')})</span><span>-${formatRp(order.discount_amount)}</span></div>` : ''}
    <div class="rcp-row" style="font-weight:700;font-size:13px;margin-top:4px">
      <span>TOTAL</span><span>${formatRp(order.grand_total)}</span>
    </div>
    <div class="rcp-row"><span>Bayar (${esc(order.payment_method.toUpperCase())})</span><span>${esc(order.payment_status.toUpperCase())}</span></div>
    <div class="rcp-hr"></div>
    <div class="rcp-center">
      Terima kasih telah memesan!<br>
      Satu Teguk, Sejuta Cerita
    </div>
  `;
  window.print();
}

/* ==================== EXCEL EXPORT (.XLSX + CSV FALLBACK) ==================== */
async function exportReportToExcel() {
  const analytics = state.analytics;
  if (!analytics) { showToast('Data laporan belum dimuat.'); return; }
  const todayStr = new Date().toISOString().slice(0, 10);

  const summaryRows = [
    { Metrik: 'Periode Laporan', Nilai: `${analytics.days} Hari Terakhir` },
    { Metrik: 'Total Pesanan', Nilai: analytics.summary.total_orders },
    { Metrik: 'Pesanan Selesai', Nilai: analytics.summary.completed_orders },
    { Metrik: 'Pesanan Aktif', Nilai: analytics.summary.active_orders },
    { Metrik: 'Pesanan Dibatalkan', Nilai: analytics.summary.cancelled_orders },
    { Metrik: 'Omzet Kotor (Non-Batal)', Nilai: analytics.summary.gross_revenue },
    { Metrik: 'Pendapatan Lunas/Selesai', Nilai: analytics.summary.paid_revenue },
    { Metrik: 'Rata-rata Nilai Pesanan', Nilai: analytics.summary.avg_order_value }
  ];

  const orderRows = state.orders.map((o) => ({
    Nomor_Pesanan: o.order_number,
    Waktu_WIB: new Date(o.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
    Pelanggan: o.customer_name,
    WhatsApp: o.customer_wa,
    Mode: o.fulfillment_mode,
    Meja: o.table_number || '',
    Subtotal: o.subtotal,
    Ongkir: o.shipping_fee,
    Diskon: o.discount_amount,
    Voucher: o.voucher_code || '',
    Total: o.grand_total,
    Metode_Bayar: o.payment_method,
    Status_Bayar: o.payment_status,
    Status_Pesanan: o.status
  }));

  const topRows = (analytics.top_products || []).map((p, i) => ({
    Peringkat: i + 1,
    Produk: p.product_name,
    Terjual_Qty: p.total_qty,
    Pendapatan_Rp: p.total_revenue
  }));

  const peakRows = (analytics.peak_hours || []).map((h) => ({
    Jam_WIB: `${String(h.hour_wib).padStart(2, '0')}.00 - ${String(h.hour_wib).padStart(2, '0')}.59`,
    Jumlah_Pesanan: h.order_count,
    Omzet_Rp: h.revenue
  }));

  const custRows = (analytics.customers || []).map((c) => ({
    Nama: c.customer_name,
    WhatsApp: c.customer_wa,
    Total_Pesanan: c.order_count,
    Total_Belanja_Rp: c.total_spent,
    Terakhir_Pesan: new Date(c.last_order_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })
  }));

  try {
    const XLSX = await import('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm');
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Ringkasan');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(orderRows.length ? orderRows : [{ Info: 'Belum ada pesanan' }]), 'Pesanan');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(topRows.length ? topRows : [{ Info: 'Belum ada data' }]), 'Produk Terlaris');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(peakRows.length ? peakRows : [{ Info: 'Belum ada data' }]), 'Jam Ramai WIB');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(custRows.length ? custRows : [{ Info: 'Belum ada data' }]), 'Pelanggan');
    XLSX.writeFile(wb, `Laporan-CoffeRi-${todayStr}.xlsx`);
    showToast('File Excel (.xlsx) berhasil diunduh!');
  } catch {
    // Graceful CSV UTF-8 BOM fallback (opens cleanly in Microsoft Excel)
    const cols = orderRows.length ? Object.keys(orderRows[0]) : ['Info'];
    const rows = orderRows.length ? orderRows : [{ Info: 'Belum ada pesanan' }];
    const csv = '\uFEFF' + [
      cols.join(','),
      ...rows.map((r) => cols.map((k) => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Laporan-CoffeRi-${todayStr}.csv`;
    a.click();
    showToast('File CSV kompatibel Excel berhasil diunduh!');
  }
}

/* ==================== DATA LOADERS ==================== */
async function loadOrders() {
  const sb = await getSupabase();
  const { data } = await sb
    .from('orders')
    .select('*, order_items(*)')
    .order('created_at', { ascending: false })
    .limit(120);
  state.orders = data || [];
  const activeCount = state.orders.filter((o) => ['pending_payment', 'diterima', 'dibuat', 'siap_atau_dikirim'].includes(o.status)).length;
  const badge = document.getElementById('tabOrdersCount');
  if (badge) badge.textContent = activeCount > 0 ? `(${activeCount})` : '';
}

async function loadProducts() {
  const sb = await getSupabase();
  const { data } = await sb
    .from('products')
    .select('*')
    .order('popularity', { ascending: false });
  state.products = data || [];
}

async function loadOwnerExtras() {
  if (state.role !== 'owner') return;
  const sb = await getSupabase();
  const [vRes, sRes, aRes, rRes, pRes, gcRes, subRes] = await Promise.all([
    sb.from('vouchers').select('*').order('created_at', { ascending: false }),
    sb.from('store_settings').select('*').eq('id', 1).maybeSingle(),
    sb.rpc('owner_sales_analytics', { p_days: state.reportDays }),
    sb.from('reviews').select('*, products(name)').order('created_at', { ascending: false }).limit(50),
    sb.from('profiles').select('id, email, full_name, phone_wa, role, created_at').order('created_at', { ascending: false }).limit(100),
    sb.from('gift_cards').select('*').order('created_at', { ascending: false }).limit(60),
    sb.from('subscriptions').select('*').order('created_at', { ascending: false }).limit(60)
  ]);
  state.vouchers = vRes.data || [];
  state.settings = sRes.data || null;
  state.analytics = aRes.data || null;
  state.reviews = rRes.data || [];
  state.staffList = pRes.data || [];
  state.giftCards = gcRes.data || [];
  state.subscriptions = subRes.data || [];
}

/* ==================== RENDER TABS ==================== */
function renderActiveTab() {
  const host = document.getElementById('adminTabContent');
  if (!host) return;
  if (state.activeTab === 'orders') renderOrdersTab(host);
  else if (state.activeTab === 'stock') renderStockTab(host);
  else if (state.activeTab === 'products' && state.role === 'owner') renderProductsTab(host);
  else if (state.activeTab === 'vouchers' && state.role === 'owner') renderVouchersTab(host);
  else if (state.activeTab === 'settings' && state.role === 'owner') renderSettingsTab(host);
  else if (state.activeTab === 'reports' && state.role === 'owner') renderReportsTab(host);
  else if (state.activeTab === 'retention' && state.role === 'owner') renderRetentionTab(host);
  else if (state.activeTab === 'reviews' && state.role === 'owner') renderReviewsAndStaffTab(host);
}

/* --- TAB 1: PESANAN LIVE --- */
function renderOrdersTab(host) {
  const filters = [
    { key: 'semua', label: 'Semua' },
    { key: 'aktif', label: 'Aktif' },
    { key: 'diterima', label: 'Diterima' },
    { key: 'dibuat', label: 'Dibuat' },
    { key: 'siap_atau_dikirim', label: 'Siap / Dikirim' },
    { key: 'selesai', label: 'Selesai' },
    { key: 'dibatalkan', label: 'Batal' }
  ];

  const list = state.orders.filter((o) => {
    if (state.orderFilter === 'semua') return true;
    if (state.orderFilter === 'aktif') return ['pending_payment', 'diterima', 'dibuat', 'siap_atau_dikirim'].includes(o.status);
    return o.status === state.orderFilter;
  });

  const activeTotal = state.orders.filter((o) => ['pending_payment', 'diterima', 'dibuat', 'siap_atau_dikirim'].includes(o.status)).length;
  const todayWib = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const todayOrders = state.orders.filter((o) => new Date(o.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }) === todayWib && o.status !== 'dibatalkan');
  const todayRevenue = todayOrders.reduce((sum, o) => sum + Number(o.grand_total || 0), 0);

  host.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card"><small>Antrean Aktif</small><strong>${activeTotal}</strong></div>
      <div class="kpi-card"><small>Pesanan Hari Ini</small><strong>${todayOrders.length}</strong></div>
      <div class="kpi-card"><small>Omzet Hari Ini (WIB)</small><strong>${formatRp(todayRevenue)}</strong></div>
      <div class="kpi-card"><small>Notifikasi Realtime</small><strong>${state.soundOn ? '🔔 Aktif' : '🔕 Senyap'}</strong></div>
    </div>

    <div class="admin-toolbar">
      <div class="opt-pills">
        ${filters.map((f) => `<button type="button" class="opt-pill ${state.orderFilter === f.key ? 'is-selected' : ''}" data-ord-filter="${f.key}">${f.label}</button>`).join('')}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn--outline btn--sm" id="testChimeBtn">🔔 Tes Bunyi</button>
        <button type="button" class="btn btn--olive btn--sm" id="refreshOrdersBtn">↻ Muat Ulang</button>
      </div>
    </div>

    ${list.length ? `
      <div class="orders-grid">
        ${list.map((o) => {
          const isNew = state.recentOrderIds.has(o.id);
          const timeStr = new Date(o.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' WIB';
          return `
            <article class="order-card ${isNew ? 'is-new' : ''}">
              <div class="order-card__head">
                <div>
                  <strong style="font-family:var(--display);font-size:1.45rem;letter-spacing:0.03em">${esc(o.order_number)}</strong>
                  <div style="font-size:0.78rem;opacity:0.8">${timeStr} · <strong>${esc(o.fulfillment_mode.toUpperCase())}</strong>${o.table_number ? ` · Meja ${esc(o.table_number)}` : ''}</div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
                  <span class="pbadge ${o.payment_status === 'paid' ? 'pbadge--match' : 'pbadge--musiman'}">${esc(o.payment_method.toUpperCase())} · ${esc(o.payment_status)}</span>
                  <span class="pbadge pbadge--baru">${esc(o.status)}</span>
                </div>
              </div>

              <div style="font-size:0.84rem">
                <strong>${esc(o.customer_name)}</strong> · <a href="https://wa.me/${esc(o.customer_wa.replace(/\D/g, '').replace(/^0/, '62'))}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline">${esc(o.customer_wa)}</a>
                <div style="font-size:0.78rem;opacity:0.82">Jadwal: ${esc(o.schedule_label)} · ${esc(o.shipping_label)}</div>
                ${o.customer_address ? `<div style="font-size:0.78rem;margin-top:2px">Alamat: ${esc(o.customer_address)}</div>` : ''}
              </div>

              <div class="order-items-mini">
                ${(o.order_items || []).map((it) => `
                  <div style="display:flex;justify-content:space-between;gap:6px">
                    <div>
                      <strong>${it.qty}× ${esc(it.product_name)}</strong>
                      <div style="font-size:0.74rem;opacity:0.78">${esc(it.variant_label)}${it.item_note ? ` · <em>"${esc(it.item_note)}"</em>` : ''}</div>
                    </div>
                    <strong style="white-space:nowrap">${formatRp(it.line_total)}</strong>
                  </div>
                `).join('')}
                <div style="display:flex;justify-content:space-between;border-top:1px dashed var(--line);padding-top:6px;margin-top:2px;font-weight:800">
                  <span>Total Bayar${o.discount_amount > 0 ? ` (Diskon -${formatRp(o.discount_amount)})` : ''}</span>
                  <span>${formatRp(o.grand_total)}</span>
                </div>
              </div>

              <div class="order-actions">
                ${['diterima', 'dibuat', 'siap_atau_dikirim', 'selesai'].map((st) => `
                  <button type="button" class="btn ${o.status === st ? 'btn--primary' : 'btn--outline'} btn--sm" data-set-status="${o.id}" data-status="${st}">
                    ${st === 'siap_atau_dikirim' ? 'Siap/Kirim' : st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                `).join('')}
                ${o.payment_status !== 'paid' ? `<button type="button" class="btn btn--olive btn--sm" data-mark-paid="${o.id}">✓ Lunas</button>` : ''}
                <button type="button" class="btn btn--outline btn--sm" data-print-order="${o.id}">🖨 Struk</button>
                ${o.status !== 'dibatalkan' && o.status !== 'selesai' ? `<button type="button" class="btn btn--outline btn--sm" data-set-status="${o.id}" data-status="dibatalkan" style="color:#9e2a2b">Batal</button>` : ''}
              </div>
            </article>
          `;
        }).join('')}
      </div>
    ` : `<div class="admin-panel-card"><p style="margin:0">Belum ada pesanan pada filter ini. Begitu pelanggan memesan dari website CoffeRi, pesanan muncul otomatis di sini disertai bunyi notifikasi.</p></div>`}
  `;

  host.querySelectorAll('[data-ord-filter]').forEach((b) => {
    b.addEventListener('click', () => { state.orderFilter = b.dataset.ordFilter; renderOrdersTab(host); });
  });
  host.querySelector('#testChimeBtn')?.addEventListener('click', () => {
    playOrderChime();
    showToast('Tes bunyi notifikasi pesanan berhasil!');
  });
  host.querySelector('#refreshOrdersBtn')?.addEventListener('click', async () => {
    await loadOrders();
    renderOrdersTab(host);
    showToast('Antrean pesanan diperbarui.');
  });
  host.querySelectorAll('[data-set-status]').forEach((b) => {
    b.addEventListener('click', async () => {
      const sb = await getSupabase();
      const id = b.dataset.setStatus;
      const nextSt = b.dataset.status;
      const { error } = await sb.from('orders').update({ status: nextSt }).eq('id', id);
      if (error) { showToast(error.message); return; }
      state.recentOrderIds.delete(id);
      await loadOrders();
      renderOrdersTab(host);
      showToast(`Status pesanan diubah ke "${nextSt}".`);
    });
  });
  host.querySelectorAll('[data-mark-paid]').forEach((b) => {
    b.addEventListener('click', async () => {
      const sb = await getSupabase();
      const { error } = await sb.from('orders').update({ payment_status: 'paid' }).eq('id', b.dataset.markPaid);
      if (error) { showToast(error.message); return; }
      await loadOrders();
      renderOrdersTab(host);
      showToast('Status pembayaran ditandai LUNAS.');
    });
  });
  host.querySelectorAll('[data-print-order]').forEach((b) => {
    b.addEventListener('click', () => {
      const ord = state.orders.find((x) => x.id === b.dataset.printOrder);
      if (ord) printThermalReceipt(ord);
    });
  });
}

/* --- TAB 2: HABIS 1-KLIK & STOK (KASIR & OWNER) --- */
function renderStockTab(host) {
  let q = '';
  const paint = () => {
    const filtered = state.products.filter((p) => !q || p.name.toLowerCase().includes(q));
    host.innerHTML = `
      <div class="admin-toolbar">
        <div>
          <h3 style="margin:0;font-family:var(--display);font-size:1.55rem">Tandai Habis 1-Klik &amp; Kontrol Stok</h3>
          <small style="opacity:0.8">Perubahan langsung sinkron real-time ke halaman pembeli CoffeRi.</small>
        </div>
        <input type="search" id="stockSearch" class="field-input" style="max-width:260px" value="${esc(q)}" placeholder="Cari produk...">
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr><th>Produk</th><th>Kategori</th><th>Harga</th><th>Stok</th><th>Status</th><th>Aksi 1-Klik</th></tr>
          </thead>
          <tbody>
            ${filtered.map((p) => {
              const out = p.is_sold_out || Number(p.stock) <= 0;
              return `
                <tr>
                  <td style="display:flex;align-items:center;gap:10px">
                    <img class="admin-prod-thumb" src="${esc(p.images?.[0] || './assets/images/prod-empat-lawang.webp')}" alt="">
                    <strong>${esc(p.name)}</strong>
                  </td>
                  <td>${esc(p.category_label)}</td>
                  <td style="white-space:nowrap">${formatRp(p.price)}</td>
                  <td>
                    <div style="display:flex;align-items:center;gap:6px">
                      <input type="number" min="0" value="${Number(p.stock)}" class="field-input" style="width:74px;min-height:38px;padding:4px 8px" data-stock-inp="${esc(p.id)}">
                      <button type="button" class="btn btn--outline btn--sm" data-save-stock="${esc(p.id)}">Set</button>
                    </div>
                  </td>
                  <td><span class="pbadge ${out ? 'pbadge--habis' : 'pbadge--match'}">${out ? 'HABIS' : 'TERSEDIA'}</span></td>
                  <td>
                    <button type="button" class="btn ${out ? 'btn--olive' : 'btn--primary'} btn--sm" data-toggle-sold="${esc(p.id)}" data-next-out="${!out}">
                      ${out ? 'Aktifkan Lagi' : 'Tandai Habis'}
                    </button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    host.querySelector('#stockSearch')?.addEventListener('input', (e) => {
      q = e.target.value.trim().toLowerCase();
      paint();
    });
    host.querySelectorAll('[data-toggle-sold]').forEach((b) => {
      b.addEventListener('click', async () => {
        const sb = await getSupabase();
        const pid = b.dataset.toggleSold;
        const nextOut = b.dataset.nextOut === 'true';
        const { error } = await sb.rpc('staff_toggle_sold_out', { p_product_id: pid, p_is_sold_out: nextOut, p_new_stock: null });
        if (error) { showToast(error.message); return; }
        await loadProducts();
        paint();
        showToast(nextOut ? 'Produk ditandai HABIS (live di web pembeli)!' : 'Produk diaktifkan kembali!');
      });
    });
    host.querySelectorAll('[data-save-stock]').forEach((b) => {
      b.addEventListener('click', async () => {
        const sb = await getSupabase();
        const pid = b.dataset.saveStock;
        const val = Math.max(0, parseInt(host.querySelector(`[data-stock-inp="${pid}"]`)?.value || '0', 10) || 0);
        const { error } = await sb.rpc('staff_toggle_sold_out', { p_product_id: pid, p_is_sold_out: val === 0, p_new_stock: val });
        if (error) { showToast(error.message); return; }
        await loadProducts();
        paint();
        showToast(`Stok diperbarui menjadi ${val}.`);
      });
    });
  };
  paint();
}

/* --- TAB 3: KELOLA PRODUK & UPLOAD FOTO STORAGE (OWNER ONLY) --- */
function renderProductsTab(host) {
  host.innerHTML = `
    <div class="admin-toolbar">
      <div>
        <h3 style="margin:0;font-family:var(--display);font-size:1.55rem">Kelola Produk, Harga, Varian &amp; Foto</h3>
        <small style="opacity:0.8">Upload foto langsung tersimpan ke Supabase Storage (<code>product-images</code>).</small>
      </div>
      <button type="button" class="btn btn--primary btn--sm" id="addNewProdBtn">+ Tambah Produk Baru</button>
    </div>

    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead>
          <tr><th>Foto</th><th>Nama &amp; ID</th><th>Kategori</th><th>Harga</th><th>Stok</th><th>Lencana</th><th>Aksi</th></tr>
        </thead>
        <tbody>
          ${state.products.map((p) => `
            <tr>
              <td><img class="admin-prod-thumb" src="${esc(p.images?.[0] || './assets/images/prod-empat-lawang.webp')}" alt=""></td>
              <td><strong>${esc(p.name)}</strong><div style="font-size:0.74rem;opacity:0.72">${esc(p.id)}</div></td>
              <td>${esc(p.category_label)}</td>
              <td style="white-space:nowrap"><strong>${formatRp(p.price)}</strong></td>
              <td>${Number(p.stock)}</td>
              <td>${p.badge ? `<span class="pbadge pbadge--baru">${esc(p.badge)}</span>` : '—'}</td>
              <td style="white-space:nowrap">
                <button type="button" class="btn btn--outline btn--sm" data-edit-prod="${esc(p.id)}">Edit</button>
                <button type="button" class="btn btn--outline btn--sm" data-del-prod="${esc(p.id)}" style="color:#9e2a2b">Hapus</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  host.querySelector('#addNewProdBtn')?.addEventListener('click', () => openProductEditorModal(null, () => renderProductsTab(host)));
  host.querySelectorAll('[data-edit-prod]').forEach((b) => {
    b.addEventListener('click', () => {
      const prod = state.products.find((x) => x.id === b.dataset.editProd);
      if (prod) openProductEditorModal(prod, () => renderProductsTab(host));
    });
  });
  host.querySelectorAll('[data-del-prod]').forEach((b) => {
    b.addEventListener('click', async () => {
      const pid = b.dataset.delProd;
      if (!confirm(`Nonaktifkan/hapus produk '${pid}'?`)) return;
      const sb = await getSupabase();
      const { error } = await sb.from('products').delete().eq('id', pid);
      if (error) {
        // If referenced by order_items, archive via is_active = false
        const { error: archErr } = await sb.from('products').update({ is_active: false }).eq('id', pid);
        if (archErr) { showToast(archErr.message); return; }
        showToast('Produk punya riwayat pesanan sehingga diarsipkan (nonaktif).');
      } else {
        showToast('Produk dihapus.');
      }
      await loadProducts();
      renderProductsTab(host);
    });
  });
}

function openProductEditorModal(prod, onSaved) {
  const isNew = !prod;
  const p = prod || {
    id: '', slug: '', name: '', category: 'minuman', category_label: 'Minuman', badge: 'Baru',
    price: 25000, original_price: null, stock: 20, origin: 'Empat Lawang', origin_full: 'Empat Lawang, Sumatra Selatan',
    process: 'Signature CoffeRi', roast_level: 'Medium-Dark', roast_score: 4, roast_date: 'Fresh Roast Mingguan',
    short_desc: '', images: ['./assets/images/prod-empat-lawang.webp'], sizes: null, is_active: true
  };

  const catLabels = {
    minuman: 'Minuman', 'kopi-kemasan': 'Kopi Kemasan', camilan: 'Camilan', 'alat-seduh': 'Alat Seduh', 'paket-hadiah': 'Paket Hadiah'
  };

  openAdminModal(isNew ? 'Tambah Produk Baru' : `Edit Produk · ${p.name}`, `
    <form id="prodEditorForm">
      <div class="admin-form-grid">
        <div class="form-block"><label>Nama Produk *</label><input type="text" id="peName" class="field-input" value="${esc(p.name)}" required></div>
        <div class="form-block"><label>ID / Slug Unik *</label><input type="text" id="peId" class="field-input" value="${esc(p.id)}" ${isNew ? '' : 'readonly'} placeholder="contoh: es-kopi-pandan" required></div>
        <div class="form-block">
          <label>Kategori</label>
          <select id="peCat" class="field-select">
            ${Object.entries(catLabels).map(([k, v]) => `<option value="${k}" ${p.category === k ? 'selected' : ''}>${v}</option>`).join('')}
          </select>
        </div>
        <div class="form-block">
          <label>Lencana</label>
          <select id="peBadge" class="field-select">
            <option value="">(Tanpa Lencana)</option>
            ${['Terlaris', 'Baru', 'Musiman', 'Habis'].map((b) => `<option value="${b}" ${p.badge === b ? 'selected' : ''}>${b}</option>`).join('')}
          </select>
        </div>
        <div class="form-block"><label>Harga Dasar (Rp) *</label><input type="number" id="pePrice" class="field-input" value="${Number(p.price)}" min="0" required></div>
        <div class="form-block"><label>Stok Tersedia *</label><input type="number" id="peStock" class="field-input" value="${Number(p.stock)}" min="0" required></div>
        <div class="form-block"><label>Asal Kopi / Sumber</label><input type="text" id="peOrigin" class="field-input" value="${esc(p.origin)}"></div>
        <div class="form-block"><label>Proses / Tagline</label><input type="text" id="peProcess" class="field-input" value="${esc(p.process)}"></div>
        <div class="form-block"><label>Tingkat Sangrai</label><input type="text" id="peRoast" class="field-input" value="${esc(p.roast_level)}"></div>
        <div class="form-block"><label>Tanggal Sangrai / Batch</label><input type="text" id="peRoastDate" class="field-input" value="${esc(p.roast_date)}"></div>
      </div>

      <div class="form-block">
        <label>Foto Utama Produk (URL atau Upload ke Supabase Storage)</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <input type="text" id="peImgUrl" class="field-input" style="flex:1" value="${esc(p.images?.[0] || '')}" required>
          <input type="file" id="peFileInp" accept="image/webp,image/png,image/jpeg" style="max-width:220px">
        </div>
        <small id="peUploadStatus" style="opacity:0.78">Maks 5 MB (WebP/PNG/JPG).</small>
      </div>

      <div class="form-block">
        <label>Deskripsi Singkat</label>
        <textarea id="peDesc" style="min-height:70px">${esc(p.short_desc)}</textarea>
      </div>

      <div class="form-block">
        <label>Varian Ukuran JSON (Opsional — khusus Kopi Kemasan)</label>
        <textarea id="peSizes" style="min-height:60px;font-family:monospace;font-size:0.78rem" placeholder='[{"id":"250g","label":"250g","price":75000}]'>${p.sizes ? esc(JSON.stringify(p.sizes)) : ''}</textarea>
      </div>

      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:12px">
        <button type="button" class="btn btn--outline btn--sm" id="peCancelBtn">Batal</button>
        <button type="submit" class="btn btn--primary" id="peSaveBtn">Simpan Produk</button>
      </div>
    </form>
  `, (bEl) => {
    bEl.querySelector('#peCancelBtn')?.addEventListener('click', closeAdminModal);
    bEl.querySelector('#peFileInp')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const st = bEl.querySelector('#peUploadStatus');
      if (st) st.textContent = 'Mengunggah foto ke Supabase Storage...';
      try {
        const sb = await getSupabase();
        const ext = (file.name.split('.').pop() || 'webp').toLowerCase();
        const path = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
        const { error } = await sb.storage.from('product-images').upload(path, file, { upsert: true, contentType: file.type });
        if (error) throw error;
        const { data: pub } = sb.storage.from('product-images').getPublicUrl(path);
        bEl.querySelector('#peImgUrl').value = pub.publicUrl;
        if (st) st.textContent = 'Foto berhasil diunggah ke Supabase Storage!';
      } catch (err) {
        if (st) st.textContent = `Gagal unggah: ${err.message}`;
      }
    });

    bEl.querySelector('#prodEditorForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = bEl.querySelector('#peSaveBtn');
      if (btn) btn.disabled = true;
      try {
        const cat = bEl.querySelector('#peCat').value;
        const idClean = bEl.querySelector('#peId').value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
        const stockVal = Math.max(0, parseInt(bEl.querySelector('#peStock').value || '0', 10));
        const badgeVal = bEl.querySelector('#peBadge').value || null;
        const sizesRaw = bEl.querySelector('#peSizes').value.trim();
        let parsedSizes = null;
        if (sizesRaw) parsedSizes = JSON.parse(sizesRaw);

        const imgUrl = bEl.querySelector('#peImgUrl').value.trim();
        const nextImages = Array.isArray(p.images) && p.images.length > 1
          ? [imgUrl, ...p.images.slice(1)]
          : [imgUrl];

        const record = {
          id: idClean,
          slug: idClean,
          name: bEl.querySelector('#peName').value.trim(),
          category: cat,
          category_label: catLabels[cat] || 'Minuman',
          badge: stockVal === 0 ? 'Habis' : badgeVal,
          price: Math.max(0, parseInt(bEl.querySelector('#pePrice').value || '0', 10)),
          stock: stockVal,
          is_sold_out: stockVal === 0 || badgeVal === 'Habis',
          origin: bEl.querySelector('#peOrigin').value.trim(),
          process: bEl.querySelector('#peProcess').value.trim(),
          roast_level: bEl.querySelector('#peRoast').value.trim(),
          roast_date: bEl.querySelector('#peRoastDate').value.trim(),
          short_desc: bEl.querySelector('#peDesc').value.trim(),
          images: nextImages,
          sizes: parsedSizes,
          is_active: true
        };

        const sb = await getSupabase();
        const { error } = isNew
          ? await sb.from('products').insert(record)
          : await sb.from('products').update(record).eq('id', p.id);
        if (error) throw error;

        await loadProducts();
        closeAdminModal();
        showToast(isNew ? 'Produk baru ditambahkan!' : 'Produk berhasil diperbarui!');
        if (onSaved) onSaved();
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan produk (cek format JSON ukuran).');
        if (btn) btn.disabled = false;
      }
    });
  });
}

/* --- TAB 4: VOUCHER & BANNER PROMO (OWNER ONLY) --- */
function renderVouchersTab(host) {
  const s = state.settings || {};
  host.innerHTML = `
    <div class="admin-panel-card">
      <h3>Banner Promo Aktif (Halaman Utama)</h3>
      <form id="bannerForm" class="admin-form-grid">
        <div class="form-block" style="margin:0">
          <label>Judul Banner Promo</label>
          <input type="text" id="bnTitle" class="field-input" value="${esc(s.promo_banner_title || '')}">
        </div>
        <div class="form-block" style="margin:0">
          <label>Subjudul Banner</label>
          <input type="text" id="bnSub" class="field-input" value="${esc(s.promo_banner_subtitle || '')}">
        </div>
        <div style="grid-column:1/-1">
          <button type="submit" class="btn btn--olive btn--sm">Simpan Banner Live</button>
        </div>
      </form>
    </div>

    <div class="admin-panel-card">
      <h3>Tambah / Perbarui Kode Voucher</h3>
      <form id="voucherForm" class="admin-form-grid">
        <div class="form-block" style="margin:0"><label>Kode Voucher *</label><input type="text" id="vcCode" class="field-input" placeholder="MISAL: NGOPI20" required></div>
        <div class="form-block" style="margin:0">
          <label>Tipe Diskon</label>
          <select id="vcType" class="field-select">
            <option value="percent">Persen (%)</option>
            <option value="fixed">Potongan Nominal (Rp)</option>
            <option value="shipping">Subsidi Ongkir (Rp)</option>
          </select>
        </div>
        <div class="form-block" style="margin:0"><label>Nilai (% atau Rp) *</label><input type="number" id="vcVal" class="field-input" min="1" value="10" required></div>
        <div class="form-block" style="margin:0"><label>Maks. Diskon (Rp)</label><input type="number" id="vcMax" class="field-input" min="0" value="25000"></div>
        <div class="form-block" style="margin:0"><label>Minimal Belanja (Rp)</label><input type="number" id="vcMin" class="field-input" min="0" value="50000"></div>
        <div class="form-block" style="margin:0"><label>Kuota (kosongkan = tak terbatas)</label><input type="number" id="vcQuota" class="field-input" min="1" placeholder="100"></div>
        <div class="form-block" style="margin:0;grid-column:1/-1"><label>Keterangan Promo *</label><input type="text" id="vcLabel" class="field-input" placeholder="Diskon 10% s.d. Rp 25.000" required></div>
        <div style="grid-column:1/-1"><button type="submit" class="btn btn--primary btn--sm">Simpan Voucher</button></div>
      </form>
    </div>

    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead><tr><th>Kode</th><th>Tipe &amp; Nilai</th><th>Min. Belanja</th><th>Terpakai</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>
          ${state.vouchers.map((v) => `
            <tr>
              <td><strong>${esc(v.code)}</strong><div style="font-size:0.74rem;opacity:0.78">${esc(v.label)}</div></td>
              <td>${esc(v.type)} · ${v.type === 'percent' ? `${v.value}% (maks ${formatRp(v.max_discount)})` : formatRp(v.value)}</td>
              <td>${formatRp(v.min_spend)}</td>
              <td>${v.used_count}${v.quota ? ` / ${v.quota}` : ''}</td>
              <td><span class="pbadge ${v.is_active ? 'pbadge--match' : 'pbadge--habis'}">${v.is_active ? 'Aktif' : 'Nonaktif'}</span></td>
              <td style="white-space:nowrap">
                <button type="button" class="btn btn--outline btn--sm" data-toggle-vc="${esc(v.code)}" data-active="${!v.is_active}">${v.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                <button type="button" class="btn btn--outline btn--sm" data-del-vc="${esc(v.code)}" style="color:#9e2a2b">Hapus</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  host.querySelector('#bannerForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sb = await getSupabase();
    const { error } = await sb.from('store_settings').update({
      promo_banner_title: host.querySelector('#bnTitle').value.trim(),
      promo_banner_subtitle: host.querySelector('#bnSub').value.trim()
    }).eq('id', 1);
    if (error) { showToast(error.message); return; }
    await loadOwnerExtras();
    showToast('Banner promo diperbarui live!');
  });

  host.querySelector('#voucherForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sb = await getSupabase();
    const code = host.querySelector('#vcCode').value.trim().toUpperCase().replace(/\s+/g, '');
    const quotaRaw = host.querySelector('#vcQuota').value.trim();
    const { error } = await sb.from('vouchers').upsert({
      code,
      type: host.querySelector('#vcType').value,
      value: parseInt(host.querySelector('#vcVal').value, 10),
      max_discount: parseInt(host.querySelector('#vcMax').value || '0', 10),
      min_spend: parseInt(host.querySelector('#vcMin').value || '0', 10),
      quota: quotaRaw ? parseInt(quotaRaw, 10) : null,
      label: host.querySelector('#vcLabel').value.trim(),
      is_active: true
    });
    if (error) { showToast(error.message); return; }
    await loadOwnerExtras();
    renderVouchersTab(host);
    showToast(`Voucher ${code} tersimpan!`);
  });

  host.querySelectorAll('[data-toggle-vc]').forEach((b) => {
    b.addEventListener('click', async () => {
      const sb = await getSupabase();
      const { error } = await sb.from('vouchers').update({ is_active: b.dataset.active === 'true' }).eq('code', b.dataset.toggleVc);
      if (error) { showToast(error.message); return; }
      await loadOwnerExtras();
      renderVouchersTab(host);
    });
  });

  host.querySelectorAll('[data-del-vc]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!confirm(`Hapus voucher ${b.dataset.delVc}?`)) return;
      const sb = await getSupabase();
      const { error } = await sb.from('vouchers').delete().eq('code', b.dataset.delVc);
      if (error) { showToast(error.message); return; }
      await loadOwnerExtras();
      renderVouchersTab(host);
      showToast('Voucher dihapus.');
    });
  });
}

/* --- TAB 5: JAM BUKA, HARI LIBUR, TUTUP SEMENTARA & MIDTRANS (OWNER ONLY) --- */
function renderSettingsTab(host) {
  const s = state.settings || {};
  const holidaysText = Array.isArray(s.holidays) ? s.holidays.join(', ') : '';
  host.innerHTML = `
    <div class="admin-panel-card">
      <h3>Jam Operasional (WIB), Hari Libur &amp; Tutup Sementara</h3>
      <form id="settingsForm" class="admin-form-grid">
        <div class="form-block" style="margin:0"><label>Jam Buka (WIB, 0–23)</label><input type="number" id="stOpen" class="field-input" min="0" max="23" value="${Number(s.open_hour ?? 8)}"></div>
        <div class="form-block" style="margin:0"><label>Jam Tutup (WIB, 1–24)</label><input type="number" id="stClose" class="field-input" min="1" max="24" value="${Number(s.close_hour ?? 22)}"></div>
        <div class="form-block" style="margin:0"><label>Teks Jam Buka</label><input type="text" id="stHoursDisp" class="field-input" value="${esc(s.hours_display || '')}"></div>
        <div class="form-block" style="margin:0"><label>Gratis Ongkir Minimal (Rp)</label><input type="number" id="stFreeMin" class="field-input" min="0" value="${Number(s.free_shipping_min ?? 150000)}"></div>
        <div class="form-block" style="margin:0;grid-column:1/-1">
          <label>Daftar Tanggal Hari Libur (format YYYY-MM-DD, pisahkan koma)</label>
          <input type="text" id="stHolidays" class="field-input" value="${esc(holidaysText)}" placeholder="Contoh: 2027-01-01, 2027-03-31">
        </div>
        <div class="form-block" style="margin:0;grid-column:1/-1;padding:12px;border-radius:14px;border:2px solid var(--brown);background:var(--paper)">
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
            <input type="checkbox" id="stTempClosed" ${s.is_temp_closed ? 'checked' : ''} style="width:20px;height:20px">
            <strong>Aktifkan Mode Tutup Sementara (Darurat / Istirahat)</strong>
          </label>
          <input type="text" id="stTempReason" class="field-input" style="margin-top:8px" value="${esc(s.temp_closed_reason || '')}" placeholder="Alasan tampil ke pengunjung (mis: Sedang cupping & roasting batch baru, buka lagi pukul 14.00 WIB)">
        </div>
        <div class="form-block" style="margin:0"><label>Nomor WhatsApp Bisnis (628...)</label><input type="text" id="stWa" class="field-input" value="${esc(s.whatsapp_number || '6282282154003')}"></div>
        <div class="form-block" style="margin:0"><label>Alamat Lengkap Kedai</label><input type="text" id="stAddr" class="field-input" value="${esc(s.address || '')}"></div>

        <div class="form-block" style="margin:0;grid-column:1/-1;border-top:2px dashed var(--line);padding-top:12px">
          <strong>Konfigurasi Midtrans (Pembayaran Otomatis)</strong>
          <p style="margin:4px 0 8px;font-size:0.8rem;opacity:0.82">
            Simpan <code>MIDTRANS_SERVER_KEY</code> hanya di <strong>Supabase Edge Function Secrets</strong> (jangan pernah di kode publik). Di bawah ini hanya <em>Client Key</em> publik untuk Snap popup.
          </p>
        </div>
        <div class="form-block" style="margin:0"><label>Midtrans Client Key (Publik)</label><input type="text" id="stMtClient" class="field-input" value="${esc(s.midtrans_client_key || '')}" placeholder="SB-Mid-client-..."></div>
        <div class="form-block" style="margin:0;display:flex;align-items:end">
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
            <input type="checkbox" id="stMtProd" ${s.midtrans_is_production ? 'checked' : ''} style="width:20px;height:20px">
            <strong>Mode Produksi (nonaktifkan untuk Sandbox)</strong>
          </label>
        </div>

        <div style="grid-column:1/-1">
          <button type="submit" class="btn btn--primary">Simpan Pengaturan Kedai</button>
        </div>
      </form>
    </div>
  `;

  host.querySelector('#settingsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sb = await getSupabase();
    const holidays = host.querySelector('#stHolidays').value
      .split(',').map((x) => x.trim()).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x));
    const { error } = await sb.from('store_settings').update({
      open_hour: parseInt(host.querySelector('#stOpen').value || '8', 10),
      close_hour: parseInt(host.querySelector('#stClose').value || '22', 10),
      hours_display: host.querySelector('#stHoursDisp').value.trim(),
      free_shipping_min: parseInt(host.querySelector('#stFreeMin').value || '150000', 10),
      holidays,
      is_temp_closed: host.querySelector('#stTempClosed').checked,
      temp_closed_reason: host.querySelector('#stTempReason').value.trim(),
      whatsapp_number: host.querySelector('#stWa').value.trim(),
      address: host.querySelector('#stAddr').value.trim(),
      midtrans_client_key: host.querySelector('#stMtClient').value.trim(),
      midtrans_is_production: host.querySelector('#stMtProd').checked
    }).eq('id', 1);
    if (error) { showToast(error.message); return; }
    await loadOwnerExtras();
    showToast('Pengaturan jam buka & kedai tersimpan live!');
  });
}

/* --- TAB 6: LAPORAN PENJUALAN, JAM RAMAI & EKSPOR EXCEL (OWNER ONLY) --- */
function renderReportsTab(host) {
  const a = state.analytics || {
    days: state.reportDays,
    summary: { total_orders: 0, completed_orders: 0, gross_revenue: 0, paid_revenue: 0, avg_order_value: 0 },
    top_products: [], peak_hours: [], customers: []
  };
  const maxPeak = Math.max(1, ...(a.peak_hours || []).map((h) => Number(h.order_count || 0)));

  host.innerHTML = `
    <div class="admin-toolbar">
      <div class="opt-pills">
        ${[7, 30, 90, 365].map((d) => `<button type="button" class="opt-pill ${state.reportDays === d ? 'is-selected' : ''}" data-rep-days="${d}">${d} Hari</button>`).join('')}
      </div>
      <button type="button" class="btn btn--olive btn--sm" id="exportExcelBtn">📊 Ekspor ke Excel (.xlsx)</button>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card"><small>Omzet Kotor (${a.days} hr)</small><strong>${formatRp(a.summary.gross_revenue)}</strong></div>
      <div class="kpi-card"><small>Pendapatan Lunas</small><strong>${formatRp(a.summary.paid_revenue)}</strong></div>
      <div class="kpi-card"><small>Total / Selesai</small><strong>${a.summary.total_orders} / ${a.summary.completed_orders}</strong></div>
      <div class="kpi-card"><small>Rata-rata Keranjang</small><strong>${formatRp(a.summary.avg_order_value)}</strong></div>
    </div>

    <div class="admin-panel-card">
      <h3>Jam Ramai Kedai (WIB)</h3>
      ${a.peak_hours.length ? `
        <div class="peak-chart">
          ${a.peak_hours.map((h) => {
            const pct = Math.max(8, Math.round((h.order_count / maxPeak) * 100));
            return `
              <div class="peak-col" title="${h.order_count} pesanan · ${formatRp(h.revenue)}">
                <span>${h.order_count}</span>
                <div class="peak-bar" style="height:${pct}px"></div>
                <span>${String(h.hour_wib).padStart(2, '0')}h</span>
              </div>
            `;
          }).join('')}
        </div>
      ` : `<p style="margin:0;opacity:0.78">Belum ada data transaksi pada periode ini.</p>`}
    </div>

    <div class="admin-form-grid">
      <div class="admin-panel-card">
        <h3>Produk Terlaris</h3>
        ${a.top_products.length ? `
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead><tr><th>Menu</th><th>Terjual</th><th>Omzet</th></tr></thead>
              <tbody>
                ${a.top_products.map((p) => `<tr><td><strong>${esc(p.product_name)}</strong></td><td>${p.total_qty}×</td><td>${formatRp(p.total_revenue)}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        ` : `<p style="margin:0;opacity:0.78">Belum ada produk terjual.</p>`}
      </div>

      <div class="admin-panel-card">
        <h3>Data Pelanggan (${a.customers.length})</h3>
        ${a.customers.length ? `
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead><tr><th>Nama &amp; WA</th><th>Order</th><th>Total Belanja</th></tr></thead>
              <tbody>
                ${a.customers.map((c) => `<tr><td><strong>${esc(c.customer_name)}</strong><div style="font-size:0.74rem">${esc(c.customer_wa)}</div></td><td>${c.order_count}×</td><td>${formatRp(c.total_spent)}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        ` : `<p style="margin:0;opacity:0.78">Belum ada data pelanggan.</p>`}
      </div>
    </div>
  `;

  host.querySelectorAll('[data-rep-days]').forEach((b) => {
    b.addEventListener('click', async () => {
      state.reportDays = Number(b.dataset.repDays);
      await loadOwnerExtras();
      renderReportsTab(host);
    });
  });
  host.querySelector('#exportExcelBtn')?.addEventListener('click', exportReportToExcel);
}

/* --- TAB 8: RETENSI, HAPPY HOUR, KARTU HADIAH & LANGGANAN (OWNER ONLY) --- */
function renderRetentionTab(host) {
  const s = state.settings || {};
  host.innerHTML = `
    <div class="admin-panel-card">
      <h3>Promo Happy Hour (WIB) &amp; Pembeli Baru</h3>
      <form id="retentionPromoForm" class="admin-form-grid">
        <div class="form-block" style="margin:0;grid-column:1/-1">
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer">
            <input type="checkbox" id="hhEnabled" ${s.happy_hour_enabled !== false ? 'checked' : ''} style="width:20px;height:20px">
            <strong>Aktifkan Promo Happy Hour Otomatis (khusus minuman)</strong>
          </label>
        </div>
        <div class="form-block" style="margin:0"><label>Mulai Jam (WIB)</label><input type="number" id="hhStart" class="field-input" min="0" max="23" value="${Number(s.happy_hour_start ?? 14)}"></div>
        <div class="form-block" style="margin:0"><label>Selesai Jam (WIB)</label><input type="number" id="hhEnd" class="field-input" min="1" max="24" value="${Number(s.happy_hour_end ?? 17)}"></div>
        <div class="form-block" style="margin:0"><label>Diskon Happy Hour (%)</label><input type="number" id="hhPct" class="field-input" min="0" max="50" value="${Number(s.happy_hour_discount_pct ?? 15)}"></div>
        <div class="form-block" style="margin:0"><label>Potongan Pembeli Baru (Rp, min. Rp 30rb)</label><input type="number" id="nbAmt" class="field-input" min="0" value="${Number(s.new_buyer_discount_amount ?? 10000)}"></div>
        <div style="grid-column:1/-1"><button type="submit" class="btn btn--primary btn--sm">Simpan Promo Retensi</button></div>
      </form>
    </div>

    <div class="admin-panel-card">
      <h3>Kartu Hadiah Digital (${state.giftCards.length})</h3>
      ${state.giftCards.length ? `
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead><tr><th>Kode</th><th>Pengirim → Penerima</th><th>Saldo</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${state.giftCards.map((g) => `
                <tr>
                  <td><strong>${esc(g.code)}</strong></td>
                  <td>${esc(g.sender_name)} → <strong>${esc(g.recipient_name)}</strong></td>
                  <td>${formatRp(g.balance)} / ${formatRp(g.initial_amount)}</td>
                  <td><span class="pbadge ${g.status === 'active' ? 'pbadge--match' : 'pbadge--musiman'}">${esc(g.status)}</span></td>
                  <td>
                    ${g.status === 'pending_payment' ? `<button type="button" class="btn btn--olive btn--sm" data-activate-gc="${esc(g.code)}">✓ Aktifkan Saldo</button>` : '—'}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `<p style="margin:0;opacity:0.78">Belum ada permintaan kartu hadiah digital.</p>`}
    </div>

    <div class="admin-panel-card">
      <h3>Langganan Biji Kopi 1–4 Minggu (${state.subscriptions.length})</h3>
      ${state.subscriptions.length ? `
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead><tr><th>Kode &amp; Pelanggan</th><th>Biji &amp; Gilingan</th><th>Jadwal</th><th>Kirim Berikut</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${state.subscriptions.map((sub) => `
                <tr>
                  <td><strong>${esc(sub.sub_code)}</strong><div style="font-size:0.74rem">${esc(sub.customer_name)} · ${esc(sub.customer_wa)}</div></td>
                  <td>${esc(sub.product_name)} (${esc(sub.size_id)} · ${esc(sub.grind_id)})</td>
                  <td>Tiap ${sub.interval_weeks} mgg · ${formatRp(sub.price_per_delivery)}</td>
                  <td><strong>${esc(sub.next_delivery_date)}</strong></td>
                  <td><span class="pbadge ${sub.status === 'active' ? 'pbadge--match' : 'pbadge--musiman'}">${esc(sub.status)}</span></td>
                  <td style="white-space:nowrap">
                    ${sub.status !== 'cancelled' ? `<button type="button" class="btn btn--outline btn--sm" data-adm-sub-skip="${esc(sub.sub_code)}">⏭ Geser Jadwal</button>` : '—'}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `<p style="margin:0;opacity:0.78">Belum ada pelanggan berlangganan biji kopi.</p>`}
    </div>
  `;

  host.querySelector('#retentionPromoForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sb = await getSupabase();
    const { error } = await sb.from('store_settings').update({
      happy_hour_enabled: host.querySelector('#hhEnabled').checked,
      happy_hour_start: parseInt(host.querySelector('#hhStart').value || '14', 10),
      happy_hour_end: parseInt(host.querySelector('#hhEnd').value || '17', 10),
      happy_hour_discount_pct: parseInt(host.querySelector('#hhPct').value || '15', 10),
      new_buyer_discount_amount: parseInt(host.querySelector('#nbAmt').value || '10000', 10)
    }).eq('id', 1);
    if (error) { showToast(error.message); return; }
    await loadOwnerExtras();
    showToast('Pengaturan Happy Hour & Pembeli Baru tersimpan live!');
  });

  host.querySelectorAll('[data-activate-gc]').forEach((b) => {
    b.addEventListener('click', async () => {
      const sb = await getSupabase();
      const { error } = await sb.from('gift_cards').update({ status: 'active' }).eq('code', b.dataset.activateGc);
      if (error) { showToast(error.message); return; }
      await loadOwnerExtras();
      renderRetentionTab(host);
      showToast(`Kartu Hadiah ${b.dataset.activateGc} kini AKTIF dan bisa dipakai checkout!`);
    });
  });

  host.querySelectorAll('[data-adm-sub-skip]').forEach((b) => {
    b.addEventListener('click', async () => {
      const sb = await getSupabase();
      const { error } = await sb.rpc('manage_subscription', { p_sub_code: b.dataset.admSubSkip, p_wa_last4: '', p_action: 'skip' });
      if (error) { showToast(error.message); return; }
      await loadOwnerExtras();
      renderRetentionTab(host);
      showToast('Jadwal kirim langganan digeser ke siklus berikutnya.');
    });
  });
}

/* --- TAB 7: ULASAN PEMBELI ASLI & MANAJEMEN STAF (OWNER ONLY) --- */
function renderReviewsAndStaffTab(host) {
  const staff = state.staffList.filter((u) => u.role === 'owner' || u.role === 'cashier');
  host.innerHTML = `
    <div class="admin-panel-card">
      <h3>Kelola Akses Pemilik &amp; Kasir</h3>
      <p style="margin:0 0 10px;font-size:0.84rem;opacity:0.84">
        Minta kasir login sekali dulu lewat Email OTP di website CoffeRi, lalu masukkan emailnya di bawah untuk memberikan peran <strong>Kasir</strong>.
      </p>
      <form id="staffRoleForm" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
        <input type="email" id="sfEmail" class="field-input" style="flex:1;min-width:210px" placeholder="email.kasir@gmail.com" required>
        <select id="sfRole" class="field-select" style="width:160px">
          <option value="cashier">Kasir (cashier)</option>
          <option value="owner">Pemilik (owner)</option>
          <option value="customer">Cabut Akses (customer)</option>
        </select>
        <button type="submit" class="btn btn--primary btn--sm">Tetapkan Peran</button>
      </form>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead><tr><th>Email</th><th>Nama</th><th>Peran</th></tr></thead>
          <tbody>
            ${staff.map((u) => `<tr><td>${esc(u.email)}</td><td>${esc(u.full_name || '—')}</td><td><span class="role-pill ${u.role === 'owner' ? 'role-pill--owner' : 'role-pill--cashier'}">${esc(u.role)}</span></td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="admin-panel-card">
      <h3>Ulasan Pembeli Asli (${state.reviews.length})</h3>
      ${state.reviews.length ? `
        <div style="display:flex;flex-direction:column;gap:10px">
          ${state.reviews.map((r) => `
            <div style="padding:12px;border-radius:14px;border:2px solid var(--line);background:var(--paper)">
              <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
                <strong>${esc(r.reviewer_name)} · ${esc(r.products?.name || r.product_id)}</strong>
                <span>${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
              </div>
              <p style="margin:6px 0">${esc(r.comment)}</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <input type="text" class="field-input" style="flex:1;min-height:38px" data-reply-inp="${esc(r.id)}" value="${esc(r.admin_reply || '')}" placeholder="Tulis balasan resmi CoffeRi...">
                <button type="button" class="btn btn--olive btn--sm" data-save-reply="${esc(r.id)}">Balas</button>
                <button type="button" class="btn btn--outline btn--sm" data-del-review="${esc(r.id)}" style="color:#9e2a2b">Hapus</button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : `<p style="margin:0;opacity:0.78">Belum ada ulasan pembeli asli yang masuk.</p>`}
    </div>
  `;

  host.querySelector('#staffRoleForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sb = await getSupabase();
    const { error } = await sb.rpc('owner_set_user_role', {
      p_email: host.querySelector('#sfEmail').value.trim(),
      p_role: host.querySelector('#sfRole').value
    });
    if (error) { showToast(error.message); return; }
    await loadOwnerExtras();
    renderReviewsAndStaffTab(host);
    showToast('Peran staf berhasil diperbarui!');
  });

  host.querySelectorAll('[data-save-reply]').forEach((b) => {
    b.addEventListener('click', async () => {
      const sb = await getSupabase();
      const id = b.dataset.saveReply;
      const reply = host.querySelector(`[data-reply-inp="${id}"]`)?.value.trim() || '';
      const { error } = await sb.from('reviews').update({ admin_reply: reply || null }).eq('id', id);
      if (error) { showToast(error.message); return; }
      await loadOwnerExtras();
      showToast('Balasan ulasan tersimpan!');
    });
  });

  host.querySelectorAll('[data-del-review]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!confirm('Hapus ulasan ini?')) return;
      const sb = await getSupabase();
      const { error } = await sb.from('reviews').delete().eq('id', b.dataset.delReview);
      if (error) { showToast(error.message); return; }
      await loadOwnerExtras();
      renderReviewsAndStaffTab(host);
      showToast('Ulasan dihapus.');
    });
  });
}

/* ==================== REALTIME SUBSCRIPTION ==================== */
let realtimeChannel = null;
async function startAdminRealtime() {
  const sb = await getSupabase();
  if (!sb || realtimeChannel) return;
  realtimeChannel = sb.channel('cofferi-admin-orders')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, async (payload) => {
      const newOrder = payload.new;
      if (newOrder?.id) state.recentOrderIds.add(newOrder.id);
      playOrderChime();
      showToast(`🔔 Pesanan baru masuk: ${newOrder?.order_number || ''}!`);
      await loadOrders();
      if (state.activeTab === 'orders') renderActiveTab();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders' }, async () => {
      await loadOrders();
      if (state.activeTab === 'orders') renderActiveTab();
    })
    .subscribe();
}

/* ==================== AUTH GATE & BOOT ==================== */
async function renderAuthGate() {
  const gate = document.getElementById('adminAuthGate');
  const app = document.getElementById('adminApp');
  const body = document.getElementById('adminGateBody');
  const fb = document.getElementById('adminGateFeedback');
  const roleBadge = document.getElementById('adminRoleBadge');
  const logoutBtn = document.getElementById('adminLogoutBtn');
  const soundBtn = document.getElementById('adminSoundToggleBtn');

  const auth = await getCurrentUserWithProfile();
  state.user = auth?.user || null;
  state.profile = auth?.profile || null;
  state.role = auth?.profile?.role || null;

  if (state.user && (state.role === 'owner' || state.role === 'cashier')) {
    gate.hidden = true;
    app.hidden = false;
    if (roleBadge) {
      roleBadge.hidden = false;
      roleBadge.textContent = state.role === 'owner' ? '★ Pemilik (Owner)' : '● Kasir (Cashier)';
      roleBadge.className = `role-pill ${state.role === 'owner' ? 'role-pill--owner' : 'role-pill--cashier'}`;
    }
    if (logoutBtn) logoutBtn.hidden = false;
    if (soundBtn) soundBtn.hidden = false;

    document.querySelectorAll('.owner-only').forEach((el) => {
      el.hidden = state.role !== 'owner';
    });

    await Promise.all([loadOrders(), loadProducts(), loadOwnerExtras()]);
    renderActiveTab();
    startAdminRealtime();
    return;
  }

  gate.hidden = false;
  app.hidden = true;
  if (roleBadge) roleBadge.hidden = true;
  if (soundBtn) soundBtn.hidden = true;
  if (logoutBtn) logoutBtn.hidden = !state.user;

  // Logged in as customer -> check if initial Owner claim is still open
  if (state.user) {
    const sb = await getSupabase();
    const { data: hasOwner } = await sb.rpc('has_registered_owner');
    if (hasOwner === false) {
      fb.innerHTML = `<div class="alert-box alert-box--green">Kamu masuk sebagai <strong>${esc(state.user.email)}</strong>. Belum ada Pemilik CoffeRi yang terdaftar di database — klaim akses Pemilik pertama sekarang (permanen &amp; terkunci otomatis setelah diklaim).</div>`;
      body.innerHTML = `<button type="button" class="btn btn--primary" style="width:100%" id="claimOwnerBtn">★ Klaim Akses Pemilik (Owner) CoffeRi</button>`;
      body.querySelector('#claimOwnerBtn')?.addEventListener('click', async () => {
        const { error } = await sb.rpc('claim_initial_owner');
        if (error) { showToast(error.message); return; }
        showToast('Selamat! Kamu resmi menjadi Pemilik (Owner) CoffeRi.');
        renderAuthGate();
      });
    } else {
      fb.innerHTML = `<div class="alert-box alert-box--danger">Akun <strong>${esc(state.user.email)}</strong> berstatus <strong>Pelanggan</strong> dan tidak memiliki izin Admin/Kasir. Minta Pemilik CoffeRi menambahkan emailmu di tab <em>Ulasan &amp; Staf</em>.</div>`;
      body.innerHTML = `<a href="./index.html" class="btn btn--outline" style="width:100%;text-align:center">Kembali ke Halaman Pembeli</a>`;
    }
    return;
  }

  // Not signed in: Email OTP form
  let step = 'email';
  let emailVal = '';
  const paintLogin = () => {
    body.innerHTML = step === 'email' ? `
      <form id="admOtpForm">
        <div class="form-block">
          <label for="admEmail">Email Pemilik / Kasir *</label>
          <input type="email" id="admEmail" class="field-input" value="${esc(emailVal)}" placeholder="mario@email.com" required>
        </div>
        <button type="submit" class="btn btn--primary" style="width:100%" id="admSendBtn">Kirim Kode OTP Login</button>
      </form>
    ` : `
      <form id="admVerifyForm">
        <div class="form-block">
          <label for="admCode">Masukkan 6 Digit Kode OTP (${esc(emailVal)})</label>
          <input type="text" id="admCode" class="field-input" inputmode="numeric" maxlength="8" placeholder="123456" required>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="submit" class="btn btn--primary" style="flex:1" id="admVerifyBtn">Verifikasi &amp; Masuk</button>
          <button type="button" class="btn btn--outline btn--sm" id="admBackBtn">Ganti Email</button>
        </div>
      </form>
    `;

    body.querySelector('#admOtpForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      emailVal = body.querySelector('#admEmail').value.trim();
      const btn = body.querySelector('#admSendBtn');
      if (btn) { btn.disabled = true; btn.textContent = 'Mengirim OTP...'; }
      try {
        await sendEmailOtp(emailVal);
        step = 'verify';
        fb.innerHTML = `<div class="alert-box alert-box--green">Kode OTP login sudah dikirim ke <strong>${esc(emailVal)}</strong>. Cek inbox/spam.</div>`;
        paintLogin();
      } catch (err) {
        showToast(err.message || 'Gagal mengirim OTP.');
        if (btn) { btn.disabled = false; btn.textContent = 'Kirim Kode OTP Login'; }
      }
    });

    body.querySelector('#admBackBtn')?.addEventListener('click', () => {
      step = 'email'; fb.innerHTML = ''; paintLogin();
    });

    body.querySelector('#admVerifyForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = body.querySelector('#admCode').value.trim();
      const btn = body.querySelector('#admVerifyBtn');
      if (btn) { btn.disabled = true; btn.textContent = 'Memverifikasi...'; }
      try {
        await verifyEmailOtp(emailVal, code);
        fb.innerHTML = '';
        renderAuthGate();
      } catch (err) {
        showToast(err.message || 'Kode OTP tidak valid.');
        if (btn) { btn.disabled = false; btn.textContent = 'Verifikasi & Masuk'; }
      }
    });
  };
  paintLogin();
}

function bootAdmin() {
  initAdminTheme();

  document.getElementById('closeAdminModalBtn')?.addEventListener('click', closeAdminModal);
  document.getElementById('adminModalBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'adminModalBackdrop') closeAdminModal();
  });

  document.getElementById('adminLogoutBtn')?.addEventListener('click', async () => {
    await signOutUser();
    showToast('Keluar dari Panel Admin.');
    renderAuthGate();
  });

  const soundBtn = document.getElementById('adminSoundToggleBtn');
  soundBtn?.addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    soundBtn.textContent = state.soundOn ? '🔔 Bunyi Aktif' : '🔕 Bunyi Mati';
    if (state.soundOn) playOrderChime();
  });

  document.querySelectorAll('#adminTabs .admin-tab').forEach((tab) => {
    tab.addEventListener('click', async () => {
      state.activeTab = tab.dataset.tab;
      document.querySelectorAll('#adminTabs .admin-tab').forEach((t) => t.classList.toggle('is-active', t.dataset.tab === state.activeTab));
      if (['reports', 'vouchers', 'settings', 'reviews', 'retention'].includes(state.activeTab)) {
        await loadOwnerExtras();
      }
      renderActiveTab();
    });
  });

  renderAuthGate();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootAdmin);
} else {
  bootAdmin();
}
