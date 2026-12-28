/**
 * ============================================================================
 * DATA PUSAT COFFERI — ROBUSTA EMPAT LAWANG AUTENTIK (KEBUN SENDIRI)
 * Coffee for Fellowship, Energy, and Relaxing Ideas
 * ============================================================================
 */

export const COFFERI_CONFIG = {
  brandName: 'CoffeRi',
  brandMeaning: 'Coffee for Fellowship, Energy, and Relaxing Ideas',
  founder: 'Mario Andiko Dwi Saputra',
  founderCity: 'Bengkulu',
  originHome: 'Empat Lawang, Sumatra Selatan',
  tagline: 'Satu Tegukan, Sejuta Dedikasi Dari Kebun Sendiri',
  subTagline: 'Satu Teguk, Sejuta Cerita',
  businessType: 'Kedai Kopi & Roastery Robusta Empat Lawang (Kebun Sendiri)',

  // Kontak & Media Sosial Resmi CoffeRi
  whatsappNumber: '6282282154003',
  whatsappDisplay: '+62 822-8215-4003',
  instagramHandle: '@cofferi.id',
  instagramUrl: 'https://instagram.com/cofferi.id',
  email: 'halo@cofferi.id [Placeholder]',

  // Lokasi & Jam Operasional (otomatis cek status Buka/Tutup dalam WIB)
  address: 'Kota Bengkulu [Placeholder — isi alamat jalan lengkap kedai CoffeRi]',
  mapsUrl: 'https://maps.google.com/?q=-3.7928,102.2608',
  hours: {
    openHour: 8,
    closeHour: 22,
    timezone: 'Asia/Jakarta',
    display: 'Setiap Hari · 08.00 – 22.00 WIB',
    replyHours: 'Balas WA aktif 08.00 – 21.30 WIB'
  },

  // Pengiriman & Gratis Ongkir
  freeShippingMin: 150000,
  deliveryZones: [
    { id: 'zona-1', name: 'Zona 1 (0 – 3 km dari kedai)', fee: 8000, eta: '20 – 35 menit', inRange: true },
    { id: 'zona-2', name: 'Zona 2 (3 – 6 km dari kedai)', fee: 14000, eta: '35 – 50 menit', inRange: true },
    { id: 'zona-3', name: 'Zona 3 (6 – 10 km dari kedai)', fee: 22000, eta: '45 – 65 menit', inRange: true },
    { id: 'luar-jangkauan', name: 'Di luar jangkauan (> 10 km)', fee: 0, eta: 'Tidak tersedia untuk minuman', inRange: false }
  ],
  couriers: [
    { id: 'jne', name: 'JNE Reguler', fee: 18000, eta: '2 – 4 hari kerja' },
    { id: 'jnt', name: 'J&T Express', fee: 20000, eta: '2 – 3 hari kerja' },
    { id: 'sicepat', name: 'SiCepat REG', fee: 19000, eta: '2 – 3 hari kerja' }
  ],

  // Pembayaran [PLACEHOLDER — ganti dengan QRIS & rekening asli CoffeRi]
  payments: {
    qris: {
      label: 'QRIS CoffeRi',
      image: './assets/images/qris-placeholder.svg',
      nmid: '[Isi NMID QRIS Resmi CoffeRi]',
      note: 'Scan QRIS lalu kirim bukti transfer ke WhatsApp CoffeRi (+62 822-8215-4003). Pada Tahap 1, pembayaran diverifikasi lewat cek mutasi rekening oleh tim CoffeRi (verifikasi otomatis Midtrans/Xendit disiapkan untuk Tahap 2).'
    },
    bank: [
      { bank: 'BCA', number: '[Isi No. Rekening BCA CoffeRi]', holder: 'a.n. Mario Andiko Dwi Saputra' },
      { bank: 'BRI', number: '[Isi No. Rekening BRI CoffeRi]', holder: 'a.n. Mario Andiko Dwi Saputra' }
    ],
    ewallets: [
      { name: 'GoPay', number: '0822-8215-4003' },
      { name: 'OVO', number: '0822-8215-4003' },
      { name: 'DANA', number: '0822-8215-4003' },
      { name: 'ShopeePay', number: '0822-8215-4003' }
    ]
  },

  // Voucher Aktif
  vouchers: [
    { code: 'COFFERI10', type: 'percent', value: 10, maxDiscount: 25000, minSpend: 50000, label: 'Diskon 10% (min. Rp 50.000, maks. Rp 25.000)' },
    { code: 'NGOPIHEMAT', type: 'fixed', value: 15000, maxDiscount: 15000, minSpend: 100000, label: 'Potongan Rp 15.000 (min. Rp 100.000)' },
    { code: 'GRATISONGKIR', type: 'shipping', value: 20000, maxDiscount: 20000, minSpend: 75000, label: 'Subsidi ongkir s.d. Rp 20.000 (min. Rp 75.000)' }
  ],

  // Tautan Marketplace [PLACEHOLDER]
  marketplaces: [
    { id: 'gofood', name: 'GoFood', url: 'https://gofood.co.id/', color: '#00AA13', desc: 'Pesan instan area kedai' },
    { id: 'grabfood', name: 'GrabFood', url: 'https://food.grab.com/id/id/', color: '#00B14F', desc: 'Antar cepat minuman & camilan' },
    { id: 'shopeefood', name: 'ShopeeFood', url: 'https://shopee.co.id/m/shopeefood', color: '#EE4D2D', desc: 'Promo ongkir minuman harian' },
    { id: 'shopee', name: 'Shopee', url: 'https://shopee.co.id/', color: '#D94322', desc: 'Kopi kemasan kirim seluruh Indonesia' }
  ],

  // Fasilitas Kedai
  facilities: [
    { icon: 'wifi', title: 'Wi-Fi Cepat', detail: 'Stabil untuk kerja remote & tugas [Placeholder]' },
    { icon: 'plug', title: 'Colokan Tiap Meja', detail: 'Tersedia di area indoor & semi-outdoor' },
    { icon: 'parking', title: 'Parkir Luas', detail: 'Area aman untuk motor & mobil' },
    { icon: 'mosque', title: 'Mushola Nyaman', detail: 'Bersih lengkap dengan tempat wudhu' }
  ],

  // Izin Usaha & Halal — Jujur sebagai placeholder sampai nomor resmi terbit
  certifications: {
    pirt: null,
    halal: null,
    placeholderNote: 'Nomor P-IRT/BPOM dan Sertifikat Halal akan ditampilkan resmi di sini setelah terbit (kewajiban halal UMK berlaku hingga 17 Oktober 2028).'
  }
};

export const COFFERI_DRINK_OPTIONS = {
  temps: [
    { id: 'dingin', label: 'Dingin (Iced)', delta: 0 },
    { id: 'panas', label: 'Panas (Hot)', delta: 0 }
  ],
  sizes: [
    { id: 'reguler', label: 'Reguler (250 ml)', delta: 0 },
    { id: 'large', label: 'Large (350 ml)', delta: 6000 }
  ],
  sugars: [
    { id: '0%', label: '0% (Tanpa Gula)' },
    { id: '25%', label: '25% (Sedikit)' },
    { id: '50%', label: '50% (Setengah)' },
    { id: '75%', label: '75% (Cukup Manis)' },
    { id: '100%', label: '100% (Normal)' }
  ],
  ices: [
    { id: 'normal', label: 'Es Normal' },
    { id: 'sedikit', label: 'Sedikit Es' },
    { id: 'ekstra', label: 'Ekstra Es' },
    { id: 'tanpa', label: 'Tanpa Es' }
  ],
  milks: [
    { id: 'fresh', label: 'Fresh Milk', delta: 0 },
    { id: 'oat', label: 'Oat Milk', delta: 9000 },
    { id: 'almond', label: 'Almond Milk', delta: 9000 },
    { id: 'none', label: 'Tanpa Susu (Hitam / Pure)', delta: -3000 }
  ],
  shots: [
    { id: 'normal', label: 'Standar', delta: 0 },
    { id: 'extra-1', label: '+1 Extra Shot', delta: 6000 },
    { id: 'extra-2', label: '+2 Extra Shot', delta: 11000 }
  ],
  toppings: [
    { id: 'caramel', label: 'Caramel Drizzle', delta: 5000 },
    { id: 'seasalt', label: 'Sea Salt Cream', delta: 6000 },
    { id: 'jelly', label: 'Espresso Jelly', delta: 5000 },
    { id: 'whip', label: 'Whipped Cream', delta: 5000 }
  ]
};

export const COFFERI_BEAN_OPTIONS = {
  grinds: [
    { id: 'biji-utuh', label: 'Biji Utuh (Whole Bean)' },
    { id: 'kasar', label: 'Giling Kasar (French Press / Cold Brew)' },
    { id: 'sedang', label: 'Giling Sedang (V60 / Pour Over / Drip)' },
    { id: 'halus', label: 'Giling Halus (Espresso / Moka Pot)' },
    { id: 'tubruk', label: 'Giling Tubruk (Ekstra Halus)' }
  ]
};

/**
 * KATALOG PRODUK RESMI COFFERI (20 Produk — termasuk 5 Poster Menu Asli + Robusta Empat Lawang)
 */
export const COFFERI_PRODUCTS = [
  // ==================== MINUMAN RESMI COFFERI (POSTER ASLI KARYA MARIO!) ====================
  {
    id: 'kopi-gula-aren',
    slug: 'kopi-gula-aren',
    name: 'Kopi Gula Aren CoffeRi',
    category: 'minuman',
    categoryLabel: 'Minuman',
    badge: 'Terlaris',
    isPoster: true,
    price: 24000,
    origin: 'Empat Lawang',
    originFull: 'Espresso Robusta Empat Lawang + Susu + Gula Aren Asli',
    process: 'Super Smooth · Signature Aren',
    roastLevel: 'Medium-Dark',
    roastScore: 4,
    roastDate: 'Fresh Brew Harian',
    flavors: ['manis', 'cokelat'],
    flavorNotes: [
      { name: 'Gula Aren Harum', icon: 'caramel' },
      { name: 'Super Smooth Milk', icon: 'milk' },
      { name: 'Espresso Bold', icon: 'cocoa' }
    ],
    brewMethods: ['Siap Minum (Dingin / Panas)'],
    allergens: ['Susu'],
    stock: 50,
    popularity: 100,
    createdOrder: 22,
    images: ['./assets/images/menu-gula-aren.webp', './assets/images/prod-aren-latte.webp'],
    shortDesc: 'Signature terlaris CoffeRi: perpaduan espresso Robusta Empat Lawang kebun sendiri, susu lembut super smooth, dan sirup gula aren pekat yang pas di setiap tegukan.',
    sensory: { body: 4, choco: 4, acid: 1, sweet: 5, caffeine: 3 },
    pairings: ['butter-croissant', 'almond-brownies'],
    defaultDrink: { temp: 'dingin', size: 'reguler', sugar: '75%', ice: 'normal', milk: 'fresh', shot: 'normal', toppings: [] },
    quizProfile: { brew: ['siap-minum', 'espresso'], taste: ['manis', 'cokelat'], milk: ['ya'], strength: ['ringan', 'sedang'] }
  },
  {
    id: 'cappuccino-cofferi',
    slug: 'cappuccino-cofferi',
    name: 'Cappuccino CoffeRi',
    category: 'minuman',
    categoryLabel: 'Minuman',
    badge: 'Terlaris',
    isPoster: true,
    price: 23000,
    origin: 'Empat Lawang',
    originFull: 'Espresso Empat Lawang + Microfoam Tebal',
    process: 'Super Smooth · 1/3 Busa Tebal',
    roastLevel: 'Medium-Dark',
    roastScore: 4,
    roastDate: 'Fresh Brew Harian',
    flavors: ['cokelat', 'manis'],
    flavorNotes: [
      { name: 'Foam Susu Tebal', icon: 'milk' },
      { name: 'Cokelat & Espresso', icon: 'cocoa' }
    ],
    brewMethods: ['Siap Minum (Dingin / Panas)'],
    allergens: ['Susu'],
    stock: 44,
    popularity: 97,
    createdOrder: 21,
    images: ['./assets/images/menu-cappuccino.webp', './assets/images/prod-espresso-cup.webp'],
    shortDesc: 'Racikan klasik Cappuccino ala CoffeRi dengan karakter bold Robusta Empat Lawang yang lembut berpadu foam susu tebal bertabur cokelat.',
    sensory: { body: 4, choco: 5, acid: 1, sweet: 3, caffeine: 4 },
    pairings: ['butter-croissant'],
    defaultDrink: { temp: 'dingin', size: 'reguler', sugar: '50%', ice: 'normal', milk: 'fresh', shot: 'normal', toppings: [] },
    quizProfile: { brew: ['siap-minum', 'espresso'], taste: ['cokelat', 'manis'], milk: ['ya'], strength: ['sedang', 'kuat'] }
  },
  {
    id: 'artisan-caffe-latte',
    slug: 'artisan-caffe-latte',
    name: 'Coffee Latte CoffeRi',
    category: 'minuman',
    categoryLabel: 'Minuman',
    badge: null,
    isPoster: true,
    price: 24000,
    origin: 'Empat Lawang',
    originFull: 'Espresso Kebun Sendiri + Silky Fresh Milk',
    process: 'Super Smooth · Creamy Latte',
    roastLevel: 'Medium-Dark',
    roastScore: 3,
    roastDate: 'Fresh Brew Harian',
    flavors: ['manis', 'kacang'],
    flavorNotes: [
      { name: 'Susu Creamy', icon: 'milk' },
      { name: 'Aftertaste Halus', icon: 'nut' }
    ],
    brewMethods: ['Siap Minum (Dingin / Panas)'],
    allergens: ['Susu'],
    stock: 46,
    popularity: 95,
    createdOrder: 20,
    images: ['./assets/images/menu-coffee-latte.webp', './assets/images/prod-espresso-cup.webp'],
    shortDesc: 'Lapisan espresso dan susu creamy yang harmonis, lembut, dan cocok jadi teman santai maupun fokus kerja seharian.',
    sensory: { body: 3, choco: 3, acid: 1, sweet: 4, caffeine: 3 },
    pairings: ['butter-croissant', 'almond-brownies'],
    defaultDrink: { temp: 'dingin', size: 'reguler', sugar: '50%', ice: 'normal', milk: 'fresh', shot: 'normal', toppings: [] },
    quizProfile: { brew: ['siap-minum', 'espresso'], taste: ['manis', 'kacang'], milk: ['ya'], strength: ['ringan', 'sedang'] }
  },
  {
    id: 'americano-nusantara',
    slug: 'americano-nusantara',
    name: 'Americano CoffeRi',
    category: 'minuman',
    categoryLabel: 'Minuman',
    badge: null,
    isPoster: true,
    price: 18000,
    origin: 'Empat Lawang',
    originFull: 'Robusta Empat Lawang · Super Smooth Black',
    process: 'Super Smooth · Espresso + Air',
    roastLevel: 'Medium-Dark',
    roastScore: 4,
    roastDate: 'Fresh Brew Harian',
    flavors: ['cokelat', 'kacang'],
    flavorNotes: [
      { name: 'Cokelat Alami', icon: 'cocoa' },
      { name: 'Rendah Asam', icon: 'leaf' }
    ],
    brewMethods: ['Siap Minum (Dingin / Panas)'],
    allergens: [],
    stock: 55,
    popularity: 93,
    createdOrder: 19,
    images: ['./assets/images/menu-americano.webp', './assets/images/prod-black-mug.webp'],
    shortDesc: 'Kopi hitam jernih super smooth dengan aroma cokelat alami pegunungan Empat Lawang dan keasaman rendah sehingga aman di lambung.',
    sensory: { body: 4, choco: 5, acid: 1, sweet: 2, caffeine: 5 },
    pairings: ['almond-brownies', 'butter-croissant'],
    defaultDrink: { temp: 'dingin', size: 'reguler', sugar: '0%', ice: 'normal', milk: 'none', shot: 'normal', toppings: [] },
    quizProfile: { brew: ['siap-minum', 'espresso'], taste: ['cokelat', 'kacang'], milk: ['tidak'], strength: ['kuat', 'sedang'] }
  },
  {
    id: 'matcha-latte',
    slug: 'matcha-latte',
    name: 'Matcha Latte CoffeRi',
    category: 'minuman',
    categoryLabel: 'Minuman',
    badge: 'Baru',
    isPoster: true,
    price: 26000,
    origin: 'Non-Coffee Series',
    originFull: 'Ceremonial Matcha + Fresh / Oat Milk',
    process: 'Whisked Matcha · Creamy',
    roastLevel: 'Non-Kopi',
    roastScore: 2,
    roastDate: 'Diseduh Segar Per Pesanan',
    flavors: ['manis', 'buah'],
    flavorNotes: [
      { name: 'Matcha Earthy', icon: 'leaf' },
      { name: 'Susu Lembut', icon: 'milk' }
    ],
    brewMethods: ['Siap Minum (Dingin / Panas)'],
    allergens: ['Susu'],
    stock: 36,
    popularity: 96,
    createdOrder: 21,
    images: ['./assets/images/menu-matcha-latte.webp', './assets/images/prod-matcha.webp'],
    shortDesc: 'Favorit non-kopi CoffeRi: matcha hijau autentik berpadu susu lembut pilihanmu — bisa tambah espresso jadi Dirty Matcha atau ganti Oat Milk!',
    sensory: { body: 3, choco: 2, acid: 1, sweet: 4, caffeine: 2 },
    pairings: ['butter-croissant', 'almond-brownies'],
    defaultDrink: { temp: 'dingin', size: 'reguler', sugar: '50%', ice: 'normal', milk: 'fresh', shot: 'normal', toppings: [] },
    quizProfile: { brew: ['siap-minum'], taste: ['manis', 'buah'], milk: ['ya'], strength: ['ringan', 'sedang'] }
  },
  {
    id: 'espresso-cofferi',
    slug: 'espresso-cofferi',
    name: 'Espresso Empat Lawang',
    category: 'minuman',
    categoryLabel: 'Minuman',
    badge: null,
    price: 15000,
    origin: 'Empat Lawang',
    originFull: '100% Robusta Empat Lawang Kebun Sendiri',
    process: 'Single / Double Ristretto',
    roastLevel: 'Medium-Dark',
    roastScore: 5,
    roastDate: 'Fresh Brew Harian',
    flavors: ['cokelat', 'kacang'],
    flavorNotes: [
      { name: 'Bold & Pekat', icon: 'cocoa' },
      { name: 'Crema Tebal', icon: 'caramel' }
    ],
    brewMethods: ['Siap Minum (Panas / Dingin)'],
    allergens: [],
    stock: 60,
    popularity: 91,
    createdOrder: 14,
    images: ['./assets/images/prod-espresso-cup.webp', './assets/images/hero-burlap-cup.webp'],
    shortDesc: 'Inti sari Robusta Empat Lawang dengan crema tebal dan karakter cokelat pekat — pembakar semangat harian ramah di kantong.',
    sensory: { body: 5, choco: 5, acid: 1, sweet: 2, caffeine: 5 },
    pairings: ['butter-croissant', 'almond-brownies'],
    defaultDrink: { temp: 'panas', size: 'reguler', sugar: '0%', ice: 'tanpa', milk: 'none', shot: 'normal', toppings: [] },
    quizProfile: { brew: ['siap-minum', 'espresso'], taste: ['cokelat', 'kacang'], milk: ['tidak'], strength: ['kuat'] }
  },
  {
    id: 'pure-matcha',
    slug: 'pure-matcha',
    name: 'Pure Matcha',
    category: 'minuman',
    categoryLabel: 'Minuman',
    badge: 'Baru',
    price: 22000,
    origin: 'Non-Coffee Series',
    originFull: 'Ceremonial Grade Matcha Whisked Fresh',
    process: 'Hand-Whisked Pure Green Tea',
    roastLevel: 'Non-Kopi',
    roastScore: 2,
    roastDate: 'Diseduh Segar Per Pesanan',
    flavors: ['buah', 'manis'],
    flavorNotes: [
      { name: 'Umami Teh Hijau', icon: 'leaf' },
      { name: 'Segar & Tenang', icon: 'flower' }
    ],
    brewMethods: ['Siap Minum (Dingin / Panas)'],
    allergens: [],
    stock: 30,
    popularity: 86,
    createdOrder: 18,
    images: ['./assets/images/prod-matcha.webp', './assets/images/menu-matcha-latte.webp'],
    shortDesc: 'Matcha murni tanpa susu untuk rasa teh hijau yang jernih, segar, dan menenangkan pikiran saat mencari ide.',
    sensory: { body: 2, choco: 1, acid: 2, sweet: 2, caffeine: 2 },
    pairings: ['butter-croissant'],
    defaultDrink: { temp: 'dingin', size: 'reguler', sugar: '25%', ice: 'normal', milk: 'none', shot: 'normal', toppings: [] },
    quizProfile: { brew: ['siap-minum', 'cold-brew'], taste: ['buah', 'manis'], milk: ['tidak'], strength: ['ringan'] }
  },

  // ==================== KOPI KEMASAN (KEBUN SENDIRI & NUSANTARA) ====================
  {
    id: 'robusta-empat-lawang',
    slug: 'robusta-empat-lawang',
    name: 'Robusta Empat Lawang (Kebun Sendiri)',
    category: 'kopi-kemasan',
    categoryLabel: 'Kopi Kemasan',
    badge: 'Terlaris',
    price: 75000,
    sizes: [
      { id: '100g', label: '100g', price: 35000 },
      { id: '250g', label: '250g', price: 75000 },
      { id: '500g', label: '500g', price: 142000 },
      { id: '1kg', label: '1 kg', price: 268000 }
    ],
    origin: 'Empat Lawang',
    originFull: 'Kebun Sendiri CoffeRi · Empat Lawang, Sumatra Selatan (950 mdpl)',
    process: 'Petik Merah · Kebun Sendiri',
    roastLevel: 'Medium-Dark',
    roastScore: 4,
    roastDate: '26 Des 2026',
    flavors: ['cokelat', 'kacang'],
    flavorNotes: [
      { name: 'Cokelat Murni Bold', icon: 'cocoa' },
      { name: 'Rendah Asam', icon: 'leaf' },
      { name: 'Kacang Panggang', icon: 'nut' }
    ],
    brewMethods: ['Tubruk', 'Espresso', 'Moka Pot', 'Kopi Susu'],
    allergens: [],
    stock: 36,
    popularity: 99,
    createdOrder: 23,
    images: ['./assets/images/prod-empat-lawang.webp', './assets/images/kebun-empat-lawang.webp', './assets/images/stage-roast.webp'],
    shortDesc: 'Kebanggaan utama CoffeRi hasil panen kebun sendiri di Empat Lawang, Sumatra Selatan. Body pekat, aroma cokelat alami, dan rendah asam sehingga aman di lambung.',
    sensory: { body: 5, choco: 5, acid: 1, sweet: 3, caffeine: 5 },
    pairings: ['butter-croissant', 'moka-pot-matte'],
    quizProfile: { brew: ['tubruk', 'espresso', 'french-press'], taste: ['cokelat', 'kacang'], milk: ['ya', 'tidak', 'bebas'], strength: ['kuat', 'sedang'] }
  },
  {
    id: 'gayo-highland',
    slug: 'gayo-highland',
    name: 'Aceh Gayo Highland',
    category: 'kopi-kemasan',
    categoryLabel: 'Kopi Kemasan',
    badge: 'Terlaris',
    price: 89000,
    sizes: [
      { id: '100g', label: '100g', price: 42000 },
      { id: '250g', label: '250g', price: 89000 },
      { id: '500g', label: '500g', price: 168000 },
      { id: '1kg', label: '1 kg', price: 315000 }
    ],
    origin: 'Gayo',
    originFull: 'Dataran Tinggi Gayo, Aceh (1.500 mdpl)',
    process: 'Semi-Washed (Giling Basah)',
    roastLevel: 'Medium-Dark',
    roastScore: 4,
    roastDate: '24 Des 2026',
    flavors: ['cokelat', 'manis'],
    flavorNotes: [
      { name: 'Dark Chocolate', icon: 'cocoa' },
      { name: 'Karamel Hangat', icon: 'caramel' },
      { name: 'Rempah Halus', icon: 'spice' }
    ],
    brewMethods: ['Espresso', 'Moka Pot', 'Tubruk', 'Kopi Susu'],
    allergens: [],
    stock: 24,
    popularity: 94,
    createdOrder: 12,
    images: ['./assets/images/prod-gayo.webp', './assets/images/stage-roast.webp', './assets/images/nusantara-farm.webp'],
    shortDesc: 'Body penuh dengan manis cokelat hitam dan sentuhan rempah khas Gayo. Sangat serasi untuk espresso maupun kopi susu.',
    sensory: { body: 4, choco: 5, acid: 2, sweet: 4, caffeine: 4 },
    pairings: ['butter-croissant', 'v60-dripper-kit'],
    quizProfile: { brew: ['espresso', 'tubruk', 'french-press'], taste: ['cokelat', 'manis'], milk: ['ya', 'bebas'], strength: ['sedang', 'kuat'] }
  },
  {
    id: 'kepahiang-gold',
    slug: 'kepahiang-gold',
    name: 'Kepahiang Highland Honey',
    category: 'kopi-kemasan',
    categoryLabel: 'Kopi Kemasan',
    badge: 'Musiman',
    price: 85000,
    sizes: [
      { id: '100g', label: '100g', price: 40000 },
      { id: '250g', label: '250g', price: 85000 },
      { id: '500g', label: '500g', price: 160000 }
    ],
    origin: 'Kepahiang',
    originFull: 'Bukit Barisan, Kepahiang, Bengkulu (1.100 mdpl)',
    process: 'Red Honey',
    roastLevel: 'Medium',
    roastScore: 3,
    roastDate: '26 Des 2026',
    flavors: ['manis', 'cokelat'],
    flavorNotes: [
      { name: 'Gula Merah', icon: 'caramel' },
      { name: 'Kakao Manis', icon: 'cocoa' },
      { name: 'Buah Tropis', icon: 'citrus' }
    ],
    brewMethods: ['V60', 'Tubruk', 'Cold Brew', 'Espresso'],
    allergens: [],
    stock: 11,
    popularity: 90,
    createdOrder: 15,
    images: ['./assets/images/prod-kepahiang.webp', './assets/images/kebun-empat-lawang.webp', './assets/images/nusantara-farm.webp'],
    shortDesc: 'Kebanggaan pegunungan Bengkulu dengan proses Red Honey yang menghadirkan manis gula aren alami dan body lembut.',
    sensory: { body: 3, choco: 4, acid: 3, sweet: 5, caffeine: 3 },
    pairings: ['butter-croissant', 'moka-pot-matte'],
    quizProfile: { brew: ['v60', 'tubruk', 'cold-brew'], taste: ['manis', 'cokelat'], milk: ['ya', 'tidak', 'bebas'], strength: ['sedang'] }
  },
  {
    id: 'toraja-sapan',
    slug: 'toraja-sapan',
    name: 'Toraja Sapan Reserve',
    category: 'kopi-kemasan',
    categoryLabel: 'Kopi Kemasan',
    badge: null,
    price: 96000,
    sizes: [
      { id: '100g', label: '100g', price: 46000 },
      { id: '250g', label: '250g', price: 96000 },
      { id: '500g', label: '500g', price: 182000 }
    ],
    origin: 'Toraja',
    originFull: 'Sapan, Toraja Utara, Sulawesi Selatan (1.650 mdpl)',
    process: 'Full Washed',
    roastLevel: 'Medium',
    roastScore: 3,
    roastDate: '25 Des 2026',
    flavors: ['kacang', 'cokelat'],
    flavorNotes: [
      { name: 'Kacang Panggang', icon: 'nut' },
      { name: 'Kakao Lembut', icon: 'cocoa' },
      { name: 'Herbal Bersih', icon: 'leaf' }
    ],
    brewMethods: ['V60', 'French Press', 'Tubruk'],
    allergens: [],
    stock: 18,
    popularity: 88,
    createdOrder: 9,
    images: ['./assets/images/prod-toraja.webp', './assets/images/stage-grind.webp', './assets/images/nusantara-farm.webp'],
    shortDesc: 'Rasa bersih dan seimbang dengan karakter kacang panggang, kakao, serta aftertaste manis yang bertahan lama.',
    sensory: { body: 4, choco: 4, acid: 2, sweet: 3, caffeine: 4 },
    pairings: ['almond-brownies', 'v60-dripper-kit'],
    quizProfile: { brew: ['v60', 'french-press', 'tubruk'], taste: ['kacang', 'cokelat'], milk: ['tidak', 'bebas'], strength: ['sedang', 'kuat'] }
  },
  {
    id: 'bali-kintamani',
    slug: 'bali-kintamani',
    name: 'Bali Kintamani Natural',
    category: 'kopi-kemasan',
    categoryLabel: 'Kopi Kemasan',
    badge: 'Baru',
    price: 94000,
    sizes: [
      { id: '100g', label: '100g', price: 45000 },
      { id: '250g', label: '250g', price: 94000 },
      { id: '500g', label: '500g', price: 178000 }
    ],
    origin: 'Kintamani',
    originFull: 'Kintamani, Bangli, Bali (1.400 mdpl)',
    process: 'Natural Process',
    roastLevel: 'Light',
    roastScore: 2,
    roastDate: '26 Des 2026',
    flavors: ['buah', 'manis'],
    flavorNotes: [
      { name: 'Jeruk Sitrus Segar', icon: 'citrus' },
      { name: 'Madu Bunga', icon: 'honey' },
      { name: 'Aroma Floral', icon: 'flower' }
    ],
    brewMethods: ['V60', 'Cold Brew', 'Japanese Iced'],
    allergens: [],
    stock: 15,
    popularity: 87,
    createdOrder: 16,
    images: ['./assets/images/prod-kintamani.webp', './assets/images/stage-roast.webp', './assets/images/nusantara-farm.webp'],
    shortDesc: 'Segar dari kebun tumpang sari jeruk di lereng Gunung Batur. Ringan, harum bunga, dan cerah seperti teh buah.',
    sensory: { body: 2, choco: 2, acid: 5, sweet: 4, caffeine: 3 },
    pairings: ['butter-croissant', 'v60-dripper-kit'],
    quizProfile: { brew: ['v60', 'cold-brew'], taste: ['buah', 'manis'], milk: ['tidak'], strength: ['ringan', 'sedang'] }
  },
  {
    id: 'flores-bajawa',
    slug: 'flores-bajawa',
    name: 'Flores Bajawa Classic',
    category: 'kopi-kemasan',
    categoryLabel: 'Kopi Kemasan',
    badge: null,
    price: 92000,
    sizes: [
      { id: '100g', label: '100g', price: 44000 },
      { id: '250g', label: '250g', price: 92000 },
      { id: '500g', label: '500g', price: 174000 }
    ],
    origin: 'Flores',
    originFull: 'Bajawa, Ngada, Nusa Tenggara Timur (1.550 mdpl)',
    process: 'Full Washed',
    roastLevel: 'Medium-Dark',
    roastScore: 4,
    roastDate: '23 Des 2026',
    flavors: ['cokelat', 'kacang'],
    flavorNotes: [
      { name: 'Cokelat Susu', icon: 'cocoa' },
      { name: 'Almond Manis', icon: 'nut' },
      { name: 'Rendah Asam', icon: 'leaf' }
    ],
    brewMethods: ['French Press', 'Moka Pot', 'Espresso', 'Tubruk'],
    allergens: [],
    stock: 20,
    popularity: 84,
    createdOrder: 7,
    images: ['./assets/images/prod-flores.webp', './assets/images/stage-pack.webp', './assets/images/nusantara-farm.webp'],
    shortDesc: 'Tumbuh di tanah vulkanik Gunung Inerie. Lembut, nutty, dan rendah keasaman — cocok dinikmati setiap pagi.',
    sensory: { body: 4, choco: 4, acid: 2, sweet: 4, caffeine: 4 },
    pairings: ['almond-brownies', 'moka-pot-matte'],
    quizProfile: { brew: ['french-press', 'tubruk', 'espresso'], taste: ['cokelat', 'kacang'], milk: ['ya', 'bebas'], strength: ['sedang', 'kuat'] }
  },
  {
    id: 'gayo-wine-reserve',
    slug: 'gayo-wine-reserve',
    name: 'Gayo Wine Micro-Lot',
    category: 'kopi-kemasan',
    categoryLabel: 'Kopi Kemasan',
    badge: 'Habis',
    price: 125000,
    sizes: [
      { id: '100g', label: '100g', price: 65000 },
      { id: '250g', label: '250g', price: 125000 }
    ],
    origin: 'Gayo',
    originFull: 'Pantan Musara, Aceh Gayo (1.600 mdpl)',
    process: 'Wine Fermented Natural',
    roastLevel: 'Light',
    roastScore: 2,
    roastDate: '18 Des 2026',
    flavors: ['buah', 'manis'],
    flavorNotes: [
      { name: 'Anggur Merah', icon: 'citrus' },
      { name: 'Beri Manis', icon: 'honey' }
    ],
    brewMethods: ['V60', 'Cold Brew'],
    allergens: [],
    stock: 0,
    popularity: 82,
    createdOrder: 11,
    images: ['./assets/images/prod-gayo.webp', './assets/images/stage-roast.webp'],
    shortDesc: 'Edisi panen terbatas dengan fermentasi alami. Stok batch ini telah habis — nantikan panen berikutnya.',
    pairings: ['v60-dripper-kit']
  },

  // ==================== CAMILAN ====================
  {
    id: 'butter-croissant',
    slug: 'butter-croissant',
    name: 'Artisan Butter Croissant',
    category: 'camilan',
    categoryLabel: 'Camilan',
    badge: 'Terlaris',
    price: 22000,
    origin: 'Bakery Kedai',
    originFull: 'Dipanggang hangat setiap pagi di kedai CoffeRi',
    process: 'Laminated Butter Pastry',
    roastLevel: 'Golden Bake',
    roastScore: 2,
    roastDate: 'Fresh Baked Harian',
    flavors: ['manis'],
    flavorNotes: [
      { name: 'Mentega Harum', icon: 'caramel' },
      { name: 'Renyah Berlapis', icon: 'spice' }
    ],
    brewMethods: ['Nikmat dicelup Cappuccino / Latte'],
    allergens: ['Gluten', 'Susu'],
    stock: 14,
    popularity: 89,
    createdOrder: 6,
    images: ['./assets/images/prod-croissant.webp', './assets/images/prod-v60-croissant.webp'],
    shortDesc: 'Pastry renyah berlapis dengan aroma mentega murni yang pas dipadukan dengan Cappuccino, Kopi Gula Aren, atau Matcha Latte.',
    pairings: ['kopi-gula-aren', 'matcha-latte']
  },
  {
    id: 'almond-brownies',
    slug: 'almond-brownies',
    name: 'Fudgy Espresso Almond Brownies',
    category: 'camilan',
    categoryLabel: 'Camilan',
    badge: 'Baru',
    price: 25000,
    origin: 'Bakery Kedai',
    originFull: 'Cokelat 70% + infusi Espresso Empat Lawang',
    process: 'Slow Baked Fudge',
    roastLevel: 'Rich Cocoa',
    roastScore: 4,
    roastDate: 'Fresh Baked Harian',
    flavors: ['cokelat', 'kacang'],
    flavorNotes: [
      { name: 'Dark Choco 70%', icon: 'cocoa' },
      { name: 'Almond Panggang', icon: 'nut' }
    ],
    brewMethods: ['Cocok bersama Americano / Tubruk'],
    allergens: ['Kacang', 'Gluten', 'Susu'],
    stock: 12,
    popularity: 85,
    createdOrder: 13,
    images: ['./assets/images/stage-grind.webp', './assets/images/prod-black-mug.webp'],
    shortDesc: 'Brownies padat lembut bertabur kacang almond panggang dengan infusi espresso Empat Lawang yang memperkaya rasa cokelat.',
    pairings: ['americano-nusantara', 'robusta-empat-lawang']
  },

  // ==================== ALAT SEDUH ====================
  {
    id: 'v60-dripper-kit',
    slug: 'v60-dripper-kit',
    name: 'V60 Glass Dripper & Filter (40 lbr)',
    category: 'alat-seduh',
    categoryLabel: 'Alat Seduh',
    badge: null,
    price: 145000,
    origin: 'Peralatan Seduh',
    originFull: 'Kaca borosilikat tahan panas · Ukuran 01/02',
    process: 'Manual Pour-Over',
    roastLevel: 'Alat Seduh',
    roastScore: 3,
    roastDate: 'Garansi Pecah Kirim',
    flavors: ['buah', 'manis'],
    flavorNotes: [
      { name: 'Hasil Seduh Jernih', icon: 'leaf' },
      { name: 'Bonus 40 Filter', icon: 'honey' }
    ],
    brewMethods: ['V60 Pour-Over', 'Japanese Iced Coffee'],
    allergens: [],
    stock: 10,
    popularity: 80,
    createdOrder: 5,
    images: ['./assets/images/prod-v60-gear.webp', './assets/images/prod-v60-croissant.webp'],
    shortDesc: 'Paket lengkap untuk mulai menyeduh manual brew di rumah: dripper kaca spiral plus 40 lembar kertas filter.',
    pairings: ['bali-kintamani', 'kepahiang-gold']
  },
  {
    id: 'moka-pot-matte',
    slug: 'moka-pot-matte',
    name: 'Moka Pot Espresso Matte Black (3-Cup)',
    category: 'alat-seduh',
    categoryLabel: 'Alat Seduh',
    badge: 'Baru',
    price: 195000,
    origin: 'Peralatan Seduh',
    originFull: 'Aluminium food-grade lapisan matte',
    process: 'Stovetop Espresso Maker',
    roastLevel: 'Alat Seduh',
    roastScore: 5,
    roastDate: 'Siap Pakai Kompor Gas',
    flavors: ['cokelat', 'kacang'],
    flavorNotes: [
      { name: 'Ekstraksi Pekat', icon: 'cocoa' },
      { name: 'Pas untuk Robusta', icon: 'milk' }
    ],
    brewMethods: ['Stovetop Espresso', 'Base Kopi Susu Rumahan'],
    allergens: [],
    stock: 7,
    popularity: 83,
    createdOrder: 12,
    images: ['./assets/images/prod-moka-gear.webp', './assets/images/stage-pack.webp'],
    shortDesc: 'Buat espresso pekat ala kafe cukup di kompor rumah. Ideal dipadukan dengan Robusta Empat Lawang giling halus.',
    pairings: ['robusta-empat-lawang', 'gayo-highland']
  },

  // ==================== PAKET HADIAH & HEMAT ====================
  {
    id: 'paket-coba-3-kopi',
    slug: 'paket-coba-3-kopi',
    name: 'Paket Coba 3 Kopi Nusantara (3×100g)',
    category: 'paket-hadiah',
    categoryLabel: 'Paket Hadiah',
    badge: 'Terlaris',
    price: 112000,
    originalPrice: 127000,
    origin: 'Empat Lawang',
    originFull: 'Robusta Empat Lawang + Gayo Highland + Bali Kintamani',
    process: 'Tasting Flight (3 × 100g)',
    roastLevel: 'Light – Dark',
    roastScore: 3,
    roastDate: 'Fresh Roast Mingguan',
    flavors: ['cokelat', 'kacang', 'buah', 'manis'],
    flavorNotes: [
      { name: '3 Karakter Berbeda', icon: 'citrus' },
      { name: 'Hemat Rp 15.000', icon: 'caramel' }
    ],
    brewMethods: ['Bebas pilih gilingan'],
    allergens: [],
    stock: 16,
    popularity: 95,
    createdOrder: 15,
    images: ['./assets/images/prod-sampler-3.webp', './assets/images/prod-empat-lawang.webp', './assets/images/prod-gayo.webp'],
    shortDesc: 'Cicipi Robusta Empat Lawang kebun sendiri bersama Gayo & Bali Kintamani ukuran 100g dalam satu paket hemat.',
    pairings: ['v60-dripper-kit'],
    quizProfile: { brew: ['v60', 'french-press', 'tubruk', 'cold-brew'], taste: ['cokelat', 'kacang', 'buah', 'manis'], milk: ['bebas'], strength: ['ringan', 'sedang', 'kuat'] }
  },
  {
    id: 'bundel-seduh-rumahan',
    slug: 'bundel-seduh-rumahan',
    name: 'Bundel Kopi 250g + Alat Seduh Rumahan',
    category: 'paket-hadiah',
    categoryLabel: 'Paket Hadiah',
    badge: 'Baru',
    price: 235000,
    originalPrice: 270000,
    origin: 'Empat Lawang',
    originFull: '1× Robusta Empat Lawang 250g + Moka Pot / V60 + Filter',
    process: 'Starter Brew Gift Bundle',
    roastLevel: 'Medium-Dark',
    roastScore: 4,
    roastDate: 'Fresh Roast Mingguan',
    flavors: ['cokelat', 'manis'],
    flavorNotes: [
      { name: 'Hemat Rp 35.000', icon: 'caramel' },
      { name: 'Siap Jadi Kado', icon: 'honey' }
    ],
    brewMethods: ['Langsung seduh di rumah atau kantor'],
    allergens: [],
    stock: 8,
    popularity: 88,
    createdOrder: 17,
    images: ['./assets/images/prod-bundle-brew.webp', './assets/images/prod-empat-lawang.webp', './assets/images/prod-moka-gear.webp'],
    shortDesc: 'Paket kado sekaligus starter kit seduh rumahan: kopi kebun sendiri 250g + alat seduh lengkap dengan kartu ucapan CoffeRi.',
    pairings: ['almond-brownies']
  }
];

export const COFFERI_RECIPES = [
  {
    id: 'espresso',
    name: 'Espresso',
    tagline: 'Inti sari Robusta Empat Lawang bertekanan tinggi',
    ratio: '30 ml Espresso + Crema Tebal',
    strength: 'Kuat & Bold · Rp 15.000',
    linkedProductId: 'espresso-cofferi',
    description: 'Satu tegukan konsentrat kopi dengan lapisan crema keemasan tebal di atasnya — fondasi seluruh racikan kopi CoffeRi.',
    layers: [
      { label: 'Espresso Empat Lawang (30 ml)', color: '#3E2B26', pct: 34 },
      { label: 'Crema Keemasan', color: '#B87B3A', pct: 12 }
    ]
  },
  {
    id: 'americano',
    name: 'Americano',
    tagline: 'Kopi hitam bersih, rendah asam, dan super smooth',
    ratio: '1 bagian Espresso : 3 bagian Air',
    strength: 'Bold & Nyaman di Lambung · Rp 18.000',
    linkedProductId: 'americano-nusantara',
    description: 'Espresso kebun sendiri dipadukan air panas atau dingin. Aroma cokelat alami terasa jernih tanpa rasa asam berlebihan.',
    layers: [
      { label: 'Espresso CoffeRi (60 ml)', color: '#3E2B26', pct: 28 },
      { label: 'Air Mineral Panas / Dingin (180 ml)', color: '#7D675F', pct: 58 }
    ]
  },
  {
    id: 'cappuccino',
    name: 'Cappuccino',
    tagline: 'Seimbang antara pekat kopi & busa susu tebal',
    ratio: '1/3 Espresso · 1/3 Susu · 1/3 Busa Tebal',
    strength: 'Seimbang & Bold · Rp 23.000',
    linkedProductId: 'cappuccino-cofferi',
    description: 'Perbandingan sepertiga yang klasik: rasa Robusta tetap terasa mantap, dipeluk busa susu tebal nan lembut.',
    layers: [
      { label: 'Espresso (60 ml)', color: '#3E2B26', pct: 28 },
      { label: 'Susu Steamed (60 ml)', color: '#E3DBCC', pct: 28 },
      { label: 'Busa Susu Tebal (Microfoam)', color: '#F9F6F0', pct: 30 }
    ]
  },
  {
    id: 'latte',
    name: 'Coffee Latte',
    tagline: 'Creamy, lembut, dan ramah dinikmati kapan saja',
    ratio: '1/4 Espresso · 3/4 Susu Steamed · Tipis Foam',
    strength: 'Lembut & Creamy · Rp 24.000',
    linkedProductId: 'artisan-caffe-latte',
    description: 'Porsi susu lebih banyak dengan lapisan busa tipis di permukaan. Sangat pas dipadukan gula aren atau Oat Milk.',
    layers: [
      { label: 'Espresso (50 ml)', color: '#3E2B26', pct: 22 },
      { label: 'Susu Steamed Lembut (170 ml)', color: '#EAE2D3', pct: 54 },
      { label: 'Lapisan Busa Halus', color: '#FAF8F3', pct: 12 }
    ]
  },
  {
    id: 'latte-macchiato',
    name: 'Latte Macchiato',
    tagline: 'Susu hangat “ditandai” espresso di tengahnya',
    ratio: 'Susu Steamed + Espresso Mengapung + Foam',
    strength: 'Halus & Berlapis · Rp 24.000',
    linkedProductId: 'kopi-gula-aren',
    description: 'Kebalikan dari Latte: susu dituang lebih dulu lalu espresso dituang perlahan dari atas menciptakan gradasi tiga lapis cantik.',
    layers: [
      { label: 'Susu Steamed Hangat', color: '#EAE2D3', pct: 44 },
      { label: 'Lapisan Espresso', color: '#514240', pct: 24 },
      { label: 'Busa Susu & Noda Crema', color: '#FAF8F3', pct: 20 }
    ]
  },
  {
    id: 'mocha',
    name: 'Caffè Mocha',
    tagline: 'Pelukan manis cokelat hitam & espresso',
    ratio: 'Cokelat + Espresso + Susu + Busa Susu',
    strength: 'Manis & Kaya Rasa · Rp 26.000',
    linkedProductId: 'kopi-gula-aren',
    description: 'Pilihan favorit pecinta cokelat: saus dark cocoa menyatu dengan espresso Empat Lawang dan susu hangat.',
    layers: [
      { label: 'Saus Dark Chocolate', color: '#2F211E', pct: 18 },
      { label: 'Espresso (50 ml)', color: '#514240', pct: 22 },
      { label: 'Susu Steamed', color: '#E3DBCC', pct: 34 },
      { label: 'Busa Susu / Whipped Cream', color: '#FAF8F3', pct: 14 }
    ]
  }
];

export const COFFERI_BREW_GUIDES = [
  {
    id: 'tubruk',
    name: 'Kopi Tubruk',
    character: 'Klasik, berani, paling pas menonjolkan Robusta Empat Lawang',
    coffeeGrams: 12,
    waterMl: 180,
    ratioText: '1 : 15',
    temp: '93°C',
    grind: 'Halus / Tubruk',
    totalSeconds: 180,
    recommendedBeanId: 'robusta-empat-lawang',
    steps: [
      { at: 0, duration: 30, title: 'Basahi Bubuk Kopi (0:00 – 0:30)', detail: 'Tuang 50 ml air panas dulu agar aroma cokelat alami Empat Lawang langsung keluar.' },
      { at: 30, duration: 60, title: 'Tuang Penuh & Aduk (0:30 – 1:30)', detail: 'Tuang sisa air sampai 180 ml, aduk 3 kali perlahan.' },
      { at: 90, duration: 90, title: 'Diamkan Ampas Turun (1:30 – 3:00)', detail: 'Tunggu ampas mengendap rapi di dasar gelas. Siap diseruput hangat!' }
    ]
  },
  {
    id: 'v60',
    name: 'V60 Pour-Over',
    character: 'Jernih, aromatik, menonjolkan manis madu & buah',
    coffeeGrams: 15,
    waterMl: 240,
    ratioText: '1 : 16',
    temp: '92°C',
    grind: 'Sedang (seperti gula pasir)',
    totalSeconds: 165,
    recommendedBeanId: 'bali-kintamani',
    steps: [
      { at: 0, duration: 40, title: 'Blooming (0:00 – 0:40)', detail: 'Tuang 45 ml air memutar dari tengah. Biarkan bubuk mengembang dan melepas gas CO₂.' },
      { at: 40, duration: 50, title: 'Tuangan Kedua (0:40 – 1:30)', detail: 'Tuang perlahan melingkar hingga total timbangan mencapai 150 ml.' },
      { at: 90, duration: 75, title: 'Tuangan Akhir & Drawdown (1:30 – 2:45)', detail: 'Tambahkan air hingga 240 ml, putar perlahan dripper sekali, tunggu hingga tetesan terakhir.' }
    ]
  },
  {
    id: 'french-press',
    name: 'French Press',
    character: 'Body tebal, kaya minyak alami, hangat & penuh',
    coffeeGrams: 18,
    waterMl: 270,
    ratioText: '1 : 15',
    temp: '93°C',
    grind: 'Kasar (seperti garam laut)',
    totalSeconds: 240,
    recommendedBeanId: 'toraja-sapan',
    steps: [
      { at: 0, duration: 30, title: 'Tuang & Aduk Lembut (0:00 – 0:30)', detail: 'Masukkan 18g bubuk kasar, tuang 270 ml air panas hingga seluruh bubuk terendam.' },
      { at: 30, duration: 180, title: 'Seduh Diam (0:30 – 3:30)', detail: 'Tutup plunger di permukaan tanpa ditekan. Biarkan ekstraksi berjalan selama 3 menit.' },
      { at: 210, duration: 30, title: 'Tekan Perlahan & Sajikan (3:30 – 4:00)', detail: 'Pecahkan lapisan crust dengan sendok, tekan plunger perlahan, lalu segera tuang.' }
    ]
  },
  {
    id: 'cold-brew',
    name: 'Cold Brew',
    character: 'Ekstra halus, manis alami, sangat rendah keasaman',
    coffeeGrams: 50,
    waterMl: 500,
    ratioText: '1 : 10 (Konsentrat)',
    temp: 'Suhu Ruang / Kulkas (4–22°C)',
    grind: 'Kasar',
    totalSeconds: 60,
    noteLongBrew: 'Timer memandu tahap persiapan 60 detik; setelah itu simpan di kulkas 12–16 jam lalu saring.',
    recommendedBeanId: 'kepahiang-gold',
    steps: [
      { at: 0, duration: 25, title: 'Campur Kopi & Air Bersih (0:00 – 0:25)', detail: 'Masukkan 50g kopi giling kasar ke jar kaca, tuang 500 ml air mineral suhu ruang.' },
      { at: 25, duration: 35, title: 'Aduk Rata & Tutup Rapat (0:25 – 1:00)', detail: 'Aduk hingga tidak ada bubuk kering, tutup rapat, lalu simpan di kulkas 12–16 jam sebelum disaring.' }
    ]
  }
];

export const COFFERI_ORIGINS = [
  {
    id: 'empat-lawang',
    name: 'Empat Lawang (Kebun Sendiri)',
    region: 'Empat Lawang, Sumatra Selatan',
    x: 214,
    y: 238,
    elevation: '800 – 1.100 mdpl',
    process: 'Petik Merah · Kebun Sendiri CoffeRi',
    notes: 'Cokelat Murni Bold, Kacang Panggang, Rendah Asam',
    story: 'Inilah akar dan kebanggaan CoffeRi: biji Robusta yang ditanam, dirawat, dan dipanen langsung dari kebun keluarga di tanah kelahiran Empat Lawang, Sumatra Selatan. Berkarakter mantap, harum cokelat alami, dan ramah bagi lambung.',
    image: './assets/images/kebun-empat-lawang.webp',
    productId: 'robusta-empat-lawang'
  },
  {
    id: 'kepahiang',
    name: 'Kepahiang Bengkulu',
    region: 'Bukit Barisan, Bengkulu',
    x: 186,
    y: 226,
    elevation: '1.000 – 1.250 mdpl',
    process: 'Red Honey Process',
    notes: 'Gula Merah, Kakao Manis, Buah Tropis',
    story: 'Tetangga dekat dari lereng Bukit Barisan Bengkulu. Panen petik merah diolah secara honey process oleh petani lokal menghasilkan manis gula aren alami.',
    image: './assets/images/nusantara-farm.webp',
    productId: 'kepahiang-gold'
  },
  {
    id: 'gayo',
    name: 'Aceh Gayo',
    region: 'Takengon, Aceh Tengah',
    x: 112,
    y: 112,
    elevation: '1.400 – 1.650 mdpl',
    process: 'Semi-Washed (Giling Basah)',
    notes: 'Dark Chocolate, Karamel, Rempah Lembut',
    story: 'Ditanam di bawah naungan pohon lamtoro di sekitar Danau Laut Tawar. Body kental dengan manis cokelat yang dicintai pencinta kopi dunia.',
    image: './assets/images/nusantara-farm.webp',
    productId: 'gayo-highland'
  },
  {
    id: 'kintamani',
    name: 'Bali Kintamani',
    region: 'Lereng Gunung Batur, Bali',
    x: 454,
    y: 332,
    elevation: '1.300 – 1.500 mdpl',
    process: 'Natural Process',
    notes: 'Jeruk Sitrus, Madu, Floral Segar',
    story: 'Tumbuh berdampingan dengan perkebunan jeruk dan sistem subak tradisional Bali. Menghadirkan kesegaran sitrus yang cerah dan aroma bunga.',
    image: './assets/images/nusantara-farm.webp',
    productId: 'bali-kintamani'
  },
  {
    id: 'toraja',
    name: 'Toraja Sapan',
    region: 'Toraja Utara, Sulawesi Selatan',
    x: 562,
    y: 234,
    elevation: '1.500 – 1.750 mdpl',
    process: 'Full Washed',
    notes: 'Kacang Panggang, Kakao, Herbal Bersih',
    story: 'Dari desa pegunungan berkabut Sapan yang tinggi. Proses cuci penuh menjaga kejernihan rasa dan keseimbangan manis-nutty.',
    image: './assets/images/nusantara-farm.webp',
    productId: 'toraja-sapan'
  },
  {
    id: 'flores',
    name: 'Flores Bajawa',
    region: 'Ngada, Nusa Tenggara Timur',
    x: 590,
    y: 342,
    elevation: '1.400 – 1.650 mdpl',
    process: 'Full Washed',
    notes: 'Cokelat Susu, Almond Manis, Rendah Asam',
    story: 'Abu vulkanik Gunung Inerie membentuk karakter kopi yang kaya cokelat, nutty, dan lembut di lambung.',
    image: './assets/images/nusantara-farm.webp',
    productId: 'flores-bajawa'
  }
];

export const COFFERI_QUIZ = [
  {
    id: 'brew',
    question: 'Bagaimana biasanya kamu menikmati minuman di CoffeRi?',
    options: [
      { value: 'siap-minum', title: 'Langsung Minum (Kopi / Matcha)', desc: 'Praktis, tinggal seruput di kedai atau pesan antar' },
      { value: 'tubruk', title: 'Tubruk / Moka Pot Rumahan', desc: 'Simpel, kental, cocok banget buat Robusta Empat Lawang' },
      { value: 'v60', title: 'Manual Brew (V60 / Filter)', desc: 'Suka ritual menyeduh dan aroma jernih' },
      { value: 'cold-brew', title: 'Cold Brew / Seduhan Dingin', desc: 'Halus, segar, ramah di lambung' }
    ]
  },
  {
    id: 'taste',
    question: 'Profil rasa apa yang paling bikin kamu tersenyum?',
    options: [
      { value: 'cokelat', title: 'Cokelat Pekat & Bold', desc: 'Kaya, hangat, ciri khas Robusta Empat Lawang & Gayo' },
      { value: 'kacang', title: 'Kacang Panggang & Seimbang', desc: 'Gurih lembut, rendah asam, nyaman di perut' },
      { value: 'manis', title: 'Manis Gula Aren / Latte / Matcha', desc: 'Comforting, super smooth, mudah dinikmati semua kalangan' },
      { value: 'buah', title: 'Segar Buah & Teh Hijau', desc: 'Ringan seperti sitrus Bali atau Pure Matcha' }
    ]
  },
  {
    id: 'milk',
    question: 'Suka pakai susu atau murni tanpa susu?',
    options: [
      { value: 'ya', title: 'Pakai Susu / Creamy', desc: 'Kopi Gula Aren, Cappuccino, Coffee Latte, atau Matcha Latte' },
      { value: 'tidak', title: 'Murni Tanpa Susu', desc: 'Espresso, Americano, Pure Matcha, atau kopi hitam' },
      { value: 'bebas', title: 'Dua-duanya Suka!', desc: 'Tergantung suasana hati dan jam ngopi' }
    ]
  },
  {
    id: 'strength',
    question: 'Seberapa kuat efek kafein & body yang kamu cari?',
    options: [
      { value: 'ringan', title: 'Ringan & Santai', desc: 'Teman ngobrol sore tanpa bikin berdebar' },
      { value: 'sedang', title: 'Seimbang (Harian)', desc: 'Pas untuk fokus kerja atau kuliah' },
      { value: 'kuat', title: 'Kuat & Nendang', desc: 'Butuh tenaga ekstra untuk lembur atau begadang' }
    ]
  }
];

/**
 * KOLASE 2 BARIS — MENAMPILKAN 5 POSTER RESMI COFFERI + KEBUN + KEMASAN!
 */
export const COFFERI_COLLAGE = {
  row1: [
    './assets/images/menu-gula-aren.webp',
    './assets/images/prod-empat-lawang.webp',
    './assets/images/menu-cappuccino.webp',
    './assets/images/kebun-empat-lawang.webp',
    './assets/images/menu-matcha-latte.webp',
    './assets/images/hero-burlap-cup.webp',
    './assets/images/menu-coffee-latte.webp',
    './assets/images/menu-americano.webp'
  ],
  row2: [
    './assets/images/story-roastery.webp',
    './assets/images/prod-sampler-3.webp',
    './assets/images/stage-roast.webp',
    './assets/images/stage-grind.webp',
    './assets/images/prod-gayo.webp',
    './assets/images/nusantara-farm.webp',
    './assets/images/night-banner.webp',
    './assets/images/prod-bundle-brew.webp'
  ]
};

export const COFFERI_ARTICLES = [
  {
    id: 'kenapa-empat-lawang',
    tag: 'Kebun Sendiri',
    readTime: '3 menit baca',
    title: 'Kenapa Robusta Empat Lawang Punya Aroma Cokelat Alami & Rendah Asam?',
    image: './assets/images/kebun-empat-lawang.webp',
    excerpt: 'Dipanen petik merah langsung dari kebun keluarga di Sumatra Selatan — rahasia body bold yang tetap bersahabat bagi lambung.',
    body: [
      'Banyak orang mengira semua kopi bikin lambung perih. Padahal, karakter keasaman kopi sangat dipengaruhi oleh jenis biji, ketinggian, dan cara pengolahannya.',
      'Robusta Empat Lawang dari kebun sendiri CoffeRi di Sumatra Selatan memiliki karakter keasaman rendah alami dengan dominasi aroma cokelat hitam dan body yang mantap.',
      'Dengan pemilihan buah petik merah dan sangrai terkontrol dalam batch kecil, kamu mendapatkan kopi yang nikmat diseduh hitam (tubruk/Americano) maupun dipadukan susu.'
    ]
  },
  {
    id: 'cara-simpan',
    tag: 'Tips Penyimpanan',
    readTime: '3 menit baca',
    title: 'Cara Menyimpan Biji Kopi agar Aromanya Awet Hingga 6 Minggu',
    image: './assets/images/stage-pack.webp',
    excerpt: 'Empat musuh utama kopi adalah udara, cahaya, panas, dan kelembapan. Jangan simpan di kulkas!',
    body: [
      'Kopi bersifat higroskopis — mudah menyerap bau makanan lain dan uap air saat keluar-masuk kulkas.',
      'Simpan kopi di kemasan katup satu arah (one-way valve) CoffeRi yang tertutup rapat di suhu ruang sejuk (20–25°C), jauh dari kompor dan sinar matahari langsung.',
      'Jika membeli kopi giling, pilih kemasan 100g atau 250g agar habis dalam 2–3 minggu puncak kesegaran.'
    ]
  },
  {
    id: 'pilih-gilingan',
    tag: 'Panduan Pemula',
    readTime: '4 menit baca',
    title: 'Jangan Salah Giling! Panduan Ukuran Bubuk Kopi Sesuai Alat di Rumah',
    image: './assets/images/stage-grind.webp',
    excerpt: 'Kopi terasa terlalu pahit atau malah encer? 70% penyebabnya ada di ukuran gilingan.',
    body: [
      'Gilingan kasar (seperti garam laut) cocok untuk French Press dan Cold Brew.',
      'Gilingan sedang (seperti gula pasir) adalah titik manis untuk V60, Kalita, dan drip coffee maker.',
      'Gilingan halus dipakai untuk Espresso dan Moka Pot, sedangkan gilingan ekstra halus paling nikmat untuk Kopi Tubruk agar ampas cepat mengendap.'
    ]
  }
];

export const COFFERI_IG_GALLERY = [
  { image: './assets/images/menu-gula-aren.webp', caption: 'Kopi Gula Aren CoffeRi — super smooth, manis aren pas, espresso Empat Lawang tetap terasa.' },
  { image: './assets/images/menu-cappuccino.webp', caption: 'Cappuccino CoffeRi dengan microfoam tebal dan karakter cokelat alami.' },
  { image: './assets/images/menu-matcha-latte.webp', caption: 'Matcha Latte CoffeRi — hijau earthy segar berpadu susu creamy.' },
  { image: './assets/images/menu-coffee-latte.webp', caption: 'Coffee Latte CoffeRi — teman akrab untuk fellowship, energy, and relaxing ideas.' },
  { image: './assets/images/menu-americano.webp', caption: 'Americano CoffeRi — kopi hitam super smooth rendah asam.' },
  { image: './assets/images/kebun-empat-lawang.webp', caption: 'Panen petik merah langsung dari kebun sendiri di Empat Lawang, Sumatra Selatan.' }
];

export const COFFERI_FAQ = [
  {
    q: 'Apa arti nama CoffeRi dan apa keunggulannya?',
    a: 'CoffeRi adalah singkatan dari "Coffee for Fellowship, Energy, and Relaxing Ideas". Didirikan oleh Mario Andiko Dwi Saputra (Bengkulu), biji kopi utama kami adalah Robusta Empat Lawang autentik hasil kebun sendiri di Sumatra Selatan yang bold, wangi cokelat alami, dan rendah asam.'
  },
  {
    q: 'Bagaimana sistem pengiriman untuk minuman dan kopi kemasan?',
    a: 'Minuman siap minum & camilan diantar lewat kurir lokal per zona (0–10 km dari kedai). Kopi kemasan, alat seduh, dan paket hadiah dikirim ke seluruh Indonesia melalui JNE, J&T, dan SiCepat. Gratis ongkir otomatis untuk belanja minimal Rp 150.000!'
  },
  {
    q: 'Bagaimana cara menyimpan kopi CoffeRi agar tetap harum?',
    a: 'Simpan di suhu ruang yang sejuk, kering, dan terhindar dari matahari langsung (jangan di kulkas). Tutup rapat ziplock kemasan CoffeRi setelah dipakai.'
  },
  {
    q: 'Berapa lama masa segar (freshness) biji kopi setelah disangrai?',
    a: 'Setiap kemasan mencantumkan tanggal sangrai. Puncak nikmat ada di hari ke-4 hingga hari ke-45 untuk biji utuh, dan 2–3 minggu untuk kopi giling.'
  },
  {
    q: 'Bagaimana aturan tukar atau retur jika pesanan rusak / salah racikan?',
    a: 'Hubungi WhatsApp CoffeRi (+62 822-8215-4003) maksimal 2 jam (minuman) atau 2×24 jam (ekspedisi) disertai foto/video. Pesanan salah/rusak akan kami ganti baru tanpa biaya tambahan.'
  }
];

/**
 * TELEMETRI ROAST EXPLORER LAB (ALA ONYX COFFEE LAB)
 */
export const COFFERI_ROAST_PROFILES = [
  {
    id: 'light',
    val: 18,
    temp: 196,
    name: 'Light Roast · First Crack',
    color: '#A77946',
    body: 42,
    acidity: 88,
    sweetness: 74,
    aroma: 'Jeruk Sitrus, Madu Bunga, Teh Buah Cerah',
    desc: 'Diangkat tepat setelah First Crack untuk mempertahankan karakter floral & buah asli kebun dataran tinggi.',
    beanId: 'bali-kintamani',
    beanName: 'Bali Kintamani Natural'
  },
  {
    id: 'medium',
    val: 46,
    temp: 203,
    name: 'Medium Roast · Karamel Seimbang',
    color: '#7B4E31',
    body: 68,
    acidity: 54,
    sweetness: 88,
    aroma: 'Gula Merah, Kacang Panggang, Kakao Lembut',
    desc: 'Keseimbangan manis gula alami dan aroma kakao bersih — ideal untuk V60, French Press, dan Cold Brew.',
    beanId: 'kepahiang-gold',
    beanName: 'Kepahiang Highland Honey'
  },
  {
    id: 'empat-lawang',
    val: 72,
    temp: 208,
    name: 'Medium-Dark · Empat Lawang Sweet Spot',
    color: '#513123',
    body: 92,
    acidity: 22,
    sweetness: 80,
    aroma: 'Cokelat Hitam Murni, Kacang Panggang, Rendah Asam',
    desc: 'Titik sangrai signature CoffeRi untuk Robusta Empat Lawang kebun sendiri: body tebal, cokelat pekat, aman bagi lambung.',
    beanId: 'robusta-empat-lawang',
    beanName: 'Robusta Empat Lawang (Kebun Sendiri)'
  },
  {
    id: 'bold',
    val: 96,
    temp: 215,
    name: 'Dark Bold · Intense Espresso',
    color: '#2B1812',
    body: 98,
    acidity: 12,
    sweetness: 62,
    aroma: 'Dark Cocoa Intens, Karamel Panggang, Crema Tebal',
    desc: 'Ekstraksi maksimal bagi pecinta kopi pekat dan base kopi susu gula aren yang aromanya tetap menembus susu.',
    beanId: 'gayo-highland',
    beanName: 'Aceh Gayo Highland'
  }
];
