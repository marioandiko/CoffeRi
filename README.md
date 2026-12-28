# CoffeRi — Robusta Empat Lawang Autentik

Website resmi **CoffeRi** — brand kopi lokal oleh **Mario Andiko Dwi Saputra (Bengkulu)** yang menghadirkan biji **Robusta Empat Lawang (Sumatra Selatan)** hasil kebun sendiri, koleksi single-origin Nusantara, minuman kopi & matcha, serta pemesanan cepat via WhatsApp tanpa wajib daftar akun.

## Tampilan & Sistem Warna
Mengadopsi sistem desain **Portofolio v7** dengan palet cat **Jotun**:
- **1875 Sense** (`#E3DBCC` / `#F1ECE2` / `#CFC5B4`)
- **2149 Coffee** (`#514240`)
- **8494 Organic Green** (`#646556`)
- Dilengkapi **Mode Gelap** (`data-theme="dark"`), bingkai editorial `.wrap`, kolase foto 2 baris, dan dock alat melayang.

## Fitur Aktif (Tahap 1 — Tanpa Server)
- Preloader cangkir 0–100% (≤ 2 detik, bisa dilewati) & Hero Polaroid 3 adegan
- Scrollytelling **Dari Biji ke Cangkir** (GSAP ScrollTrigger)
- Menu 19 produk (Kopi Kemasan, Minuman & Matcha, Camilan, Alat Seduh, Paket Hadiah), pencarian, multi-filter, urutkan, Favorit, & Bandingkan 2–3 Kopi
- Customizer minuman & gilingan kopi dengan hitung harga otomatis
- Kuis **Kopi Apa yang Kamu Banget?**, **Kenali Racikanmu**, **Panduan Seduh & Timer Interaktif**, **Peta Nusantara Interaktif**, & **Paspor QR Kemasan** (`?bean=robusta-empat-lawang`)
- Keranjang persisten (`localStorage`), **Pesan Lagi**, checkout WhatsApp (Ambil Sendiri / Diantar / Makan di Tempat `?meja=05`), jadwal otomatis hari buka berikutnya (WIB), ongkir zona (deteksi >10 km) & ekspedisi (JNE, J&T, SiCepat), voucher, QRIS, Transfer Bank, E-Wallet, COD
- Formulir Kantor/Acara, Reseller/Grosir, Reservasi/Sewa Tempat, Komplain, FAQ, Kebijakan Privasi (UU PDP No. 27/2022), & PWA

## Cara Mengubah Data Usaha & Produk
Cukup edit satu file terpusat: [`data/cofferi-data.js`](data/cofferi-data.js) (nomor WhatsApp, alamat, jam buka, QRIS, rekening, voucher, zona ongkir, dan daftar produk).
