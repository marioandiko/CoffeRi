/**
 * ============================================================================
 * COFFERI LOCAL STATE STORE (TANPA SERVER — PERSISTEN DI LOCALSTORAGE)
 * Menyimpan keranjang, favorit, perbandingan kopi, pesanan terakhir,
 * nomor meja (?meja=), dan analitik lokal sederhana sesuai UU PDP.
 * ============================================================================
 */

const KEYS = {
  cart: 'cofferi_cart_v1',
  favorites: 'cofferi_favs_v1',
  compare: 'cofferi_compare_v1',
  lastOrder: 'cofferi_last_order_v1',
  quizMatches: 'cofferi_quiz_matches_v1',
  analytics: 'cofferi_analytics_v1'
};

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Abaikan jika storage dibatasi (private browsing)
  }
}

export const store = {
  cart: safeRead(KEYS.cart, []),
  favorites: safeRead(KEYS.favorites, []),
  compare: safeRead(KEYS.compare, []),
  lastOrder: safeRead(KEYS.lastOrder, null),
  quizMatches: safeRead(KEYS.quizMatches, {}),
  tableNumber: null,
  listeners: new Set(),

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },

  notify(event = 'update') {
    safeWrite(KEYS.cart, this.cart);
    safeWrite(KEYS.favorites, this.favorites);
    safeWrite(KEYS.compare, this.compare);
    safeWrite(KEYS.lastOrder, this.lastOrder);
    safeWrite(KEYS.quizMatches, this.quizMatches);
    this.listeners.forEach((fn) => fn(event, this));
  },

  addToCart(item) {
    // Gabungkan jika item + varian persis sama
    const existing = this.cart.find((c) => c.signature === item.signature);
    if (existing) {
      existing.qty += item.qty || 1;
    } else {
      this.cart.push({
        uid: 'ci_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        note: '',
        qty: 1,
        ...item
      });
    }
    this.track('add_to_cart', item.productId);
    this.notify('cart-add');
  },

  updateQty(uid, delta) {
    const idx = this.cart.findIndex((c) => c.uid === uid);
    if (idx === -1) return;
    this.cart[idx].qty += delta;
    if (this.cart[idx].qty <= 0) {
      this.cart.splice(idx, 1);
    }
    this.notify('cart-change');
  },

  updateNote(uid, note) {
    const item = this.cart.find((c) => c.uid === uid);
    if (item) {
      item.note = note;
      safeWrite(KEYS.cart, this.cart);
    }
  },

  removeFromCart(uid) {
    this.cart = this.cart.filter((c) => c.uid !== uid);
    this.notify('cart-change');
  },

  clearCart() {
    this.cart = [];
    this.notify('cart-change');
  },

  saveLastOrder(orderSnapshot) {
    this.lastOrder = orderSnapshot;
    this.track('order_sent', orderSnapshot.orderNumber);
    this.notify('order-saved');
  },

  reorderLast() {
    if (!this.lastOrder || !Array.isArray(this.lastOrder.items) || !this.lastOrder.items.length) {
      return false;
    }
    this.lastOrder.items.forEach((it) => {
      this.addToCart({ ...it, uid: 'ci_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6) });
    });
    return true;
  },

  toggleFavorite(productId, customMeta = null) {
    const idx = this.favorites.findIndex((f) => f.productId === productId);
    let added = false;
    if (idx > -1) {
      this.favorites.splice(idx, 1);
    } else {
      this.favorites.push({ productId, customMeta, savedAt: new Date().toISOString() });
      added = true;
    }
    this.notify('fav-change');
    return added;
  },

  isFavorite(productId) {
    return this.favorites.some((f) => f.productId === productId);
  },

  toggleCompare(productId) {
    const idx = this.compare.indexOf(productId);
    if (idx > -1) {
      this.compare.splice(idx, 1);
      this.notify('compare-change');
      return { ok: true, added: false };
    }
    if (this.compare.length >= 3) {
      return { ok: false, reason: 'Maksimal 3 kopi yang bisa dibandingkan bersamaan.' };
    }
    this.compare.push(productId);
    this.notify('compare-change');
    return { ok: true, added: true };
  },

  saveQuizMatches(matchesObj) {
    this.quizMatches = matchesObj || {};
    this.notify('quiz-match');
  },

  clearCompare() {
    this.compare = [];
    this.notify('compare-change');
  },

  getCartTotals() {
    const count = this.cart.reduce((acc, it) => acc + it.qty, 0);
    const subtotal = this.cart.reduce((acc, it) => acc + it.unitPrice * it.qty, 0);
    const hasDrinks = this.cart.some((it) => it.category === 'minuman' || it.category === 'camilan');
    const hasShippable = this.cart.some((it) => it.category === 'kopi-kemasan' || it.category === 'alat-seduh' || it.category === 'paket-hadiah');
    return { count, subtotal, hasDrinks, hasShippable };
  },

  // Analitik lokal sederhana (tanpa pelacakan pihak ketiga / ramah UU PDP)
  track(event, detail = '') {
    const stats = safeRead(KEYS.analytics, { visits: 0, events: [] });
    if (event === 'page_view') stats.visits += 1;
    stats.events = [...stats.events.slice(-49), { event, detail, t: Date.now() }];
    safeWrite(KEYS.analytics, stats);
  }
};

export function formatRp(num) {
  return 'Rp ' + Number(num || 0).toLocaleString('id-ID');
}

export function showToast(message) {
  const wrap = document.getElementById('toastContainer');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-8px)';
    el.style.transition = 'opacity 0.25s, transform 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 2700);
}
