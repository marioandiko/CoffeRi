/**
 * ============================================================================
 * COFFERI BILINGUAL ENGINE — BAHASA INDONESIA (ID) & ENGLISH (EN)
 * - Persisten di localStorage ('cofferi_lang')
 * - Menerjemahkan navigasi, Hero, seluruh panel utama, tombol, & modal
 * - Tetap menjaga ejaan brand "CoffeRi" dan nama asal Nusantara
 * ============================================================================
 */

const STORAGE_KEY = 'cofferi_lang';

const DICT = {
  id: {
    nav_proses: 'Dari Biji',
    nav_menu: 'Menu',
    nav_racikan: 'Racikan',
    nav_seduh: 'Seduh',
    nav_nusantara: 'Nusantara',
    nav_cerita: 'Cerita',
    nav_lokasi: 'Lokasi',
    nav_faq: 'FAQ',
    nav_club: 'Club',
    nav_track: 'Lacak',
    nav_login: 'Masuk',
    topbar_left: 'Robusta Empat Lawang<br>Kebun Sendiri',
    topbar_right: 'Satu Teguk,<br>Sejuta Cerita',
    hero_hello: 'Halo, selamat datang di CoffeRi',
    hero_name_html: 'Satu Teguk,<br>Sejuta <span>Cerita</span>',
    hero_tagline: 'Satu tegukan, sejuta dedikasi dari kebun sendiri di Empat Lawang.',
    hero_intro_html: 'Menghadirkan harmoni sempurna cita rasa <strong>Robusta Empat Lawang</strong> autentik yang bold, harum cokelat alami, rendah asam, serta koleksi kopi Nusantara &amp; Matcha — siap pesan cepat lewat WhatsApp tanpa wajib daftar akun.',
    hero_cta_order: 'Pesan Sekarang',
    hero_cta_menu: 'Lihat Menu',
    hero_cta_quiz: 'Kuis Selera Kopi',
    hero_cta_club: 'Club 9+1 & Langganan',
    p01_title: 'Dari Biji ke Cangkir',
    p01_sub: 'Gulir perlahan atau ketuk tiap tahap untuk menyaksikan proses sangrai yang mengubah warna biji, gilingan presisi, hingga masuk ke kemasan matte CoffeRi.',
    p02_title: 'Signature Lookbook & Promo',
    p02_sub: 'Etalase kampanye 5 minuman resmi CoffeRi (klik untuk langsung racik atau bagikan ke teman) beserta promo voucher aktif hari ini.',
    p03_title: 'Menu Lengkap CoffeRi',
    p03_sub: 'Filter berdasarkan karakter rasa, tingkat sangrai, asal Nusantara, atau harga. Klik produk untuk racikan minuman lengkap, gilingan kopi kemasan, atau bandingkan 2–3 kopi.',
    p04_title: 'Kenali Racikanmu',
    p04_sub: 'Pilih jenis racikan untuk melihat animasi cangkir kaca tampak samping yang lapisannya terisi satu per satu beserta takaran dan karakternya.',
    p05_title: 'Panduan Seduh & Timer',
    p05_sub: 'Pilih alat seduh favoritmu untuk melihat takaran rasio, suhu air, ukuran gilingan, dan timer interaktif langkah demi langkah.',
    p06_title: 'Kebanggaan Nusantara',
    p06_sub: 'Klik titik asal kopi di peta Indonesia — dimulai dari kebun sendiri kami di <strong>Empat Lawang, Sumatra Selatan</strong> — untuk melihat rasa, proses, ketinggian, foto kebun, dan Paspor QR Kemasan.',
    p07_title: 'Cerita CoffeRi & Tips Kopi',
    p08_title: 'Lokasi Kedai, Jam Buka & Layanan',
    p09_title: 'Tanya Jawab & Tahapan Sistem',
    night_title: 'Teman Setia di Setiap Begadangmu',
    night_cta: 'Pesan Teman Begadang',
    club_title: 'CoffeRi Club · Retensi & Langganan',
    club_sub: 'Kumpulkan stempel digital beli 9 gratis 1, naik level member, bagikan kartu hadiah, pesan bareng 1 tautan, atau langganan biji kopi sangrai segar tiap 1–4 minggu.'
  },
  en: {
    nav_proses: 'Seed to Cup',
    nav_menu: 'Menu',
    nav_racikan: 'Drinks Lab',
    nav_seduh: 'Brew Guide',
    nav_nusantara: 'Origins',
    nav_cerita: 'Story',
    nav_lokasi: 'Visit',
    nav_faq: 'FAQ',
    nav_club: 'Club',
    nav_track: 'Track',
    nav_login: 'Sign In',
    topbar_left: 'Empat Lawang Robusta<br>Estate Grown',
    topbar_right: 'One Sip,<br>A Million Stories',
    hero_hello: 'Hello, welcome to CoffeRi',
    hero_name_html: 'One Sip,<br>A Million <span>Stories</span>',
    hero_tagline: 'One sip, a million stories of dedication from our own family estate in Empat Lawang.',
    hero_intro_html: 'Crafting authentic single-estate <strong>Empat Lawang Robusta</strong> — bold body, natural dark cocoa aroma, stomach-friendly low acidity — alongside Indonesian single origins &amp; Matcha. Order in seconds with zero mandatory sign-up.',
    hero_cta_order: 'Order Now',
    hero_cta_menu: 'Explore Menu',
    hero_cta_quiz: 'Coffee Taste Quiz',
    hero_cta_club: '9+1 Club & Subscriptions',
    p01_title: 'From Bean to Cup',
    p01_sub: 'Scroll gently or tap each stage to follow our roasting color curve, precision grinding, and aroma-valve matte pouch packaging.',
    p02_title: 'Signature Lookbook & Promos',
    p02_sub: 'Our 5 official CoffeRi signature drink posters (tap any card to customize or share) alongside active promo vouchers.',
    p03_title: 'Complete CoffeRi Menu',
    p03_sub: 'Filter by flavor profile, roast level, Indonesian origin, or price. Tap any item to customize drinks, choose grind size, or compare 2–3 beans.',
    p04_title: 'Know Your Brew Ratios',
    p04_sub: 'Select a coffee recipe to watch the side-view double-walled glass fill layer by layer in Hot or Iced mode.',
    p05_title: 'Brew Guides & Live Timer',
    p05_sub: 'Pick your brewing gear for exact coffee-to-water ratios, temperature, grind size, and a step-by-step interactive timer.',
    p06_title: 'Pride of the Archipelago',
    p06_sub: 'Tap any origin across Indonesia — starting from our own family farm in <strong>Empat Lawang, South Sumatra</strong> — to inspect tasting notes, elevation, and Bean QR Passports.',
    p07_title: 'CoffeRi Story & Coffee Tips',
    p08_title: 'Roastery Location, Hours & Services',
    p09_title: 'FAQ & Platform Roadmap',
    night_title: 'Your Loyal Companion Through Every Late Night',
    night_cta: 'Order Late-Night Coffee',
    club_title: 'CoffeRi Club · Loyalty & Subscriptions',
    club_sub: 'Collect buy-9-get-1 digital stamps, earn member points & tiers, send digital gift cards, host live group orders via one link, or subscribe to fresh beans every 1–4 weeks.'
  }
};

export function getLang() {
  return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'id';
}

export function t(key) {
  const lang = getLang();
  return DICT[lang]?.[key] || DICT.id[key] || key;
}

export function applyLanguage(langInput) {
  const lang = langInput === 'en' ? 'en' : 'id';
  localStorage.setItem(STORAGE_KEY, lang);
  document.documentElement.lang = lang;

  const setTxt = (sel, key) => {
    const el = document.querySelector(sel);
    if (el && DICT[lang][key]) el.textContent = DICT[lang][key];
  };
  const setHtml = (sel, key) => {
    const el = document.querySelector(sel);
    if (el && DICT[lang][key]) el.innerHTML = DICT[lang][key];
  };

  setHtml('.topbar__label--left', 'topbar_left');
  setHtml('.topbar__label--right', 'topbar_right');

  const navMap = [
    ['a[href="#proses"]', 'nav_proses'],
    ['a[href="#menu"]', 'nav_menu'],
    ['a[href="#racikan"]', 'nav_racikan'],
    ['a[href="#seduh"]', 'nav_seduh'],
    ['a[href="#nusantara"]', 'nav_nusantara'],
    ['a[href="#cerita"]', 'nav_cerita'],
    ['a[href="#lokasi"]', 'nav_lokasi'],
    ['a[href="#faq"]', 'nav_faq']
  ];
  navMap.forEach(([sel, key]) => setTxt(`.jump ${sel}`, key));

  setTxt('#openTrackBtn', 'nav_track');
  setTxt('#openClubBtn', 'nav_club');
  const authLbl = document.querySelector('#openAuthBtn .auth-btn-label');
  if (authLbl && (authLbl.textContent === 'Masuk' || authLbl.textContent === 'Sign In')) {
    authLbl.textContent = DICT[lang].nav_login;
  }
  const helloEl = document.querySelector('.hero__text .hello');
  if (helloEl) {
    helloEl.innerHTML = `<svg width="16" height="16"><use href="#ico-spark"/></svg> ${DICT[lang].hero_hello}`;
  }
  setTxt('.hero__text .tagline', 'hero_tagline');
  setHtml('.hero__text .name', 'hero_name_html');
  setHtml('.hero__text .intro', 'hero_intro_html');
  setTxt('#heroOrderBtn', 'hero_cta_order');
  setTxt('.hero__ctas a[href="#menu"]', 'hero_cta_menu');
  setTxt('#heroQuizBtn', 'hero_cta_quiz');
  setTxt('#heroClubBtn', 'hero_cta_club');

  setTxt('#prosesTitle', 'p01_title');
  setTxt('#proses .panel__sub', 'p01_sub');
  setTxt('#andalanTitle', 'p02_title');
  setTxt('#andalan .panel__sub', 'p02_sub');
  setTxt('#menuTitle', 'p03_title');
  setTxt('#menu .panel__sub', 'p03_sub');
  setTxt('#racikanTitle', 'p04_title');
  setTxt('#racikan .panel__sub', 'p04_sub');
  setTxt('#seduhTitle', 'p05_title');
  setTxt('#seduh .panel__sub', 'p05_sub');
  setTxt('#nusantaraTitle', 'p06_title');
  setHtml('#nusantara .panel__sub', 'p06_sub');
  setTxt('#ceritaTitle', 'p07_title');
  setTxt('#lokasiTitle', 'p08_title');
  setTxt('#faqTitle', 'p09_title');
  setTxt('#clubTitle', 'club_title');
  setTxt('#clubSection .panel__sub', 'club_sub');
  setTxt('#nightTitle', 'night_title');
  setTxt('#nightReorderBtn', 'night_cta');

  const langBtn = document.getElementById('langToggleBtn');
  if (langBtn) langBtn.textContent = lang === 'en' ? 'EN | id' : 'ID | en';
  const mobLangBtn = document.getElementById('mobileNavLangBtn');
  if (mobLangBtn) mobLangBtn.textContent = lang === 'en' ? 'Bahasa: English (Switch to ID)' : 'Bahasa: Indonesia (Ganti ke EN)';
}

export function toggleLanguage() {
  const next = getLang() === 'en' ? 'id' : 'en';
  applyLanguage(next);
  return next;
}
