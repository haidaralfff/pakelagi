# UMKM PRELOVED — Project Planning & AI Context

## 1. Ringkasan Produk
Aplikasi mobile katalog barang bekas layak pakai (**pakaian, sepatu, aksesoris**) untuk UMKM preloved, dengan **2 role pengguna** (**Penjual** & **Pembeli**), fitur **kamera real-time**, **filter rentang harga**, dan **validasi angka positif**.

---

## 2. Konsep & Alur Bisnis (2 Role)

### A. Penjual (Seller)
1. Login / Register dengan role `penjual`.
2. Membuka halaman tambah/kelola barang.
3. Memotret kondisi fisik barang secara **real-time dari kamera HP** (`expo-camera`), melihat preview foto, lalu mengunggahnya ke Supabase Storage.
4. Mengisi `nama_barang`, `kategori` (`Pakaian` | `Sepatu` | `Aksesoris`), `kondisi` (`Seperti Baru` | `Baik` | `Layak Pakai`), `ukuran`, `harga`, dan `stok` dengan validasi angka positif.
5. Menyimpan data barang ke Supabase Postgres, serta dapat mengedit atau menghapus barang miliknya.
6. Melihat daftar **Pesanan Masuk** dari pembeli dan memperbarui status pesanan (`Menunggu Pembayaran` → `Diproses` → `Selesai`).

### B. Pembeli (Buyer)
1. Login / Register dengan role `pembeli` (atau melihat katalog).
2. Melihat daftar katalog barang preloved (`foto_barang`, `nama_barang`, `harga`, `stok`, kategori, kondisi, ukuran).
3. Menggunakan **Filter Kriteria & Rentang Harga** (`kategori`, `kondisi`, `harga_min` – `harga_max` + reset filter) untuk mencari barang sesuai kebutuhan.
4. Membuka halaman detail barang dan klik **"+ Keranjang"** (validasi `qty <= stok`).
5. Mengelola **Keranjang** (pilih item, ubah jumlah `1..stok`, hapus item, lihat total).
6. Melakukan **Checkout & Pembayaran** (isi alamat/COD, pilih metode bayar Transfer/QRIS/COD, konfirmasi pesanan → **stok barang di Supabase otomatis berkurang**).

---

## 3. Fitur Utama (MVP)
1. **Auth & Role Management:** Login & Register dengan pembeda role (`penjual` | `pembeli`) menggunakan Supabase Auth.
2. **Katalog Barang & Filter Rentang Harga:** Daftar barang dengan filter `min`–`max` harga dan tombol reset.
3. **Kamera Real-Time:** Pengambilan foto langsung dari kamera HP (bukan sekadar galeri) dengan preview sebelum upload.
4. **CRUD Barang & Validasi Ketat:**
   - `nama_barang`: wajib diisi (non-empty string).
   - `harga`: wajib angka bulat positif (`> 0`).
   - `stok`: wajib angka bulat non-negatif (`>= 0`).
   - `foto_barang`: wajib ada hasil jepretan kamera.

---

## 4. Tech Stack & Arsitektur
- **Frontend Mobile:** Expo (React Native + TypeScript), Expo Router (file-based routing), `expo-camera`, `expo-image`.
- **Backend & Database:** Supabase
  - **Supabase Auth:** Autentikasi & metadata role (`penjual` / `pembeli`).
  - **Supabase Postgres:**
    - Tabel `products`: `id` (uuid, PK), `seller_id` (uuid, FK → `auth.users`), `nama_barang` (text, NOT NULL), `harga` (int4, CHECK `harga > 0`), `stok` (int4, CHECK `stok >= 0`), `foto_url` (text, NOT NULL), `created_at` (timestamptz).
    - **Row Level Security (RLS):**
      - `SELECT`: diizinkan untuk semua user terautentikasi / publik.
      - `INSERT`, `UPDATE`, `DELETE`: hanya diizinkan jika role = `penjual` dan `auth.uid() = seller_id`.
  - **Supabase Storage:** Bucket `product-images` untuk menyimpan foto barang hasil kamera.

---

## 5. Roadmap Eksekusi
1. **Phase 1 — Setup & Scaffold:** Inisialisasi project Expo (TypeScript + Expo Router) di `UMKM PRELOVED`, install `@supabase/supabase-js`, `expo-camera`, `expo-image`, `@expo/vector-icons`, serta setup font `Maison Neue` (Book/Demi/Bold), asset logo `PakeLagi`, dan `.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`).
2. **Phase 2 — Database & Storage Supabase:** Buat skema SQL tabel `products` (termasuk `kategori`, `kondisi`, `ukuran`), `cart_items`, `orders`, dan `order_items` beserta constraint validasi angka positif, RLS policy 2 role (`penjual` & `pembeli`), fungsi/trigger pengurangan stok otomatis saat checkout, dan bucket Storage `product-images`.
3. **Phase 3 — Auth, Akun & Slicing UI Dasar:** Implementasi Login & Register 2 role (`A01`, `A02`), Minimalist iOS Bottom Tab Bar (`Katalog · Pesanan · Akun` untuk Pembeli, `Katalog · Jual · Pesanan · Akun` untuk Penjual), dan halaman Akun (`P07`, `B06`) sesuai `DESIGN.md`.
4. **Phase 4 — Sisi Penjual (Kamera Real-Time, CRUD & Pesanan Masuk):** Implementasi `expo-camera` + preview (`P02`, `P03`), form Tambah/Edit Barang dengan input kriteria & validasi angka positif (`P04a`, `P04b`), Detail/Hapus (`P05`), dan halaman Pesanan Masuk untuk update status order (`P08`).
5. **Phase 5 — Sisi Pembeli (Katalog, Filter, Keranjang & Checkout):** Implementasi Katalog & Filter Kriteria/Rentang Harga (`B01`–`B04`), Detail Barang + `+ Keranjang` (`B05`), Keranjang Belanja (`B07`), Checkout & Pembayaran QRIS/Transfer/COD (`B08`, `B09`), dan halaman Pesanan Saya (`B10`).

---

## 6. Aturan Penulisan Kode
- **Dokumentasi Komentar (`//`) Wajib:** Semua file kode (komponen, screen, helper, service Supabase, validasi) wajib diberi komentar `//` dalam **Bahasa Indonesia yang sederhana dan mudah dipahami** untuk menjelaskan fungsi tiap bagian.
