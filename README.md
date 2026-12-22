# PakeLagi — Aplikasi Katalog Barang Preloved UMKM

**PakeLagi** adalah aplikasi mobile katalog dan transaksi barang preloved (bekas layak pakai) untuk pelaku UMKM, mencakup kategori **Pakaian**, **Sepatu**, dan **Aksesoris**. Aplikasi ini dirancang untuk **satu akun yang dapat berperan sebagai Penjual sekaligus Pembeli** (`can_sell` & `can_buy`) dengan fokus pada kepercayaan kondisi fisik barang melalui **foto kamera real-time atau galeri**, **filter rentang harga & kondisi**, **validasi angka positif**, serta **pengurangan stok otomatis secara atomik** saat checkout.

Antarmuka PakeLagi mengusung arah desain **Warm Curated Boutique** (permukaan netral hangat agar warna asli foto barang tetap akurat) dengan navigasi **Minimalist iOS Bottom Tab Bar** berbasis peran.

---

## Fitur Utama (Phase 1–5)

### Autentikasi & Manajemen Peran
- **Daftar & Masuk Satu Akun Dua Kemampuan** menggunakan Supabase Auth dengan persistensi sesi di `AsyncStorage`. Role awal (`penjual` / `pembeli`) hanya menentukan tampilan awal; satu akun dapat memiliki `can_sell = true` dan `can_buy = true` sekaligus dan berpindah mode penjual/pembeli dari halaman Akun.
- **Sinkronisasi Profil Otomatis**: pendaftaran akun otomatis membentuk data di tabel `public.profiles` melalui trigger Postgres, termasuk `can_sell` / `can_buy` (default `true`) dan `alamat_toko` opsional.
- **Navigation Guard**: pengguna diarahkan ke grup layar sesuai mode aktif (`(auth)`, `(penjual)`, atau `(pembeli)`).

### Sisi Penjual (4 Tab: `Katalog · Jual · Pesanan · Akun`)
- **Katalog Toko**: menampilkan seluruh produk milik penjual dalam grid 2 kolom, lengkap dengan pencarian, chip kategori (`Semua`, `Pakaian`, `Sepatu`, `Aksesoris`), *pull-to-refresh*, dan *empty state* saat katalog masih kosong.
- **Kamera Real-Time & Galeri (`expo-camera`, `expo-image-picker`)**: layar pengambilan foto *full-screen darkroom* dengan permintaan izin kamera, bingkai panduan rasio `4:3`, kontrol flash (`Mati`, `Nyala`, `Auto`), ganti kamera depan/belakang, pilihan mengambil foto dari galeri, serta layar pratinjau (**Ulangi Foto** / **Pakai Foto Ini**).
- **Unggah Foto ke Supabase Storage**: foto dari kamera atau galeri otomatis diunggah ke bucket `product-images` di folder milik penjual (`<seller_id>/<timestamp>.<ext>`, maks. 5 MB) dan foto lama dibersihkan saat produk dihapus/diganti.
- **CRUD Barang & Validasi Ketat**: tambah, lihat detail, edit, dan hapus barang (dengan dialog konfirmasi) beserta kriteria lengkap (**Kategori**, **Kondisi**: `Seperti Baru` / `Baik` / `Layak Pakai`, **Ukuran**, **Deskripsi** opsional) dan validasi angka bulat ketat (`harga > 0`, `stok >= 0`, foto wajib tersedia dari kamera atau galeri).
- **Pesanan Masuk**: daftar pesanan pembeli dengan filter status (`Semua`, `Menunggu Pembayaran`, `Diproses`, `Selesai`), rincian item, info pengiriman & pembayaran, serta pembaruan status berurutan (`Menunggu Pembayaran` -> `Diproses` -> `Selesai`).
- **Akun Penjual**: informasi profil toko (nama toko, nomor HP, **alamat toko opsional** — boleh kosong dan tidak memblokir penyimpanan barang; alamat hanya tampil di kartu barang bila terisi), ringkasan jumlah produk, pergantian ke mode Pembeli, dan tombol keluar akun.

### Sisi Pembeli (3 Tab: `Katalog · Pesanan · Akun`)
- **Katalog Preloved**: menampilkan barang dengan stok tersedia (`stok > 0`) lengkap dengan *loading skeleton* 2 kolom, pencarian (nama barang, kategori, kondisi, ukuran, nama toko), chip kategori, dan *pull-to-refresh*.
- **Filter Rentang Harga & Kondisi**: *Modal Bottom Sheet* dengan input `Harga Minimum`–`Harga Maksimum`, preset rentang harga cepat, pilihan kondisi barang, validasi ketat (`harga > 0` dan `min <= max`), `ActiveFilterBanner`, serta tombol reset filter.
- **Detail Barang & Chat Penjual**: tampilan foto `4:3` bersih, informasi kriteria lengkap (kategori, kondisi, ukuran, stok), tombol **Chat Penjual** langsung ke WhatsApp (`wa.me`), dan tombol **+ Keranjang** dengan validasi `qty <= stok`.
- **Keranjang Belanja**: tersinkron dengan tabel `public.cart_items`, mendukung pemilihan item (*checkbox*), ubah jumlah (`1..stok`), hapus item, badge jumlah di header, dan kalkulasi total otomatis.
- **Checkout & Pembayaran Atomik**: pemilihan metode pengiriman (`Antar Alamat` / `COD Ketemuan`), alamat/titik temu & catatan opsional, metode pembayaran (`QRIS` / `Transfer Bank` / `COD`), serta pemrosesan pesanan melalui fungsi RPC `public.checkout_cart` (mengelompokkan pesanan per penjual, mengunci baris produk `FOR UPDATE`, dan memotong stok otomatis lewat trigger database).
- **Pesanan Berhasil & Pesanan Saya**: layar konfirmasi nomor pesanan setelah checkout, serta halaman daftar riwayat/status pesanan pembeli lengkap dengan filter status dan tombol aksi kontekstual.
- **Akun Pembeli**: profil akun pembeli dan tombol keluar akun.

---

## Tech Stack

- **Framework Mobile**: [Expo](https://expo.dev/) (`~58.1.2`), React Native (`0.88.2`), React (`19.3.0`)
- **Navigasi**: [Expo Router](https://docs.expo.dev/router/introduction/) (`~58.0.35`, *file-based routing* dengan *typed routes*)
- **Bahasa**: TypeScript (`~6.0.3`)
- **Backend & Database**: [Supabase](https://supabase.com/) (`@supabase/supabase-js`)
  - **Supabase Auth** (login/register satu akun dua kemampuan + metadata profil)
  - **Supabase Postgres** (tabel relasional, *check constraints*, *Row Level Security* berbasis `can_sell` / `can_buy`, trigger pengurangan stok otomatis, dan RPC `checkout_cart`)
  - **Supabase Storage** (bucket publik `product-images` dengan RLS per folder pemilik)
- **Kamera & Media**: `expo-camera`, `expo-image-picker`, `expo-image`
- **Ikon & UI**: `@expo/vector-icons` (`Ionicons`), `react-native-safe-area-context`, `react-native-gesture-handler`, `react-native-reanimated`, `react-native-screens`
- **Penyimpanan Lokal**: `@react-native-async-storage/async-storage`

---

## Struktur Folder Proyek

```text
UMKM PRELOVED/
├── assets/
│   ├── expo.icon/                  # Aset ikon adaptive Expo
│   └── images/                     # Logo brand PakeLagi, app icon, splash, favicon
├── design/
│   ├── umkm_preloved_ui.figcraft   # Dokumen desain UI (24 layar)
│   └── exports/                    # Hasil ekspor PNG layar (auth, penjual, pembeli)
├── src/
│   ├── app/                        # Rute layar berbasis file (Expo Router)
│   │   ├── _layout.tsx             # Root layout, Provider (Auth & Cart), & role guard
│   │   ├── index.tsx               # Entry route awal
│   │   ├── (auth)/                 # Layar autentikasi
│   │   │   ├── _layout.tsx
│   │   │   ├── login.tsx           # Masuk akun (A01)
│   │   │   └── register.tsx        # Daftar & pilih peran Penjual/Pembeli (A02)
│   │   ├── (penjual)/              # Alur & tab khusus Penjual
│   │   │   ├── _layout.tsx         # Bottom Tab Bar Penjual (4 tab)
│   │   │   ├── katalog.tsx         # Katalog toko penjual (P01, P01b)
│   │   │   ├── jual.tsx            # Kamera real-time & pratinjau foto (P02, P03)
│   │   │   ├── produk-form.tsx     # Form tambah/edit barang & validasi (P04a, P04b)
│   │   │   ├── produk/[id].tsx     # Detail & hapus barang penjual (P05, P05b)
│   │   │   ├── pesanan.tsx         # Pesanan masuk & update status (P08)
│   │   │   └── akun.tsx            # Profil & ringkasan toko penjual (P07)
│   │   └── (pembeli)/              # Alur & tab khusus Pembeli
│   │       ├── _layout.tsx         # Bottom Tab Bar Pembeli (3 tab)
│   │       ├── katalog.tsx         # Katalog, filter harga/kondisi & skeleton (B01–B04)
│   │       ├── produk/[id].tsx     # Detail barang, Chat WA & + Keranjang (B05)
│   │       ├── keranjang.tsx       # Keranjang belanja (B07)
│   │       ├── checkout.tsx        # Checkout & pembayaran atomik (B08)
│   │       ├── pesanan-berhasil.tsx# Konfirmasi pesanan berhasil (B09)
│   │       ├── pesanan.tsx         # Riwayat & status pesanan pembeli (B10)
│   │       └── akun.tsx            # Profil akun pembeli (B06)
│   ├── components/                 # Komponen UI pakai ulang (BarangCard, BottomTabBar, TopAppBar, PriceFilterModal, dll.)
│   ├── context/                    # Context global (AuthContext, CartContext)
│   ├── lib/                        # Klien Supabase, upload Storage, validasi, format Rupiah, & helper WhatsApp
│   ├── theme/                      # Design tokens warna, tipografi, spasi, & radius (tokens.ts)
│   └── types/                      # Definisi tipe TypeScript (seller.ts, buyer.ts)
├── supabase/
│   └── schema.sql                  # Skema SQL lengkap (tabel, trigger, RPC, RLS, & bucket Storage)
├── .env.example                    # Contoh variabel lingkungan Supabase
├── app.json                        # Konfigurasi Expo & izin kamera (Android/iOS)
├── DESIGN.md                       # Panduan design system & peta 24 layar
├── PLANNING.md                     # Dokumen perencanaan & roadmap Phase 1–5
├── package.json                    # Dependensi & skrip NPM
└── tsconfig.json                   # Konfigurasi TypeScript
```

---

## Setup Environment & Supabase

### 1. Siapkan File `.env`
Salin `.env.example` menjadi `.env` di root proyek, lalu isi dengan URL dan Anon Key proyek Supabase Anda:

```bash
cp .env.example .env
```

Atau di Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Isi file `.env` (variabel dengan awalan `EXPO_PUBLIC_` otomatis dibaca oleh Expo melalui `src/lib/supabase.ts`):

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> **Catatan Keamanan:** Jangan pernah meng-commit file `.env` yang berisi kredensial asli ke repositori Git. File `.env` sudah dikecualikan di `.gitignore`.

### 2. Terapkan Skema Database & Storage (`supabase/schema.sql`)
1. Buka **Supabase Dashboard** proyek Anda.
2. Masuk ke menu **SQL Editor** -> klik **New Query**.
3. Salin seluruh isi file [`supabase/schema.sql`](./supabase/schema.sql) ke editor, lalu klik **Run**.

Skrip `supabase/schema.sql` bersifat *idempotent* (aman dijalankan ulang) dan otomatis menyiapkan:
- **5 tabel utama**: `public.profiles`, `public.products`, `public.cart_items`, `public.orders`, dan `public.order_items` beserta constraint validasi (`harga > 0`, `stok >= 0`, `qty > 0`).
- **Trigger otomatis**: pembuatan profil saat registrasi (`on_auth_user_created`), validasi stok keranjang (`trg_cart_items_validate_qty`), pemotongan stok atomik saat pesanan dibuat (`trg_order_items_decrement_stock`), dan penjagaan transisi status pesanan (`trg_orders_guard_update`).
- **Fungsi RPC**: `public.checkout_cart` untuk checkout atomik bebas *race condition* (`FOR UPDATE`).
- **Row Level Security (RLS)**: pembatasan akses berdasarkan kemampuan akun — `is_penjual()` membaca `profiles.can_sell` dan `is_pembeli()` membaca `profiles.can_buy`, selalu digabungkan dengan kepemilikan (`auth.uid() = seller_id` / `buyer_id`). Satu akun dapat memiliki kedua kemampuan sekaligus. Kolom `profiles.alamat_toko` bersifat **opsional** (boleh `NULL`) dan tidak memblokir penyimpanan barang.
- **Supabase Storage**: bucket publik `product-images` (maks. 5 MB, format `jpeg`/`png`/`webp`) dengan policy upload/hapus hanya untuk pemilik di foldernya sendiri.

> **Urutan rilis penting:** jalankan `supabase/schema.sql` (satu file untuk instalasi baru maupun database yang sudah ada — migrasi dua-peran sudah termasuk di dalamnya) di Supabase **sebelum** aplikasi versi terbaru dipakai, karena kode membaca kolom `can_sell`, `can_buy`, dan `alamat_toko`.

---

## Cara Install & Menjalankan Aplikasi

### Prasyarat
- **Node.js** (disarankan versi LTS) & **npm**
- Aplikasi **Expo Go** di perangkat Android/iOS (disarankan untuk menguji fitur kamera real-time) atau Android Emulator / iOS Simulator

### 1. Install Dependensi
```bash
npm install
```

### 2. Verifikasi Tipe TypeScript
```bash
npx tsc --noEmit
```

### 3. Jalankan Aplikasi Expo
```bash
npx expo start
```

Atau jalankan langsung ke target platform tertentu:
```bash
npm run android   # Menjalankan di Android Emulator / perangkat Android
npm run ios       # Menjalankan di iOS Simulator
npm run web       # Menjalankan pratinjau Web
```

Pindai QR code yang muncul di terminal menggunakan **Expo Go** untuk membuka aplikasi PakeLagi di perangkat fisik.
