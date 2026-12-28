/**
 * ============================================================================
 * COFFERI × PORTOFOLIO V7 ANIMATIONS
 * - Preloader cangkir 0-100% (<= 2 detik + tombol Lewati)
 * - Polaroid Hero Stage Switcher + Biji Melayang Kursor
 * - GSAP ScrollTrigger "Dari Biji ke Cangkir" + Reveal Halus
 * - Mode Gelap / Terang (persis Portofolio v7) + Scroll Progress + Dock Top
 * ============================================================================
 */

import { showToast } from './store.js';

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const HERO_STAGE_PHOTOS = [
  {
    src: './assets/images/hero-burlap-cup.webp',
    alt: 'Karung goni menumpahkan biji kopi sangrai di samping cangkir espresso beruap CoffeRi',
    caption: 'Karung Goni & Espresso · CoffeRi'
  },
  {
    src: './assets/images/kebun-empat-lawang.webp',
    alt: 'Ceri kopi matang dari kebun sendiri CoffeRi di Empat Lawang, Sumatra Selatan',
    caption: 'Kebun Sendiri · Empat Lawang'
  },
  {
    src: './assets/images/menu-gula-aren.webp',
    alt: 'Poster resmi Kopi Gula Aren CoffeRi Super Smooth',
    caption: 'Kopi Gula Aren · Signature CoffeRi'
  },
  {
    src: './assets/images/prod-empat-lawang.webp',
    alt: 'Kemasan Robusta Empat Lawang Kebun Sendiri CoffeRi 250g berlogo kucing',
    caption: 'Robusta Empat Lawang · 250G'
  }
];

export function initPreloader() {
  const preloader = document.getElementById('preloader');
  const liquid = document.getElementById('preloaderLiquid');
  const crema = document.getElementById('preloaderCrema');
  const pctEl = document.getElementById('preloaderPct');
  const barFill = document.getElementById('preloaderBarFill');
  const skipBtn = document.getElementById('preloaderSkip');

  if (!preloader) return;

  let finished = false;
  const dismiss = () => {
    if (finished) return;
    finished = true;
    preloader.classList.add('is-done');
    setTimeout(() => preloader.remove(), 460);
  };

  if (prefersReduced) {
    dismiss();
    return;
  }

  skipBtn?.addEventListener('click', dismiss);

  const duration = 1400;
  const start = performance.now();

  function step(now) {
    if (finished) return;
    const progress = Math.min(1, (now - start) / duration);
    const pct = Math.round(progress * 100);
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barFill) barFill.style.width = `${pct}%`;

    const h = Math.round(progress * 66);
    const y = 108 - h;
    if (liquid) {
      liquid.setAttribute('y', String(y));
      liquid.setAttribute('height', String(h));
    }
    if (crema) crema.setAttribute('y', String(Math.max(40, y - 5)));

    if (progress < 1) requestAnimationFrame(step);
    else setTimeout(dismiss, 160);
  }

  requestAnimationFrame(step);
  setTimeout(dismiss, 2000);
}

export function initHero() {
  const hero = document.getElementById('heroSection');
  const mainImg = document.getElementById('heroMainImg');
  const capTitle = document.getElementById('heroCaptionTitle');
  const dots = Array.from(document.querySelectorAll('#heroDots .stage__dot'));
  const prevBtn = document.getElementById('heroPrevBtn');
  const nextBtn = document.getElementById('heroNextBtn');

  let activeIdx = 0;

  function applySlide(idx) {
    activeIdx = (idx + HERO_STAGE_PHOTOS.length) % HERO_STAGE_PHOTOS.length;
    const s = HERO_STAGE_PHOTOS[activeIdx];
    if (mainImg) {
      mainImg.src = s.src;
      mainImg.alt = s.alt;
    }
    if (capTitle) capTitle.textContent = s.caption;
    dots.forEach((d, i) => d.classList.toggle('is-active', i === activeIdx));
  }

  dots.forEach((b) => b.addEventListener('click', () => applySlide(Number(b.dataset.slide))));
  prevBtn?.addEventListener('click', () => applySlide(activeIdx - 1));
  nextBtn?.addEventListener('click', () => applySlide(activeIdx + 1));

  // Subtle floating coffee beans cursor parallax (desktop only)
  if (!prefersReduced && hero && window.matchMedia('(pointer: fine)').matches) {
    const beans = Array.from(document.querySelectorAll('#floatingBeansLayer .float-bean'));
    hero.addEventListener('mousemove', (e) => {
      const r = hero.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      beans.forEach((b) => {
        const d = Number(b.dataset.depth || 0.04);
        b.style.transform = `translate3d(${nx * 700 * d}px, ${ny * 500 * d}px, 0) rotate(${nx * 16}deg)`;
      });
    });
  }
}

export function initThemeToggle() {
  const btns = [
    document.getElementById('themeToggleBtn'),
    document.getElementById('themeToggleMobBtn')
  ].filter(Boolean);
  const icons = [
    document.getElementById('themeIconSvg'),
    document.getElementById('themeIconMobSvg')
  ].filter(Boolean);
  if (!btns.length) return;

  const sunPath = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  const moonPath = '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';

  function syncIcon() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    icons.forEach((ic) => { ic.innerHTML = isDark ? sunPath : moonPath; });
    btns.forEach((b) => b.setAttribute('aria-pressed', String(isDark)));
  }

  syncIcon();

  const toggle = () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.documentElement.classList.add('is-themeing');
    if (isDark) {
      document.documentElement.removeAttribute('data-theme');
      try { localStorage.setItem('cofferi_tema', 'terang'); } catch {}
      showToast('Mode Terang (Jotun Sense) aktif.');
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
      try { localStorage.setItem('cofferi_tema', 'gelap'); } catch {}
      showToast('Mode Gelap aktif.');
    }
    syncIcon();
    setTimeout(() => document.documentElement.classList.remove('is-themeing'), 240);
  };

  btns.forEach((b) => b.addEventListener('click', toggle));
}

export function initScrollAnimations() {
  const progressBar = document.getElementById('scrollProgress');
  const topBtn = document.getElementById('dockTopBtn');

  window.addEventListener('scroll', () => {
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const p = docH > 0 ? Math.min(1, window.scrollY / docH) : 0;
    if (progressBar) progressBar.style.transform = `scaleX(${p})`;
    if (topBtn) topBtn.classList.toggle('is-on', window.scrollY > 420);
  }, { passive: true });

  topBtn?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  });

  // Scrollytelling "Dari Biji ke Cangkir"
  const stepBtns = Array.from(document.querySelectorAll('.journey-step'));
  const imgs = Array.from(document.querySelectorAll('.journey-img'));
  const swatches = Array.from(document.querySelectorAll('.roast-bean-swatch'));
  const meterTitle = document.getElementById('journeyMeterTitle');
  const meterBadge = document.getElementById('journeyMeterBadge');

  const stageMeta = [
    { title: 'Spektrum Sangrai: 196°C – 214°C', badge: 'Warna Berubah · Harum Cokelat', lit: 3 },
    { title: 'Profil Gilingan: Kasar → Sedang → Halus', badge: 'Presisi Sesuai Alat Seduh', lit: 4 },
    { title: 'Kemasan Matte CoffeRi Ber-QR', badge: 'Robusta Empat Lawang Segar', lit: 4 }
  ];

  function setJourneyStage(idx) {
    stepBtns.forEach((b, i) => {
      const active = i === idx;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    imgs.forEach((img, i) => img.classList.toggle('is-active', i === idx));
    const meta = stageMeta[idx] || stageMeta[0];
    if (meterTitle) meterTitle.textContent = meta.title;
    if (meterBadge) meterBadge.textContent = meta.badge;
    swatches.forEach((sw, i) => sw.classList.toggle('is-lit', i < meta.lit));
  }

  stepBtns.forEach((btn) => btn.addEventListener('click', () => setJourneyStage(Number(btn.dataset.stage))));

  if (!prefersReduced && window.gsap && window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);

    const prosesSection = document.getElementById('proses');
    if (prosesSection) {
      window.ScrollTrigger.create({
        trigger: prosesSection,
        start: 'top 60%',
        end: 'bottom 45%',
        onUpdate: (self) => {
          const p = self.progress;
          if (p < 0.36) setJourneyStage(0);
          else if (p < 0.72) setJourneyStage(1);
          else setJourneyStage(2);
        }
      });
    }

    document.querySelectorAll('.panel').forEach((el) => {
      window.gsap.from(el, {
        y: 26,
        opacity: 0,
        duration: 0.6,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true }
      });
    });
  }
}

export function bindCardTilt(container) {
  if (prefersReduced || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  container.querySelectorAll('.pcard').forEach((card) => {
    if (card.dataset.tiltBound) return;
    card.dataset.tiltBound = '1';
    card.addEventListener('mousemove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', `${(px * 7).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${(-py * 7).toFixed(2)}deg`);
    });
    card.addEventListener('mouseleave', () => {
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--rx', '0deg');
    });
  });
}

export function triggerCartShake() {
  const btn = document.getElementById('openCartBtn');
  if (!btn || prefersReduced) return;
  btn.classList.remove('is-shaking');
  void btn.offsetWidth;
  btn.classList.add('is-shaking');
}
