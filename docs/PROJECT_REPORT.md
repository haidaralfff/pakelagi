# Laporan Proyek: UMKM PRELOVED

## 1. Ringkasan Proyek

**Nama Aplikasi:** PakeLagi
**Tipe Aplikasi:** Mobile Katalog Barang Bekas (Preloved)
**Platform:** Expo (React Native + TypeScript)
**Tujuan:** Memfasilitasi UMKM dalam menjual barang bekas secara digital dengan fitur kamera real-time dan filter harga.

## 2. Fitur Utama

### 2.1 Role Pengguna

**Penjual (Seller):**
- Login/Register dengan role penjual
- Memotret kondisi fisik barang secara real-time dari kamera HP
- Mengisi detail barang (nama, kategori, kondisi, ukuran, harga, stok)
- Menyimpan data barang ke Supabase Postgres
- Melihat daftar pesanan masuk dan memperbarui status pesanan

**Pembeli (Buyer):**
- Login/Register dengan role pembeli (atau melihat katalog)
- Melihat daftar katalog barang preloved
- Menggunakan filter kriteria & rentang harga
- Membuka halaman detail barang dan menambahkan ke keranjang
- Checkout & pembayaran (Transfer/QRIS/COD)

### 2.2 Fitur Teknis

1. **Auth & Role Management:** Login & Register dengan pembeda role menggunakan Supabase Auth
2. **Kamera Real-Time:** Pengambilan foto langsung dari kamera HP dengan preview sebelum upload
3. **Katalog Barang & Filter:** Daftar barang dengan filter min-max harga dan tombol reset
4. **CRUD Barang:** Tambah, lihat detail, edit, dan hapus barang dengan validasi ketat
5. **Supabase Storage:** Bucket `product-images` untuk menyimpan foto barang
6. **Row Level Security (RLS):** Policy akses berdasarkan role pengguna

## 3. Teknologi Stack

- **Frontend Mobile:** Expo (React Native + TypeScript), Expo Router (file-based routing)
- **Camera:** expo-camera, expo-image
- **Backend & Database:** Supabase (Postgres Auth, Storage)
- **Font:** @expo-google-fonts/fraunces, @expo-google-fonts/plus-jakarta-sans
- **State Management:** React Context, useState, useEffect
- **Navigation:** Expo Router

## 4. Arsitektur Aplikasi

```
src/
├── app/            # File-based routing dengan Expo Router
│   ├── (auth)/     # Halaman auth (login/register)
│   ├── (penjual)/  # Halaman penjual (kamera, katalog, produk)
│   ├── (pembeli)/  # Halaman pembeli (katalog, keranjang, checkout)
│   └── _layout.tsx # Layout utama aplikasi
├── components/     # Komponen UI reusable
├── context/        # Auth Context dan state management
├── lib/            # Library dan utilitas
│   ├── camera/     # Camera utilities (baru)
│   ├── capturedPhotoStore.ts  # Store URI foto dari kamera
│   ├── storage.ts  # Fungsi unggah ke Supabase Storage
│   └── supabase.ts # Konfigurasi Supabase client
├── theme/          # Theme tokens dan desain
└── types/          # TypeScript types
```

## 5. Roadmap Eksekusi

1. **Phase 1:** Setup project Expo, instal dependensi, konfigurasi Supabase
2. **Phase 2:** Database & Storage Supabase, tabel products, cart, orders
3. **Phase 3:** Auth, akun & slicing UI dasar (2 role)
4. **Phase 4:** Sisi penjual - kamera real-time, CRUD & pesanan masuk
5. **Phase 5:** Sisi pembeli - katalog, filter, keranjang & checkout

## 6. Status Proyek

- **Versi:** 1.0.0
- **Status:** Development Aktif
- **Last Updated:** 14 Desember 2026
- **Git Commit:** 85331bb feat: initial PakeLagi app (Phase 1-5)

## 7. Kontributor

- Dibangun dengan Expo React Native + TypeScript
- Desain UI menggunakan Maison Neue → Fraunces + Plus Jakarta Sans
- Basis data Supabase Postgres dengan RLS policy 2 role