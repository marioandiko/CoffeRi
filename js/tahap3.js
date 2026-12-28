/**
 * ============================================================================
 * COFFERI TAHAP 3 — RETENSI PELANGGAN, KARTU HADIAH, PESANAN GRUP & LANGGANAN
 * 1. Stempel Digital (Beli 9 Gratis 1), Poin & Level Member (Seed/Roast/Reserve)
 * 2. Bonus Ulang Tahun, Promo Happy Hour WIB, Pembeli Baru, & Ajak Teman (?ref=)
 * 3. Kartu Hadiah Digital (?hadiah=GIFT-...)
 * 4. Pesanan Grup Realtime lewat 1 Tautan (?grup=GRP-...)
 * 5. Langganan Biji Kopi 1-4 Minggu (Lewati / Jeda / Ganti / Batalkan)
 * ============================================================================
 */

import { COFFERI_CONFIG, COFFERI_PRODUCTS, COFFERI_BEAN_OPTIONS } from '../data/cofferi-data.js';
import { store, formatRp, showToast } from './store.js';
import { getSupabase, updateMyProfile } from './supabase-client.js';
import { getCachedAuthState, refreshAuthIndicator, openBuyerAuthModal } from './buyer-tahap2.js';
import { openCheckoutModal } from './checkout.js';
import { getLang } from './i18n.js';

let modalCtrl = null;
let groupRealtimeChan = null;

export function setTahap3ModalController(ctrl) {
  modalCtrl = ctrl;
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ==================== PERSISTENT TAHAP 3 SESSION CONTEXT ==================== */
export function getActiveReferralCode() {
  return localStorage.getItem('cofferi_ref_code') || '';
}
export function setActiveReferralCode(code) {
  const clean = String(code || '').trim().toUpperCase();
  if (clean) localStorage.setItem('cofferi_ref_code', clean);
  else localStorage.removeItem('cofferi_ref_code');
}
export function getActiveGiftCardCode() {
  return localStorage.getItem('cofferi_gift_code') || '';
}
export function setActiveGiftCardCode(code) {
  const clean = String(code || '').trim().toUpperCase();
  if (clean) localStorage.setItem('cofferi_gift_code', clean);
  else localStorage.removeItem('cofferi_gift_code');
}
export function getActiveGroupCode() {
  return sessionStorage.getItem('cofferi_group_code') || '';
}
export function setActiveGroupCode(code) {
  const clean = String(code || '').trim().toUpperCase();
  if (clean) sessionStorage.setItem('cofferi_group_code', clean);
  else sessionStorage.removeItem('cofferi_group_code');
}

export function getHappyHourStatus() {
  const hh = COFFERI_CONFIG.happyHour || { enabled: true, start: 14, end: 17, discountPct: 15 };
  const now = new Date();
  const hourStr = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false }).format(now);
  const wibHour = Number(hourStr || 12);
  const isActive = Boolean(hh.enabled) && wibHour >= hh.start && wibHour < hh.end;
  return { ...hh, wibHour, isActive };
}

function buildShareUrl(paramKey, val) {
  if (window.location.origin && window.location.origin !== 'null') {
    return `${window.location.origin}${window.location.pathname}?${paramKey}=${encodeURIComponent(val)}`;
  }
  return `?${paramKey}=${encodeURIComponent(val)}`;
}

function stopGroupRealtime() {
  if (groupRealtimeChan) {
    getSupabase().then((sb) => {
      if (sb && groupRealtimeChan) {
        sb.removeChannel(groupRealtimeChan);
        groupRealtimeChan = null;
      }
    });
  }
}

/* ==================== MAIN TAHAP 3 HUB MODAL ==================== */
export async function openLoyaltyHubModal(initialTab = 'member', opts = {}) {
  if (!modalCtrl) return;
  stopGroupRealtime();

  let activeTab = initialTab;
  const en = getLang() === 'en';
  const auth = getCachedAuthState() || await refreshAuthIndicator();

  // Local sub-states
  let ledger = [];
  let mySubs = [];
  let checkedGift = null;
  let giftLookupCode = opts.giftCode || getActiveGiftCardCode() || '';
  let activeGroupCode = opts.groupCode || getActiveGroupCode() || '';
  let activeGroup = null;
  let activeGroupItems = [];
  let lookedUpSub = null;
  let subLookupCode = localStorage.getItem('cofferi_last_sub_code') || '';
  let subLookupWa4 = localStorage.getItem('cofferi_last_sub_wa4') || '';

  const sb = await getSupabase();
  if (sb && auth?.user) {
    const [ledRes, subRes] = await Promise.all([
      sb.from('loyalty_ledger').select('*').eq('user_id', auth.user.id).order('created_at', { ascending: false }).limit(12),
      sb.from('subscriptions').select('*').eq('user_id', auth.user.id).order('created_at', { ascending: false }).limit(10)
    ]);
    ledger = ledRes.data || [];
    mySubs = subRes.data || [];
  }

  async function loadGiftByCode(code) {
    if (!sb || !code.trim()) return;
    const { data } = await sb.rpc('check_gift_card_public', { p_code: code.trim() });
    checkedGift = data || { notFound: true, code: code.trim().toUpperCase() };
  }

  async function loadGroupRoom(code) {
    if (!sb || !code.trim()) return;
    const clean = code.trim().toUpperCase();
    const [gRes, iRes] = await Promise.all([
      sb.from('group_orders').select('*').eq('code', clean).maybeSingle(),
      sb.from('group_order_items').select('*').eq('group_code', clean).order('created_at', { ascending: true })
    ]);
    if (gRes.data) {
      activeGroup = gRes.data;
      activeGroupItems = iRes.data || [];
      activeGroupCode = gRes.data.code;
      setActiveGroupCode(gRes.data.code);
      if (!groupRealtimeChan) {
        groupRealtimeChan = sb.channel(`group-room-${clean}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'group_order_items', filter: `group_code=eq.${clean}` }, async () => {
            const { data } = await sb.from('group_order_items').select('*').eq('group_code', clean).order('created_at', { ascending: true });
            activeGroupItems = data || [];
            if (activeTab === 'group') paintModal();
          })
          .subscribe();
      }
    } else {
      activeGroup = null;
      activeGroupItems = [];
      showToast(en ? 'Group order room not found.' : 'Kode sesi pesanan grup tidak ditemukan.');
    }
  }

  if (initialTab === 'gift' && giftLookupCode) await loadGiftByCode(giftLookupCode);
  if (initialTab === 'group' && activeGroupCode) await loadGroupRoom(activeGroupCode);

  function renderMemberTab() {
    const p = auth?.profile || null;
    const stamps = Number(p?.stamps_count || 0);
    const points = Number(p?.points_balance || 0);
    const lifetime = Number(p?.lifetime_points || 0);
    const tier = p?.member_tier || 'seed';
    const refCode = p?.referral_code || '';
    const hh = getHappyHourStatus();

    const tierMeta = {
      seed: { name: 'Seed Member', mult: '1× Poin', next: 'Roast (500 poin)', pct: Math.min(100, Math.round((lifetime / 500) * 100)) },
      roast: { name: 'Roast Member', mult: '1.25× Poin', next: 'Reserve (1.500 poin)', pct: Math.min(100, Math.round(((lifetime - 500) / 1000) * 100)) },
      reserve: { name: 'Reserve VIP', mult: '1.5× Poin + Akses Micro-Lot', next: 'Level Tertinggi ★', pct: 100 }
    }[tier] || { name: 'Seed Member', mult: '1× Poin', next: 'Roast', pct: 0 };

    return `
      <!-- Promo Happy Hour & Pembeli Baru -->
      <div class="t3-promo-strip">
        <div class="t3-promo-pill ${hh.isActive ? 'is-live' : ''}">
          <strong>${hh.isActive ? (en ? '⚡ HAPPY HOUR LIVE NOW!' : '⚡ HAPPY HOUR AKTIF SEKARANG!') : (en ? '☕ Happy Hour Schedule' : '☕ Promo Happy Hour WIB')}</strong>
          <span>${en ? `${hh.discountPct}% off drinks (${hh.start}:00–${hh.end}:00 WIB)` : `Diskon ${hh.discountPct}% semua minuman (${String(hh.start).padStart(2, '0')}.00–${String(hh.end).padStart(2, '0')}.00 WIB)`}</span>
        </div>
        <div class="t3-promo-pill">
          <strong>${en ? '🎉 First Order Bonus' : '🎉 Promo Pembeli Baru'}</strong>
          <span>${en ? `Auto ${formatRp(COFFERI_CONFIG.newBuyerDiscount || 10000)} off orders ≥ Rp 30.000` : `Otomatis potongan ${formatRp(COFFERI_CONFIG.newBuyerDiscount || 10000)} (pesanan pertama ≥ Rp 30.000)`}</span>
        </div>
      </div>

      ${p ? `
        <!-- Kartu Stempel Digital 9 + 1 -->
        <div class="t3-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <div>
              <strong style="font-family:var(--display);font-size:1.55rem;letter-spacing:0.03em">${en ? 'DIGITAL STAMP CARD · BUY 9 GET 1 FREE' : 'STEMPEL DIGITAL · BELI 9 GRATIS 1'}</strong>
              <div style="font-size:0.82rem;opacity:0.84">${stamps >= 9 ? (en ? 'Ready to redeem 1 FREE drink at checkout!' : 'Penuh! Siap klaim 1 minuman GRATIS saat checkout!') : (en ? `${stamps}/9 stamps collected from completed orders.` : `${stamps} dari 9 stempel terkumpul otomatis setiap pesanan selesai.`)}</div>
            </div>
            <span class="pbadge ${stamps >= 9 ? 'pbadge--match' : 'pbadge--baru'}">${stamps} / 9</span>
          </div>
          <div class="stamp-grid">
            ${Array.from({ length: 10 }, (_, idx) => {
              const isFreeSlot = idx === 9;
              const filled = !isFreeSlot && idx < stamps;
              return `<div class="stamp-cell ${filled ? 'is-filled' : ''} ${isFreeSlot ? 'is-free' : ''}">${isFreeSlot ? (en ? 'FREE!' : 'GRATIS!') : (filled ? '☕' : idx + 1)}</div>`;
            }).join('')}
          </div>
        </div>

        <!-- Poin & Level Member -->
        <div class="t3-two-col">
          <div class="t3-card">
            <span class="bubble-tag bubble-tag--olive">${tierMeta.name} · ${tierMeta.mult}</span>
            <div style="margin-top:8px">
              <strong style="font-family:var(--display);font-size:2.1rem;line-height:1">${points.toLocaleString('id-ID')} ${en ? 'PTS' : 'POIN'}</strong>
              <small style="display:block;opacity:0.8">${en ? `Value: ${formatRp(points * 100)} redeemable at checkout` : `Nilai tukar: ${formatRp(points * 100)} (min. tukar 50 poin di checkout)`}</small>
            </div>
            <div class="free-ship-bar" style="margin-top:10px"><div class="free-ship-bar__fill" style="width:${tierMeta.pct}%"></div></div>
            <small style="display:block;margin-top:4px;font-size:0.74rem;opacity:0.78">Total poin sepanjang waktu: ${lifetime} · Menuju ${tierMeta.next}</small>
          </div>

          <!-- Bonus Ulang Tahun -->
          <div class="t3-card">
            <strong style="font-family:var(--display);font-size:1.35rem">${en ? '🎂 BIRTHDAY REWARD' : '🎂 BONUS ULANG TAHUN'}</strong>
            <p style="margin:4px 0 8px;font-size:0.8rem;opacity:0.85">${en ? 'Set your birthday to unlock a Rp 20.000 personal voucher every birth month.' : 'Isi tanggal lahir (opsional) untuk klaim voucher Rp 20.000 tiap bulan ulang tahunmu.'}</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <input type="date" id="t3BirthDate" class="field-input" style="flex:1;min-width:140px" value="${esc(p.birth_date || '')}">
              <button type="button" class="btn btn--outline btn--sm" id="t3SaveBirthBtn">${en ? 'Save' : 'Simpan'}</button>
            </div>
            <button type="button" class="btn btn--olive btn--sm" id="t3ClaimBdayBtn" style="margin-top:8px;width:100%">${en ? 'Claim Birthday Voucher (Rp 20.000)' : 'Klaim Voucher Ulang Tahun (Rp 20.000)'}</button>
          </div>
        </div>

        <!-- Ajak Teman (Referral) -->
        <div class="t3-card">
          <strong style="font-family:var(--display);font-size:1.4rem">${en ? '🤝 REFER A FRIEND' : '🤝 AJAK TEMAN NGOPI (REFERRAL)'}</strong>
          <p style="margin:4px 0 10px;font-size:0.82rem;opacity:0.86">
            ${en
              ? 'Share your referral link: your friend gets a first-order discount, and you earn +150 bonus points (Rp 15.000 value) once their order completes!'
              : 'Bagikan kode/tautan di bawah: temanmu dapat potongan pesanan pertama, dan kamu otomatis mendapat +150 poin (senilai Rp 15.000) saat pesanan mereka selesai!'}
          </p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <code class="t3-code-box">${esc(refCode)}</code>
            <button type="button" class="btn btn--primary btn--sm" id="t3CopyRefBtn">${en ? 'Copy Referral Link' : 'Salin Tautan Referral'}</button>
            <a href="https://wa.me/?text=${encodeURIComponent(`Yuk cobain kopi kebun sendiri CoffeRi! Pakai tautan referral-ku (${refCode}) untuk potongan pesanan pertama: ${buildShareUrl('ref', refCode)}`)}" target="_blank" rel="noopener noreferrer" class="btn btn--olive btn--sm">WhatsApp</a>
          </div>
        </div>

        ${ledger.length ? `
          <div class="t3-card">
            <strong style="font-size:0.8rem;text-transform:uppercase;letter-spacing:0.06em">${en ? 'Recent Loyalty Activity' : 'Riwayat Stempel & Poin Terbaru'}</strong>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;font-size:0.8rem">
              ${ledger.map((l) => `
                <div style="display:flex;justify-content:space-between;gap:8px;border-bottom:1px dashed var(--line);padding-bottom:5px">
                  <span>${esc(l.note)}</span>
                  <strong style="white-space:nowrap">${l.points_delta ? `${l.points_delta > 0 ? '+' : ''}${l.points_delta} poin` : ''}${l.stamps_delta ? ` · ${l.stamps_delta > 0 ? '+' : ''}${l.stamps_delta} stempel` : ''}</strong>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      ` : `
        <div class="t3-card" style="text-align:center">
          <div class="stamp-grid" style="max-width:440px;margin:0 auto 12px">
            ${Array.from({ length: 10 }, (_, idx) => `<div class="stamp-cell ${idx < 3 ? 'is-filled' : ''} ${idx === 9 ? 'is-free' : ''}">${idx === 9 ? (en ? 'FREE!' : 'GRATIS!') : (idx < 3 ? '☕' : idx + 1)}</div>`).join('')}
          </div>
          <h4 style="margin:0 0 6px;font-family:var(--display);font-size:1.75rem">${en ? 'COLLECT 9 STAMPS, GET 1 FREE DRINK + POINTS' : 'KUMPULKAN 9 STEMPEL GRATIS 1 + POIN MEMBER'}</h4>
          <p style="margin:0 0 14px;font-size:0.86rem;max-width:520px;margin-inline:auto">
            ${en
              ? 'Guest checkout is always open! Sign in optionally with free Email OTP to collect Buy-9-Get-1 digital stamps, earn Seed → Roast → Reserve member points, unlock birthday vouchers, and get your referral link.'
              : 'Belanja tetap bisa tanpa akun. Masuk opsional via Email OTP gratis bila ingin mengumpulkan stempel 9+1, naik level Seed → Roast → Reserve, klaim hadiah ulang tahun, dan dapat tautan Ajak Teman.'}
          </p>
          <button type="button" class="btn btn--primary" id="t3GoLoginBtn">${en ? 'Sign In via Email OTP (Free)' : 'Masuk via Email OTP (Gratis)'}</button>
        </div>
      `}
    `;
  }

  function renderGiftTab() {
    const nominals = [50000, 100000, 200000, 300000];
    return `
      <div class="t3-two-col">
        <div class="t3-card">
          <strong style="font-family:var(--display);font-size:1.5rem">${en ? '🎁 SEND A DIGITAL GIFT CARD' : '🎁 BUAT KARTU HADIAH DIGITAL'}</strong>
          <p style="margin:4px 0 10px;font-size:0.8rem;opacity:0.85">
            ${en ? 'Share CoffeRi digital credit with friends, colleagues, or family. Activated immediately after payment verification.' : 'Kirim saldo kopi CoffeRi lengkap dengan kartu ucapan editorial. Saldo langsung aktif setelah konfirmasi pembayaran.'}
          </p>
          <form id="t3GiftCreateForm">
            <div class="form-block" style="margin-bottom:8px">
              <label>${en ? 'Select Value' : 'Pilih Nominal'}</label>
              <select id="gcAmount" class="field-select">
                ${nominals.map((n) => `<option value="${n}">${formatRp(n)}</option>`).join('')}
              </select>
            </div>
            <div class="form-block" style="margin-bottom:8px">
              <label>${en ? 'Your Name *' : 'Nama Pengirim *'}</label>
              <input type="text" id="gcSender" class="field-input" value="${esc(auth?.profile?.full_name || '')}" placeholder="Contoh: Mario" required>
            </div>
            <div class="form-block" style="margin-bottom:8px">
              <label>${en ? 'Recipient Name *' : 'Nama Penerima *'}</label>
              <input type="text" id="gcRecipient" class="field-input" placeholder="Contoh: Nadia" required>
            </div>
            <div class="form-block" style="margin-bottom:10px">
              <label>${en ? 'Personal Message' : 'Ucapan Singkat'}</label>
              <textarea id="gcMessage" style="min-height:56px" placeholder="Selamat ulang tahun! Nikmati segelas Kopi Gula Aren dari CoffeRi."></textarea>
            </div>
            <button type="submit" class="btn btn--primary" style="width:100%" id="gcCreateBtn">${en ? 'Create Digital Gift Card' : 'Buat Kartu Hadiah Digital'}</button>
          </form>
        </div>

        <div class="t3-card">
          <strong style="font-family:var(--display);font-size:1.5rem">${en ? '💳 CHECK / REDEEM GIFT CARD' : '💳 CEK SALDO & TEBUS KARTU HADIAH'}</strong>
          <form id="t3GiftCheckForm" style="display:flex;gap:8px;margin-top:10px">
            <input type="text" id="gcCheckInput" class="field-input" value="${esc(giftLookupCode)}" placeholder="GIFT-XXXXXX" required>
            <button type="submit" class="btn btn--olive btn--sm">${en ? 'Check' : 'Cek'}</button>
          </form>

          ${checkedGift && !checkedGift.notFound ? `
            <div class="gift-visual-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <span style="font-size:0.72rem;font-weight:800;letter-spacing:0.12em;text-transform:uppercase">CoffeRi Gift Card</span>
                <span class="pbadge ${checkedGift.status === 'active' ? 'pbadge--match' : 'pbadge--musiman'}">${esc(checkedGift.status === 'active' ? 'AKTIF' : (checkedGift.status === 'pending_payment' ? 'MENUNGGU BAYAR' : checkedGift.status.toUpperCase()))}</span>
              </div>
              <div style="font-family:var(--display);font-size:2.2rem;margin:8px 0 4px">${formatRp(checkedGift.balance)}</div>
              <div style="font-size:0.82rem"><strong>Untuk:</strong> ${esc(checkedGift.recipient_name)} · <strong>Dari:</strong> ${esc(checkedGift.sender_name)}</div>
              ${checkedGift.message ? `<p style="margin:6px 0 0;font-style:italic;font-size:0.8rem">"${esc(checkedGift.message)}"</p>` : ''}
              <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px dashed rgba(241,236,226,0.35);padding-top:8px">
                <code style="font-weight:800;letter-spacing:0.08em">${esc(checkedGift.code)}</code>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <button type="button" class="btn btn--outline btn--sm" id="gcCopyLinkBtn" style="background:#F1ECE2;color:#514240">${en ? 'Copy Link' : 'Salin Tautan'}</button>
                  ${checkedGift.status === 'active' && checkedGift.balance > 0 ? `<button type="button" class="btn btn--olive btn--sm" id="gcApplyCheckoutBtn">${en ? 'Use at Checkout' : 'Pakai di Checkout'}</button>` : ''}
                  ${checkedGift.status === 'pending_payment' ? `<a href="https://wa.me/${COFFERI_CONFIG.whatsappNumber}?text=${encodeURIComponent(`Halo CoffeRi! Saya ingin mengaktifkan Kartu Hadiah Digital *${checkedGift.code}* senilai ${formatRp(checkedGift.initial_amount)} untuk ${checkedGift.recipient_name}.`)}" target="_blank" rel="noopener noreferrer" class="btn btn--olive btn--sm">Konfirmasi WA</a>` : ''}
                </div>
              </div>
            </div>
          ` : (checkedGift?.notFound ? `<div class="alert-box alert-box--danger" style="margin-top:10px">Kode kartu hadiah <strong>${esc(checkedGift.code)}</strong> tidak ditemukan.</div>` : `
            <p style="margin-top:12px;font-size:0.82rem;opacity:0.78">${en ? 'Enter a GIFT-XXXXXX code to view balance, message, and apply it directly to your order.' : 'Masukkan kode GIFT-XXXXXX untuk melihat sisa saldo, pesan ucapan, dan memakainya langsung di checkout.'}</p>
          `)}
        </div>
      </div>
    `;
  }

  function renderGroupTab() {
    const availProducts = COFFERI_PRODUCTS.filter((p) => p.stock > 0 && p.badge !== 'Habis');
    // Group by participant for split-bill summary
    const byPerson = new Map();
    let groupTotal = 0;
    activeGroupItems.forEach((it) => {
      const line = Number(it.unit_price) * Number(it.qty);
      groupTotal += line;
      if (!byPerson.has(it.participant_name)) byPerson.set(it.participant_name, { total: 0, items: [] });
      const entry = byPerson.get(it.participant_name);
      entry.total += line;
      entry.items.push(it);
    });

    return `
      ${!activeGroup ? `
        <div class="t3-two-col">
          <div class="t3-card">
            <strong style="font-family:var(--display);font-size:1.5rem">${en ? '👥 START A GROUP ORDER' : '👥 BUAT PESANAN GRUP (1 TAUTAN)'}</strong>
            <p style="margin:4px 0 10px;font-size:0.82rem;opacity:0.85">
              ${en ? 'Share one link with your office or friends — everyone picks their own drink live in real time, then check out together!' : 'Buat 1 tautan untuk teman kantor atau nongkrong — semua orang bisa memilih kopinya sendiri secara real-time, lalu kamu checkout sekaligus!'}
            </p>
            <form id="t3GroupCreateForm">
              <div class="form-block" style="margin-bottom:8px">
                <label>${en ? 'Host Name *' : 'Nama Pembuat Grup *'}</label>
                <input type="text" id="grpHostName" class="field-input" value="${esc(auth?.profile?.full_name || '')}" placeholder="Contoh: Mario" required>
              </div>
              <div class="form-block" style="margin-bottom:10px">
                <label>${en ? 'Session Title' : 'Nama Sesi / Kantor'}</label>
                <input type="text" id="grpTitle" class="field-input" placeholder="Contoh: Ngopi Sore Tim Desain">
              </div>
              <button type="submit" class="btn btn--primary" style="width:100%" id="grpCreateBtn">${en ? 'Create Shared Group Link' : 'Buat Tautan Grup Realtime'}</button>
            </form>
          </div>

          <div class="t3-card">
            <strong style="font-family:var(--display);font-size:1.5rem">${en ? '🔗 JOIN EXISTING GROUP' : '🔗 GABUNG KE GRUP TEMAN'}</strong>
            <p style="margin:4px 0 10px;font-size:0.82rem;opacity:0.85">${en ? 'Have a GRP-XXXXXX code from your friend? Enter it below.' : 'Punya kode GRP-XXXXXX dari temanmu? Masukkan di bawah ini.'}</p>
            <form id="t3GroupJoinForm" style="display:flex;gap:8px">
              <input type="text" id="grpJoinCode" class="field-input" placeholder="GRP-XXXXXX" required>
              <button type="submit" class="btn btn--olive btn--sm">${en ? 'Join' : 'Gabung'}</button>
            </form>
          </div>
        </div>
      ` : `
        <div class="t3-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
            <div>
              <span class="bubble-tag bubble-tag--olive">● Realtime · ${esc(activeGroup.code)}</span>
              <h4 style="margin:6px 0 2px;font-family:var(--display);font-size:1.7rem">${esc(activeGroup.title)}</h4>
              <small style="opacity:0.8">Host: <strong>${esc(activeGroup.host_name)}</strong> · Status: <strong>${esc(activeGroup.status)}</strong></small>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn btn--outline btn--sm" id="grpCopyLinkBtn">${en ? 'Copy Group Link' : 'Salin Tautan Grup'}</button>
              <a href="https://wa.me/?text=${encodeURIComponent(`Yuk titip kopi bareng di sesi *${activeGroup.title}* (CoffeRi)! Klik tautan ini buat pilih menumu: ${buildShareUrl('grup', activeGroup.code)}`)}" target="_blank" rel="noopener noreferrer" class="btn btn--olive btn--sm">Undang via WA</a>
              <button type="button" class="btn btn--outline btn--sm" id="grpLeaveRoomBtn">${en ? 'Switch Room' : 'Ganti Grup'}</button>
            </div>
          </div>

          <!-- Tambah Menu Peserta -->
          ${activeGroup.status === 'open' ? `
            <form id="t3GroupAddItemForm" class="t3-group-add-grid">
              <input type="text" id="giPerson" class="field-input" placeholder="${en ? 'Your name *' : 'Namamu *'}" value="${esc(localStorage.getItem('cofferi_grp_me') || auth?.profile?.full_name || '')}" required>
              <select id="giProduct" class="field-select">
                ${availProducts.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} · ${formatRp(p.price)}</option>`).join('')}
              </select>
              <input type="number" id="giQty" class="field-input" min="1" max="10" value="1" aria-label="Jumlah">
              <input type="text" id="giNote" class="field-input" placeholder="${en ? 'Note (less sugar, iced...)' : 'Catatan (gula 50%, es sedikit...)'}">
              <button type="submit" class="btn btn--primary btn--sm" id="giAddBtn">${en ? '+ Add My Order' : '+ Tambah Pilihanmu'}</button>
            </form>
          ` : `<div class="alert-box" style="margin-top:10px">Sesi grup ini sudah di-checkout oleh Host.</div>`}

          <!-- Rekap Patungan Per Orang -->
          <div style="margin-top:14px">
            <strong style="font-size:0.8rem;text-transform:uppercase;letter-spacing:0.06em">${en ? `Split-Bill Summary (${activeGroupItems.length} items)` : `Rekap Patungan Per Orang (${activeGroupItems.length} item)`}</strong>
            ${byPerson.size ? `
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;max-height:220px;overflow-y:auto">
                ${Array.from(byPerson.entries()).map(([person, data]) => `
                  <div style="padding:10px 12px;border-radius:12px;border:1.5px solid var(--line);background:var(--paper)">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                      <strong>👤 ${esc(person)}</strong>
                      <strong style="color:var(--olive)">${formatRp(data.total)}</strong>
                    </div>
                    ${data.items.map((it) => `
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:0.8rem;padding:2px 0">
                        <span>${it.qty}× ${esc(it.product_name)}${it.item_note ? ` <em>(${esc(it.item_note)})</em>` : ''}</span>
                        ${activeGroup.status === 'open' ? `<button type="button" class="btn btn--outline btn--sm" style="min-height:28px;padding:0 8px;font-size:0.7rem" data-rm-grp-item="${esc(it.id)}">✕</button>` : ''}
                      </div>
                    `).join('')}
                  </div>
                `).join('')}
              </div>
              <div class="summary-row summary-row--total" style="margin-top:10px">
                <span>Total Grup</span>
                <span>${formatRp(groupTotal)}</span>
              </div>
              ${activeGroup.status === 'open' ? `
                <button type="button" class="btn btn--primary" style="width:100%;margin-top:10px" id="grpHostCheckoutBtn">
                  ${en ? `Load All ${activeGroupItems.length} Items to Checkout` : `Checkout Semua (${activeGroupItems.length} Item) Sekarang`} · ${formatRp(groupTotal)}
                </button>
              ` : ''}
            ` : `<p style="font-size:0.84rem;opacity:0.78;margin-top:8px">${en ? 'No items yet. Add your first drink above or share the link!' : 'Belum ada pilihan masuk. Tambahkan kopimu di atas atau bagikan tautan grup ke teman!'}</p>`}
          </div>
        </div>
      `}
    `;
  }

  function renderSubsTab() {
    const beans = COFFERI_PRODUCTS.filter((p) => p.category === 'kopi-kemasan' && p.stock > 0 && p.badge !== 'Habis');
    const allSubsToShow = lookedUpSub
      ? [lookedUpSub, ...mySubs.filter((s) => s.sub_code !== lookedUpSub.sub_code)]
      : mySubs;

    return `
      <div class="t3-two-col">
        <div class="t3-card">
          <strong style="font-family:var(--display);font-size:1.5rem">${en ? '📦 COFFEE BEAN SUBSCRIPTION (10% OFF)' : '📦 LANGGANAN BIJI KOPI (HEMAT 10%)'}</strong>
          <p style="margin:4px 0 10px;font-size:0.8rem;opacity:0.85">
            ${en ? 'Fresh-roasted Nusantara beans delivered every 1–4 weeks. Skip, pause, swap beans, or cancel anytime.' : 'Biji kopi sangrai segar dikirim rutin tiap 1–4 minggu. Bebas dilewati, dijeda, diganti biji/gilingan, atau dibatalkan kapan saja.'}
          </p>
          <form id="t3SubCreateForm">
            <div class="form-block" style="margin-bottom:8px">
              <label>${en ? 'Choose Coffee Bean' : 'Pilih Biji Kopi Nusantara'}</label>
              <select id="subProd" class="field-select">
                ${beans.map((b) => `<option value="${esc(b.id)}">${esc(b.name)} (250g: ${formatRp(Math.round(b.price * 0.9))})</option>`).join('')}
              </select>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
              <div class="form-block" style="margin:0">
                <label>${en ? 'Weight' : 'Ukuran'}</label>
                <select id="subSize" class="field-select">
                  <option value="250g" selected>250g</option>
                  <option value="500g">500g</option>
                  <option value="1kg">1 kg</option>
                </select>
              </div>
              <div class="form-block" style="margin:0">
                <label>${en ? 'Frequency' : 'Frekuensi'}</label>
                <select id="subInterval" class="field-select">
                  <option value="1">${en ? 'Every 1 week' : 'Tiap 1 minggu'}</option>
                  <option value="2" selected>${en ? 'Every 2 weeks' : 'Tiap 2 minggu'}</option>
                  <option value="3">${en ? 'Every 3 weeks' : 'Tiap 3 minggu'}</option>
                  <option value="4">${en ? 'Every 4 weeks' : 'Tiap 4 minggu'}</option>
                </select>
              </div>
            </div>
            <div class="form-block" style="margin-bottom:8px">
              <label>${en ? 'Grind Size' : 'Ukuran Gilingan'}</label>
              <select id="subGrind" class="field-select">
                ${COFFERI_BEAN_OPTIONS.grinds.map((g) => `<option value="${esc(g.id)}">${esc(g.label)}</option>`).join('')}
              </select>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
              <input type="text" id="subName" class="field-input" value="${esc(auth?.profile?.full_name || '')}" placeholder="${en ? 'Full Name *' : 'Nama Lengkap *'}" required>
              <input type="tel" id="subWa" class="field-input" value="${esc(auth?.profile?.phone_wa || '')}" placeholder="WhatsApp *" required>
            </div>
            <textarea id="subAddr" class="field-input" style="min-height:60px;margin-bottom:8px;width:100%" placeholder="${en ? 'Full delivery address *' : 'Alamat kirim rutin *'}" required>${esc(auth?.profile?.default_address || '')}</textarea>
            <button type="submit" class="btn btn--primary" style="width:100%" id="subCreateBtn">${en ? 'Start Flexible Subscription' : 'Aktifkan Langganan Fleksibel'}</button>
          </form>
        </div>

        <div class="t3-card">
          <strong style="font-family:var(--display);font-size:1.5rem">${en ? '⚙ MANAGE MY SUBSCRIPTION' : '⚙ KELOLA LANGGANAN SAYA'}</strong>
          <form id="t3SubLookupForm" style="display:grid;grid-template-columns:1fr 96px auto;gap:6px;margin-top:8px">
            <input type="text" id="subCodeInp" class="field-input" value="${esc(subLookupCode)}" placeholder="SUB-XXXXXX" required>
            <input type="tel" id="subWa4Inp" class="field-input" maxlength="4" value="${esc(subLookupWa4)}" placeholder="4 WA" required>
            <button type="submit" class="btn btn--olive btn--sm">${en ? 'Find' : 'Cari'}</button>
          </form>

          ${allSubsToShow.length ? `
            <div style="display:flex;flex-direction:column;gap:10px;margin-top:12px">
              ${allSubsToShow.map((s) => `
                <div style="padding:12px;border-radius:14px;border:2px solid var(--brown);background:var(--paper)">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                    <strong>${esc(s.sub_code)}</strong>
                    <span class="pbadge ${s.status === 'active' ? 'pbadge--match' : (s.status === 'paused' ? 'pbadge--musiman' : 'pbadge--habis')}">${esc(s.status.toUpperCase())}</span>
                  </div>
                  <div style="margin-top:4px;font-weight:800">${esc(s.product_name)} (${esc(s.size_id)} · ${esc(s.grind_id)})</div>
                  <div style="font-size:0.78rem;opacity:0.84">Tiap ${s.interval_weeks} minggu · <strong>${formatRp(s.price_per_delivery)}</strong>/kirim · Kirim berikut: <strong>${esc(s.next_delivery_date)}</strong></div>
                  ${s.status !== 'cancelled' ? `
                    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
                      <button type="button" class="btn btn--outline btn--sm" data-sub-act="skip" data-sub-code="${esc(s.sub_code)}">⏭ Lewati</button>
                      <button type="button" class="btn btn--outline btn--sm" data-sub-act="${s.status === 'paused' ? 'resume' : 'pause'}" data-sub-code="${esc(s.sub_code)}">${s.status === 'paused' ? '▶ Lanjutkan' : '⏸ Jeda'}</button>
                      <button type="button" class="btn btn--olive btn--sm" data-sub-swap="${esc(s.sub_code)}">🔄 Ganti Biji/Jadwal</button>
                      <button type="button" class="btn btn--outline btn--sm" style="color:#9e2a2b" data-sub-act="cancel" data-sub-code="${esc(s.sub_code)}">✕ Batal</button>
                    </div>
                  ` : ''}
                </div>
              `).join('')}
            </div>
          ` : `<p style="margin-top:12px;font-size:0.82rem;opacity:0.78">${en ? 'Enter your SUB-XXXXXX code + last 4 WhatsApp digits (or sign in) to skip, pause, swap, or cancel anytime.' : 'Masukkan kode SUB-XXXXXX + 4 digit terakhir WA (atau masuk akun) untuk melewati, menjeda, mengganti biji, atau membatalkan langganan.'}</p>`}
        </div>
      </div>
    `;
  }

  function paintModal() {
    const tabs = [
      { id: 'member', label: en ? '★ Member 9+1 & Points' : '★ Member 9+1 & Poin' },
      { id: 'gift', label: en ? '🎁 Gift Card' : '🎁 Kartu Hadiah' },
      { id: 'group', label: en ? '👥 Group Order' : '👥 Pesanan Grup' },
      { id: 'subs', label: en ? '📦 Subscriptions' : '📦 Langganan Biji' }
    ];
    let content = '';
    if (activeTab === 'member') content = renderMemberTab();
    else if (activeTab === 'gift') content = renderGiftTab();
    else if (activeTab === 'group') content = renderGroupTab();
    else content = renderSubsTab();

    const bodyHtml = `
      <div class="opt-pills" style="margin-bottom:14px">
        ${tabs.map((t) => `<button type="button" class="opt-pill ${activeTab === t.id ? 'is-selected' : ''}" data-t3-tab="${t.id}">${t.label}</button>`).join('')}
      </div>
      <div id="t3TabStage">${content}</div>
    `;

    modalCtrl.open({
      title: en ? 'CoffeRi Club · Loyalty, Gifts, Group & Subscriptions' : 'CoffeRi Club · Member, Hadiah, Grup & Langganan',
      size: 'lg',
      bodyHtml,
      footHtml: `<button type="button" class="btn btn--outline btn--sm" id="t3CloseBtn">${en ? 'Close' : 'Tutup'}</button>`,
      onReady: (bEl, fEl) => {
        fEl.querySelector('#t3CloseBtn')?.addEventListener('click', () => { stopGroupRealtime(); modalCtrl.close(); });
        bEl.querySelectorAll('[data-t3-tab]').forEach((btn) => {
          btn.addEventListener('click', () => {
            activeTab = btn.dataset.t3Tab;
            paintModal();
          });
        });

        // --- Member Tab handlers ---
        bEl.querySelector('#t3GoLoginBtn')?.addEventListener('click', () => { stopGroupRealtime(); openBuyerAuthModal(); });
        bEl.querySelector('#t3SaveBirthBtn')?.addEventListener('click', async () => {
          const bd = bEl.querySelector('#t3BirthDate')?.value || '';
          if (!bd) { showToast('Pilih tanggal lahirmu dulu ya.'); return; }
          try {
            const p = auth?.profile || {};
            await updateMyProfile({ full_name: p.full_name || '', phone_wa: p.phone_wa || '', default_address: p.default_address || '', birth_date: bd });
            await refreshAuthIndicator();
            showToast('Tanggal lahir tersimpan! Bonus ulang tahun aktif di bulan lahirmu.');
          } catch (err) { showToast(err.message); }
        });
        bEl.querySelector('#t3ClaimBdayBtn')?.addEventListener('click', async () => {
          if (!sb) return;
          const { data, error } = await sb.rpc('claim_birthday_bonus');
          if (error) { showToast(error.message); return; }
          navigator.clipboard?.writeText(data.voucher_code).catch(() => {});
          showToast(`Selamat ulang tahun! Voucher ${data.voucher_code} (Rp 20.000) disalin!`);
        });
        bEl.querySelector('#t3CopyRefBtn')?.addEventListener('click', () => {
          const ref = auth?.profile?.referral_code || '';
          const link = buildShareUrl('ref', ref);
          navigator.clipboard?.writeText(link).catch(() => {});
          showToast(`Tautan referral ${ref} disalin! Siap bagikan ke teman.`);
        });

        // --- Gift Card handlers ---
        bEl.querySelector('#t3GiftCreateForm')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!sb) { showToast('Koneksi server belum siap.'); return; }
          const btn = bEl.querySelector('#gcCreateBtn');
          if (btn) btn.disabled = true;
          const { data, error } = await sb.rpc('create_gift_card_request', {
            p_sender_name: bEl.querySelector('#gcSender').value.trim(),
            p_recipient_name: bEl.querySelector('#gcRecipient').value.trim(),
            p_amount: parseInt(bEl.querySelector('#gcAmount').value, 10),
            p_message: bEl.querySelector('#gcMessage').value.trim()
          });
          if (btn) btn.disabled = false;
          if (error) { showToast(error.message); return; }
          checkedGift = data;
          giftLookupCode = data.code;
          showToast(`Kartu Hadiah ${data.code} berhasil dibuat!`);
          paintModal();
        });
        bEl.querySelector('#t3GiftCheckForm')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          giftLookupCode = bEl.querySelector('#gcCheckInput').value.trim().toUpperCase();
          await loadGiftByCode(giftLookupCode);
          paintModal();
        });
        bEl.querySelector('#gcCopyLinkBtn')?.addEventListener('click', () => {
          if (!checkedGift?.code) return;
          navigator.clipboard?.writeText(buildShareUrl('hadiah', checkedGift.code)).catch(() => {});
          showToast(`Tautan Kartu Hadiah ${checkedGift.code} disalin!`);
        });
        bEl.querySelector('#gcApplyCheckoutBtn')?.addEventListener('click', () => {
          if (!checkedGift?.code) return;
          setActiveGiftCardCode(checkedGift.code);
          showToast(`Kartu Hadiah ${checkedGift.code} siap dipakai saat checkout!`);
          if (store.cart.length > 0) { stopGroupRealtime(); openCheckoutModal(); }
        });

        // --- Group Order handlers ---
        bEl.querySelector('#t3GroupCreateForm')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!sb) return;
          const { data, error } = await sb.rpc('create_group_order', {
            p_host_name: bEl.querySelector('#grpHostName').value.trim(),
            p_title: bEl.querySelector('#grpTitle').value.trim() || 'Pesanan Grup CoffeRi'
          });
          if (error) { showToast(error.message); return; }
          await loadGroupRoom(data.code);
          showToast(`Grup ${data.code} dibuat! Bagikan tautannya ke teman.`);
          paintModal();
        });
        bEl.querySelector('#t3GroupJoinForm')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          await loadGroupRoom(bEl.querySelector('#grpJoinCode').value.trim());
          paintModal();
        });
        bEl.querySelector('#grpCopyLinkBtn')?.addEventListener('click', () => {
          if (!activeGroup?.code) return;
          navigator.clipboard?.writeText(buildShareUrl('grup', activeGroup.code)).catch(() => {});
          showToast(`Tautan Grup ${activeGroup.code} disalin!`);
        });
        bEl.querySelector('#grpLeaveRoomBtn')?.addEventListener('click', () => {
          stopGroupRealtime();
          activeGroup = null; activeGroupItems = []; setActiveGroupCode('');
          paintModal();
        });
        bEl.querySelector('#t3GroupAddItemForm')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!sb || !activeGroup) return;
          const person = bEl.querySelector('#giPerson').value.trim();
          localStorage.setItem('cofferi_grp_me', person);
          const pid = bEl.querySelector('#giProduct').value;
          const qty = parseInt(bEl.querySelector('#giQty').value || '1', 10);
          const note = bEl.querySelector('#giNote').value.trim();
          const { data, error } = await sb.rpc('add_group_order_item', {
            p_group_code: activeGroup.code,
            p_participant_name: person,
            p_product_id: pid,
            p_variant_label: `Grup · ${person}`,
            p_options_json: {},
            p_qty: qty,
            p_item_note: note
          });
          if (error) { showToast(error.message); return; }
          if (!activeGroupItems.some((x) => x.id === data.id)) activeGroupItems.push(data);
          showToast(`Pesanan ${person} masuk ke grup!`);
          paintModal();
        });
        bEl.querySelectorAll('[data-rm-grp-item]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            if (!sb || !activeGroup) return;
            await sb.rpc('remove_group_order_item', { p_group_code: activeGroup.code, p_item_id: btn.dataset.rmGrpItem });
            activeGroupItems = activeGroupItems.filter((x) => x.id !== btn.dataset.rmGrpItem);
            paintModal();
          });
        });
        bEl.querySelector('#grpHostCheckoutBtn')?.addEventListener('click', () => {
          if (!activeGroup || !activeGroupItems.length) return;
          store.clearCart();
          activeGroupItems.forEach((it) => {
            store.addToCart({
              productId: it.product_id,
              name: it.product_name,
              category: it.category,
              image: it.image || './assets/images/prod-empat-lawang.webp',
              unitPrice: Number(it.unit_price),
              variantLabel: `${it.variant_label} (👤 ${it.participant_name})`,
              options: it.options_json || {},
              note: it.item_note ? `[${it.participant_name}] ${it.item_note}` : `Pesanan: ${it.participant_name}`,
              signature: `grp::${it.id}`,
              qty: Number(it.qty)
            });
          });
          setActiveGroupCode(activeGroup.code);
          stopGroupRealtime();
          showToast(`${activeGroupItems.length} item grup masuk ke keranjang!`);
          openCheckoutModal();
        });

        // --- Subscription handlers ---
        bEl.querySelector('#t3SubCreateForm')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!sb) return;
          const btn = bEl.querySelector('#subCreateBtn');
          if (btn) btn.disabled = true;
          const waVal = bEl.querySelector('#subWa').value.trim();
          const { data, error } = await sb.rpc('create_subscription', {
            p_customer_name: bEl.querySelector('#subName').value.trim(),
            p_customer_wa: waVal,
            p_delivery_address: bEl.querySelector('#subAddr').value.trim(),
            p_product_id: bEl.querySelector('#subProd').value,
            p_size_id: bEl.querySelector('#subSize').value,
            p_grind_id: bEl.querySelector('#subGrind').value,
            p_interval_weeks: parseInt(bEl.querySelector('#subInterval').value, 10)
          });
          if (btn) btn.disabled = false;
          if (error) { showToast(error.message); return; }
          lookedUpSub = data;
          subLookupCode = data.sub_code;
          subLookupWa4 = waVal.replace(/\D/g, '').slice(-4);
          localStorage.setItem('cofferi_last_sub_code', subLookupCode);
          localStorage.setItem('cofferi_last_sub_wa4', subLookupWa4);
          showToast(`Langganan ${data.sub_code} aktif! Kirim berikutnya: ${data.next_delivery_date}`);
          paintModal();
        });
        bEl.querySelector('#t3SubLookupForm')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!sb) return;
          subLookupCode = bEl.querySelector('#subCodeInp').value.trim().toUpperCase();
          subLookupWa4 = bEl.querySelector('#subWa4Inp').value.trim();
          const { data } = await sb.rpc('lookup_subscription_public', { p_sub_code: subLookupCode, p_wa_last4: subLookupWa4 });
          if (!data) { showToast('Kode langganan atau 4 digit WA tidak cocok.'); return; }
          lookedUpSub = data;
          localStorage.setItem('cofferi_last_sub_code', subLookupCode);
          localStorage.setItem('cofferi_last_sub_wa4', subLookupWa4);
          paintModal();
        });
        bEl.querySelectorAll('[data-sub-act]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            if (!sb) return;
            const act = btn.dataset.subAct;
            const code = btn.dataset.subCode;
            if (act === 'cancel' && !confirm(`Batalkan langganan ${code}?`)) return;
            const { data, error } = await sb.rpc('manage_subscription', {
              p_sub_code: code, p_wa_last4: subLookupWa4, p_action: act
            });
            if (error) { showToast(error.message); return; }
            lookedUpSub = data;
            mySubs = mySubs.map((s) => s.sub_code === code ? { ...s, ...data } : s);
            const labels = { skip: 'Pengiriman berikutnya dilewati!', pause: 'Langganan dijeda sementara.', resume: 'Langganan dilanjutkan kembali!', cancel: 'Langganan dibatalkan.' };
            showToast(labels[act] || 'Langganan diperbarui!');
            paintModal();
          });
        });
        bEl.querySelectorAll('[data-sub-swap]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const code = btn.dataset.subSwap;
            const beans = COFFERI_PRODUCTS.filter((p) => p.category === 'kopi-kemasan' && p.stock > 0);
            const cur = allSubsToShow.find((s) => s.sub_code === code);
            if (!cur || !beans.length) return;
            const nextIdx = (beans.findIndex((b) => b.id === cur.product_id) + 1) % beans.length;
            const nextBean = beans[nextIdx];
            const nextInterval = (Number(cur.interval_weeks) % 4) + 1;
            const { data, error } = await sb.rpc('manage_subscription', {
              p_sub_code: code, p_wa_last4: subLookupWa4, p_action: 'swap',
              p_product_id: nextBean.id, p_size_id: cur.size_id, p_grind_id: cur.grind_id, p_interval_weeks: nextInterval
            });
            if (error) { showToast(error.message); return; }
            lookedUpSub = data;
            mySubs = mySubs.map((s) => s.sub_code === code ? { ...s, ...data } : s);
            showToast(`Diganti ke ${data.product_name} (tiap ${data.interval_weeks} minggu)!`);
            paintModal();
          });
        });
      }
    });
  }

  paintModal();
}
