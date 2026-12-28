/**
 * ============================================================================
 * COFFERI MAIN ENTRYPOINT — BOOTSTRAP, MODAL CONTROLLER, URL DEEP LINKS & PWA
 * - Menangani ?meja=05 (QR Meja Makan di Tempat) & ?bean=gayo-highland (QR Kemasan)
 * - Inisialisasi Preloader, Hero, ScrollTrigger, Catalog, Interactive, Cart
 * ============================================================================
 */

import { store, showToast } from './store.js';
import { initPreloader, initHero, initThemeToggle, initScrollAnimations } from './animations.js';
import { initCatalog, setCatalogModalController, openBeanQrPage, openFavoritesModal, openProductDetail, refreshCatalogUI } from './catalog.js';
import {
  initRoastLab,
  initKenaliRacikan,
  initBrewGuide,
  initNusantaraMap,
  initContentSections,
  openTasteQuiz,
  setInteractiveModalController,
  updateStoreClockUI,
  syncPromoBannerUI
} from './interactive.js';
import {
  initCartEvents,
  openCartDrawer,
  closeCartDrawer,
  openServiceModal,
  setCheckoutModalController
} from './checkout.js';
import { syncCatalogFromSupabase } from './supabase-client.js';
import {
  setTahap2ModalController,
  openOrderTrackerModal,
  openBuyerAuthModal,
  refreshAuthIndicator
} from './buyer-tahap2.js';
import {
  setTahap3ModalController,
  openLoyaltyHubModal,
  setActiveReferralCode
} from './tahap3.js';
import { applyLanguage, toggleLanguage, getLang } from './i18n.js';

/* ==================== UNIVERSAL ACCESSIBLE MODAL CONTROLLER ==================== */
const modalBackdrop = document.getElementById('modalBackdrop');
const modalDialog = document.getElementById('modalDialog');
const modalTitle = document.getElementById('modalTitle');
const modalBody = document.getElementById('modalBody');
const modalFoot = document.getElementById('modalFoot');
const closeModalBtn = document.getElementById('closeModalBtn');

let lastFocusedEl = null;

const modalController = {
  open({ title = '', size = 'md', bodyHtml = '', footHtml = '', onReady = null }) {
    if (!modalBackdrop || !modalDialog) return;
    if (modalBackdrop.hidden) lastFocusedEl = document.activeElement;

    modalDialog.className = `modal-dialog ${size === 'sm' ? 'modal-dialog--sm' : (size === 'lg' ? 'modal-dialog--lg' : '')}`;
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

    if (typeof onReady === 'function') {
      onReady(modalBody, modalFoot);
    }
    closeModalBtn?.focus();
  },

  close() {
    if (!modalBackdrop) return;
    modalBackdrop.hidden = true;
    document.body.style.overflow = '';
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
    }
  }
};

closeModalBtn?.addEventListener('click', () => modalController.close());
modalBackdrop?.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) modalController.close();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (modalBackdrop && !modalBackdrop.hidden) modalController.close();
    const cartBd = document.getElementById('cartDrawerBackdrop');
    if (cartBd && !cartBd.hidden) closeCartDrawer();
    const mobNav = document.getElementById('mobileNav');
    if (mobNav && !mobNav.hidden) closeMobileNav();
  }
});

/* ==================== MOBILE NAVIGATION DRAWER ==================== */
const mobileNav = document.getElementById('mobileNav');
const openMobileNavBtn = document.getElementById('openMobileNavBtn');
const closeMobileNavBtn = document.getElementById('closeMobileNavBtn');

function openMobileNav() {
  if (!mobileNav) return;
  mobileNav.hidden = false;
  openMobileNavBtn?.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
}

function closeMobileNav() {
  if (!mobileNav) return;
  mobileNav.hidden = true;
  openMobileNavBtn?.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
}

openMobileNavBtn?.addEventListener('click', openMobileNav);
closeMobileNavBtn?.addEventListener('click', closeMobileNav);
mobileNav?.addEventListener('click', (e) => {
  if (e.target === mobileNav) closeMobileNav();
});
document.querySelectorAll('#mobileNavLinks a').forEach((a) => {
  a.addEventListener('click', closeMobileNav);
});
document.getElementById('mobileNavQuizBtn')?.addEventListener('click', () => {
  closeMobileNav();
  openTasteQuiz();
});
document.getElementById('mobileNavFavBtn')?.addEventListener('click', () => {
  closeMobileNav();
  openFavoritesModal();
});
document.getElementById('mobileNavCartBtn')?.addEventListener('click', () => {
  closeMobileNav();
  openCartDrawer();
});
document.getElementById('mobileNavTrackBtn')?.addEventListener('click', () => {
  closeMobileNav();
  openOrderTrackerModal();
});
document.getElementById('mobileNavAuthBtn')?.addEventListener('click', () => {
  closeMobileNav();
  openBuyerAuthModal();
});
document.getElementById('mobileNavClubBtn')?.addEventListener('click', () => {
  closeMobileNav();
  openLoyaltyHubModal('member');
});
document.getElementById('mobileNavLangBtn')?.addEventListener('click', () => {
  const next = toggleLanguage();
  showToast(next === 'en' ? 'Language switched to English.' : 'Bahasa diubah ke Indonesia.');
});

/* ==================== DINE-IN TABLE QR (?meja=XX) & BEAN QR (?bean=slug) ==================== */
function activateTableMode(tableNum) {
  store.tableNumber = String(tableNum);
  const banner = document.getElementById('tableBanner');
  const txt = document.getElementById('tableBannerText');
  if (banner && txt) {
    txt.textContent = `Scan QR Meja aktif — Kamu memesan untuk Meja ${store.tableNumber} (Makan di Tempat terisi otomatis saat checkout).`;
    banner.hidden = false;
  }
}

document.getElementById('clearTableBtn')?.addEventListener('click', () => {
  store.tableNumber = null;
  const banner = document.getElementById('tableBanner');
  if (banner) banner.hidden = true;
  showToast('Mode meja dinonaktifkan.');
});

document.getElementById('demoQrTableBtn')?.addEventListener('click', () => {
  activateTableMode('05');
  showToast('Simulasi QR Meja 05 aktif! Nomor meja otomatis terisi saat checkout.');
  document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
});

function handleUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const meja = params.get('meja');
  if (meja) activateTableMode(meja);

  const bean = params.get('bean');
  if (bean) {
    setTimeout(() => openBeanQrPage(bean), 350);
  }

  const produk = params.get('produk');
  if (produk) {
    setTimeout(() => openProductDetail(produk), 350);
  }

  const lacak = params.get('lacak');
  if (lacak) {
    setTimeout(() => openOrderTrackerModal(lacak, ''), 350);
  }

  const ref = params.get('ref');
  if (ref) {
    setActiveReferralCode(ref);
    showToast(`Kode referral ${ref.toUpperCase()} aktif! Potongan berlaku saat checkout.`);
  }

  const hadiah = params.get('hadiah');
  if (hadiah) {
    setTimeout(() => openLoyaltyHubModal('gift', { giftCode: hadiah }), 350);
  }

  const grup = params.get('grup');
  if (grup) {
    setTimeout(() => openLoyaltyHubModal('group', { groupCode: grup }), 350);
  }
}

/* ==================== GLOBAL TRIGGER BINDINGS ==================== */
function bindGlobalTriggers() {
  ['heroQuizBtn', 'openQuizFromMenuBtn', 'openQuizFromRacikanBtn'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', openTasteQuiz);
  });

  document.getElementById('openTrackBtn')?.addEventListener('click', () => openOrderTrackerModal());
  document.getElementById('openAuthBtn')?.addEventListener('click', () => openBuyerAuthModal());
  document.getElementById('heroClubBtn')?.addEventListener('click', () => openLoyaltyHubModal('member'));
  document.getElementById('langToggleBtn')?.addEventListener('click', () => {
    const next = toggleLanguage();
    showToast(next === 'en' ? 'Language switched to English.' : 'Bahasa diubah ke Indonesia.');
  });
  document.querySelectorAll('[data-open-club]').forEach((btn) => {
    btn.addEventListener('click', () => openLoyaltyHubModal(btn.dataset.openClub || 'member'));
  });
  document.getElementById('openB2bBtn')?.addEventListener('click', () => openServiceModal('b2b'));
  document.getElementById('openResellerBtn')?.addEventListener('click', () => openServiceModal('reseller'));
  document.getElementById('openReserveBtn')?.addEventListener('click', () => openServiceModal('reserve'));
  document.getElementById('openComplaintBtn')?.addEventListener('click', () => openServiceModal('complaint'));

  document.querySelectorAll('[data-open-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.openModal;
      if (m === 'quiz') openTasteQuiz();
      else if (m === 'track') openOrderTrackerModal();
      else if (m === 'auth') openBuyerAuthModal();
      else openServiceModal(m);
    });
  });

  const yr = document.getElementById('footerYear');
  if (yr) yr.textContent = String(new Date().getFullYear());
}

/* ==================== BOOTSTRAP APPLICATION ==================== */
function boot() {
  setCatalogModalController(modalController);
  setInteractiveModalController(modalController);
  setCheckoutModalController(modalController);
  setTahap2ModalController(modalController);
  setTahap3ModalController(modalController);

  initPreloader();
  initHero();
  initThemeToggle();
  initCatalog();
  initRoastLab();
  initKenaliRacikan();
  initBrewGuide();
  initNusantaraMap();
  initContentSections();
  initCartEvents();
  bindGlobalTriggers();
  initScrollAnimations();
  applyLanguage(getLang());
  handleUrlParams();

  // Live Supabase sync (katalog, stok/habis 1-klik, voucher, jam buka, tutup sementara, auth)
  syncCatalogFromSupabase((kind) => {
    if (kind === 'products') refreshCatalogUI();
    if (kind === 'settings') {
      updateStoreClockUI();
      syncPromoBannerUI();
    }
  }).then((res) => {
    if (res?.synced) {
      refreshCatalogUI();
      updateStoreClockUI();
      syncPromoBannerUI();
    }
  });
  refreshAuthIndicator();

  store.track('page_view', window.location.pathname);

  // Register lightweight PWA Service Worker (works on https & localhost)
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
