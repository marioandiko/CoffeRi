/**
 * ============================================================================
 * COFFERI INTERACTIVE EXPERIENCE MODULE
 * 1. Kenali Racikanmu (6 racikan dengan cangkir kaca tampak samping berlapis)
 * 2. Panduan Seduh (V60, French Press, Tubruk, Cold Brew + Timer Interaktif)
 * 3. Kebanggaan Nusantara (Peta Indonesia Interaktif + klik titik asal)
 * 4. Kuis Selera "Kopi Apa yang Kamu Banget?" (4 pertanyaan -> 1-3 produk)
 * 5. Jam Buka/Tutup Otomatis WIB + Artikel Tips Kopi + Galeri IG + FAQ + Promo
 * ============================================================================
 */

import {
  COFFERI_CONFIG,
  COFFERI_PRODUCTS,
  COFFERI_RECIPES,
  COFFERI_BREW_GUIDES,
  COFFERI_ORIGINS,
  COFFERI_QUIZ,
  COFFERI_COLLAGE,
  COFFERI_ARTICLES,
  COFFERI_IG_GALLERY,
  COFFERI_FAQ
} from '../data/cofferi-data.js';
import { formatRp, showToast } from './store.js';
import { openProductDetail, openBeanQrPage, quickAddProduct, getProductById } from './catalog.js';

let modalCtrl = null;
export function setInteractiveModalController(ctrl) {
  modalCtrl = ctrl;
}

/**
 * REAL-TIME STATUS BUKA / TUTUP OTOMATIS BERDASARKAN WIB (Asia/Jakarta)
 */
export function getStoreOpenStatus() {
  try {
    const now = new Date();
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: COFFERI_CONFIG.hours.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    const parts = fmt.formatToParts(now);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value || 12);
    const minute = Number(parts.find((p) => p.type === 'minute')?.value || 0);
    const isOpen = hour >= COFFERI_CONFIG.hours.openHour && hour < COFFERI_CONFIG.hours.closeHour;
    const hh = String(hour).padStart(2, '0');
    const mm = String(minute).padStart(2, '0');
    return {
      isOpen,
      timeLabel: `${hh}.${mm} WIB`,
      statusText: isOpen ? 'Buka Sekarang' : 'Sedang Tutup',
      nextOpenText: `Buka kembali besok pukul ${String(COFFERI_CONFIG.hours.openHour).padStart(2, '0')}.00 WIB`
    };
  } catch {
    return { isOpen: true, timeLabel: 'WIB', statusText: 'Buka Sekarang', nextOpenText: '08.00 WIB' };
  }
}

export function updateStoreClockUI() {
  const st = getStoreOpenStatus();
  const navDot = document.getElementById('navStatusDot');
  const navText = document.getElementById('navStatusText');
  const locBadge = document.getElementById('locStatusBadge');
  const locClock = document.getElementById('locWibClock');

  if (navDot) navDot.classList.toggle('is-closed', !st.isOpen);
  if (navText) navText.textContent = `${st.statusText} · ${st.timeLabel}`;
  if (locBadge) {
    locBadge.textContent = st.isOpen ? '● Sedang Buka (WIB)' : '● Sedang Tutup · Terima Jadwal Besok';
    locBadge.className = `bubble-tag ${st.isOpen ? 'bubble-tag--olive' : 'bubble-tag--brown'}`;
  }
  if (locClock) locClock.textContent = `Waktu Kedai: ${st.timeLabel}`;
}

/**
 * 1. KENALI RACIKANMU — ANIMATED SIDE-VIEW LAYERED GLASS CUP
 */
export function initKenaliRacikan() {
  const tabsEl = document.getElementById('racikanTabs');
  const cupEl = document.getElementById('racikanCupShell');
  const legendEl = document.getElementById('racikanLegend');
  const nameEl = document.getElementById('racikanName');
  const taglineEl = document.getElementById('racikanTagline');
  const descEl = document.getElementById('racikanDesc');
  const ratioEl = document.getElementById('racikanRatio');
  const strengthEl = document.getElementById('racikanStrengthBadge');
  const orderBtn = document.getElementById('racikanOrderBtn');
  const replayBtn = document.getElementById('racikanReplayBtn');

  if (!tabsEl || !cupEl) return;

  let currentRecipe = COFFERI_RECIPES[0];
  let timers = [];

  tabsEl.innerHTML = COFFERI_RECIPES.map((r, i) => `
    <button type="button" class="racikan-tab ${i === 0 ? 'is-active' : ''}" data-recipe-id="${r.id}" role="tab" aria-selected="${i === 0}">
      ${r.name}
    </button>
  `).join('');

  function renderRecipe(recipe) {
    timers.forEach((t) => clearTimeout(t));
    timers = [];
    currentRecipe = recipe;

    if (nameEl) nameEl.textContent = recipe.name;
    if (taglineEl) taglineEl.textContent = recipe.tagline;
    if (descEl) descEl.textContent = recipe.description;
    if (ratioEl) ratioEl.textContent = recipe.ratio;
    if (strengthEl) strengthEl.textContent = recipe.strength;

    // Render empty layers first (0%), then animate filling sequentially bottom-to-top!
    cupEl.innerHTML = recipe.layers.map((layer, idx) => `
      <div class="cup-layer" data-layer-idx="${idx}" style="background:${layer.color};height:0%" title="${layer.label}"></div>
    `).join('');

    legendEl.innerHTML = recipe.layers.map((layer, idx) => `
      <div class="racikan-legend-item" data-leg-idx="${idx}">
        <span class="racikan-swatch" style="background:${layer.color}"></span>
        <span>${layer.label}</span>
      </div>
    `).join('');

    recipe.layers.forEach((layer, idx) => {
      const t = setTimeout(() => {
        const layerEl = cupEl.querySelector(`[data-layer-idx="${idx}"]`);
        const legEl = legendEl.querySelector(`[data-leg-idx="${idx}"]`);
        if (layerEl) layerEl.style.height = `${layer.pct}%`;
        if (legEl) legEl.classList.add('is-shown');
      }, 90 + idx * 240);
      timers.push(t);
    });
  }

  tabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-recipe-id]');
    if (!btn) return;
    const found = COFFERI_RECIPES.find((r) => r.id === btn.dataset.recipeId);
    if (!found) return;
    tabsEl.querySelectorAll('.racikan-tab').forEach((t) => {
      const active = t === btn;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    renderRecipe(found);
  });

  replayBtn?.addEventListener('click', () => renderRecipe(currentRecipe));
  orderBtn?.addEventListener('click', () => openProductDetail(currentRecipe.linkedProductId));

  renderRecipe(COFFERI_RECIPES[0]);
}

/**
 * 2. PANDUAN SEDUH & TIMER INTERAKTIF (V60, FRENCH PRESS, TUBRUK, COLD BREW)
 */
export function initBrewGuide() {
  const tabsEl = document.getElementById('brewTabs');
  const servingsEl = document.getElementById('brewServings');
  const nameEl = document.getElementById('brewName');
  const charEl = document.getElementById('brewCharacter');
  const doseEl = document.getElementById('brewDose');
  const waterEl = document.getElementById('brewWater');
  const tempEl = document.getElementById('brewTemp');
  const grindEl = document.getElementById('brewGrind');
  const ratioBadge = document.getElementById('brewRatioBadge');
  const stepsEl = document.getElementById('brewStepsList');
  const longNoteEl = document.getElementById('brewLongNote');
  const recNameEl = document.getElementById('brewRecBeanName');
  const recBtn = document.getElementById('brewRecBeanBtn');

  const timerDisplay = document.getElementById('timerDisplay');
  const timerPhase = document.getElementById('timerPhaseLabel');
  const timerFill = document.getElementById('timerProgressFill');
  const startBtn = document.getElementById('timerStartBtn');
  const resetBtn = document.getElementById('timerResetBtn');

  if (!tabsEl) return;

  let activeGuide = COFFERI_BREW_GUIDES[0];
  let servings = 1;
  let elapsed = 0;
  let running = false;
  let intervalId = null;

  tabsEl.innerHTML = COFFERI_BREW_GUIDES.map((g, i) => `
    <button type="button" class="cat-tab ${i === 0 ? 'is-active' : ''}" data-brew-id="${g.id}" role="tab" aria-selected="${i === 0}">
      ${g.name}
    </button>
  `).join('');

  function formatMMSS(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function stopTimer() {
    running = false;
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    if (startBtn) startBtn.textContent = elapsed > 0 && elapsed < activeGuide.totalSeconds ? 'Lanjutkan Timer' : 'Mulai Timer';
  }

  function updateTimerUI() {
    if (timerDisplay) timerDisplay.textContent = `${formatMMSS(elapsed)} / ${formatMMSS(activeGuide.totalSeconds)}`;
    const pct = Math.min(100, (elapsed / activeGuide.totalSeconds) * 100);
    if (timerFill) timerFill.style.width = `${pct}%`;

    // Highlight current pour step
    let activeStepIdx = 0;
    activeGuide.steps.forEach((st, i) => {
      if (elapsed >= st.at) activeStepIdx = i;
    });
    stepsEl?.querySelectorAll('.brew-step-item').forEach((li, i) => {
      li.classList.toggle('is-active', elapsed > 0 && i === activeStepIdx);
    });

    if (timerPhase) {
      if (elapsed === 0) timerPhase.textContent = 'Siap Menyeduh';
      else if (elapsed >= activeGuide.totalSeconds) timerPhase.textContent = 'Selesai! Kopimu Siap Dinikmati';
      else timerPhase.textContent = activeGuide.steps[activeStepIdx]?.title || 'Sedang Menyeduh...';
    }
  }

  function renderGuide(guide) {
    stopTimer();
    elapsed = 0;
    activeGuide = guide;

    if (nameEl) nameEl.textContent = guide.name;
    if (charEl) charEl.textContent = guide.character;
    if (doseEl) doseEl.textContent = `${guide.coffeeGrams * servings} gram`;
    if (waterEl) waterEl.textContent = `${guide.waterMl * servings} ml`;
    if (tempEl) tempEl.textContent = guide.temp;
    if (grindEl) grindEl.textContent = guide.grind;
    if (ratioBadge) ratioBadge.textContent = `Rasio ${guide.ratioText}`;

    if (longNoteEl) {
      longNoteEl.hidden = !guide.noteLongBrew;
      longNoteEl.textContent = guide.noteLongBrew || '';
    }

    if (stepsEl) {
      stepsEl.innerHTML = guide.steps.map((st, idx) => `
        <li class="brew-step-item" data-step-idx="${idx}">
          <strong>${idx + 1}. ${st.title}</strong>
          <p>${st.detail}</p>
        </li>
      `).join('');
    }

    const recBean = getProductById(guide.recommendedBeanId);
    if (recNameEl && recBean) recNameEl.textContent = recBean.name;
    if (recBtn && recBean) recBtn.dataset.beanId = recBean.id;

    updateTimerUI();
  }

  tabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-brew-id]');
    if (!btn) return;
    const found = COFFERI_BREW_GUIDES.find((g) => g.id === btn.dataset.brewId);
    if (!found) return;
    tabsEl.querySelectorAll('.cat-tab').forEach((t) => {
      const active = t === btn;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    renderGuide(found);
  });

  servingsEl?.addEventListener('change', (e) => {
    servings = Number(e.target.value) || 1;
    renderGuide(activeGuide);
  });

  startBtn?.addEventListener('click', () => {
    if (running) {
      stopTimer();
      return;
    }
    if (elapsed >= activeGuide.totalSeconds) elapsed = 0;
    running = true;
    startBtn.textContent = 'Jeda Timer';
    intervalId = setInterval(() => {
      elapsed += 1;
      updateTimerUI();
      if (elapsed >= activeGuide.totalSeconds) {
        stopTimer();
        showToast(`Timer seduh ${activeGuide.name} selesai! Selamat menikmati kopimu.`);
      }
    }, 1000);
    updateTimerUI();
  });

  resetBtn?.addEventListener('click', () => {
    stopTimer();
    elapsed = 0;
    updateTimerUI();
  });

  recBtn?.addEventListener('click', () => {
    if (recBtn.dataset.beanId) openProductDetail(recBtn.dataset.beanId);
  });

  renderGuide(COFFERI_BREW_GUIDES[0]);
}

/**
 * 3. KEBANGGAAN NUSANTARA — PETA INDONESIA INTERAKTIF
 */
export function initNusantaraMap() {
  const pinsGroup = document.getElementById('mapPinsGroup');
  const pillsWrap = document.getElementById('originPills');
  const imgEl = document.getElementById('originImg');
  const regionEl = document.getElementById('originRegionTag');
  const nameEl = document.getElementById('originName');
  const elevEl = document.getElementById('originElevation');
  const procEl = document.getElementById('originProcess');
  const notesEl = document.getElementById('originNotes');
  const storyEl = document.getElementById('originStory');
  const orderBtn = document.getElementById('originOrderBtn');
  const qrBtn = document.getElementById('originQrBtn');

  if (!pinsGroup || !pillsWrap) return;

  let activeOrigin = COFFERI_ORIGINS[0];

  // Render SVG clickable pins (with clean non-overlapping label positions for Sumatra origins)
  pinsGroup.innerHTML = COFFERI_ORIGINS.map((o, idx) => {
    let lx = o.x;
    let ly = o.y - 16;
    let anchor = 'middle';
    let shortLabel = o.name.split(' ')[0];
    if (o.id === 'empat-lawang') {
      shortLabel = 'Empat Lawang';
      lx = o.x + 14;
      ly = o.y + 24;
      anchor = 'start';
    } else if (o.id === 'kepahiang') {
      lx = o.x - 14;
      ly = o.y - 14;
      anchor = 'end';
    }
    return `
    <g class="map-pin ${idx === 0 ? 'is-active' : ''}" data-origin-id="${o.id}" tabindex="0" role="button" aria-label="Lihat asal kopi ${o.name}">
      <circle class="map-pin-pulse" cx="${o.x}" cy="${o.y}" r="14"/>
      <circle class="map-pin-dot" cx="${o.x}" cy="${o.y}" r="9"/>
      <text class="map-pin-label" x="${lx}" y="${ly}" text-anchor="${anchor}">${shortLabel}</text>
    </g>
  `;
  }).join('');

  pillsWrap.innerHTML = COFFERI_ORIGINS.map((o, idx) => `
    <button type="button" class="cat-tab ${idx === 0 ? 'is-active' : ''}" data-origin-id="${o.id}" role="tab" aria-selected="${idx === 0}">
      ${o.name}
    </button>
  `).join('');

  function selectOrigin(id) {
    const found = COFFERI_ORIGINS.find((o) => o.id === id);
    if (!found) return;
    activeOrigin = found;

    pinsGroup.querySelectorAll('.map-pin').forEach((g) => g.classList.toggle('is-active', g.dataset.originId === id));
    pillsWrap.querySelectorAll('.cat-tab').forEach((b) => {
      const act = b.dataset.originId === id;
      b.classList.toggle('is-active', act);
      b.setAttribute('aria-selected', String(act));
    });

    if (imgEl) {
      imgEl.src = found.image;
      imgEl.alt = `Kebun kopi dataran tinggi ${found.name}`;
    }
    if (regionEl) regionEl.textContent = found.region;
    if (nameEl) nameEl.textContent = found.name;
    if (elevEl) elevEl.textContent = found.elevation;
    if (procEl) procEl.textContent = found.process;
    if (notesEl) notesEl.textContent = found.notes;
    if (storyEl) storyEl.textContent = found.story;
  }

  pinsGroup.addEventListener('click', (e) => {
    const pin = e.target.closest('[data-origin-id]');
    if (pin) selectOrigin(pin.dataset.originId);
  });
  pinsGroup.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const pin = e.target.closest('[data-origin-id]');
      if (pin) {
        e.preventDefault();
        selectOrigin(pin.dataset.originId);
      }
    }
  });
  pillsWrap.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-origin-id]');
    if (btn) selectOrigin(btn.dataset.originId);
  });

  orderBtn?.addEventListener('click', () => openProductDetail(activeOrigin.productId));
  qrBtn?.addEventListener('click', () => openBeanQrPage(activeOrigin.productId));

  selectOrigin(COFFERI_ORIGINS[0].id);
}

/**
 * 4. KUIS SELERA: "KOPI APA YANG KAMU BANGET?"
 */
export function openTasteQuiz() {
  if (!modalCtrl) return;
  let step = 0;
  const answers = {};

  function computeRecommendations() {
    const candidates = COFFERI_PRODUCTS.filter((p) => p.quizProfile && p.stock > 0);
    const scored = candidates.map((p) => {
      let score = 15;
      const qp = p.quizProfile;
      if (qp.brew.includes(answers.brew)) score += 30;
      if (qp.taste.includes(answers.taste)) score += 30;
      if (qp.milk.includes(answers.milk) || qp.milk.includes('bebas') || answers.milk === 'bebas') score += 15;
      if (qp.strength.includes(answers.strength)) score += 10;
      return { product: p, match: Math.min(99, score) };
    });
    scored.sort((a, b) => b.match - a.match);
    return scored.slice(0, 3);
  }

  function renderStep() {
    if (step < COFFERI_QUIZ.length) {
      const q = COFFERI_QUIZ[step];
      const pct = Math.round(((step + 1) / COFFERI_QUIZ.length) * 100);
      const bodyHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.8rem;font-weight:800;margin-bottom:8px;color:var(--jotun-green)">
          <span>Pertanyaan ${step + 1} dari ${COFFERI_QUIZ.length}</span>
          <span>${pct}%</span>
        </div>
        <div class="free-ship-bar" style="background:var(--jotun-sand);margin-bottom:18px">
          <div class="free-ship-bar__fill" style="width:${pct}%"></div>
        </div>
        <h4 style="margin:0;font-family:var(--font-display);font-size:1.85rem;line-height:1.05">${q.question}</h4>
        <div class="quiz-options-grid">
          ${q.options.map((opt) => `
            <button type="button" class="quiz-opt-btn ${answers[q.id] === opt.value ? 'is-picked' : ''}" data-q-val="${opt.value}">
              <strong>${opt.title}</strong>
              <small>${opt.desc}</small>
            </button>
          `).join('')}
        </div>
      `;

      const footHtml = step > 0
        ? `<button type="button" class="btn btn--outline btn--sm" id="quizBackBtn">← Kembali</button><span style="font-size:0.8rem;color:var(--jotun-coffee)">Pilih satu jawaban untuk lanjut</span>`
        : `<span style="font-size:0.8rem;color:var(--jotun-coffee)">Cuma 30 detik, langsung dapat rekomendasi paling pas!</span>`;

      modalCtrl.open({
        title: 'Kuis: Kopi Apa yang Kamu Banget?',
        size: 'md',
        bodyHtml,
        footHtml,
        onReady: (bodyEl, footEl) => {
          bodyEl.querySelectorAll('[data-q-val]').forEach((b) => {
            b.addEventListener('click', () => {
              answers[q.id] = b.dataset.qVal;
              step += 1;
              renderStep();
            });
          });
          footEl.querySelector('#quizBackBtn')?.addEventListener('click', () => {
            step = Math.max(0, step - 1);
            renderStep();
          });
        }
      });
    } else {
      const recs = computeRecommendations();
      const bodyHtml = `
        <div class="alert-box alert-box--green">
          <strong>Ini 3 kopi CoffeRi yang paling cocok dengan seleramu!</strong> Bisa langsung dimasukkan ke keranjang atau atur dulu racikan &amp; gilingannya.
        </div>
        <div style="display:flex;flex-direction:column;gap:12px">
          ${recs.map(({ product: p, match }, idx) => `
            <div class="pairing-item" style="padding:12px;align-items:flex-start">
              <img src="${p.images[0]}" alt="${p.name}" style="width:76px;height:76px">
              <div class="pairing-item__info">
                <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:4px">
                  <span class="pbadge ${idx === 0 ? 'pbadge--terlaris' : 'pbadge--baru'}">${match}% Cocok</span>
                  <span style="font-size:0.74rem;font-weight:700;color:var(--jotun-green)">${p.categoryLabel}</span>
                </div>
                <strong style="font-size:1rem">${p.name}</strong>
                <p style="margin:4px 0 6px;font-size:0.82rem;color:var(--jotun-coffee)">${p.shortDesc}</p>
                <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
                  <strong>${formatRp(p.sizes ? p.sizes[0].price : p.price)}</strong>
                  <button type="button" class="btn btn--primary btn--sm" data-quiz-add="${p.id}">+ Masuk Keranjang</button>
                  <button type="button" class="btn btn--outline btn--sm" data-quiz-detail="${p.id}">Atur Racikan</button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      `;

      modalCtrl.open({
        title: 'Hasil Kuis Selera CoffeRi',
        size: 'md',
        bodyHtml,
        footHtml: `<button type="button" class="btn btn--outline btn--sm" id="quizRestartBtn">Ulangi Kuis</button>`,
        onReady: (bodyEl, footEl) => {
          bodyEl.querySelectorAll('[data-quiz-add]').forEach((b) => {
            b.addEventListener('click', () => quickAddProduct(b.dataset.quizAdd));
          });
          bodyEl.querySelectorAll('[data-quiz-detail]').forEach((b) => {
            b.addEventListener('click', () => openProductDetail(b.dataset.quizDetail));
          });
          footEl.querySelector('#quizRestartBtn')?.addEventListener('click', () => {
            step = 0;
            renderStep();
          });
        }
      });
    }
  }

  renderStep();
}

/**
 * 5. PROMO VOUCHER STRIP, ARTICLES, IG GALLERY, FACILITIES, MARKETPLACE & FAQ
 */
export function initContentSections() {
  // Kolase 2 Baris Berjalan (Persis Portofolio v7)
  const t1 = document.getElementById('collageTrack1');
  const t2 = document.getElementById('collageTrack2');
  if (t1 && COFFERI_COLLAGE?.row1) {
    const imgs = [...COFFERI_COLLAGE.row1, ...COFFERI_COLLAGE.row1];
    t1.innerHTML = imgs.map((src) => `<img src="${src}" alt="" loading="lazy" width="112" height="112">`).join('');
  }
  if (t2 && COFFERI_COLLAGE?.row2) {
    const imgs = [...COFFERI_COLLAGE.row2, ...COFFERI_COLLAGE.row2];
    t2.innerHTML = imgs.map((src) => `<img src="${src}" alt="" loading="lazy" width="112" height="112">`).join('');
  }

  // Promo Vouchers
  const promoEl = document.getElementById('promoVoucherStrip');
  if (promoEl) {
    promoEl.innerHTML = COFFERI_CONFIG.vouchers.map((v) => `
      <button type="button" class="voucher-pill" data-copy-voucher="${v.code}" title="${v.label}">
        <span>${v.code}</span>
        <small style="opacity:0.85;font-weight:600">Salin</small>
      </button>
    `).join('');
    promoEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-copy-voucher]');
      if (!btn) return;
      const code = btn.dataset.copyVoucher;
      navigator.clipboard?.writeText(code).catch(() => {});
      showToast(`Kode voucher ${code} disalin! Gunakan saat checkout.`);
    });
  }

  // Articles
  const artEl = document.getElementById('articlesGrid');
  if (artEl) {
    artEl.innerHTML = COFFERI_ARTICLES.map((a) => `
      <article class="article-card">
        <img src="${a.image}" alt="${a.title}" loading="lazy" width="600" height="375">
        <div class="article-card__body">
          <div style="display:flex;justify-content:space-between;font-size:0.74rem;font-weight:800;color:var(--jotun-green);text-transform:uppercase">
            <span>${a.tag}</span><span>${a.readTime}</span>
          </div>
          <h3>${a.title}</h3>
          <p>${a.excerpt}</p>
          <div style="margin-top:auto;padding-top:10px">
            <button type="button" class="btn btn--outline btn--sm" data-read-article="${a.id}">Baca Selengkapnya</button>
          </div>
        </div>
      </article>
    `).join('');

    artEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-read-article]');
      if (!btn || !modalCtrl) return;
      const art = COFFERI_ARTICLES.find((x) => x.id === btn.dataset.readArticle);
      if (!art) return;
      modalCtrl.open({
        title: art.title,
        size: 'md',
        bodyHtml: `
          <img src="${art.image}" alt="${art.title}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:14px;border:2.5px solid var(--jotun-coffee);margin-bottom:14px">
          <div style="margin-bottom:12px"><span class="bubble-tag bubble-tag--green">${art.tag} · ${art.readTime}</span></div>
          ${art.body.map((par) => `<p style="margin:0 0 12px;line-height:1.68">${par}</p>`).join('')}
        `
      });
    });
  }

  // Instagram Gallery
  const igEl = document.getElementById('igGrid');
  const igHead = document.getElementById('igHandleHeading');
  const igLink = document.getElementById('igProfileLink');
  if (igHead) igHead.textContent = COFFERI_CONFIG.instagramHandle;
  if (igLink) igLink.href = COFFERI_CONFIG.instagramUrl;
  if (igEl) {
    igEl.innerHTML = COFFERI_IG_GALLERY.map((item) => `
      <a href="${COFFERI_CONFIG.instagramUrl}" target="_blank" rel="noopener noreferrer" class="ig-tile" aria-label="${item.caption}">
        <img src="${item.image}" alt="${item.caption}" loading="lazy" width="320" height="320">
        <span class="ig-tile__cap">${item.caption}</span>
      </a>
    `).join('');
  }

  // Location info & Facilities & Marketplaces
  const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  setTxt('locAddress', COFFERI_CONFIG.address);
  setTxt('locHours', `${COFFERI_CONFIG.hours.display} (${COFFERI_CONFIG.hours.replyHours})`);
  setTxt('footerAddress', COFFERI_CONFIG.address);
  setTxt('footerHours', COFFERI_CONFIG.hours.display);
  setTxt('footerCertNote', COFFERI_CONFIG.certifications.pirt || COFFERI_CONFIG.certifications.halal
    ? `P-IRT: ${COFFERI_CONFIG.certifications.pirt || '-'} · Halal: ${COFFERI_CONFIG.certifications.halal || '-'}`
    : COFFERI_CONFIG.certifications.placeholderNote);

  const mapsBtn = document.getElementById('locMapsBtn');
  if (mapsBtn) mapsBtn.href = COFFERI_CONFIG.mapsUrl;

  const waUrl = `https://wa.me/${COFFERI_CONFIG.whatsappNumber}?text=${encodeURIComponent('Halo CoffeRi! Saya ingin bertanya seputar menu & pesanan.')}`;
  const floatWa = document.getElementById('floatingWaBtn');
  const footWa = document.getElementById('footerWaLink');
  const footIg = document.getElementById('footerIgLink');
  if (floatWa) floatWa.href = waUrl;
  if (footWa) { footWa.href = waUrl; footWa.textContent = `WhatsApp: ${COFFERI_CONFIG.whatsappDisplay}`; }
  if (footIg) { footIg.href = COFFERI_CONFIG.instagramUrl; footIg.textContent = `Instagram: ${COFFERI_CONFIG.instagramHandle}`; }

  const facEl = document.getElementById('facilitiesGrid');
  if (facEl) {
    facEl.innerHTML = COFFERI_CONFIG.facilities.map((f) => `
      <div class="facility-card">
        <strong>${f.title}</strong>
        <small>${f.detail}</small>
      </div>
    `).join('');
  }

  const mpEl = document.getElementById('marketplaceGrid');
  if (mpEl) {
    mpEl.innerHTML = COFFERI_CONFIG.marketplaces.map((m) => `
      <a href="${m.url}" target="_blank" rel="noopener noreferrer" class="mp-btn">
        <strong><span style="width:10px;height:10px;border-radius:50%;background:${m.color};display:inline-block"></span>${m.name}</strong>
        <small>${m.desc}</small>
      </a>
    `).join('');
  }

  // FAQ
  const faqEl = document.getElementById('faqList');
  if (faqEl) {
    faqEl.innerHTML = COFFERI_FAQ.map((f, i) => `
      <details class="faq-item" ${i === 0 ? 'open' : ''}>
        <summary>${f.q}</summary>
        <div class="faq-item__body">${f.a}</div>
      </details>
    `).join('');
  }

  updateStoreClockUI();
  setInterval(updateStoreClockUI, 60000);
}
