# UMKM PRELOVED — Project Planning & AI Context

## 1. Ringkasan Produk
Aplikasi mobile katalog barang bekas layak pakai (**pakaian, sepatu, aksesoris**) untuk UMKM preloved, dengan **satu akun yang dapat berperan sebagai Penjual sekaligus Pembeli** (`can_sell` & `can_buy` di `profiles`), fitur **kamera real-time atau galeri**, **filter rentang harga**, dan **validasi angka positif**. Aturan ini berlaku sejak update terakhir; aturan lama yang memisahkan role secara kaku sudah tidak dipakai.

---

## 2. Konsep & Alur Bisnis (Satu Akun, Dua Kemampuan)

Satu akun dapat menjadi **Penjual (`can_sell`) sekaligus Pembeli (`can_buy`)** dan berpindah mode dari halaman Akun. Role awal saat daftar (`penjual` / `pembeli`) hanya menentukan tampilan awal; izin ditentukan oleh `can_sell` / `can_buy` di tabel `profiles`.

### A. Mode Penjual (Seller)
1. Login / Register, lalu aktifkan mode penjual (`can_sell = true`).
2. Membuka halaman tambah/kelola barang.
3. Memotret kondisi fisik barang secara **real-time dari kamera HP** (`expo-camera`) **atau memilih foto dari galeri** (`expo-image-picker`), melihat preview foto, lalu mengunggahnya ke Supabase Storage.
4. Mengisi `nama_barang`, `kategori` (`Pakaian` | `Sepatu` | `Aksesoris`), `kondisi` (`Seperti Baru` | `Baik` | `Layak Pakai`), `ukuran`, `harga`, dan `stok` dengan validasi angka positif. `alamat_toko` bersifat **opsional**: boleh kosong, tidak memblokir simpan barang, dan hanya ditampilkan di kartu barang bila terisi.
5. Menyimpan data barang ke Supabase Postgres, serta dapat mengedit atau menghapus barang miliknya.
6. Melihat daftar **Pesanan Masuk** dari pembeli dan memperbarui status pesanan (`Menunggu Pembayaran` → `Diproses` → `Selesai`).

### B. Mode Pembeli (Buyer)
1. Login / Register dengan kemampuan beli (`can_buy = true`, atau melihat katalog).
2. Melihat daftar katalog barang preloved (`foto_barang`, `nama_barang`, `harga`, `stok`, kategori, kondisi, ukuran).
3. Menggunakan **Filter Kriteria & Rentang Harga** (`kategori`, `kondisi`, `harga_min` – `harga_max` + reset filter) untuk mencari barang sesuai kebutuhan.
4. Membuka halaman detail barang dan klik **"+ Keranjang"** (validasi `qty <= stok`).
5. Mengelola **Keranjang** (pilih item, ubah jumlah `1..stok`, hapus item, lihat total).
6. Melakukan **Checkout & Pembayaran** (isi alamat/COD, pilih metode bayar Transfer/QRIS/COD, konfirmasi pesanan → **stok barang di Supabase otomatis berkurang**).

---

## 3. Fitur Utama (MVP)
1. **Auth & Kemampuan Akun:** Login & Register menggunakan Supabase Auth; role awal (`penjual` | `pembeli`) dilengkapi kemampuan `can_sell` / `can_buy` sehingga satu akun dapat memakai kedua mode.
2. **Katalog Barang & Filter Rentang Harga:** Daftar barang dengan filter `min`–`max` harga dan tombol reset.
3. **Foto Barang:** Pengambilan foto langsung dari kamera HP (`expo-camera`) **atau dari galeri** (`expo-image-picker`), dengan preview sebelum upload.
4. **CRUD Barang & Validasi Ketat:**
   - `nama_barang`: wajib diisi (non-empty string).
   - `harga`: wajib angka bulat positif (`> 0`).
   - `stok`: wajib angka bulat non-negatif (`>= 0`).
   - `foto_barang`: wajib ada (hasil jepretan kamera atau pilihan galeri).
   - `alamat_toko` (profil penjual): **opsional**, tidak memblokir penyimpanan barang.

---

## 4. Tech Stack & Arsitektur
- **Frontend Mobile:** Expo (React Native + TypeScript), Expo Router (file-based routing), `expo-camera`, `expo-image`.
- **Backend & Database:** Supabase
  - **Supabase Auth:** Autentikasi & metadata role awal (`penjual` / `pembeli`). Izin final dibaca dari `profiles.can_sell` / `profiles.can_buy`.
  - **Supabase Postgres:**
    - Tabel `profiles`: `id` (uuid, PK), `role`, `alamat_toko` (text, **boleh NULL/opsional**), `can_sell` (boolean, default `true`), `can_buy` (boolean, default `true`).
    - Tabel `products`: `id` (uuid, PK), `seller_id` (uuid, FK → `auth.users`), `nama_barang` (text, NOT NULL), `harga` (int4, CHECK `harga > 0`), `stok` (int4, CHECK `stok >= 0`), `foto_url` (text, NOT NULL), `created_at` (timestamptz).
    - **Row Level Security (RLS):**
      - `SELECT`: diizinkan untuk semua user terautentikasi / publik.
      - `INSERT`, `UPDATE`, `DELETE` produk: hanya diizinkan jika `is_penjual()` terpenuhi (`profiles.can_sell = true` untuk `auth.uid()`) **dan** `auth.uid() = seller_id`. Aksi beli/keranjang memakai `is_pembeli()` (`can_buy = true`) secara analog.
  - **Supabase Storage:** Bucket `product-images` untuk menyimpan foto barang hasil kamera atau galeri.

---

## 5. Roadmap Eksekusi
1. **Phase 1 — Setup & Scaffold:** Inisialisasi project Expo (TypeScript + Expo Router) di `UMKM PRELOVED`, install `@supabase/supabase-js`, `expo-camera`, `expo-image`, `@expo/vector-icons`, serta setup font `Maison Neue` (Book/Demi/Bold), asset logo `PakeLagi`, dan `.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`).
2. **Phase 2 — Database & Storage Supabase:** Buat skema SQL tabel `profiles` (termasuk `alamat_toko` opsional, `can_sell`, `can_buy`), `products` (termasuk `kategori`, `kondisi`, `ukuran`), `cart_items`, `orders`, dan `order_items` beserta constraint validasi angka positif, RLS policy berbasis kemampuan (`is_penjual()` / `is_pembeli()`), fungsi/trigger pengurangan stok otomatis saat checkout, dan bucket Storage `product-images`. File kanonis untuk instalasi baru adalah `supabase/schema.sql`; perubahan pada database yang sudah berjalan memakai `supabase/migrasi_dua_peran_katalog.sql` sebagai acuan dan **harus dijalankan sebelum aplikasi versi baru dipakai**.
3. **Phase 3 — Auth, Akun & Slicing UI Dasar:** Implementasi Login & Register (`A01`, `A02`), Minimalist iOS Bottom Tab Bar (`Katalog · Pesanan · Akun` untuk mode Pembeli, `Katalog · Jual · Pesanan · Akun` untuk mode Penjual), pergantian mode penjual/pembeli dalam satu akun, dan halaman Akun (`P07`, `B06`) sesuai `DESIGN.md`.
4. **Phase 4 — Sisi Penjual (Foto Kamera/Galeri, CRUD & Pesanan Masuk):** Implementasi `expo-camera` dan `expo-image-picker` + preview (`P02`, `P03`), form Tambah/Edit Barang dengan input kriteria & validasi angka positif (`P04a`, `P04b`), Detail/Hapus (`P05`), dan halaman Pesanan Masuk untuk update status order (`P08`).
5. **Phase 5 — Sisi Pembeli (Katalog, Filter, Keranjang & Checkout):** Implementasi Katalog & Filter Kriteria/Rentang Harga (`B01`–`B04`), Detail Barang + `+ Keranjang` (`B05`), Keranjang Belanja (`B07`), Checkout & Pembayaran QRIS/Transfer/COD (`B08`, `B09`), dan halaman Pesanan Saya (`B10`).

---

## 6. Aturan Penulisan Kode
- **Dokumentasi Komentar (`//`) Wajib:** Semua file kode (komponen, screen, helper, service Supabase, validasi) wajib diberi komentar `//` dalam **Bahasa Indonesia yang sederhana dan mudah dipahami** untuk menjelaskan fungsi tiap bagian.
