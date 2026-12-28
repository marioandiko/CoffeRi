/**
 * ============================================================================
 * COFFERI FLAGSHIP ANIMATIONS — AWWWARDS MOTION ENGINE
 * - Preloader cangkir 0-100% (<= 2 detik + tombol Lewati)
 * - Hero 3D Fanned Card Deck + Interactive Cat Mascot Greetings
 * - Scroll-Scrubbed Orbit Seal + Animated Stat Counters
 * - GSAP ScrollTrigger "Dari Biji ke Cangkir" + Magnetic Desktop Buttons
 * - Mode Gelap / Terang (persis Portofolio v7) + Scroll Progress + Dock Top
 * ============================================================================
 */

import { showToast } from './store.js';

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const CAT_GREETINGS = [
  'Meow! Segar dari Kebun Empat Lawang!',
  'Coffee for Fellowship, Energy & Relaxing Ideas',
  'Rendah asam & cokelat alami — aman di lambung!',
  'Coba Kopi Gula Aren Super Smooth yuk!'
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

  const duration = 1350;
  const start = performance.now();

  function step(now) {
    if (finished) return;
    const progress = Math.max(0, Math.min(1, (now - start) / duration));
    const pct = Math.round(progress * 100);
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barFill) barFill.style.width = `${pct}%`;

    const h = Math.max(0, Math.round(progress * 66));
    const y = 108 - h;
    if (liquid) {
      liquid.setAttribute('y', String(y));
      liquid.setAttribute('height', String(h));
    }
    if (crema) crema.setAttribute('y', String(Math.max(40, y - 5)));

    if (progress < 1) requestAnimationFrame(step);
    else setTimeout(dismiss, 140);
  }

  requestAnimationFrame(step);
  setTimeout(dismiss, 2000);
}

export function initHero() {
  // 1. Cat Mascot Greeting Bubble (signature Portfolio v7 playful soul!)
  const catBtn = document.getElementById('catEmblemBtn');
  const catBubble = document.getElementById('catGreetBubble');
  let greetIdx = 0;
  let bubbleTimer = null;

  if (catBtn && catBubble) {
    const showGreeting = () => {
      catBubble.textContent = CAT_GREETINGS[greetIdx % CAT_GREETINGS.length];
      greetIdx += 1;
      catBubble.classList.add('is-on');
      if (bubbleTimer) clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => catBubble.classList.remove('is-on'), 2800);
    };
    catBtn.addEventListener('click', showGreeting);
  }

  // 2. Interactive 3D Fanned Card Deck
  const hero = document.getElementById('heroSection');
  const deck = document.getElementById('heroDeck3d');
  const cards = Array.from(document.querySelectorAll('#heroDeck3d .deck3d-card'));
  const dots = Array.from(document.querySelectorAll('#heroDots .stage__dot'));
  const prevBtn = document.getElementById('heroPrevBtn');
  const nextBtn = document.getElementById('heroNextBtn');

  const total = cards.length || 4;
  let activeIdx = 0;
  let autoTimer = null;

  function applySlide(idx) {
    activeIdx = ((idx % total) + total) % total;
    cards.forEach((card, i) => {
      const pos = (i - activeIdx + total) % total;
      card.setAttribute('data-pos', String(pos));
    });
    dots.forEach((d, i) => d.classList.toggle('is-active', i === activeIdx));
  }

  dots.forEach((b) => b.addEventListener('click', () => {
    applySlide(Number(b.dataset.slide));
    restartAuto();
  }));
  prevBtn?.addEventListener('click', () => { applySlide(activeIdx - 1); restartAuto(); });
  nextBtn?.addEventListener('click', () => { applySlide(activeIdx + 1); restartAuto(); });

  cards.forEach((card) => {
    card.addEventListener('click', () => {
      const pos = Number(card.getAttribute('data-pos'));
      if (pos === 0) applySlide(activeIdx + 1);
      else applySlide(Number(card.dataset.idx));
      restartAuto();
    });
  });

  function restartAuto() {
    if (prefersReduced) return;
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = setInterval(() => applySlide(activeIdx + 1), 6200);
  }
  if (deck && !prefersReduced) {
    deck.addEventListener('mouseenter', () => { if (autoTimer) clearInterval(autoTimer); });
    deck.addEventListener('mouseleave', restartAuto);
    restartAuto();
  }

  // 3. Cursor-reactive floating beans + subtle magnetic buttons (desktop fine pointer)
  if (!prefersReduced && window.matchMedia('(pointer: fine)').matches) {
    if (hero) {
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

    document.querySelectorAll('.hero__ctas .btn').forEach((btn) => {
      btn.addEventListener('mousemove', (e) => {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) * 0.14;
        const dy = (e.clientY - r.top - r.height / 2) * 0.18;
        btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transform = '';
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
    setTimeout(() => document.documentElement.classList.remove('is-themeing'), 260);
  };

  btns.forEach((b) => b.addEventListener('click', toggle));
}

export function initScrollAnimations() {
  const progressBar = document.getElementById('scrollProgress');
  const topBtn = document.getElementById('dockTopBtn');
  const orbitSeal = document.getElementById('heroOrbitSeal');

  window.addEventListener('scroll', () => {
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const p = docH > 0 ? Math.min(1, window.scrollY / docH) : 0;
    if (progressBar) progressBar.style.transform = `scaleX(${p})`;
    if (topBtn) topBtn.classList.toggle('is-on', window.scrollY > 420);
    // Scroll-driven extra spin on orbit seal
    if (orbitSeal && !prefersReduced) {
      orbitSeal.style.transform = `rotate(${(window.scrollY * 0.14).toFixed(1)}deg)`;
    }
  }, { passive: true });

  topBtn?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  });

  // Animated Stat Counters
  if (!prefersReduced) {
    const statEls = Array.from(document.querySelectorAll('.stats b[data-count]'));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        io.unobserve(el);
        const target = Number(el.dataset.count || 0);
        const suffix = el.dataset.suffix || '';
        if (target === 0) { el.textContent = `0${suffix}`; return; }
        const t0 = performance.now();
        const dur = 850;
        const tick = (now) => {
          const k = Math.min(1, (now - t0) / dur);
          const eased = 1 - Math.pow(1 - k, 3);
          el.textContent = `${Math.round(target * eased)}${suffix}`;
          if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.4 });
    statEls.forEach((el) => io.observe(el));
  }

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
        duration: 0.62,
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
