/**
 * ============================================================================
 * COFFERI CATALOG MODULE
 * - Render Produk Andalan & Menu Lengkap (cari, multi-filter, urutkan)
 * - Ikon rasa kotak oranye, label balon chat proses, meteran sangrai
 * - Modal Detail & Customizer (Minuman: panas/dingin, ukuran, gula, es, susu,
 *   extra shot, topping harga otomatis; Kopi Kemasan: berat & gilingan)
 * - Favorit tanpa login, Perbandingan 2-3 Kopi, & Halaman QR Biji (?bean=)
 * ============================================================================
 */

import {
  COFFERI_PRODUCTS,
  COFFERI_DRINK_OPTIONS,
  COFFERI_BEAN_OPTIONS
} from '../data/cofferi-data.js';
import { store, formatRp, showToast } from './store.js';
import { bindCardTilt, triggerCartShake } from './animations.js';
import { mountProductReviewsInModal } from './buyer-tahap2.js';

const FLAVOR_ICONS = {
  cocoa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M5 9h14M5 15h14M12 3v18"/></svg>',
  caramel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 3c-3 4.5-6 7.5-6 11a6 6 0 1 0 12 0c0-3.5-3-6.5-6-11z"/></svg>',
  spice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 2v20M4.9 7l14.2 10M19.1 7L4.9 17"/></svg>',
  nut: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><ellipse cx="12" cy="13" rx="7" ry="8"/><path d="M9 6c1-2 5-2 6 0"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 19C5 10 11 5 20 4c-1 9-6 15-15 15z"/><path d="M5 19l9-9"/></svg>',
  citrus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16M6.3 6.3l11.4 11.4"/></svg>',
  honey: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="12,3 19,7 19,17 12,21 5,17 5,7"/></svg>',
  flower: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="6" r="2.5"/><circle cx="17.5" cy="10" r="2.5"/><circle cx="15.5" cy="16.5" r="2.5"/><circle cx="8.5" cy="16.5" r="2.5"/><circle cx="6.5" cy="10" r="2.5"/></svg>',
  milk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M8 3h8l1 5v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8l1-5z"/><path d="M7 12h10"/></svg>'
};

const filterState = {
  category: 'semua',
  search: '',
  flavor: 'semua',
  roast: 'semua',
  origin: 'semua',
  price: 'semua',
  sort: 'terlaris'
};

let modalController = null;

export function setCatalogModalController(ctrl) {
  modalController = ctrl;
}

export function getProductById(id) {
  return COFFERI_PRODUCTS.find((p) => p.id === id || p.slug === id);
}

function renderRoastDots(score = 3) {
  let html = '';
  for (let i = 1; i <= 5; i += 1) {
    html += `<i class="${i <= score ? 'is-on' : ''}"></i>`;
  }
  return html;
}

function badgeClass(badge) {
  if (!badge) return '';
  const key = badge.toLowerCase();
  if (key === 'terlaris') return 'pbadge--terlaris';
  if (key === 'baru') return 'pbadge--baru';
  if (key === 'musiman') return 'pbadge--musiman';
  if (key === 'habis') return 'pbadge--habis';
  return 'pbadge--baru';
}

/**
 * 5-Axis SVG Sensory Radar Chart (Onyx Coffee Lab / Fellow style!)
 */
function renderSensoryRadarSvg(sensory) {
  if (!sensory) return '';
  const axes = [
    { key: 'body', label: 'Body' },
    { key: 'choco', label: 'Cokelat' },
    { key: 'sweet', label: 'Manis' },
    { key: 'acid', label: 'Asam' },
    { key: 'caffeine', label: 'Kafein' }
  ];
  const cx = 80;
  const cy = 80;
  const maxR = 46;

  const pt = (idx, r) => {
    const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
    return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
  };

  const rings = [0.33, 0.66, 1].map((scale) => {
    const pts = axes.map((_, i) => pt(i, maxR * scale).map((v) => v.toFixed(1)).join(',')).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="1"/>`;
  }).join('');

  const spokes = axes.map((_, i) => {
    const [x, y] = pt(i, maxR);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.2" stroke-width="1"/>`;
  }).join('');

  const dataPts = axes.map((a, i) => {
    const val = Math.max(1, Math.min(5, Number(sensory[a.key] || 3)));
    return pt(i, (val / 5) * maxR).map((v) => v.toFixed(1)).join(',');
  }).join(' ');

  const labels = axes.map((a, i) => {
    const [x, y] = pt(i, maxR + 17);
    return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="currentColor">${a.label}</text>`;
  }).join('');

  return `
    <svg class="sensory-radar-svg" viewBox="0 0 160 160" role="img" aria-label="Grafik profil sensori 5 sumbu">
      ${rings}
      ${spokes}
      <polygon points="${dataPts}" fill="var(--olive)" fill-opacity="0.34" stroke="var(--brown)" stroke-width="2.2" stroke-linejoin="round"/>
      ${labels}
    </svg>
  `;
}

/**
 * Live Visual Cup Builder SVG inside Drink Customizer Modal!
 */
function renderLiveCustomCupSvg(product, state) {
  const isMatcha = product.id.includes('matcha');
  const isHot = state.temp === 'panas';
  const isLarge = state.size === 'large';
  const hasMilk = state.milk !== 'none';
  const milkColor = state.milk === 'oat' ? '#E4D5BE' : (state.milk === 'almond' ? '#ECE1D0' : '#F6EFE4');
  const baseColor = isMatcha ? '#4F6D3A' : '#3E251B';
  const cupTopY = isLarge ? 26 : 36;
  const cupHeight = 114 - cupTopY;
  const extraShots = state.shot === 'extra-2' ? 18 : (state.shot === 'extra-1' ? 10 : 0);
  const baseH = hasMilk ? Math.min(cupHeight * 0.6, 26 + extraShots) : cupHeight * 0.84;
  const milkH = hasMilk ? Math.max(14, cupHeight * 0.82 - baseH) : 0;

  const steamSvg = isHot
    ? `<path d="M28 22 C24 14, 32 10, 28 3" stroke="var(--olive)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
       <path d="M44 20 C40 12, 48 8, 44 2" stroke="var(--brown)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
       <path d="M58 22 C54 14, 62 10, 58 4" stroke="var(--olive)" stroke-width="2.2" fill="none" stroke-linecap="round"/>`
    : `<rect x="26" y="${cupTopY + 10}" width="12" height="12" rx="3" fill="#FFFFFF" fill-opacity="0.58" stroke="var(--brown)" stroke-opacity="0.3" transform="rotate(-12 32 ${cupTopY + 16})"/>
       <rect x="46" y="${cupTopY + 14}" width="12" height="12" rx="3" fill="#FFFFFF" fill-opacity="0.55" stroke="var(--brown)" stroke-opacity="0.3" transform="rotate(14 52 ${cupTopY + 20})"/>`;

  const jellySvg = state.toppings.includes('jelly')
    ? `<rect x="25" y="102" width="10" height="9" rx="2" fill="#1D110C"/><rect x="38" y="103" width="11" height="8" rx="2" fill="#2A1710"/><rect x="52" y="102" width="10" height="9" rx="2" fill="#1D110C"/>`
    : '';
  const foamSvg = state.toppings.includes('seasalt') || state.toppings.includes('whip')
    ? `<ellipse cx="44" cy="${cupTopY + 10}" rx="26" ry="9" fill="#FFFDF8" stroke="var(--brown)" stroke-width="1.5"/>`
    : '';
  const caramelSvg = state.toppings.includes('caramel')
    ? `<path d="M22 ${cupTopY + 12} Q33 ${cupTopY + 20} 44 ${cupTopY + 12} T66 ${cupTopY + 14}" fill="none" stroke="#C7822B" stroke-width="3.2" stroke-linecap="round"/>`
    : '';

  return `
    <svg viewBox="0 0 92 124" role="img" aria-label="Pratinjau visual cangkir racikan">
      <defs>
        <clipPath id="liveCupClip">
          <path d="M18 ${cupTopY} H70 L64 112 C63 116 58 118 52 118 H36 C30 118 25 116 24 112 Z"/>
        </clipPath>
      </defs>
      ${steamSvg}
      <g clip-path="url(#liveCupClip)">
        ${hasMilk ? `<rect x="16" y="${118 - milkH - baseH}" width="56" height="${milkH + 4}" fill="${milkColor}"/>` : ''}
        <rect x="16" y="${118 - baseH}" width="56" height="${baseH + 4}" fill="${baseColor}"/>
        ${jellySvg}
        ${foamSvg}
        ${caramelSvg}
      </g>
      <path d="M18 ${cupTopY} H70 L64 112 C63 116 58 118 52 118 H36 C30 118 25 116 24 112 Z" fill="none" stroke="var(--brown)" stroke-width="3"/>
      <path d="M24 ${cupTopY + 8} L28 106" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="3" stroke-linecap="round"/>
      ${isHot ? `<path d="M69 ${cupTopY + 14} H78 C84 ${cupTopY + 14} 86 ${cupTopY + 24} 84 ${cupTopY + 34} C82 ${cupTopY + 42} 76 ${cupTopY + 46} 66 ${cupTopY + 46}" fill="none" stroke="var(--brown)" stroke-width="3" stroke-linecap="round"/>` : `<line x1="52" y1="10" x2="46" y2="${cupTopY + 20}" stroke="var(--brown)" stroke-width="3.5" stroke-linecap="round"/>`}
    </svg>
  `;
}

export function shareProduct(product) {
  const url = window.location.origin && window.location.origin !== 'null'
    ? `${window.location.origin}${window.location.pathname}?produk=${product.slug}`
    : `?produk=${product.slug}`;
  const shareText = `Coba ${product.name} dari CoffeRi — ${product.shortDesc}`;
  if (navigator.share) {
    navigator.share({ title: `${product.name} · CoffeRi`, text: shareText, url }).catch(() => {});
  } else {
    navigator.clipboard?.writeText(`${shareText}\n${url}`).catch(() => {});
    showToast(`Tautan menu ${product.name} disalin! Siap dibagikan ke WhatsApp.`);
  }
}

function renderBentoLookbook() {
  const wrap = document.getElementById('bentoLookbook');
  if (!wrap) return;
  const heroP = getProductById('kopi-gula-aren');
  const subs = ['cappuccino-cofferi', 'artisan-caffe-latte', 'americano-nusantara', 'matcha-latte']
    .map((id) => getProductById(id))
    .filter(Boolean);
  if (!heroP) return;

  wrap.innerHTML = `
    <article class="bento-hero" data-bento-detail="${heroP.id}" role="button" tabindex="0" aria-label="Buka detail ${heroP.name}">
      <img src="${heroP.images[0]}" alt="${heroP.name} — poster resmi CoffeRi" width="760" height="1074" loading="lazy">
      <div class="bento-hero__veil">
        <span class="pbadge pbadge--terlaris" style="border-color:#F1ECE2">Signature #1 · Poster Resmi</span>
        <h3 class="bento-hero__title">${heroP.name}</h3>
        <p style="font-size:0.86rem;opacity:0.9;max-width:44ch">${heroP.shortDesc}</p>
        <div class="bento-hero__actions">
          <button type="button" class="btn btn--olive btn--sm" data-bento-detail="${heroP.id}">Racik · ${formatRp(heroP.price)}</button>
          <button type="button" class="btn btn--ghost-light btn--sm" data-bento-share="${heroP.id}">Bagikan Menu</button>
        </div>
      </div>
    </article>

    <div class="bento-subgrid">
      ${subs.map((p) => `
        <article class="bento-tile" data-bento-detail="${p.id}" role="button" tabindex="0" aria-label="Lihat detail ${p.name}">
          <img src="${p.images[0]}" alt="${p.name} — poster resmi CoffeRi" width="760" height="1074" loading="lazy">
          <div class="bento-tile__cap">
            <strong>${p.name.replace(' CoffeRi', '')}</strong>
            <div class="bento-tile__row">
              <span>${formatRp(p.price)}</span>
              <span style="text-decoration:underline">Racik →</span>
            </div>
          </div>
        </article>
      `).join('')}
    </div>
  `;
}

function renderProductCard(product, { compact = false } = {}) {
  const isOut = product.stock <= 0 || product.badge === 'Habis';
  const isFav = store.isFavorite(product.id);
  const isCompared = store.compare.includes(product.id);
  const canCompare = product.category === 'kopi-kemasan';

  const flavorHtml = (product.flavorNotes || []).slice(0, compact ? 2 : 3).map((fn) => `
    <span class="flavor-chip">
      <span class="flavor-icon-box" aria-hidden="true">${FLAVOR_ICONS[fn.icon] || FLAVOR_ICONS.cocoa}</span>
      <span>${fn.name}</span>
    </span>
  `).join('');

  const allergenHtml = product.allergens && product.allergens.length
    ? `<div class="allergen-row">${product.allergens.map((a) => `<span class="allergen-tag">Alergen: ${a}</span>`).join('')}</div>`
    : '';

  const priceDisplay = product.sizes
    ? `<span style="font-family:var(--font-body);font-size:0.74rem;font-weight:700;color:var(--jotun-coffee)">Mulai </span>${formatRp(product.sizes[0].price)}`
    : `${formatRp(product.price)}${product.originalPrice ? `<span class="pcard__price-old">${formatRp(product.originalPrice)}</span>` : ''}`;

  return `
    <article class="pcard" data-product-id="${product.id}">
      <div class="pcard__media ${product.isPoster ? 'pcard__media--poster' : ''}" data-action="detail" data-id="${product.id}" role="button" tabindex="0" aria-label="Lihat detail ${product.name}">
        <img src="${product.images[0]}" alt="${product.name} — ${product.originFull}" loading="lazy" width="600" height="750">
        <div class="pcard__badges">
          ${product.badge ? `<span class="pbadge ${badgeClass(product.badge)}">${product.badge}</span>` : ''}
          ${store.quizMatches && store.quizMatches[product.id] ? `<span class="pbadge pbadge--match">★ ${store.quizMatches[product.id]}% Cocok</span>` : ''}
        </div>
        <button type="button" class="pcard__fav ${isFav ? 'is-fav' : ''}" data-action="fav" data-id="${product.id}" aria-label="${isFav ? 'Hapus dari favorit' : 'Simpan ke favorit'}" aria-pressed="${isFav}">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2">
            <path d="M12 21s-7-4.5-9.2-8.7C1 8.9 3.2 5 7 5c2.2 0 3.9 1.2 5 2.8C13.1 6.2 14.8 5 17 5c3.8 0 6 3.9 4.2 7.3C19 16.5 12 21 12 21z"/>
          </svg>
        </button>
        <div class="pcard__process-bubble">
          <span class="bubble-tag">${product.process}</span>
        </div>
      </div>

      <div class="pcard__body">
        <div class="pcard__cat-row">
          <span>${product.categoryLabel}</span>
          <span>${product.origin}</span>
        </div>

        <h3 class="pcard__title" data-action="detail" data-id="${product.id}">${product.name}</h3>

        <div class="pcard__flavors">${flavorHtml}</div>

        <div class="roast-meter">
          <span>Sangrai: ${product.roastLevel}</span>
          <span class="roast-dots" aria-label="Level sangrai ${product.roastScore} dari 5">${renderRoastDots(product.roastScore)}</span>
        </div>

        ${allergenHtml}

        <div class="pcard__footer">
          <div class="pcard__price-row">
            <div class="pcard__price">${priceDisplay}</div>
            ${canCompare ? `
              <label class="pcard__compare-lbl">
                <input type="checkbox" data-action="compare" data-id="${product.id}" ${isCompared ? 'checked' : ''}>
                Bandingkan
              </label>
            ` : `<span style="font-size:0.74rem;font-weight:700;color:var(--jotun-green)">Stok: ${isOut ? 'Habis' : product.stock}</span>`}
          </div>

          <div class="pcard__actions">
            <button type="button" class="btn btn--primary btn--sm" data-action="${product.category === 'minuman' || product.category === 'kopi-kemasan' ? 'detail' : 'quick-add'}" data-id="${product.id}" ${isOut ? 'disabled' : ''}>
              ${isOut ? 'Habis' : (product.category === 'minuman' ? 'Racik & Tambah' : (product.category === 'kopi-kemasan' ? 'Pilih & Tambah' : '+ Tambah'))}
            </button>
            <button type="button" class="btn btn--outline btn--sm" data-action="detail" data-id="${product.id}">
              Detail
            </button>
          </div>
        </div>
      </div>
    </article>
  `;
}

function getFilteredProducts() {
  const q = filterState.search.trim().toLowerCase();
  const list = COFFERI_PRODUCTS.filter((p) => {
    if (filterState.category !== 'semua' && p.category !== filterState.category) return false;
    if (filterState.flavor !== 'semua' && !(p.flavors || []).includes(filterState.flavor)) return false;
    if (filterState.roast !== 'semua' && p.roastLevel !== filterState.roast) return false;
    if (filterState.origin !== 'semua' && p.origin !== filterState.origin) return false;
    const basePrice = p.sizes ? p.sizes[0].price : p.price;
    if (filterState.price === 'under-35' && basePrice >= 35000) return false;
    if (filterState.price === '35-100' && (basePrice < 35000 || basePrice > 100000)) return false;
    if (filterState.price === 'over-100' && basePrice <= 100000) return false;
    if (q) {
      const hay = `${p.name} ${p.origin} ${p.originFull} ${p.process} ${p.categoryLabel} ${(p.flavorNotes || []).map((n) => n.name).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filterState.sort === 'termurah') {
    list.sort((a, b) => (a.sizes ? a.sizes[0].price : a.price) - (b.sizes ? b.sizes[0].price : b.price));
  } else if (filterState.sort === 'terbaru') {
    list.sort((a, b) => b.createdOrder - a.createdOrder);
  } else {
    list.sort((a, b) => b.popularity - a.popularity);
  }
  return list;
}

export function renderCatalog() {
  renderBentoLookbook();

  // Featured strip (3 andalan utama: Kopi Gula Aren poster, Robusta Empat Lawang Kebun Sendiri, Matcha Latte poster)
  const featuredEl = document.getElementById('featuredGrid');
  if (featuredEl) {
    const featured = [
      getProductById('kopi-gula-aren'),
      getProductById('robusta-empat-lawang'),
      getProductById('matcha-latte')
    ].filter(Boolean);
    featuredEl.innerHTML = featured.map((p) => renderProductCard(p, { compact: true })).join('');
    bindCardTilt(featuredEl);
  }

  // Main Menu Grid
  const grid = document.getElementById('productGrid');
  const countEl = document.getElementById('menuResultCount');
  const resetBtn = document.getElementById('resetFiltersBtn');
  if (!grid) return;

  const list = getFilteredProducts();
  const hasActiveFilter = filterState.category !== 'semua' || filterState.search || filterState.flavor !== 'semua' || filterState.roast !== 'semua' || filterState.origin !== 'semua' || filterState.price !== 'semua';
  if (resetBtn) resetBtn.hidden = !hasActiveFilter;

  if (countEl) {
    countEl.textContent = `Menampilkan ${list.length} dari ${COFFERI_PRODUCTS.length} menu CoffeRi`;
  }

  if (!list.length) {
    grid.innerHTML = `
      <div class="info-panel" style="grid-column:1/-1;text-align:center;padding:34px">
        <p style="font-weight:800;font-size:1.1rem;margin:0 0 8px">Belum ada menu yang cocok dengan filter ini.</p>
        <p style="margin:0 0 16px;color:var(--jotun-coffee)">Coba longgarkan filter rasa/asal atau reset semua filter.</p>
        <button type="button" class="btn btn--primary btn--sm" id="emptyResetBtn">Reset Filter</button>
      </div>
    `;
    document.getElementById('emptyResetBtn')?.addEventListener('click', resetAllFilters);
    return;
  }

  grid.innerHTML = list.map((p) => renderProductCard(p)).join('');
  bindCardTilt(grid);
  syncCompareBar();
}

function syncCompareBar() {
  const countEl = document.getElementById('compareCount');
  const btn = document.getElementById('openCompareBtn');
  if (countEl) countEl.textContent = String(store.compare.length);
  if (btn) btn.disabled = store.compare.length < 2;
}

export function resetAllFilters() {
  filterState.category = 'semua';
  filterState.search = '';
  filterState.flavor = 'semua';
  filterState.roast = 'semua';
  filterState.origin = 'semua';
  filterState.price = 'semua';
  filterState.sort = 'terlaris';

  const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
  setVal('menuSearch', '');
  setVal('filterFlavor', 'semua');
  setVal('filterRoast', 'semua');
  setVal('filterOrigin', 'semua');
  setVal('filterPrice', 'semua');
  setVal('sortMenu', 'terlaris');

  document.querySelectorAll('#categoryTabs .cat-tab').forEach((t) => {
    const active = t.dataset.cat === 'semua';
    t.classList.toggle('is-active', active);
    t.setAttribute('aria-selected', String(active));
  });
  renderCatalog();
}

/**
 * Quick Add default product (used by camilan, alat seduh, paket, pairings, quiz)
 */
export function quickAddProduct(productId) {
  const p = getProductById(productId);
  if (!p) return;
  if (p.stock <= 0 || p.badge === 'Habis') {
    showToast(`Maaf, ${p.name} sedang habis.`);
    return;
  }

  let unitPrice = p.price;
  let variantLabel = p.categoryLabel;
  let options = {};
  if (p.category === 'kopi-kemasan' && p.sizes) {
    const defSize = p.sizes.find((s) => s.id === '250g') || p.sizes[0];
    unitPrice = defSize.price;
    variantLabel = `${defSize.label} · Biji Utuh`;
    options = { sizeId: defSize.id, grindId: 'biji-utuh' };
  } else if (p.category === 'minuman' && p.defaultDrink) {
    const d = p.defaultDrink;
    variantLabel = `${d.temp === 'panas' ? 'Panas' : 'Dingin'} · Reguler · Gula ${d.sugar}`;
    options = { ...d };
  }

  store.addToCart({
    productId: p.id,
    name: p.name,
    category: p.category,
    image: p.images[0],
    unitPrice,
    variantLabel,
    options,
    signature: `${p.id}::${variantLabel}`,
    qty: 1
  });
  triggerCartShake();
  showToast(`${p.name} masuk ke keranjang!`);
}

/**
 * PRODUCT DETAIL & FULL CUSTOMIZER MODAL
 */
export function openProductDetail(productId) {
  const p = getProductById(productId);
  if (!p || !modalController) return;
  store.track('view_product', p.id);

  const isOut = p.stock <= 0 || p.badge === 'Habis';
  const isDrink = p.category === 'minuman';
  const isBean = p.category === 'kopi-kemasan';

  // Local customizer state
  const state = {
    imgIdx: 0,
    qty: 1,
    // Bean state
    beanSizeId: isBean && p.sizes ? (p.sizes.find((s) => s.id === '250g')?.id || p.sizes[0].id) : null,
    grindId: 'biji-utuh',
    // Drink state
    temp: p.defaultDrink?.temp || 'dingin',
    size: p.defaultDrink?.size || 'reguler',
    sugar: p.defaultDrink?.sugar || '75%',
    ice: p.defaultDrink?.ice || 'normal',
    milk: p.defaultDrink?.milk || 'fresh',
    shot: p.defaultDrink?.shot || 'normal',
    toppings: [...(p.defaultDrink?.toppings || [])]
  };

  function calcUnitPrice() {
    if (isBean && p.sizes) {
      return p.sizes.find((s) => s.id === state.beanSizeId)?.price || p.price;
    }
    if (isDrink) {
      let total = p.price;
      total += COFFERI_DRINK_OPTIONS.sizes.find((x) => x.id === state.size)?.delta || 0;
      const rawMilkDelta = COFFERI_DRINK_OPTIONS.milks.find((x) => x.id === state.milk)?.delta || 0;
      const milkDelta = (p.defaultDrink?.milk === 'none' && state.milk === 'none') ? 0 : rawMilkDelta;
      total += milkDelta;
      total += COFFERI_DRINK_OPTIONS.shots.find((x) => x.id === state.shot)?.delta || 0;
      state.toppings.forEach((tid) => {
        total += COFFERI_DRINK_OPTIONS.toppings.find((x) => x.id === tid)?.delta || 0;
      });
      return Math.max(12000, total);
    }
    return p.price;
  }

  function buildVariantLabel() {
    if (isBean) {
      const sz = p.sizes.find((s) => s.id === state.beanSizeId)?.label || '250g';
      const gr = COFFERI_BEAN_OPTIONS.grinds.find((g) => g.id === state.grindId)?.label || 'Biji Utuh';
      return `${sz} · ${gr}`;
    }
    if (isDrink) {
      const tempL = state.temp === 'panas' ? 'Panas' : 'Dingin';
      const sizeL = COFFERI_DRINK_OPTIONS.sizes.find((s) => s.id === state.size)?.label.split(' ')[0] || 'Reguler';
      const milkL = COFFERI_DRINK_OPTIONS.milks.find((m) => m.id === state.milk)?.label || '';
      const shotL = state.shot === 'normal' ? '' : `, ${COFFERI_DRINK_OPTIONS.shots.find((s) => s.id === state.shot)?.label}`;
      const iceL = state.temp === 'dingin' ? `, ${COFFERI_DRINK_OPTIONS.ices.find((i) => i.id === state.ice)?.label}` : '';
      const topL = state.toppings.length
        ? `, +${state.toppings.map((t) => COFFERI_DRINK_OPTIONS.toppings.find((x) => x.id === t)?.label).join(', ')}`
        : '';
      return `${tempL} · ${sizeL} · Gula ${state.sugar}${iceL}, ${milkL}${shotL}${topL}`;
    }
    return p.process;
  }

  function renderModalContent() {
    const unitPrice = calcUnitPrice();
    const total = unitPrice * state.qty;
    const isFav = store.isFavorite(p.id);

    const thumbsHtml = p.images.length > 1
      ? `<div class="pd-thumbs">${p.images.map((src, i) => `
          <button type="button" class="pd-thumb ${i === state.imgIdx ? 'is-active' : ''}" data-thumb="${i}" aria-label="Foto ${i + 1}">
            <img src="${src}" alt="${p.name} foto ${i + 1}">
          </button>`).join('')}</div>`
      : '';

    const allergensText = p.allergens && p.allergens.length
      ? p.allergens.join(', ')
      : 'Tidak mengandung susu, kacang, atau gluten';

    let customizerHtml = '';
    if (isBean && p.sizes) {
      customizerHtml = `
        <div class="opt-group">
          <span class="opt-group__label">Pilih Ukuran Kemasan</span>
          <div class="opt-pills">
            ${p.sizes.map((s) => `
              <button type="button" class="opt-pill ${state.beanSizeId === s.id ? 'is-selected' : ''}" data-bean-size="${s.id}">
                ${s.label} · ${formatRp(s.price)}
              </button>
            `).join('')}
          </div>
        </div>
        <div class="opt-group">
          <span class="opt-group__label">Pilih Ukuran Gilingan</span>
          <div class="opt-pills">
            ${COFFERI_BEAN_OPTIONS.grinds.map((g) => `
              <button type="button" class="opt-pill ${state.grindId === g.id ? 'is-selected' : ''}" data-bean-grind="${g.id}">
                ${g.label}
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else if (isDrink) {
      customizerHtml = `
        <div class="opt-group">
          <span class="opt-group__label">Suhu Sajian</span>
          <div class="opt-pills">
            ${COFFERI_DRINK_OPTIONS.temps.map((t) => `
              <button type="button" class="opt-pill ${state.temp === t.id ? 'is-selected' : ''}" data-drink="temp" data-val="${t.id}">${t.label}</button>
            `).join('')}
          </div>
        </div>
        <div class="opt-group">
          <span class="opt-group__label">Ukuran Gelas</span>
          <div class="opt-pills">
            ${COFFERI_DRINK_OPTIONS.sizes.map((s) => `
              <button type="button" class="opt-pill ${state.size === s.id ? 'is-selected' : ''}" data-drink="size" data-val="${s.id}">
                ${s.label}${s.delta ? ` (+${formatRp(s.delta)})` : ''}
              </button>
            `).join('')}
          </div>
        </div>
        <div class="opt-group">
          <span class="opt-group__label">Tingkat Gula (0–100%)</span>
          <div class="opt-pills">
            ${COFFERI_DRINK_OPTIONS.sugars.map((s) => `
              <button type="button" class="opt-pill ${state.sugar === s.id ? 'is-selected' : ''}" data-drink="sugar" data-val="${s.id}">${s.label}</button>
            `).join('')}
          </div>
        </div>
        ${state.temp === 'dingin' ? `
          <div class="opt-group">
            <span class="opt-group__label">Takaran Es Batu</span>
            <div class="opt-pills">
              ${COFFERI_DRINK_OPTIONS.ices.map((ic) => `
                <button type="button" class="opt-pill ${state.ice === ic.id ? 'is-selected' : ''}" data-drink="ice" data-val="${ic.id}">${ic.label}</button>
              `).join('')}
            </div>
          </div>
        ` : ''}
        <div class="opt-group">
          <span class="opt-group__label">Jenis Susu</span>
          <div class="opt-pills">
            ${COFFERI_DRINK_OPTIONS.milks.map((m) => `
              <button type="button" class="opt-pill ${state.milk === m.id ? 'is-selected' : ''}" data-drink="milk" data-val="${m.id}">
                ${m.label}${m.delta > 0 ? ` (+${formatRp(m.delta)})` : (m.delta < 0 ? ` (${formatRp(m.delta)})` : '')}
              </button>
            `).join('')}
          </div>
        </div>
        <div class="opt-group">
          <span class="opt-group__label">Extra Shot Espresso</span>
          <div class="opt-pills">
            ${COFFERI_DRINK_OPTIONS.shots.map((sh) => `
              <button type="button" class="opt-pill ${state.shot === sh.id ? 'is-selected' : ''}" data-drink="shot" data-val="${sh.id}">
                ${sh.label}${sh.delta ? ` (+${formatRp(sh.delta)})` : ''}
              </button>
            `).join('')}
          </div>
        </div>
        <div class="opt-group">
          <span class="opt-group__label">Topping Tambahan (Opsional)</span>
          <div class="opt-pills">
            ${COFFERI_DRINK_OPTIONS.toppings.map((tp) => `
              <button type="button" class="opt-pill ${state.toppings.includes(tp.id) ? 'is-selected' : ''}" data-drink-top="${tp.id}">
                ${tp.label} (+${formatRp(tp.delta)})
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    const pairings = (p.pairings || []).map((pid) => getProductById(pid)).filter(Boolean);
    const pairingsHtml = pairings.length ? `
      <div class="pairing-box">
        <span class="opt-group__label">Cocok Dengan Ini</span>
        <div class="pairing-list">
          ${pairings.map((pr) => `
            <div class="pairing-item">
              <img src="${pr.images[0]}" alt="${pr.name}">
              <div class="pairing-item__info">
                <strong>${pr.name}</strong>
                <small>${formatRp(pr.sizes ? pr.sizes[0].price : pr.price)}</small>
              </div>
              <button type="button" class="btn btn--primary btn--sm" data-pairing-add="${pr.id}">+ Tambah</button>
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    const bodyHtml = `
      <div class="pd-grid">
        <div>
          <img class="pd-main-img ${p.isPoster && state.imgIdx === 0 ? 'pd-main-img--poster' : ''}" src="${p.images[state.imgIdx]}" alt="${p.name}">
          ${thumbsHtml}
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
            <button type="button" class="btn btn--outline btn--sm" id="pdFavBtn">
              ${isFav ? '♥ Tersimpan di Favorit' : '♡ Simpan ke Favorit'}
            </button>
            <button type="button" class="btn btn--outline btn--sm" id="pdShareBtn">Bagikan Menu</button>
            ${isBean ? `<button type="button" class="btn btn--olive btn--sm" id="pdQrBtn">Halaman QR Kemasan</button>` : ''}
          </div>
          ${p.sensory ? `
            <div class="sensory-card">
              ${renderSensoryRadarSvg(p.sensory)}
              <div style="font-size:0.8rem">
                <strong style="display:block;font-family:var(--display);font-size:1.15rem;letter-spacing:0.03em;text-transform:uppercase;margin-bottom:4px">Profil Sensori 5 Sumbu</strong>
                <div style="opacity:0.88">Body ${p.sensory.body}/5 · Cokelat ${p.sensory.choco}/5 · Manis ${p.sensory.sweet}/5 · Keasaman ${p.sensory.acid}/5 · Kafein ${p.sensory.caffeine}/5</div>
              </div>
            </div>
          ` : ''}
          ${isDrink ? `
            <div class="live-cup-preview" aria-live="polite">
              ${renderLiveCustomCupSvg(p, state)}
              <div style="font-size:0.8rem">
                <strong style="display:block;font-family:var(--display);font-size:1.15rem;text-transform:uppercase">Pratinjau Cangkir Live</strong>
                <div style="opacity:0.88;margin-top:2px">${buildVariantLabel()}</div>
              </div>
            </div>
          ` : ''}
        </div>

        <div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px">
            <span class="bubble-tag bubble-tag--green">${p.process}</span>
            ${p.badge ? `<span class="pbadge ${badgeClass(p.badge)}">${p.badge}</span>` : ''}
          </div>
          <p style="margin:8px 0 12px;color:var(--jotun-coffee)">${p.shortDesc}</p>

          <div class="pcard__flavors" style="margin-bottom:12px">
            ${(p.flavorNotes || []).map((fn) => `
              <span class="flavor-chip">
                <span class="flavor-icon-box" aria-hidden="true">${FLAVOR_ICONS[fn.icon] || FLAVOR_ICONS.cocoa}</span>
                <span>${fn.name}</span>
              </span>
            `).join('')}
          </div>

          <div class="pd-specs-list">
            <div class="pd-spec"><small>Asal / Sumber</small><strong>${p.originFull}</strong></div>
            <div class="pd-spec"><small>Tanggal Sangrai / Batch</small><strong>${p.roastDate}</strong></div>
            <div class="pd-spec"><small>Cara Seduh Cocok</small><strong>${(p.brewMethods || []).join(', ')}</strong></div>
            <div class="pd-spec"><small>Stok &amp; Alergen</small><strong>${isOut ? 'Habis' : `Tersedia (${p.stock})`} · ${allergensText}</strong></div>
          </div>

          ${customizerHtml}
          ${pairingsHtml}
          <div id="pdReviewsSlot"></div>
        </div>
      </div>
    `;

    const footHtml = `
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <div class="qty-stepper" aria-label="Atur jumlah">
          <button type="button" id="pdQtyMinus" aria-label="Kurangi jumlah">−</button>
          <span id="pdQtyVal">${state.qty}</span>
          <button type="button" id="pdQtyPlus" aria-label="Tambah jumlah">+</button>
        </div>
        <div>
          <small style="display:block;font-size:0.72rem;font-weight:700;color:var(--jotun-coffee)">Total Harga Racikan</small>
          <strong style="font-family:var(--font-display);font-size:1.7rem;letter-spacing:0.03em">${formatRp(total)}</strong>
        </div>
      </div>
      <button type="button" class="btn btn--primary" id="pdAddBtn" ${isOut ? 'disabled' : ''}>
        ${isOut ? 'Stok Sedang Habis' : 'Masukkan ke Keranjang'}
      </button>
    `;

    modalController.open({
      title: p.name,
      size: 'lg',
      bodyHtml,
      footHtml,
      onReady: (bodyEl, footEl) => {
        bodyEl.querySelectorAll('[data-thumb]').forEach((b) => {
          b.addEventListener('click', () => { state.imgIdx = Number(b.dataset.thumb); renderModalContent(); });
        });
        bodyEl.querySelectorAll('[data-bean-size]').forEach((b) => {
          b.addEventListener('click', () => { state.beanSizeId = b.dataset.beanSize; renderModalContent(); });
        });
        bodyEl.querySelectorAll('[data-bean-grind]').forEach((b) => {
          b.addEventListener('click', () => { state.grindId = b.dataset.beanGrind; renderModalContent(); });
        });
        bodyEl.querySelectorAll('[data-drink]').forEach((b) => {
          b.addEventListener('click', () => {
            state[b.dataset.drink] = b.dataset.val;
            renderModalContent();
          });
        });
        bodyEl.querySelectorAll('[data-drink-top]').forEach((b) => {
          b.addEventListener('click', () => {
            const id = b.dataset.drinkTop;
            const i = state.toppings.indexOf(id);
            if (i > -1) state.toppings.splice(i, 1);
            else state.toppings.push(id);
            renderModalContent();
          });
        });
        bodyEl.querySelectorAll('[data-pairing-add]').forEach((b) => {
          b.addEventListener('click', () => quickAddProduct(b.dataset.pairingAdd));
        });

        bodyEl.querySelector('#pdFavBtn')?.addEventListener('click', () => {
          const added = store.toggleFavorite(p.id, buildVariantLabel());
          showToast(added ? `${p.name} disimpan ke Favorit.` : `${p.name} dihapus dari Favorit.`);
          renderModalContent();
        });

        bodyEl.querySelector('#pdShareBtn')?.addEventListener('click', () => {
          shareProduct(p);
        });

        bodyEl.querySelector('#pdQrBtn')?.addEventListener('click', () => {
          openBeanQrPage(p.id);
        });

        footEl.querySelector('#pdQtyMinus')?.addEventListener('click', () => {
          if (state.qty > 1) { state.qty -= 1; renderModalContent(); }
        });
        footEl.querySelector('#pdQtyPlus')?.addEventListener('click', () => {
          state.qty += 1; renderModalContent();
        });
        footEl.querySelector('#pdAddBtn')?.addEventListener('click', () => {
          if (isOut) return;
          const variantLabel = buildVariantLabel();
          const options = isBean
            ? { sizeId: state.beanSizeId, grindId: state.grindId }
            : (isDrink
                ? { temp: state.temp, size: state.size, sugar: state.sugar, ice: state.ice, milk: state.milk, shot: state.shot, toppings: [...state.toppings] }
                : {});
          store.addToCart({
            productId: p.id,
            name: p.name,
            category: p.category,
            image: p.images[0],
            unitPrice: calcUnitPrice(),
            variantLabel,
            options,
            signature: `${p.id}::${variantLabel}`,
            qty: state.qty
          });
          triggerCartShake();
          showToast(`${state.qty}× ${p.name} ditambahkan ke keranjang!`);
          modalController.close();
        });

        mountProductReviewsInModal(bodyEl, p);
      }
    });
  }

  renderModalContent();
}

/**
 * COMPARE 2–3 COFFEES MODAL
 */
export function openCompareModal() {
  if (!modalController) return;
  const items = store.compare.map((id) => getProductById(id)).filter(Boolean);
  if (items.length < 2) {
    showToast('Pilih minimal 2 kopi kemasan untuk dibandingkan.');
    return;
  }

  const bodyHtml = `
    <div class="compare-table-wrap">
      <table class="compare-table">
        <thead>
          <tr>
            <th>Aspek</th>
            ${items.map((p) => `
              <th>
                <img src="${p.images[0]}" alt="${p.name}" style="width:100%;max-width:140px;aspect-ratio:1/1;object-fit:cover;border-radius:10px;border:2px solid var(--jotun-coffee);margin-bottom:8px">
                <div style="font-family:var(--font-display);font-size:1.3rem">${p.name}</div>
              </th>
            `).join('')}
          </tr>
        </thead>
        <tbody>
          <tr><th>Asal Kebun</th>${items.map((p) => `<td>${p.originFull}</td>`).join('')}</tr>
          <tr><th>Proses</th>${items.map((p) => `<td><span class="bubble-tag">${p.process}</span></td>`).join('')}</tr>
          <tr><th>Tingkat Sangrai</th>${items.map((p) => `<td>${p.roastLevel} <div class="roast-dots" style="margin-top:4px">${renderRoastDots(p.roastScore)}</div></td>`).join('')}</tr>
          <tr><th>Catatan Rasa</th>${items.map((p) => `<td>${(p.flavorNotes || []).map((n) => n.name).join(', ')}</td>`).join('')}</tr>
          <tr><th>Profil Sensori</th>${items.map((p) => `<td>${p.sensory ? renderSensoryRadarSvg(p.sensory) : '-'}</td>`).join('')}</tr>
          <tr><th>Cara Seduh Cocok</th>${items.map((p) => `<td>${(p.brewMethods || []).join(', ')}</td>`).join('')}</tr>
          <tr><th>Harga 250g</th>${items.map((p) => `<td><strong>${formatRp(p.price)}</strong></td>`).join('')}</tr>
          <tr>
            <th>Aksi</th>
            ${items.map((p) => `
              <td>
                <button type="button" class="btn btn--primary btn--sm" data-cmp-detail="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>
                  ${p.stock <= 0 ? 'Habis' : 'Pilih Gilingan'}
                </button>
              </td>
            `).join('')}
          </tr>
        </tbody>
      </table>
    </div>
  `;

  modalController.open({
    title: `Perbandingan ${items.length} Kopi Nusantara`,
    size: 'lg',
    bodyHtml,
    footHtml: `<button type="button" class="btn btn--outline btn--sm" id="clearCompareBtn">Kosongkan Pilihan</button>`,
    onReady: (bodyEl, footEl) => {
      bodyEl.querySelectorAll('[data-cmp-detail]').forEach((b) => {
        b.addEventListener('click', () => openProductDetail(b.dataset.cmpDetail));
      });
      footEl.querySelector('#clearCompareBtn')?.addEventListener('click', () => {
        store.clearCompare();
        modalController.close();
      });
    }
  });
}

/**
 * FAVORITES MODAL (tanpa daftar akun)
 */
export function openFavoritesModal() {
  if (!modalController) return;
  const favs = store.favorites
    .map((f) => ({ ...f, product: getProductById(f.productId) }))
    .filter((f) => f.product);

  const bodyHtml = favs.length ? `
    <p style="margin:0 0 14px;font-size:0.88rem;color:var(--jotun-coffee)">Produk dan racikan favoritmu tersimpan otomatis di perangkat ini tanpa perlu membuat akun.</p>
    <div style="display:flex;flex-direction:column;gap:10px">
      ${favs.map(({ product: p, customMeta }) => `
        <div class="pairing-item" style="padding:12px">
          <img src="${p.images[0]}" alt="${p.name}" style="width:64px;height:64px">
          <div class="pairing-item__info">
            <strong style="font-size:0.95rem">${p.name}</strong>
            <small>${customMeta || p.originFull} · ${formatRp(p.sizes ? p.sizes[0].price : p.price)}</small>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn--primary btn--sm" data-fav-open="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>${p.stock <= 0 ? 'Habis' : 'Pesan'}</button>
            <button type="button" class="icon-btn" data-fav-rm="${p.id}" aria-label="Hapus favorit">✕</button>
          </div>
        </div>
      `).join('')}
    </div>
  ` : `
    <div style="text-align:center;padding:28px 12px">
      <p style="font-weight:800;font-size:1.05rem;margin:0 0 8px">Belum ada produk favorit.</p>
      <p style="margin:0;color:var(--jotun-coffee)">Ketuk ikon hati (♡) pada menu CoffeRi untuk menyimpan kopi atau racikan kesukaanmu.</p>
    </div>
  `;

  modalController.open({
    title: 'Favorit Tersimpan',
    size: 'sm',
    bodyHtml,
    onReady: (bodyEl) => {
      bodyEl.querySelectorAll('[data-fav-open]').forEach((b) => {
        b.addEventListener('click', () => openProductDetail(b.dataset.favOpen));
      });
      bodyEl.querySelectorAll('[data-fav-rm]').forEach((b) => {
        b.addEventListener('click', () => {
          store.toggleFavorite(b.dataset.favRm);
          openFavoritesModal();
        });
      });
    }
  });
}

/**
 * DEDICATED BEAN QR TRACEABILITY PAGE (dibuka dari kemasan ?bean=<slug> atau tombol QR)
 */
function buildQrPatternSvg(seedStr) {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash = ((hash << 5) - hash) + seedStr.charCodeAt(i);
    hash |= 0;
  }
  const size = 15;
  let rects = '';
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const inCorner = (x < 4 && y < 4) || (x > size - 5 && y < 4) || (x < 4 && y > size - 5);
      if (inCorner) continue;
      const v = Math.abs(Math.sin(hash + x * 31 + y * 17));
      if (v > 0.48) {
        rects += `<rect x="${12 + x * 8}" y="${12 + y * 8}" width="7" height="7" rx="1" fill="#2B1710"/>`;
      }
    }
  }
  return `
    <svg viewBox="0 0 144 144" width="136" height="136" role="img" aria-label="Ilustrasi QR Kemasan ${seedStr}">
      <rect width="144" height="144" fill="#FFFFFF"/>
      <rect x="10" y="10" width="32" height="32" rx="4" fill="none" stroke="#2B1710" stroke-width="5"/>
      <rect x="19" y="19" width="14" height="14" rx="2" fill="#2B1710"/>
      <rect x="102" y="10" width="32" height="32" rx="4" fill="none" stroke="#2B1710" stroke-width="5"/>
      <rect x="111" y="19" width="14" height="14" rx="2" fill="#2B1710"/>
      <rect x="10" y="102" width="32" height="32" rx="4" fill="none" stroke="#2B1710" stroke-width="5"/>
      <rect x="19" y="111" width="14" height="14" rx="2" fill="#2B1710"/>
      ${rects}
    </svg>
  `;
}

export function openBeanQrPage(productId) {
  const p = getProductById(productId);
  if (!p || !modalController) return;

  const baseUrl = window.location.origin && window.location.origin !== 'null'
    ? `${window.location.origin}${window.location.pathname}?bean=${p.slug}`
    : `?bean=${p.slug}`;

  const bodyHtml = `
    <div class="alert-box alert-box--green">
      <strong>Halaman Paspor Biji Kopi CoffeRi</strong> — Halaman ini dirancang untuk dibuka langsung saat pelanggan memindai kode QR pada kemasan <strong>${p.name}</strong>.
    </div>

    <div class="qr-badge-card">
      <div class="qr-visual-box">
        ${buildQrPatternSvg(p.slug)}
        <small style="display:block;font-weight:800;margin-top:6px;font-size:0.7rem;color:var(--jotun-coffee)">?bean=${p.slug}</small>
      </div>

      <div>
        <span class="bubble-tag bubble-tag--green">${p.process}</span>
        <h4 style="margin:12px 0 4px;font-family:var(--font-display);font-size:2rem;line-height:1">${p.name}</h4>
        <p style="margin:0 0 12px;font-size:0.9rem;color:var(--jotun-coffee)">${p.shortDesc}</p>
        <div class="pd-specs-list">
          <div class="pd-spec"><small>Asal Kebun</small><strong>${p.originFull}</strong></div>
          <div class="pd-spec"><small>Tanggal Sangrai</small><strong>${p.roastDate}</strong></div>
          <div class="pd-spec"><small>Tingkat Sangrai</small><strong>${p.roastLevel}</strong></div>
          <div class="pd-spec"><small>Cara Seduh Terbaik</small><strong>${(p.brewMethods || []).join(', ')}</strong></div>
        </div>
      </div>
    </div>

    <div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
      <button type="button" class="btn btn--primary" id="qrReorderBeanBtn" ${p.stock <= 0 ? 'disabled' : ''}>
        ${p.stock <= 0 ? 'Batch Habis' : 'Pesan Lagi Biji Ini'}
      </button>
      <button type="button" class="btn btn--outline btn--sm" id="qrCopyUrlBtn">Salin Tautan QR</button>
      <a href="#seduh" class="btn btn--olive btn--sm" id="qrToBrewBtn">Buka Timer Seduh</a>
    </div>
  `;

  modalController.open({
    title: `Paspor QR Kemasan · ${p.name}`,
    size: 'md',
    bodyHtml,
    onReady: (bodyEl) => {
      bodyEl.querySelector('#qrReorderBeanBtn')?.addEventListener('click', () => {
        openProductDetail(p.id);
      });
      bodyEl.querySelector('#qrCopyUrlBtn')?.addEventListener('click', () => {
        navigator.clipboard?.writeText(baseUrl).catch(() => {});
        showToast(`Tautan QR disalin: ${baseUrl}`);
      });
      bodyEl.querySelector('#qrToBrewBtn')?.addEventListener('click', () => {
        modalController.close();
      });
    }
  });
}

/**
 * INIT CATALOG EVENTS
 */
export function initCatalog() {
  renderCatalog();

  // Category tabs
  document.querySelectorAll('#categoryTabs .cat-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      filterState.category = tab.dataset.cat;
      document.querySelectorAll('#categoryTabs .cat-tab').forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      renderCatalog();
    });
  });

  // Search & select filters
  document.getElementById('menuSearch')?.addEventListener('input', (e) => {
    filterState.search = e.target.value;
    renderCatalog();
  });
  document.getElementById('filterFlavor')?.addEventListener('change', (e) => {
    filterState.flavor = e.target.value;
    renderCatalog();
  });
  document.getElementById('filterRoast')?.addEventListener('change', (e) => {
    filterState.roast = e.target.value;
    renderCatalog();
  });
  document.getElementById('filterOrigin')?.addEventListener('change', (e) => {
    filterState.origin = e.target.value;
    renderCatalog();
  });
  document.getElementById('filterPrice')?.addEventListener('change', (e) => {
    filterState.price = e.target.value;
    renderCatalog();
  });
  document.getElementById('sortMenu')?.addEventListener('change', (e) => {
    filterState.sort = e.target.value;
    renderCatalog();
  });

  document.getElementById('resetFiltersBtn')?.addEventListener('click', resetAllFilters);
  document.getElementById('openCompareBtn')?.addEventListener('click', openCompareModal);
  document.getElementById('openFavBtn')?.addEventListener('click', openFavoritesModal);
  document.getElementById('openSamplerQuickBtn')?.addEventListener('click', () => openProductDetail('paket-coba-3-kopi'));

  // Event delegation on both featuredGrid & productGrid
  const handleCardInteraction = (e) => {
    const target = e.target.closest('[data-action]');
    if (!target) return;
    const { action, id } = target.dataset;
    if (action === 'detail') {
      openProductDetail(id);
    } else if (action === 'quick-add') {
      quickAddProduct(id);
    } else if (action === 'fav') {
      const added = store.toggleFavorite(id);
      showToast(added ? 'Disimpan ke Favorit.' : 'Dihapus dari Favorit.');
      renderCatalog();
    }
  };

  const handleCompareChange = (e) => {
    const input = e.target.closest('input[data-action="compare"]');
    if (!input) return;
    const res = store.toggleCompare(input.dataset.id);
    if (!res.ok) {
      input.checked = false;
      showToast(res.reason);
    }
    syncCompareBar();
  };

  ['featuredGrid', 'productGrid'].forEach((gid) => {
    const el = document.getElementById(gid);
    el?.addEventListener('click', handleCardInteraction);
    el?.addEventListener('change', handleCompareChange);
    el?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.dataset.action === 'detail') {
        openProductDetail(e.target.dataset.id);
      }
    });
  });

  document.getElementById('bentoLookbook')?.addEventListener('click', (e) => {
    const shareBtn = e.target.closest('[data-bento-share]');
    if (shareBtn) {
      e.stopPropagation();
      const prod = getProductById(shareBtn.dataset.bentoShare);
      if (prod) shareProduct(prod);
      return;
    }
    const card = e.target.closest('[data-bento-detail]');
    if (card) openProductDetail(card.dataset.bentoDetail);
  });

  store.subscribe((ev) => {
    if (ev === 'fav-change' || ev === 'compare-change' || ev === 'quiz-match') {
      renderCatalog();
    }
  });
}

export function refreshCatalogUI() {
  renderBentoLookbook();
  renderCatalog();
}
