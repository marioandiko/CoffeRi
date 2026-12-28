/**
 * ============================================================================
 * COFFERI — DARK ESPRESSO LUXURY ENGINE
 * - 3D Dark-Studio Hero Switcher (01 / 02 / 03 + circular cup thumbnails)
 * - Terhubung penuh ke Supabase Live Catalog, create-order & Lacak Pesanan
 * - Checkout 1 halaman tanpa login -> tersimpan ke Panel Admin & kirim ke WA
 * ============================================================================
 */

import {
  COFFERI_CONFIG,
  COFFERI_PRODUCTS,
  COFFERI_DRINK_OPTIONS,
  COFFERI_BEAN_OPTIONS
} from '../data/cofferi-data.js';
import { store, formatRp, showToast } from './store.js';
import {
  syncCatalogFromSupabase,
  createServerOrder,
  trackOrderPublic
} from './supabase-client.js';

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let activeCategory = 'semua';

const HERO_SLIDES = [
  {
    eyebrow: 'Robusta Empat Lawang',
    line1: 'Satu',
    line2: 'Teguk,',
    line3: 'Sejuta Cerita.',
    desc: 'Dipetik dari kebun sendiri di Empat Lawang, disangrai presisi untuk cita rasa kopi yang lebih kaya, lembut, dan berkesan.',
    ctaLabel: 'Pesan Kopi',
    productId: 'cappuccino-cofferi'
  },
  {
    eyebrow: 'Single Estate Roastery',
    line1: 'Biji',
    line2: 'Pilihan',
    line3: 'Empat Lawang.',
    desc: 'Robusta petik merah dari kebun keluarga sendiri. Aroma cokelat pekat, body penuh, rendah asam — segar dalam kemasan matte CoffeRi.',
    ctaLabel: 'Pesan Biji Kopi',
    productId: 'robusta-empat-lawang'
  },
  {
    eyebrow: 'Signature Gula Aren',
    line1: 'Dingin',
    line2: 'Lembut',
    line3: 'Gula Aren.',
    desc: 'Perpaduan espresso bold Robusta Empat Lawang, susu super smooth, dan sirup gula aren asli — favorit pelanggan setiap hari.',
    ctaLabel: 'Racik Gula Aren',
    productId: 'kopi-gula-aren'
  }
];

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getWibStatus() {
  const now = new Date();
  const wibHour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      hour12: false
    }).format(now)
  );
  const wibDateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);
  const openH = Number(COFFERI_CONFIG.hours?.openHour ?? 8);
  const closeH = Number(COFFERI_CONFIG.hours?.closeHour ?? 22);
  const isHoliday = Array.isArray(COFFERI_CONFIG.holidays) && COFFERI_CONFIG.holidays.includes(wibDateStr);
  const isTempClosed = Boolean(COFFERI_CONFIG.isTempClosed);
  const withinHours = wibHour >= openH && wibHour < closeH;
  const isOpen = withinHours && !isHoliday && !isTempClosed;
  return { isOpen, isHoliday, isTempClosed, openH, closeH };
}

/* ==================== SILK PRELOADER ==================== */
function initPreloader() {
  const el = document.getElementById('preloader');
  const fill = document.getElementById('preloaderFill');
  const skip = document.getElementById('preloaderSkip');
  if (!el) return;

  let done = false;
  const dismiss = () => {
    if (done) return;
    done = true;
    el.classList.add('is-done');
    setTimeout(() => el.remove(), 600);
  };

  if (prefersReduced) { dismiss(); return; }
  skip?.addEventListener('click', dismiss);

  const start = performance.now();
  const dur = 850;
  function tick(now) {
    if (done) return;
    const p = Math.min(1, (now - start) / dur);
    if (fill) fill.style.width = `${Math.round(p * 100)}%`;
    if (p < 1) requestAnimationFrame(tick);
    else setTimeout(dismiss, 120);
  }
  requestAnimationFrame(tick);
  setTimeout(dismiss, 1400);
}

/* ==================== 3D HERO STAGE SWITCHER (01 / 02 / 03) ==================== */
let activeHeroIdx = 0;

function initHeroStage() {
  const slides = Array.from(document.querySelectorAll('.lux-hero__slide'));
  const nums = Array.from(document.querySelectorAll('.lux-rail-num'));
  const thumbs = Array.from(document.querySelectorAll('.lux-rail-thumb'));
  const ey = document.getElementById('heroEyebrow');
  const l1 = document.getElementById('heroLine1');
  const l2 = document.getElementById('heroLine2');
  const l3 = document.getElementById('heroLine3');
  const desc = document.getElementById('heroDesc');
  const cta = document.getElementById('heroOrderCta');

  let autoTimer = null;

  function selectSlide(idx) {
    activeHeroIdx = ((idx % HERO_SLIDES.length) + HERO_SLIDES.length) % HERO_SLIDES.length;
    const meta = HERO_SLIDES[activeHeroIdx];

    slides.forEach((s, i) => s.classList.toggle('is-active', i === activeHeroIdx));
    nums.forEach((n, i) => {
      const on = i === activeHeroIdx;
      n.classList.toggle('is-active', on);
      n.setAttribute('aria-selected', String(on));
    });
    thumbs.forEach((t, i) => t.classList.toggle('is-active', i === activeHeroIdx));

    if (ey) ey.textContent = meta.eyebrow;
    if (l1) l1.textContent = meta.line1;
    if (l2) l2.textContent = meta.line2;
    if (l3) l3.textContent = meta.line3;
    if (desc) desc.textContent = meta.desc;
    if (cta) cta.innerHTML = `${esc(meta.ctaLabel)} <span aria-hidden="true">→</span>`;
  }

  function resetAuto() {
    if (prefersReduced) return;
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = setInterval(() => selectSlide(activeHeroIdx + 1), 6800);
  }

  document.querySelectorAll('[data-hero-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectSlide(Number(btn.dataset.heroIdx || 0));
      resetAuto();
    });
  });

  cta?.addEventListener('click', () => {
    const pid = HERO_SLIDES[activeHeroIdx]?.productId;
    const found = COFFERI_PRODUCTS.find((p) => p.id === pid);
    if (found) openProductModal(found.id);
    else document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
  });

  selectSlide(0);
  resetAuto();
}

/* ==================== THEME TOGGLE (DEFAULT DARK ESPRESSO <-> LIGHT JOTUN SENSE) ==================== */
function initTheme() {
  const btn = document.getElementById('themeToggleBtn');
  const icon = document.getElementById('themeIconSvg');
  if (!btn || !icon) return;

  const sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  const moon = '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';

  const paint = () => {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    icon.innerHTML = isLight ? moon : sun;
    btn.setAttribute('aria-pressed', String(isLight));
  };
  paint();

  btn.addEventListener('click', () => {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) {
      document.documentElement.removeAttribute('data-theme');
      try { localStorage.setItem('cofferi_tema_lux', 'gelap'); } catch {}
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      try { localStorage.setItem('cofferi_tema_lux', 'terang'); } catch {}
    }
    paint();
  });
}

/* ==================== SCROLL PROGRESS, HEADER STATE & REVEALS ==================== */
function initMotion() {
  const bar = document.getElementById('scrollProgress');
  const header = document.getElementById('siteHeader');
  const navLinks = Array.from(document.querySelectorAll('#mainNav a'));
  const sections = ['beranda', 'menu', 'cerita', 'kunjungi']
    .map((id) => ({ id, el: document.getElementById(id) }))
    .filter((s) => s.el);

  window.addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, window.scrollY / max) : 0;
    if (bar) bar.style.transform = `scaleX(${ratio})`;
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 40);

    const probe = window.scrollY + 220;
    let cur = 'beranda';
    for (const s of sections) {
      if (s.el.offsetTop <= probe) cur = s.id;
    }
    navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${cur}`));
  }, { passive: true });

  const reveals = document.querySelectorAll('.reveal');
  if (prefersReduced || !('IntersectionObserver' in window)) {
    reveals.forEach((r) => r.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.1 });
  reveals.forEach((r) => io.observe(r));
}

/* ==================== MODAL CONTROLLER ==================== */
const modalBackdrop = document.getElementById('modalBackdrop');
const modalDialog = document.getElementById('modalDialog');
const modalTitle = document.getElementById('modalTitle');
const modalBody = document.getElementById('modalBody');
const modalFoot = document.getElementById('modalFoot');
const closeModalBtn = document.getElementById('closeModalBtn');
let lastFocus = null;

function openModal({ title = '', size = 'md', bodyHtml = '', footHtml = '', onReady = null }) {
  if (!modalBackdrop || !modalDialog) return;
  if (modalBackdrop.hidden) lastFocus = document.activeElement;

  modalDialog.className = `lux-dialog ${size === 'sm' ? 'lux-dialog--sm' : (size === 'lg' ? 'lux-dialog--lg' : '')}`;
  if (modalTitle) modalTitle.textContent = title;
  if (modalBody) {
    modalBody.innerHTML = bodyHtml;
    modalBody.scrollTop = 0;
  }
  if (modalFoot) {
    if (footHtml) {
      modalFoot.innerHTML = footHtml;
      modalFoot.hidden = false;
    } else {
      modalFoot.innerHTML = '';
      modalFoot.hidden = true;
    }
  }
  modalBackdrop.hidden = false;
  document.body.style.overflow = 'hidden';
  if (typeof onReady === 'function') onReady(modalBody, modalFoot);
  closeModalBtn?.focus();
}

function closeModal() {
  if (!modalBackdrop) return;
  modalBackdrop.hidden = true;
  document.body.style.overflow = '';
  if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
}

closeModalBtn?.addEventListener('click', closeModal);
modalBackdrop?.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeModal();
});

/* ==================== MOBILE NAV & CART DRAWERS ==================== */
const mobileNavBackdrop = document.getElementById('mobileNavBackdrop');
const openMobileNavBtn = document.getElementById('openMobileNavBtn');
const closeMobileNavBtn = document.getElementById('closeMobileNavBtn');

function openMobileNav() {
  if (!mobileNavBackdrop) return;
  mobileNavBackdrop.hidden = false;
  openMobileNavBtn?.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
}
function closeMobileNav() {
  if (!mobileNavBackdrop) return;
  mobileNavBackdrop.hidden = true;
  openMobileNavBtn?.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
}
openMobileNavBtn?.addEventListener('click', openMobileNav);
closeMobileNavBtn?.addEventListener('click', closeMobileNav);
mobileNavBackdrop?.addEventListener('click', (e) => {
  if (e.target === mobileNavBackdrop) closeMobileNav();
});
document.querySelectorAll('#mobileNavLinks a').forEach((a) => a.addEventListener('click', closeMobileNav));

const cartBackdrop = document.getElementById('cartBackdrop');
function openCart() {
  renderCart();
  if (cartBackdrop) cartBackdrop.hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeCart() {
  if (cartBackdrop) cartBackdrop.hidden = true;
  document.body.style.overflow = '';
}
document.getElementById('openCartBtn')?.addEventListener('click', openCart);
document.getElementById('mobCartBar')?.addEventListener('click', openCart);
document.getElementById('closeCartBtn')?.addEventListener('click', closeCart);
cartBackdrop?.addEventListener('click', (e) => {
  if (e.target === cartBackdrop) closeCart();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (modalBackdrop && !modalBackdrop.hidden) closeModal();
    if (cartBackdrop && !cartBackdrop.hidden) closeCart();
    if (mobileNavBackdrop && !mobileNavBackdrop.hidden) closeMobileNav();
  }
});

/* ==================== STORE STATUS & LIVE SETTINGS ==================== */
function syncStoreStatusUI() {
  const st = getWibStatus();
  const hoursEl = document.getElementById('visitHours');
  const addrEl = document.getElementById('visitAddress');
  const dot = document.getElementById('visitStatusDot');
  const txt = document.getElementById('visitStatusText');
  const closedBanner = document.getElementById('tempClosedBanner');
  const closedText = document.getElementById('tempClosedText');

  if (hoursEl) hoursEl.textContent = COFFERI_CONFIG.hours?.display || 'Setiap Hari · 08.00 – 22.00 WIB';
  if (addrEl) {
    const cleanAddr = String(COFFERI_CONFIG.address || 'Kota Bengkulu').replace(/\s*\[Placeholder[^\]]*\]/gi, '').trim();
    addrEl.textContent = cleanAddr || 'Kota Bengkulu';
  }
  if (dot) dot.classList.toggle('is-closed', !st.isOpen);
  if (txt) {
    if (st.isTempClosed) txt.textContent = COFFERI_CONFIG.tempClosedReason || 'Tutup sementara';
    else if (st.isHoliday) txt.textContent = 'Hari libur operasional';
    else if (st.isOpen) txt.textContent = 'Sedang Buka · Siap melayani pesanan';
    else txt.textContent = `Tutup · Buka kembali pukul ${String(st.openH).padStart(2, '0')}.00 WIB`;
  }
  if (closedBanner && closedText) {
    if (st.isTempClosed) {
      closedText.textContent = COFFERI_CONFIG.tempClosedReason || 'Kedai CoffeRi sedang tutup sementara.';
      closedBanner.hidden = false;
    } else {
      closedBanner.hidden = true;
    }
  }
}

/* ==================== CURATED MENU & SIGNATURE LOOKBOOK ==================== */
function getFilteredProducts() {
  const list = COFFERI_PRODUCTS.filter((p) => {
    if (activeCategory === 'semua') return true;
    if (activeCategory === 'minuman') return p.category === 'minuman';
    if (activeCategory === 'kopi-kemasan') return p.category === 'kopi-kemasan';
    return p.category !== 'minuman' && p.category !== 'kopi-kemasan';
  });
  return [...list].sort((a, b) => {
    const aOut = a.stock <= 0 || a.badge === 'Habis' ? 1 : 0;
    const bOut = b.stock <= 0 || b.badge === 'Habis' ? 1 : 0;
    if (aOut !== bOut) return aOut - bOut;
    return (b.popularity || 0) - (a.popularity || 0);
  });
}

function renderCatalog() {
  const grid = document.getElementById('productGrid');
  if (!grid) return;

  const items = getFilteredProducts();
  grid.innerHTML = items.map((p) => {
    const soldOut = p.stock <= 0 || p.badge === 'Habis';
    const img = p.images?.[0] || './assets/images/prod-empat-lawang.webp';
    const notes = Array.isArray(p.flavorNotes) && p.flavorNotes.length
      ? p.flavorNotes.slice(0, 3).map((n) => n.name).join(' · ')
      : (p.process || p.shortDesc.slice(0, 56));
    const displayPrice = Array.isArray(p.sizes) && p.sizes.length ? p.sizes[0].price : p.price;
    const prefix = Array.isArray(p.sizes) && p.sizes.length > 1 ? 'Mulai ' : '';

    return `
      <article class="lux-card ${p.isPoster ? 'lux-card--poster' : ''} ${soldOut ? 'lux-card--soldout' : ''}" data-pid="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(p.name)} — ${formatRp(displayPrice)}">
        <div class="lux-card__media">
          <img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy" width="480" height="600">
          ${soldOut
            ? '<span class="lux-card__tag lux-card__tag--soldout">Habis</span>'
            : (p.badge === 'Terlaris' ? '<span class="lux-card__tag">Terlaris</span>' : '')}
        </div>
        <div class="lux-card__body">
          <span class="lux-card__origin">${esc(p.origin || p.categoryLabel)}</span>
          <h3 class="lux-card__name">${esc(p.name)}</h3>
          <p class="lux-card__notes">${esc(notes)}</p>
          <div class="lux-card__foot">
            <span class="lux-card__price">${prefix}${formatRp(displayPrice)}</span>
            <span class="lux-card__cta">${soldOut ? 'Habis' : (p.category === 'minuman' ? 'Racik +' : 'Pesan +')}</span>
          </div>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('.lux-card').forEach((card) => {
    const open = () => openProductModal(card.dataset.pid);
    card.addEventListener('click', open);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });
  });
}

function renderLookbook() {
  const wrap = document.getElementById('lookbookGrid');
  if (!wrap) return;

  const posters = COFFERI_PRODUCTS.filter((p) => p.isPoster).slice(0, 5);
  wrap.innerHTML = posters.map((p) => `
    <button type="button" class="lux-poster-card" data-pid="${esc(p.id)}">
      <div class="lux-poster-card__img">
        <img src="${esc(p.images?.[0] || '')}" alt="${esc(p.name)}" loading="lazy" width="360" height="508">
      </div>
      <div class="lux-poster-card__meta">
        <strong>${esc(p.name.replace(/\s+CoffeRi$/i, ''))}</strong>
        <span>${formatRp(p.price)}</span>
      </div>
    </button>
  `).join('');

  wrap.querySelectorAll('[data-pid]').forEach((btn) => {
    btn.addEventListener('click', () => openProductModal(btn.dataset.pid));
  });
}

function initMenuTabs() {
  const tabs = document.querySelectorAll('#menuTabs .lux-tab');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activeCategory = tab.dataset.cat || 'semua';
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
      });
      renderCatalog();
    });
  });
}

/* ==================== PRODUCT CUSTOMIZER MODAL ==================== */
function openProductModal(productId) {
  const p = COFFERI_PRODUCTS.find((x) => x.id === productId || x.slug === productId);
  if (!p) return;

  const soldOut = p.stock <= 0 || p.badge === 'Habis';
  const isDrink = p.category === 'minuman';
  const isBean = p.category === 'kopi-kemasan';

  const st = {
    qty: 1,
    temp: p.defaultDrink?.temp || 'dingin',
    size: p.defaultDrink?.size || 'reguler',
    sugar: p.defaultDrink?.sugar || '75%',
    ice: p.defaultDrink?.ice || 'normal',
    milk: p.defaultDrink?.milk || 'fresh',
    shot: p.defaultDrink?.shot || 'normal',
    packIdx: 0,
    grind: 'biji-utuh'
  };

  function calcUnitPrice() {
    if (isDrink) {
      let total = Number(p.price || 0);
      total += COFFERI_DRINK_OPTIONS.sizes.find((x) => x.id === st.size)?.delta || 0;
      total += COFFERI_DRINK_OPTIONS.milks.find((x) => x.id === st.milk)?.delta || 0;
      total += COFFERI_DRINK_OPTIONS.shots.find((x) => x.id === st.shot)?.delta || 0;
      return Math.max(10000, total);
    }
    if (isBean && Array.isArray(p.sizes) && p.sizes.length) {
      return Number(p.sizes[st.packIdx]?.price || p.price);
    }
    return Number(p.price || 0);
  }

  function buildVariantInfo() {
    if (isDrink) {
      const tLbl = st.temp === 'panas' ? 'Panas' : 'Dingin';
      const sLbl = st.size === 'large' ? 'Large' : 'Reguler';
      const mObj = COFFERI_DRINK_OPTIONS.milks.find((x) => x.id === st.milk);
      const shObj = COFFERI_DRINK_OPTIONS.shots.find((x) => x.id === st.shot);
      const parts = [tLbl, sLbl, `Gula ${st.sugar}`];
      if (st.temp === 'dingin') parts.push(`Es ${st.ice}`);
      if (mObj && mObj.id !== 'fresh') parts.push(mObj.label);
      if (shObj && shObj.id !== 'normal') parts.push(shObj.label);
      return {
        label: parts.join(' · '),
        sig: `${p.id}|${st.temp}|${st.size}|${st.sugar}|${st.temp === 'dingin' ? st.ice : 'noice'}|${st.milk}|${st.shot}`,
        options: { temp: st.temp, size: st.size, sugar: st.sugar, ice: st.ice, milk: st.milk, shot: st.shot }
      };
    }
    if (isBean) {
      const sz = Array.isArray(p.sizes) && p.sizes.length ? p.sizes[st.packIdx] : null;
      const gr = COFFERI_BEAN_OPTIONS.grinds.find((g) => g.id === st.grind);
      const parts = [];
      if (sz) parts.push(sz.label);
      if (gr) parts.push(gr.label);
      return {
        label: parts.join(' · ') || 'Standar',
        sig: `${p.id}|${sz?.label || 'std'}|${st.grind}`,
        options: { packSize: sz?.label || '250g', grind: st.grind }
      };
    }
    return { label: p.categoryLabel || 'Standar', sig: `${p.id}|std`, options: {} };
  }

  function paint() {
    const unitPrice = calcUnitPrice();
    const subtotal = unitPrice * st.qty;
    const img = p.images?.[0] || './assets/images/prod-empat-lawang.webp';

    const drinkControls = isDrink ? `
      <div class="lux-opt-group">
        <span class="lux-opt-label">Penyajian</span>
        <div class="lux-pills">
          ${COFFERI_DRINK_OPTIONS.temps.map((o) => `<button type="button" class="lux-pill ${st.temp === o.id ? 'is-selected' : ''}" data-k="temp" data-v="${o.id}">${esc(o.label)}</button>`).join('')}
        </div>
      </div>
      <div class="lux-opt-group">
        <span class="lux-opt-label">Ukuran</span>
        <div class="lux-pills">
          ${COFFERI_DRINK_OPTIONS.sizes.map((o) => `<button type="button" class="lux-pill ${st.size === o.id ? 'is-selected' : ''}" data-k="size" data-v="${o.id}">${esc(o.label)}${o.delta ? ` (+${formatRp(o.delta)})` : ''}</button>`).join('')}
        </div>
      </div>
      <div class="lux-opt-group">
        <span class="lux-opt-label">Tingkat Gula</span>
        <div class="lux-pills">
          ${COFFERI_DRINK_OPTIONS.sugars.map((o) => `<button type="button" class="lux-pill ${st.sugar === o.id ? 'is-selected' : ''}" data-k="sugar" data-v="${o.id}">${esc(o.id)}</button>`).join('')}
        </div>
      </div>
      ${st.temp === 'dingin' ? `
        <div class="lux-opt-group">
          <span class="lux-opt-label">Es Batu</span>
          <div class="lux-pills">
            ${COFFERI_DRINK_OPTIONS.ices.map((o) => `<button type="button" class="lux-pill ${st.ice === o.id ? 'is-selected' : ''}" data-k="ice" data-v="${o.id}">${esc(o.label)}</button>`).join('')}
          </div>
        </div>
      ` : ''}
      <div class="lux-opt-group">
        <span class="lux-opt-label">Pilihan Susu</span>
        <div class="lux-pills">
          ${COFFERI_DRINK_OPTIONS.milks.map((o) => `<button type="button" class="lux-pill ${st.milk === o.id ? 'is-selected' : ''}" data-k="milk" data-v="${o.id}">${esc(o.label)}${o.delta > 0 ? ` (+${formatRp(o.delta)})` : (o.delta < 0 ? ` (${formatRp(o.delta)})` : '')}</button>`).join('')}
        </div>
      </div>
      <div class="lux-opt-group">
        <span class="lux-opt-label">Espresso Shot</span>
        <div class="lux-pills">
          ${COFFERI_DRINK_OPTIONS.shots.map((o) => `<button type="button" class="lux-pill ${st.shot === o.id ? 'is-selected' : ''}" data-k="shot" data-v="${o.id}">${esc(o.label)}${o.delta ? ` (+${formatRp(o.delta)})` : ''}</button>`).join('')}
        </div>
      </div>
    ` : '';

    const beanControls = isBean ? `
      ${Array.isArray(p.sizes) && p.sizes.length ? `
        <div class="lux-opt-group">
          <span class="lux-opt-label">Berat Kemasan</span>
          <div class="lux-pills">
            ${p.sizes.map((s, i) => `<button type="button" class="lux-pill ${st.packIdx === i ? 'is-selected' : ''}" data-k="packIdx" data-v="${i}">${esc(s.label)} · ${formatRp(s.price)}</button>`).join('')}
          </div>
        </div>
      ` : ''}
      <div class="lux-opt-group">
        <span class="lux-opt-label">Jenis Gilingan</span>
        <div class="lux-pills">
          ${COFFERI_BEAN_OPTIONS.grinds.map((g) => `<button type="button" class="lux-pill ${st.grind === g.id ? 'is-selected' : ''}" data-k="grind" data-v="${g.id}">${esc(g.label)}</button>`).join('')}
        </div>
      </div>
    ` : '';

    const bodyHtml = `
      <div class="lux-pd">
        <div><img src="${esc(img)}" alt="${esc(p.name)}" class="lux-pd__img"></div>
        <div>
          <span class="lux-eyebrow">${esc(p.origin || p.categoryLabel)}</span>
          <p class="lux-pd__desc">${esc(p.shortDesc)}</p>
          <div class="lux-pd__specs">
            ${p.roastLevel ? `<span>Sangrai: <strong>${esc(p.roastLevel)}</strong></span>` : ''}
            ${p.process ? `<span>Karakter: <strong>${esc(p.process)}</strong></span>` : ''}
            ${Array.isArray(p.allergens) && p.allergens.length ? `<span>Alergen: <strong>${esc(p.allergens.join(', '))}</strong></span>` : ''}
          </div>
          ${drinkControls}
          ${beanControls}
        </div>
      </div>
    `;

    const footHtml = `
      <div class="lux-stepper" aria-label="Jumlah pesanan">
        <button type="button" id="pdQtyMinus" aria-label="Kurangi">−</button>
        <span id="pdQtyVal">${st.qty}</span>
        <button type="button" id="pdQtyPlus" aria-label="Tambah">+</button>
      </div>
      <button type="button" class="lux-btn lux-btn--pill" id="pdAddBtn" ${soldOut ? 'disabled' : ''}>
        ${soldOut ? 'Stok Sedang Habis' : `Tambah ke Keranjang · ${formatRp(subtotal)}`}
      </button>
    `;

    openModal({
      title: p.name,
      size: 'md',
      bodyHtml,
      footHtml,
      onReady: (bEl, fEl) => {
        bEl.querySelectorAll('[data-k]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const k = btn.dataset.k;
            st[k] = k === 'packIdx' ? Number(btn.dataset.v) : btn.dataset.v;
            paint();
          });
        });
        fEl.querySelector('#pdQtyMinus')?.addEventListener('click', () => { st.qty = Math.max(1, st.qty - 1); paint(); });
        fEl.querySelector('#pdQtyPlus')?.addEventListener('click', () => { st.qty = Math.min(20, st.qty + 1); paint(); });
        fEl.querySelector('#pdAddBtn')?.addEventListener('click', () => {
          if (soldOut) return;
          const v = buildVariantInfo();
          store.addToCart({
            productId: p.id,
            name: p.name,
            category: p.category,
            image: img,
            unitPrice,
            qty: st.qty,
            variantLabel: v.label,
            signature: v.sig,
            options: v.options
          });
          closeModal();
          showToast(`${p.name} ditambahkan ke keranjang.`);
        });
      }
    });
  }

  paint();
}

/* ==================== CART DRAWER & BADGE SYNC ==================== */
function syncCartIndicators(eventName) {
  const count = store.cart.reduce((s, x) => s + Number(x.qty || 0), 0);
  const subtotal = store.cart.reduce((s, x) => s + Number(x.unitPrice || 0) * Number(x.qty || 0), 0);

  const badge = document.getElementById('cartCountBadge');
  const bagBtn = document.getElementById('openCartBtn');
  if (badge) badge.textContent = String(count);
  if (bagBtn && eventName === 'cart-add') {
    bagBtn.classList.remove('is-pulse');
    void bagBtn.offsetWidth;
    bagBtn.classList.add('is-pulse');
  }

  const mobBar = document.getElementById('mobCartBar');
  const mobSum = document.getElementById('mobCartSummary');
  if (mobBar && mobSum) {
    mobBar.hidden = count === 0;
    mobSum.textContent = `${count} Item · ${formatRp(subtotal)}`;
  }

  if (cartBackdrop && !cartBackdrop.hidden) renderCart();
}

function renderCart() {
  const strip = document.getElementById('freeShipStrip');
  const body = document.getElementById('cartBody');
  const foot = document.getElementById('cartFoot');
  if (!body || !foot) return;

  const subtotal = store.cart.reduce((s, x) => s + Number(x.unitPrice || 0) * Number(x.qty || 0), 0);
  const minFree = Number(COFFERI_CONFIG.freeShippingMin || 150000);
  const rem = Math.max(0, minFree - subtotal);
  const pct = Math.min(100, Math.round((subtotal / minFree) * 100));

  if (strip) {
    strip.innerHTML = `
      <div>${rem === 0 ? 'Selamat — pesanan Anda berhak <strong>Gratis Ongkir</strong>.' : `Tambah <strong>${formatRp(rem)}</strong> lagi untuk Gratis Ongkir.`}</div>
      <div class="lux-ship-bar"><div class="lux-ship-bar__fill" style="width:${pct}%"></div></div>
    `;
  }

  if (!store.cart.length) {
    body.innerHTML = `
      <div style="text-align:center;padding:48px 16px">
        <p style="font-family:var(--display);font-size:1.35rem;font-weight:500">Keranjang masih kosong.</p>
        <p style="margin-top:8px;font-size:0.86rem;color:var(--ink-muted)">Silakan pilih minuman atau biji kopi favorit Anda dari Menu Pilihan CoffeRi.</p>
        ${store.lastOrder?.items?.length ? '<button type="button" class="lux-btn lux-btn--ghost lux-btn--sm" id="reorderLastBtn" style="margin-top:20px">Pesan Ulang Terakhir</button>' : ''}
      </div>
    `;
    foot.innerHTML = `<button type="button" class="lux-btn lux-btn--pill" id="cartExploreBtn">Lihat Menu Pilihan</button>`;
    body.querySelector('#reorderLastBtn')?.addEventListener('click', () => {
      if (store.reorderLast()) showToast('Pesanan terakhir dimuat kembali.');
    });
    foot.querySelector('#cartExploreBtn')?.addEventListener('click', () => {
      closeCart();
      document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
    });
    return;
  }

  body.innerHTML = store.cart.map((it) => `
    <div class="lux-cart-item">
      <img src="${esc(it.image)}" alt="${esc(it.name)}">
      <div>
        <div class="lux-cart-item__name">${esc(it.name)}</div>
        <div class="lux-cart-item__meta">${esc(it.variantLabel || 'Standar')}</div>
        <input type="text" class="lux-input" style="min-height:36px;padding:6px 10px;font-size:0.78rem" placeholder="Catatan opsional (mis. pisah es)..." value="${esc(it.note || '')}" data-note-uid="${esc(it.uid)}">
        <div class="lux-cart-item__bottom">
          <div class="lux-stepper">
            <button type="button" data-qty-uid="${esc(it.uid)}" data-delta="-1" aria-label="Kurangi">−</button>
            <span>${it.qty}</span>
            <button type="button" data-qty-uid="${esc(it.uid)}" data-delta="1" aria-label="Tambah">+</button>
          </div>
          <strong style="font-size:0.9rem">${formatRp(it.unitPrice * it.qty)}</strong>
        </div>
      </div>
    </div>
  `).join('');

  foot.innerHTML = `
    <div class="lux-summary__row" style="margin-bottom:14px">
      <span>Subtotal</span>
      <strong style="font-size:1.05rem">${formatRp(subtotal)}</strong>
    </div>
    <button type="button" class="lux-btn lux-btn--pill" id="goCheckoutBtn">Lanjut ke Checkout →</button>
  `;

  body.querySelectorAll('[data-qty-uid]').forEach((b) => {
    b.addEventListener('click', () => store.updateQty(b.dataset.qtyUid, Number(b.dataset.delta)));
  });
  body.querySelectorAll('[data-note-uid]').forEach((inp) => {
    inp.addEventListener('change', () => store.updateNote(inp.dataset.noteUid, inp.value.trim()));
  });
  foot.querySelector('#goCheckoutBtn')?.addEventListener('click', () => {
    closeCart();
    openCheckoutModal();
  });
}

/* ==================== 1-PAGE LUXURY CHECKOUT (NO LOGIN NEEDED) ==================== */
function openCheckoutModal() {
  if (!store.cart.length) { showToast('Keranjang masih kosong.'); return; }

  const st = {
    mode: store.tableNumber ? 'meja' : 'ambil',
    name: '',
    wa: '',
    address: '',
    tableNo: store.tableNumber || '',
    zoneId: COFFERI_CONFIG.deliveryZones?.[0]?.id || 'zona-1',
    courierId: COFFERI_CONFIG.couriers?.[0]?.id || 'jne',
    voucherInput: '',
    appliedVoucher: null,
    voucherMsg: '',
    payment: 'qris'
  };

  function calcShipping(subtotal, hasDrinks) {
    if (st.mode !== 'antar') return { fee: 0, label: st.mode === 'meja' ? 'Makan di Tempat' : 'Ambil Sendiri', blocked: false };
    const free = subtotal >= Number(COFFERI_CONFIG.freeShippingMin || 150000);
    if (hasDrinks) {
      const z = COFFERI_CONFIG.deliveryZones.find((x) => x.id === st.zoneId) || COFFERI_CONFIG.deliveryZones[0];
      if (!z.inRange) return { fee: 0, label: z.name, blocked: true };
      return { fee: free ? 0 : z.fee, label: free ? `${z.name} (Gratis)` : z.name, blocked: false };
    }
    const c = COFFERI_CONFIG.couriers.find((x) => x.id === st.courierId) || COFFERI_CONFIG.couriers[0];
    return { fee: free ? 0 : c.fee, label: free ? `${c.name} (Gratis)` : c.name, blocked: false };
  }

  function calcVoucherDiscount(subtotal, shipFee) {
    const v = st.appliedVoucher;
    if (!v || subtotal < (v.minSpend || 0)) return 0;
    if (v.type === 'percent') return Math.min(v.maxDiscount || 999999, Math.round((subtotal * v.value) / 100));
    if (v.type === 'fixed') return Math.min(subtotal, v.value);
    if (v.type === 'shipping') return Math.min(shipFee, v.value);
    return 0;
  }

  function paint() {
    const status = getWibStatus();
    const subtotal = store.cart.reduce((s, x) => s + x.unitPrice * x.qty, 0);
    const hasDrinks = store.cart.some((x) => x.category === 'minuman' || x.category === 'camilan');
    const ship = calcShipping(subtotal, hasDrinks);
    const discount = calcVoucherDiscount(subtotal, ship.fee);
    const grandTotal = Math.max(0, subtotal + ship.fee - discount);

    const payInfo = st.payment === 'qris'
      ? `<div class="lux-pay-box"><strong>QRIS CoffeRi</strong><img src="${esc(COFFERI_CONFIG.payments.qris.image)}" alt="QRIS CoffeRi"><small>Scan QRIS lalu kirim bukti transfer saat chat WhatsApp terbuka.</small></div>`
      : st.payment === 'bank'
        ? `<div class="lux-pay-box">${COFFERI_CONFIG.payments.bank.map((b) => `<div><strong>${esc(b.bank)}</strong>: ${esc(b.number)} (${esc(b.holder)})</div>`).join('')}</div>`
        : st.payment === 'ewallet'
          ? `<div class="lux-pay-box">${COFFERI_CONFIG.payments.ewallets.map((e) => `<div><strong>${esc(e.name)}</strong>: ${esc(e.number)}</div>`).join('')}</div>`
          : `<div class="lux-pay-box">Bayar langsung di kasir atau saat pesanan diterima.</div>`;

    const bodyHtml = `
      ${!status.isOpen ? `<div class="lux-alert">${status.isTempClosed ? 'Kedai sedang tutup sementara.' : `Di luar jam buka WIB — pesanan dijadwalkan untuk pukul ${String(status.openH).padStart(2, '0')}.00 WIB berikutnya.`}</div>` : ''}
      <div class="lux-chk-grid">
        <div>
          <div class="lux-field">
            <label>Cara Penerimaan</label>
            <div class="lux-pills">
              <button type="button" class="lux-pill ${st.mode === 'ambil' ? 'is-selected' : ''}" data-mode="ambil">Ambil Sendiri</button>
              <button type="button" class="lux-pill ${st.mode === 'antar' ? 'is-selected' : ''}" data-mode="antar">Diantar</button>
              <button type="button" class="lux-pill ${st.mode === 'meja' ? 'is-selected' : ''}" data-mode="meja">Makan di Tempat</button>
            </div>
          </div>

          <div class="lux-field">
            <label for="chkName">Nama Pemesan *</label>
            <input type="text" id="chkName" class="lux-input" value="${esc(st.name)}" placeholder="Nama lengkap Anda" required>
          </div>
          <div class="lux-field">
            <label for="chkWa">Nomor WhatsApp *</label>
            <input type="tel" id="chkWa" class="lux-input" value="${esc(st.wa)}" placeholder="0822..." required>
          </div>

          ${st.mode === 'meja' ? `
            <div class="lux-field">
              <label for="chkTable">Nomor Meja *</label>
              <input type="text" id="chkTable" class="lux-input" value="${esc(st.tableNo)}" placeholder="Contoh: 05">
            </div>
          ` : ''}

          ${st.mode === 'antar' ? `
            <div class="lux-field">
              <label for="chkAddr">Alamat Pengiriman *</label>
              <textarea id="chkAddr" class="lux-textarea" placeholder="Jalan, nomor rumah, dan patokan...">${esc(st.address)}</textarea>
            </div>
            <div class="lux-field">
              <label for="chkShip">${hasDrinks ? 'Zona Antar Kedai' : 'Ekspedisi Pengiriman'}</label>
              <select id="chkShip" class="lux-select">
                ${hasDrinks
                  ? COFFERI_CONFIG.deliveryZones.map((z) => `<option value="${esc(z.id)}" ${st.zoneId === z.id ? 'selected' : ''}>${esc(z.name)} — ${z.inRange ? formatRp(z.fee) : 'Di luar jangkauan'}</option>`).join('')
                  : COFFERI_CONFIG.couriers.map((c) => `<option value="${esc(c.id)}" ${st.courierId === c.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.eta)}) — ${formatRp(c.fee)}</option>`).join('')}
              </select>
            </div>
            ${ship.blocked ? '<div class="lux-alert lux-alert--danger">Maaf, minuman segar hanya tersedia untuk jarak maksimal 10 km dari kedai.</div>' : ''}
          ` : ''}

          <div class="lux-field">
            <label>Pembayaran</label>
            <div class="lux-pills">
              <button type="button" class="lux-pill ${st.payment === 'qris' ? 'is-selected' : ''}" data-pay="qris">QRIS</button>
              <button type="button" class="lux-pill ${st.payment === 'bank' ? 'is-selected' : ''}" data-pay="bank">Transfer Bank</button>
              <button type="button" class="lux-pill ${st.payment === 'ewallet' ? 'is-selected' : ''}" data-pay="ewallet">E-Wallet</button>
              <button type="button" class="lux-pill ${st.payment === 'cod' ? 'is-selected' : ''}" data-pay="cod">Bayar di Tempat</button>
            </div>
            ${payInfo}
          </div>
        </div>

        <div>
          <div class="lux-summary">
            <span class="lux-eyebrow" style="margin-bottom:14px">Ringkasan Pesanan</span>
            ${store.cart.map((it) => `
              <div class="lux-summary__row">
                <span>${it.qty}× ${esc(it.name)}<br><small style="color:var(--ink-muted)">${esc(it.variantLabel)}</small></span>
                <strong>${formatRp(it.unitPrice * it.qty)}</strong>
              </div>
            `).join('')}

            <div style="display:flex;gap:8px;margin:16px 0 8px">
              <input type="text" id="chkVoucher" class="lux-input" style="min-height:42px" value="${esc(st.voucherInput)}" placeholder="Kode voucher (opsional)">
              <button type="button" class="lux-btn lux-btn--ghost lux-btn--sm" id="applyVoucherBtn">Pakai</button>
            </div>
            ${st.voucherMsg ? `<p style="font-size:0.78rem;color:var(--bronze);margin-bottom:12px">${esc(st.voucherMsg)}</p>` : ''}

            <div class="lux-summary__row" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--hairline)">
              <span>Subtotal</span><strong>${formatRp(subtotal)}</strong>
            </div>
            <div class="lux-summary__row">
              <span>Ongkir</span><strong>${ship.blocked ? 'Luar Jangkauan' : formatRp(ship.fee)}</strong>
            </div>
            ${discount > 0 ? `<div class="lux-summary__row"><span>Diskon (${esc(st.appliedVoucher.code)})</span><strong>−${formatRp(discount)}</strong></div>` : ''}
            <div class="lux-summary__row lux-summary__total">
              <span>Total</span><strong>${formatRp(grandTotal)}</strong>
            </div>
            <p style="margin-top:12px;font-size:0.74rem;color:var(--ink-muted)">
              Tanpa wajib daftar akun. Pesanan otomatis tercatat di sistem CoffeRi dan terbuka di WhatsApp kami.
            </p>
          </div>
        </div>
      </div>
    `;

    const footHtml = `
      <button type="button" class="lux-btn lux-btn--ghost lux-btn--sm" id="chkBackBtn">← Keranjang</button>
      <button type="button" class="lux-btn lux-btn--pill" id="chkSubmitBtn" ${ship.blocked || status.isTempClosed ? 'disabled' : ''}>
        ${status.isTempClosed ? 'Kedai Tutup Sementara' : `Kirim Pesanan · ${formatRp(grandTotal)}`}
      </button>
    `;

    openModal({
      title: 'Checkout Pesanan',
      size: 'lg',
      bodyHtml,
      footHtml,
      onReady: (bEl, fEl) => {
        const readFields = () => {
          st.name = bEl.querySelector('#chkName')?.value || '';
          st.wa = bEl.querySelector('#chkWa')?.value || '';
          const a = bEl.querySelector('#chkAddr'); if (a) st.address = a.value;
          const t = bEl.querySelector('#chkTable'); if (t) st.tableNo = t.value;
          const v = bEl.querySelector('#chkVoucher'); if (v) st.voucherInput = v.value;
        };

        bEl.querySelectorAll('[data-mode]').forEach((b) => {
          b.addEventListener('click', () => { readFields(); st.mode = b.dataset.mode; paint(); });
        });
        bEl.querySelectorAll('[data-pay]').forEach((b) => {
          b.addEventListener('click', () => { readFields(); st.payment = b.dataset.pay; paint(); });
        });
        bEl.querySelector('#chkShip')?.addEventListener('change', (e) => {
          readFields();
          if (hasDrinks) st.zoneId = e.target.value;
          else st.courierId = e.target.value;
          paint();
        });
        bEl.querySelector('#applyVoucherBtn')?.addEventListener('click', () => {
          readFields();
          const code = st.voucherInput.trim().toUpperCase();
          const found = COFFERI_CONFIG.vouchers.find((v) => v.code === code);
          if (!found) {
            st.appliedVoucher = null;
            st.voucherMsg = 'Kode voucher tidak ditemukan.';
          } else if (subtotal < found.minSpend) {
            st.appliedVoucher = null;
            st.voucherMsg = `Minimal belanja ${formatRp(found.minSpend)} untuk ${found.code}.`;
          } else {
            st.appliedVoucher = found;
            st.voucherMsg = `Voucher ${found.code} berhasil diterapkan.`;
          }
          paint();
        });
        fEl.querySelector('#chkBackBtn')?.addEventListener('click', () => { closeModal(); openCart(); });

        fEl.querySelector('#chkSubmitBtn')?.addEventListener('click', async () => {
          readFields();
          if (!st.name.trim()) { showToast('Mohon isi nama pemesan.'); bEl.querySelector('#chkName')?.focus(); return; }
          if (st.wa.replace(/\D/g, '').length < 9) { showToast('Mohon isi nomor WhatsApp aktif.'); bEl.querySelector('#chkWa')?.focus(); return; }
          if (st.mode === 'antar' && !st.address.trim()) { showToast('Mohon isi alamat pengiriman.'); bEl.querySelector('#chkAddr')?.focus(); return; }
          if (st.mode === 'meja' && !st.tableNo.trim()) { showToast('Mohon isi nomor meja.'); bEl.querySelector('#chkTable')?.focus(); return; }

          const btn = fEl.querySelector('#chkSubmitBtn');
          if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan pesanan...'; }

          const payload = {
            customer_name: st.name.trim(),
            customer_wa: st.wa.trim(),
            customer_address: st.address.trim(),
            fulfillment_mode: st.mode,
            table_number: st.tableNo.trim(),
            schedule_label: status.isOpen ? 'Secepatnya' : 'Jadwal Buka Berikutnya',
            zone_or_courier_id: hasDrinks ? st.zoneId : st.courierId,
            voucher_code: st.appliedVoucher?.code || '',
            payment_method: st.payment,
            payment_channel: st.payment,
            items: store.cart.map((it) => ({
              product_id: it.productId,
              qty: it.qty,
              variant_label: it.variantLabel,
              options: it.options || {},
              note: it.note || ''
            }))
          };

          let serverRes = null;
          try { serverRes = await createServerOrder(payload); } catch { serverRes = null; }

          const orderNumber = serverRes?.order?.order_number || `CFR-${Date.now().toString().slice(-6)}`;
          const finalTotal = serverRes?.order?.grand_total ?? grandTotal;
          const waLast4 = st.wa.replace(/\D/g, '').slice(-4);

          const lines = [
            `Halo CoffeRi, saya ingin memesan:`,
            `No. Pesanan: *${orderNumber}*`,
            `Nama: ${st.name.trim()}`,
            `Mode: ${st.mode === 'ambil' ? 'Ambil Sendiri' : (st.mode === 'meja' ? `Makan di Tempat (Meja ${st.tableNo.trim()})` : `Diantar (${ship.label})`)}`,
            ...(st.mode === 'antar' ? [`Alamat: ${st.address.trim()}`] : []),
            ``,
            `*Rincian:*`,
            ...store.cart.map((it) => `- ${it.qty}x ${it.name} (${it.variantLabel})${it.note ? ` [${it.note}]` : ''} — ${formatRp(it.unitPrice * it.qty)}`),
            ``,
            `Pembayaran: ${st.payment.toUpperCase()}`,
            `Total: *${formatRp(finalTotal)}*`
          ];
          const waUrl = `https://wa.me/${COFFERI_CONFIG.whatsappNumber}?text=${encodeURIComponent(lines.join('\n'))}`;

          store.saveLastOrder({
            orderNumber,
            waLast4,
            createdAt: new Date().toISOString(),
            total: finalTotal,
            items: store.cart.map((x) => ({ ...x }))
          });
          store.clearCart();

          window.open(waUrl, '_blank', 'noopener,noreferrer');

          openModal({
            title: 'Pesanan Diterima',
            size: 'sm',
            bodyHtml: `
              <div style="text-align:center;padding:12px 0">
                <span class="lux-eyebrow" style="justify-content:center">Terima Kasih</span>
                <h4 style="font-family:var(--display);font-size:1.85rem;font-weight:500;margin-top:12px">${esc(orderNumber)}</h4>
                <p style="margin-top:10px;font-size:0.88rem;color:var(--ink-soft)">
                  Pesanan Anda telah dicatat. Lanjutkan konfirmasi di WhatsApp CoffeRi agar barista kami langsung menyiapkannya.
                </p>
                <div style="margin-top:24px;display:flex;flex-direction:column;gap:10px">
                  <a href="${esc(waUrl)}" target="_blank" rel="noopener noreferrer" class="lux-btn lux-btn--pill">Buka WhatsApp CoffeRi →</a>
                  <button type="button" class="lux-btn lux-btn--ghost lux-btn--sm" id="doneTrackBtn">Lacak Status Pesanan</button>
                </div>
              </div>
            `,
            onReady: (doneBody) => {
              doneBody.querySelector('#doneTrackBtn')?.addEventListener('click', () => {
                openTrackerModal(orderNumber, waLast4);
              });
            }
          });
        });
      }
    });
  }

  paint();
}

/* ==================== DISCREET LIVE ORDER TRACKER ==================== */
const STATUS_LABELS = {
  pending_payment: 'Menunggu Pembayaran',
  diterima: 'Pesanan Diterima',
  dibuat: 'Sedang Diracik Barista',
  siap_atau_dikirim: 'Siap Diambil / Dikirim',
  selesai: 'Pesanan Selesai',
  dibatalkan: 'Dibatalkan'
};

function openTrackerModal(prefillNo = '', prefillWa4 = '') {
  let orderNo = prefillNo || store.lastOrder?.orderNumber || '';
  let wa4 = prefillWa4 || store.lastOrder?.waLast4 || '';
  let result = null;
  let errorMsg = '';

  function paint() {
    const bodyHtml = `
      <p style="font-size:0.86rem;color:var(--ink-soft);margin-bottom:18px">
        Masukkan Nomor Pesanan dan 4 digit terakhir nomor WhatsApp Anda untuk melihat status pesanan secara langsung.
      </p>
      <form id="trackForm" style="display:grid;grid-template-columns:1fr 120px;gap:10px;align-items:end">
        <div class="lux-field" style="margin:0">
          <label for="trNo">Nomor Pesanan</label>
          <input type="text" id="trNo" class="lux-input" value="${esc(orderNo)}" placeholder="CFR-..." required>
        </div>
        <div class="lux-field" style="margin:0">
          <label for="trWa4">4 Digit WA</label>
          <input type="tel" id="trWa4" class="lux-input" maxlength="4" value="${esc(wa4)}" placeholder="4003" required>
        </div>
        <button type="submit" class="lux-btn lux-btn--pill" style="grid-column:1 / -1">Periksa Status</button>
      </form>
      ${errorMsg ? `<div class="lux-alert lux-alert--danger" style="margin-top:16px">${esc(errorMsg)}</div>` : ''}
      ${result ? `
        <div class="lux-summary" style="margin-top:18px">
          <div class="lux-summary__row"><span>No. Pesanan</span><strong>${esc(result.order_number)}</strong></div>
          <div class="lux-summary__row"><span>Status</span><strong>${esc(STATUS_LABELS[result.status] || result.status)}</strong></div>
          <div class="lux-summary__row"><span>Total</span><strong>${formatRp(result.grand_total)}</strong></div>
        </div>
      ` : ''}
    `;

    openModal({
      title: 'Lacak Pesanan',
      size: 'sm',
      bodyHtml,
      onReady: (bEl) => {
        bEl.querySelector('#trackForm')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          orderNo = bEl.querySelector('#trNo')?.value.trim() || '';
          wa4 = bEl.querySelector('#trWa4')?.value.trim() || '';
          errorMsg = '';
          try {
            const data = await trackOrderPublic(orderNo, wa4);
            if (!data) errorMsg = 'Pesanan tidak ditemukan. Periksa kembali nomor pesanan dan 4 digit WA.';
            else result = data;
          } catch (err) {
            errorMsg = err.message || 'Gagal memeriksa pesanan.';
          }
          paint();
        });
      }
    });
  }

  paint();
}

/* ==================== URL DEEP LINKS (?meja= & ?lacak=) ==================== */
function handleUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const meja = params.get('meja');
  if (meja) {
    store.tableNumber = String(meja);
    const b = document.getElementById('tableBanner');
    const t = document.getElementById('tableBannerText');
    if (b && t) {
      t.textContent = `Makan di Tempat aktif — Meja ${store.tableNumber}`;
      b.hidden = false;
    }
  }
  const lacak = params.get('lacak');
  if (lacak) setTimeout(() => openTrackerModal(lacak, ''), 300);
}

/* ==================== BOOTSTRAP ==================== */
function boot() {
  initPreloader();
  initHeroStage();
  initTheme();
  initMotion();
  initMenuTabs();
  renderCatalog();
  renderLookbook();
  syncStoreStatusUI();
  syncCartIndicators('init');

  store.subscribe((ev) => syncCartIndicators(ev));

  document.getElementById('openTrackerFooterBtn')?.addEventListener('click', () => openTrackerModal());
  document.getElementById('mobTrackBtn')?.addEventListener('click', () => {
    closeMobileNav();
    openTrackerModal();
  });
  document.getElementById('clearTableBtn')?.addEventListener('click', () => {
    store.tableNumber = null;
    const b = document.getElementById('tableBanner');
    if (b) b.hidden = true;
  });

  const yr = document.getElementById('footerYear');
  if (yr) yr.textContent = String(new Date().getFullYear());

  handleUrlParams();

  // Live Supabase sync (prices, stock, 1-click sold-out & hours stay synced with admin.html!)
  syncCatalogFromSupabase((kind) => {
    if (kind === 'products') { renderCatalog(); renderLookbook(); }
    if (kind === 'settings') syncStoreStatusUI();
  }).then((res) => {
    if (res?.synced) {
      renderCatalog();
      renderLookbook();
      syncStoreStatusUI();
    }
  });

  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
