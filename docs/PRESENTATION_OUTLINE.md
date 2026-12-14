# Presentasi Proyek: UMKM PRELOVED (PakeLagi)

## Slide 1: Cover Slide
- **Judul:** Aplikasi PakeLagi - UMKM Katalog Barang Bekas
- **Subjudul:** Platform jual-beli fashion & aksesoris preloved
- **Nama Proyek:** UMKM PRELOVED
- **Tanggal:** Desember 2026

## Slide 2: Problem Statement
- **Masalah:** UMKM kesulitan menjual barang bekas karena:
  - Tidak ada platform mobile yang khusus
  - Kesulitan fotografi produk
  - Kurangnya fitur filter dan katalog
  - Masalah sistem pemesanan

## Slide 3: Solusi
- **Aplikasi Mobile:** PakeLagi
- **2 Role Pengguna:** Penjual & Pembeli
- **Fitur Utama:**
  - Kamera real-time untuk foto produk
  - Filter rentang harga
  - Validasi angka positif
  - Sistem keranjang & checkout

## Slide 4: Arsitektur Aplikasi
- **Frontend:** Expo (React Native + TypeScript)
- **Backend:** Supabase (Auth + Postgres + Storage)
- **Routing:** Expo Router (file-based)
- **State Management:** React Context + Hooks

## Slide 5: Fitur Utama (1/2)
- **Auth & Role Management:**
  - Login/Register 2 role: penjual & pembeli
  - Supabase Auth dengan metadata role
  - Row Level Security (RLS) policy

- **Kamera Real-Time:**
  - Pengambilan foto dari kamera HP
  - Preview sebelum upload
  - Format 4:3 untuk katalog

## Slide 6: Fitur Utama (2/2)
- **Katalog & Filter:**
  - Daftar barang dengan grid 2 kolom
  - Filter kategori: Pakaian, Sepatu, Aksesoris
  - Filter rentang harga (min-max)
  - Tombol reset filter

- **Keranjang & Checkout:**
  - Manajemen keranjang belanja
  - Validasi qty <= stok
  - Metode pembayaran: Transfer/QRIS/COD
  - Otomatis kurangi stok saat checkout

## Slide 7: Teknologi Stack
- **Framework:** Expo (~58.1.2), React Native (0.88.2)
- **Database:** Supabase Postgres
- **Storage:** Supabase Storage bucket `product-images`
- **Font:** @expo-google-fonts/fraunces, @expo-google-fonts/plus-jakarta-sans
- **Icons:** @expo/vector-icons (Ionicons)

## Slide 8: Roadmap Eksekusi
1. **Phase 1:** Setup & Scaffold - Inisialisasi project, instal dependensi, konfigurasi .env
2. **Phase 2:** Database & Storage Supabase - Tabel products, cart, orders, RLS policy
3. **Phase 3:** Auth, Akun & Slicing UI Dasar - Login/register 2 role, bottom tab bar
4. **Phase 4:** Sisi Penjual - Kamera real-time, CRUD barang, pesanan masuk
5. **Phase 5:** Sisi Pembeli - Katalog, filter, keranjang, checkout & pembayaran

## Slide 9: Desain UI
- **Font Kombinasi:** Fraunces Display Serif + Plus Jakarta Sans UI
- **Warna Utama:** Hijau PakeLagi (#1B6B46), Gelap (#111210)
- **Typography Scale:** Brand wordmark 23/29, Harga 26/34, Judul 24/30
- **Spacing:** Skala 4pt, kanvas 412 x 915 dp

## Slide 10: Next Steps
- Testing di perangkat fisik (Android/iOS)
- Deploy ke Expo Go untuk development
- Persiapan launch ke Store (Play Store & App Store)
- Feedback dari UMKM pengguna awal

---
*Proyek ini dibangun sebagai bagian dari pengembangan aplikasi mobile untuk mendukung UMKM sektor fashion & aksesoris preloved.*