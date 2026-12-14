---
name: PakeLagi
platform: mobile (Expo React Native + Supabase)
style: Warm Curated Boutique (Tactile Mobile Commerce)
navigation: Minimalist iOS Bottom Tab Bar (Role-Based 3 Tabs)
icons: "@expo/vector-icons (Ionicons · https://icons.expo.fyi/)"
brandLogo: "C:/Users/haida/.gemini/antigravity-cli/brain/0763f6d1-9b0d-4501-98b2-2b9dff611b6a/.user_uploaded/uploaded_media_1796824185785.png"
canvas: "412x915"
colors:
  bg-base: "#FAF7F2"
  bg-card: "#FFFFFF"
  bg-subtle: "#F2EDE4"
  border-divider: "#E5DED2"
  border-control: "#857E73"
  text-primary: "#191816"
  text-secondary: "#59554E"
  primary: "#24513B"
  on-primary: "#FFFFFF"
  primary-soft: "#D8EAE0"
  on-primary-soft: "#103222"
  brand-emerald: "#139B5A"
  brand-mint: "#B5E5C8"
  secondary: "#A34E2C"
  secondary-soft: "#F9E4DA"
  on-secondary-soft: "#4D1E0B"
  error: "#B42318"
  error-soft: "#FEE4E2"
  on-error-soft: "#55160C"
  success: "#1B6B46"
  success-soft: "#DCFCE7"
  camera-darkroom: "#111210"
  tabbar-surface: "#FFFFFFF2"
  scrim: "#00000066"
typography:
  display-font: "Fraunces (SemiBold 600, Bold 700) — Editorial Boutique Wordmark & Screen Titles"
  ui-font: "Plus Jakarta Sans (Regular 400, Medium 500, SemiBold 600, Bold 700) — UI, Body, Controls & Tabular Prices"
  brand-wordmark: { family: "Fraunces", size: 23, lineHeight: 29, weight: 700, letterSpacing: "-0.4px" }
  display-price: { family: "Plus Jakarta Sans", size: 26, lineHeight: 34, weight: 700, letterSpacing: "-0.5px", tabular: true }
  screen-title: { family: "Fraunces", size: 24, lineHeight: 30, weight: 700, letterSpacing: "-0.4px" }
  section-title: { family: "Plus Jakarta Sans", size: 16, lineHeight: 22, weight: 600, letterSpacing: "-0.2px" }
  card-price: { family: "Plus Jakarta Sans", size: 15, lineHeight: 20, weight: 700, letterSpacing: "-0.2px", tabular: true }
  card-title: { family: "Plus Jakarta Sans", size: 14, lineHeight: 20, weight: 500, letterSpacing: "0px" }
  body: { family: "Plus Jakarta Sans", size: 14, lineHeight: 21, weight: 400, letterSpacing: "0px" }
  label: { family: "Plus Jakarta Sans", size: 12, lineHeight: 16, weight: 600, letterSpacing: "0.2px" }
  caption: { family: "Plus Jakarta Sans", size: 12, lineHeight: 17, weight: 400, letterSpacing: "0px" }
  tab-label: { family: "Plus Jakarta Sans", size: 11, lineHeight: 14, weight: "600 active / 500 inactive", letterSpacing: "0.1px" }
spacing:
  xxs: 4
  xs: 8
  sm: 12
  md: 16
  lg: 20
  xl: 24
  xxl: 32
radius:
  sm: 8
  md: 12
  lg: 16
  sheet: 24
  pill: 999
touchTarget:
  minHeight: 48
  minWidth: 48
  minGap: 8
---

# Design System: PakeLagi (Expo React Native + Supabase)

## 1. Arah Visual & Filosofi Desain

- **Style Direction**: **Warm Curated Boutique (Tactile Mobile Commerce)** dengan navigasi **Minimalist iOS Bottom Tab Bar**, mode *Operate*.
- **Alasan Pemilihan**: Barang preloved (pakaian, sepatu, aksesoris) sangat bergantung pada kepercayaan terhadap kondisi fisik asli. Permukaan netral hangat (*Warm Paper* `#FAF7F2` + kartu putih `#FFFFFF`) menjaga akurasi warna foto kain/kulit dari kamera HP tanpa terganggu krom antarmuka, sementara navigasi bawah bergaya minimalis iOS membuat perpindahan antar fitur utama cepat dijangkau satu jempol.
- **3 Aturan Emas**:
  1. **Photo-First Neutral (>85% netral hangat)**: Aksen primer `#24513B` dipakai hanya pada aksi utama, tab aktif, dan status filter aktif (<=10% area layar).
  2. **Flat Cards, Layered Controls**: Kartu barang tidak memakai drop shadow berat; cukup permukaan `#FFFFFF` + border tipis `1px #E5DED2`. Bayangan halus hanya untuk elemen overlay (Modal Bottom Sheet, Alert Dialog).
  3. **One-Family Operate Typography**: Satu keluarga sans-serif (**`Maison Neue`**, fallback `Inter` / `System`) dengan angka tabular (`fontVariant: ['tabular-nums']` di React Native) agar harga `Rp 45.000` sampai `Rp 285.000` lurus dan mudah dipindai.

---

## 2. Identitas Brand & Aturan Logo

- **Sumber Logo Brand**: `C:/Users/haida/.gemini/antigravity-cli/brain/0763f6d1-9b0d-4501-98b2-2b9dff611b6a/.user_uploaded/uploaded_media_1796824185785.png`
- **Target Path Aset Expo**: `assets/images/brand-logo.png` (salin saat inisialisasi project Expo)
- **Deskripsi Visual**: Ikon tas belanja preloved bergaris hijau emerald (`#139B5A`) dengan gagang hijau hutan gelap (`#135D3B`) dan monogram huruf **"P"** yang membentuk panah sirkular (recycle) beraksen hijau mint (`#B5E5C8`), melambangkan *Preloved & Circular Fashion*.
- **Aturan Penempatan & Ukuran**:
  - **App Icon & Splash Screen**: `1024 x 1024 px` di atas latar `#FAF7F2` atau `#FFFFFF`, safe padding minimal `18%`.
  - **Layar Login (`A01_Login`)**: `96 x 96 dp` (tanpa kotak latar warna, langsung di atas permukaan `#FAF7F2`), menjadi focal point di atas judul `Masuk ke PakeLagi`.
  - **Top App Bar (`P01`, `B01`, dll.)**: `40 x 40 dp` di sebelah kiri wordmark `PakeLagi` dengan jarak horizontal `10px`.
  - **Clear Space & Larangan**: Jaga ruang kosong minimal `25%` dari tinggi logo di semua sisi. Jangan memipihkan rasio `1:1`, jangan menambahkan drop shadow, dan jangan mengganti palet hijau asli logo.

---

## 3. Color Tokens (Terverifikasi WCAG AA)

| Token | Hex | Rasio Kontras | Penggunaan |
|---|---|---|---|
| `bgBase` | `#FAF7F2` | Base | Latar utama seluruh layar katalog, form, detail, akun, dan auth |
| `bgCard` | `#FFFFFF` | Base | Kartu produk, input field, bottom sheet, dialog |
| `bgSubtle` | `#F2EDE4` | Base | Search bar, chip non-aktif, skeleton sekunder, info box |
| `borderDivider` | `#E5DED2` | Non-interaktif | Garis pemisah tipis, border kartu (`1px`), border atas tab bar (`0.5px`) |
| `borderControl` | `#857E73` | `4.02:1` di `#FFFFFF` | Border input, tombol outlined, radio unselected (lolos WCAG 1.4.11 >= 3:1) |
| `textPrimary` | `#191816` | `16.60:1` di `#FAF7F2` | Judul layar, `nama_barang`, `harga`, isi input |
| `textSecondary` | `#59554E` | `6.93:1` di `#FAF7F2` | Metadata, placeholder input, deskripsi, tab inaktif, empty state |
| `primary` | `#24513B` | `9.07:1` dg `#FFFFFF` | CTA utama, tab aktif, tombol filter aktif |
| `onPrimary` | `#FFFFFF` | `9.07:1` di `#24513B` | Teks & ikon di atas tombol primer |
| `primarySoft` | `#D8EAE0` | `11.17:1` dg `#103222` | Chip terpilih, active filter banner, role card terpilih |
| `onPrimarySoft` | `#103222` | `11.17:1` di `#D8EAE0` | Teks & ikon di atas `primarySoft` |
| `brandEmerald` | `#139B5A` | Brand mark only | Warna utama pada aset logo brand (jangan dipakai untuk teks kecil di atas putih) |
| `brandMint` | `#B5E5C8` | Brand mark only | Aksen panah sirkular pada aset logo brand |
| `secondary` | `#A34E2C` | `5.70:1` di `#FFFFFF` | Highlight stok terbatas |
| `secondarySoft` | `#F9E4DA` | `11.38:1` dg `#4D1E0B` | Badge `Stok: 1 tersisa` (bukan tombol utama) |
| `onSecondarySoft` | `#4D1E0B` | `11.38:1` di `#F9E4DA` | Teks badge stok terbatas |
| `error` | `#B42318` | `6.57:1` di `#FFFFFF` | Border error (`1.5px`), teks helper validasi, tombol `Hapus` / `Keluar` |
| `errorSoft` | `#FEE4E2` | `11.56:1` dg `#55160C` | Banner validasi form & filter error |
| `onErrorSoft` | `#55160C` | `11.56:1` di `#FEE4E2` | Teks di dalam banner error |
| `success` | `#1B6B46` | `6.49:1` di `#FFFFFF` | Toast sukses simpan/hapus, status foto siap pakai |
| `cameraDarkroom` | `#111210` | Dark surface | Eksklusif layar kamera real-time & pratinjau foto |
| `tabbarSurface` | `#FFFFFFF2` | Translucent light | Latar Minimalist iOS Bottom Tab Bar (putih 95% opacity) |

---

## 4. Typography, Spacing, Radius & Elevation

### Typography Scale (Kombinasi `Fraunces` Display + `Plus Jakarta Sans` UI)
- **Pasangan Font Resmi (`@expo-google-fonts`)**:
  - **Fraunces (`600 SemiBold`, `700 Bold`)**: Editorial serif hangat untuk wordmark `PakeLagi` dan judul utama layar (`screenTitle`), memberi nuansa *Warm Curated Boutique*.
  - **Plus Jakarta Sans (`400 Regular`, `500 Medium`, `600 SemiBold`, `700 Bold`)**: Sans-serif geometris-humanis karya Tokotype Indonesia untuk seluruh antarmuka operasional, harga tabular (`tabular-nums`), kartu produk, tombol, dan formulir.
- **Brand Wordmark**: `Fraunces Bold`, `23/29`, `-0.4px` (Top App Bar `PakeLagi`).
- **Display Price**: `Plus Jakarta Sans Bold`, `26/34`, `-0.5px`, `tabular-nums` (harga utama di halaman Detail).
- **Screen Title**: `Fraunces Bold`, `24/30`, `-0.4px` (judul Auth, header layar, konfirmasi pesanan).
- **Section Title**: `Plus Jakarta Sans SemiBold`, `16/22`, `-0.2px` (subheading, judul Bottom Sheet, judul Dialog).
- **Card Price**: `Plus Jakarta Sans Bold`, `15/20`, `-0.2px`, `tabular-nums` (harga di kartu katalog, tegas kontras dengan nama barang).
- **Card Title**: `Plus Jakarta Sans Medium`, `14/20` (`nama_barang` maks 2 baris).
- **Button**: `Plus Jakarta Sans SemiBold`, `14/20`, `0.1px` (label tombol).
- **Body**: `Plus Jakarta Sans Regular`, `14/21` (nilai input, deskripsi, copy empty state — leading 1.5x).
- **Label / Chip / Helper**: `Plus Jakarta Sans SemiBold` `12/16` untuk label/badge, `Regular` `12/17` untuk teks bantu/caption.
- **Tab Label**: `11/14`, `Plus Jakarta Sans SemiBold` saat aktif / `Medium` saat inaktif di Bottom Tab Bar.

### Spacing & Grid (Skala 4pt)
- **Kanvas Referensi**: `412 x 915 dp` (universal Expo Android/iOS). Safe area atas `44`, safe area bawah `24-34` (terintegrasi pada Bottom Tab Bar).
- **Margin Horizontal Layar**: `16px`.
- **Grid Katalog**: 2 kolom, gutter `12px` (lebar kartu `184px` pada kanvas `412px`). Berikan `paddingBottom: 96px` pada `FlatList` agar item terakhir tidak tertutup Bottom Tab Bar.
- **Spasi Internal**: Dalam 1 grup `6-8px`, antar field form `16px`, antar section `20-24px`.
- **Touch Target**: Minimum `48 x 48 dp` (atau `44 x 44 dp` dengan `hitSlop` di React Native) dan jarak antar kontrol minimal `8 dp`.

### Border Radius
- **Chip Kategori / Preset**: `8px`.
- **Tombol & Input Field**: `12px`.
- **Kartu Produk (`BarangCard`)**: `16px` (`overflow: 'hidden'` / `clip: true`).
- **Modal Bottom Sheet & Alert Dialog**: `24px` (Bottom Sheet: `[24, 24, 0, 0]`).
- **Badge Stok / Pill Status**: `999px`.

### Elevation (Expo React Native)
- **Flat (Default)**: `elevation: 0` (kartu barang memakai border `1px #E5DED2`, Bottom Tab Bar memakai hairline border atas `0.5px #E5DED2`).
- **Modal Sheet / Dialog**: `elevation: 8` (Android) / `shadowColor: '#191816', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.14, shadowRadius: 20` (iOS) di atas scrim `#00000066`.

---

## 5. Iconography (`https://icons.expo.fyi/` · `@expo/vector-icons`)

Seluruh ikon UI wajib menggunakan paket resmi **`@expo/vector-icons`** (referensi direktori: `https://icons.expo.fyi/`), dengan family utama **`Ionicons`** karena menyediakan pasangan konsisten **`-outline`** (state default/inaktif) dan **filled** (state aktif pada Minimalist iOS Bottom Tab Bar). Dilarang menggunakan emoji atau karakter Unicode sebagai pengganti ikon UI.

| Fungsi UI | Family (`@expo/vector-icons`) | Nama Ikon (Inactive / Default) | Nama Ikon (Active / Selected) | Ukuran |
|---|---|---|---|---|
| Tab Katalog | `Ionicons` | `storefront-outline` | `storefront` | `24px` |
| Tab Jual / Kamera (Penjual) | `Ionicons` | `camera-outline` | `camera` | `24px` |
| Tab Pesanan (Penjual & Pembeli) | `Ionicons` | `receipt-outline` | `receipt` | `24px` |
| Tombol Profil Header (Top App Bar) | `Ionicons` | `person-circle-outline` | `person-circle` | `26px` |
| Tab Akun / Profil | `Ionicons` | `person-outline` | `person` | `24px` |
| Pencarian | `Ionicons` | `search-outline` | - | `20px` |
| Filter Harga (Tombol) | `Ionicons` | `options-outline` | `options` | `20px` |
| Kembali | `Ionicons` | `arrow-back` | - | `24px` |
| Role Card Pembeli | `Ionicons` | `bag-handle-outline` | `bag-handle` | `20px` |
| Tutup / Reset Filter | `Ionicons` | `close` | - | `20px` |
| Flash Kamera | `Ionicons` | `flash-outline` | `flash` | `22px` |
| Ulangi Foto | `Ionicons` | `refresh-outline` | - | `18px` |
| Konfirmasi / Centang | `Ionicons` | `checkmark` | `checkmark-circle` | `18px` |
| Edit Barang | `Ionicons` | `create-outline` | - | `18px` |
| Hapus Barang | `Ionicons` | `trash-outline` | - | `18px` |
| Validasi Error | `Ionicons` | `alert-circle-outline` | - | `18px` |
| Email / Password | `Ionicons` | `mail-outline`, `lock-closed-outline` | - | `18px` |
| Toggle Password | `Ionicons` | `eye-outline` | `eye-off-outline` | `18px` |
| Keluar Akun | `Ionicons` | `log-out-outline` | - | `20px` |
| Keranjang Belanja | `Ionicons` | `cart-outline` | `cart` | `24px` |
| Lokasi / Pengiriman | `Ionicons` | `location-outline` | - | `20px` |
| Pembayaran (QRIS / Transfer / COD) | `Ionicons` | `qr-code-outline`, `card-outline`, `cash-outline` | - | `20px` |
| Stepper Jumlah (+/-) | `Ionicons` | `remove`, `add` | - | `16px` |
| Hubungi Penjual (WA) | `Ionicons` | `logo-whatsapp` | - | `18px` |

---

## 6. Navigasi Bawah: Minimalist iOS Bottom Tab Bar (2 Role)

### Spesifikasi Visual & Layout
- **Gaya**: Minimalist iOS Tab Bar (`@react-navigation/bottom-tabs` / `expo-router` Tabs). Permukaan bersih `#FFFFFFF2`, border atas hairline `0.5px #E5DED2`, tanpa drop shadow berat dan tanpa kapsul/pill latar di belakang ikon.
- **Dimensi**: Tinggi bar `56px` + bottom safe area (`24px` pada kanvas `412x915`, dinamis via `useSafeAreaInsets().bottom` di Expo) = total `80px`.
- **Anatomi per Item Tab**: Kolom vertikal terpusat (`gap: 4px`), ikon `Ionicons` `24px` di atas + label `11px` (`lineHeight: 14`) di bawah. Area sentuh setiap tab minimal `80 x 56 dp` (melampaui batas minimum `48 x 48 dp`).
- **Warna State**:
  - **Active**: Ikon **filled** + label SemiBold `#24513B` (`9.07:1` di `#FFFFFF`).
  - **Inactive**: Ikon **`-outline`** + label Regular `#59554E` (`7.31:1` di `#FFFFFF`).
- **Indikator Filter Aktif (Pembeli)**: Tombol Filter Harga di sebelah search bar berubah warna aktif (`#24513B`) disertai `ActiveFilterBanner` di atas grid katalog saat filter rentang harga sedang diterapkan.

### Struktur Tab per Role (Tanpa Dead Tab)

| Role | Tab 1 | Tab 2 | Tab 3 | Tab 4 | Catatan |
|---|---|---|---|---|---|
| **Penjual** | `Katalog` (`storefront-outline` / `storefront`) | `Jual` (`camera-outline` / `camera`) | `Pesanan` (`receipt-outline` / `receipt`) | `Akun` (`person-outline` / `person`) | Tab `Jual` membuka Kamera Real-Time (`P02`); Tab `Pesanan` membuka daftar Pesanan Masuk (`P08`) untuk kelola status order pembeli. |
| **Pembeli** | `Katalog` (`storefront-outline` / `storefront`) | `Pesanan` (`receipt-outline` / `receipt`) | `Akun` (`person-outline` / `person`) | - | Tab `Pesanan` membuka daftar status pesanan Pembeli (`B10_Pesanan_Pembeli`). Tombol Filter Harga tetap di samping search bar Katalog, dan ikon Keranjang tetap di Top App Bar. |

### Aturan Visibilitas Tab Bar
- **Tampil**: Hanya pada layar utama tab (`P01`, `P01b`, `P07`, `P08`, `B01`, `B01b`, `B03`, `B04`, `B06`, `B10`).
- **Disembunyikan (`tabBarStyle: { display: 'none' }`)**: Pada layar auth (`A01`, `A02`), kamera (`P02`, `P03`), form (`P04a`, `P04b`), detail barang (`P05`, `B05`), dan alur transaksi (`B07`, `B08`, `B09`) agar fokus penuh pada aksi utama dan tidak memakan ruang vertikal.

---

## 7. Component Variants (Siap Slicing React Native & FigCraft)

1. **Top App Bar (Layar Katalog)**: Tinggi `60px`, padding horizontal `16px`. Kiri: Logo Brand `40 x 40 dp` + `PakeLagi` (`22px` Bold). Kanan: Pada Penjual menampilkan tombol ikon profil minimalis (`person-circle-outline`, `44 x 44 dp`); pada Pembeli menampilkan tombol **Keranjang (`cart-outline` + badge jumlah `#A34E2C`/`#FFFFFF`, `44 x 44 dp`)** berdampingan dengan ikon profil `person-circle-outline` (`gap: 4px`).
2. **Button** (tinggi tetap `48px`, radius `12px`, padding `0 20px`):
   - `Primary`: bg `#24513B`, teks `#FFFFFF` SemiBold (`Simpan Barang`, `Terapkan Filter`, `Gunakan Foto`).
   - `Outlined`: bg `#FFFFFF`, border `1px #857E73`, teks `#191816` SemiBold (`Reset`, `Ulangi Foto`, `Batal`, `Edit Barang`).
   - `Destructive`: bg `#B42318`, teks `#FFFFFF` (konfirmasi hapus di dialog) atau Outlined border `1px #B42318`, teks `#B42318` (`Hapus`, `Keluar Akun`).
   - `Disabled`: opacity `0.45`, non-clickable.
3. **Filter Chip** (tinggi `44px`, radius `8px`, padding `0 14px`):
   - `Default`: bg `#F2EDE4`, teks `#59554E`.
   - `Selected`: bg `#D8EAE0`, teks `#103222` SemiBold + ikon `Ionicons` `checkmark` (`16px`).
4. **InputField** (tinggi `52px`, radius `12px`, padding `0 14px`):
   - `Default`: bg `#FFFFFF`, border `1px #857E73`, placeholder `#59554E`.
   - `Focused`: border `1.5px #24513B`.
   - `Error`: border `1.5px #B42318`, teks merah `#B42318`, ikon `alert-circle-outline` di kanan, dan pesan helper `#B42318` tepat di bawah field (`Harga harus lebih dari Rp 0`, `Stok minimal 1`).
5. **BarangCard** (lebar `184px` / `flex: 1`, bg `#FFFFFF`, border `1px #E5DED2`, radius `16px`, `clip: true`):
   - Foto `foto_barang` rasio `4:3` penuh di atas (pill kategori tipis di pojok kiri atas).
   - Body padding `12px`, gap `6px`: `nama_barang` (maks 2 baris, `14/20` SemiBold), `harga` (`Rp 145.000`, `16/22` SemiBold tabular), dan badge stok (`Stok: 2` netral `#F2EDE4`/`#59554E`, atau `Stok: 1 tersisa` terracotta `#F9E4DA`/`#4D1E0B`).
6. **ActiveFilterBanner**: bg `#D8EAE0`, radius `12px`, padding `0 4px 0 14px`, tinggi `48px`, teks `#103222` (`Harga: Rp 50.000 - Rp 150.000 · 3 barang`), dan tombol reset `Ionicons` `close` dengan hit-area `44 x 44 dp`.
7. **Minimalist iOS Bottom Tab Bar**: Sesuai spesifikasi Bagian 6 (`height: 56 + safeAreaBottom`, border atas hairline `1px #E5DED2`, lebar tab rata/equal-width; 4 tab Penjual: `Katalog`, `Jual`, `Pesanan`, `Akun`; 3 tab Pembeli: `Katalog`, `Pesanan`, `Akun`).

---

## 8. User Flow 2 Role & Peta 24 Layar Lengkap

### Alur Autentikasi (`Page 02: Auth` · 2 Layar)
1. `A01_Login`: Logo Brand (`96 x 96 dp`), judul `Masuk ke PakeLagi`, dan subjudul rata tengah (*center-aligned*), diikuti input Email & Kata Sandi (Supabase Auth), kotak ringkas `Pilihan Peran Akun`, dan link ke Daftar.
2. `A02_Daftar_Pilih_Role`: Pilih kartu peran (**Penjual** dengan `storefront-outline` atau **Pembeli** dengan `bag-handle-outline`), input Nama Toko/Nama Lengkap, Email, Kata Sandi (min. 6 karakter), tombol `Daftar sebagai Penjual/Pembeli`.

### Alur Penjual (`Page 03: Sisi Penjual` · 10 Layar)
3. `P01_Katalog_Penjual`: Top App Bar (Logo `40px` + `PakeLagi` + tombol ikon profil `person-circle-outline`), search bar penuh (tanpa tombol Filter Harga agar fokus ke manajemen katalog Penjual), chip kategori (`Semua`, `Pakaian`, `Sepatu`, `Aksesoris`), grid 2 kolom `BarangCard`, dan **Minimalist iOS Bottom Tab Bar** (`Katalog` aktif, `Jual`, `Pesanan`, `Akun`).
4. `P01b_Empty_Katalog_Penjual`: State saat katalog toko kosong (`Belum ada barang di katalog` + tombol `+ Tambah Barang`) dengan Bottom Tab Bar aktif di `Katalog`.
5. `P02_Kamera_RealTime`: Full-screen darkroom `#111210` (tanpa tab bar), viewfinder kamera belakang real-time (`expo-camera`), frame guide `4:3`, tombol Tutup (`close`), toggle Flash (`flash-outline`), tombol shutter `72 x 72`.
6. `P03_Preview_Foto_Barang`: Full-screen `#111210`, pratinjau foto hasil jepretan, status `Foto terlihat jelas dan siap dipakai`, tombol `Ulangi Foto` & `Gunakan Foto`.
7. `P04a_Form_Tambah_Barang`: State normal/valid (preview `foto_barang` + tombol `Foto Ulang`, input `Nama Barang`, chip **`Kategori`** (`Pakaian`, `Sepatu`, `Aksesoris`), chip **`Kondisi`** (`Seperti Baru`, `Baik`, `Layak Pakai`), input **`Ukuran`** (`resize-outline`, `M / 41 / All Size`), `Harga (Rp)`, `Stok`, tombol `Simpan Barang` dengan `checkmark-circle-outline`).
8. `P04b_Form_Validasi_Error`: State error validasi angka positif ketat (`harga <= 0` atau `stok <= 0`) pada form yang sama (lengkap dengan kriteria Kategori, Kondisi, Ukuran), border merah, helper `Harga harus lebih dari Rp 0` & `Stok minimal 1`, plus banner ringkasan error.
9. `P05_Detail_Penjual`: Foto besar `412 x 340` bersih tanpa overlay, badge kriteria lengkap (kategori, stok, kondisi, ukuran), `nama_barang`, `harga`, deskripsi kondisi, metadata, dan bar aksi bawah `Hapus` & `Edit Barang` (tanpa tab bar).
10. `P05b_Dialog_Konfirmasi_Hapus`: AlertDialog di atas scrim (`Hapus barang ini?`, tombol `Batal` & `Hapus` merah).
11. `P07_Akun_Penjual`: Profil Penjual (nama toko, email, badge peran `Penjual`, ringkasan jumlah produk, dan tombol `Keluar Akun` outlined merah) dengan Bottom Tab Bar aktif di `Akun`.
12. `P08_Pesanan_Masuk`: Halaman **Pesanan Masuk** untuk Penjual dengan Bottom Tab Bar aktif di `Pesanan`. Menampilkan filter tab status (`Semua`, `Menunggu`, `Diproses`, `Selesai`) dan daftar kartu pesanan dari pembeli (ID pesanan, nama pembeli, rincian barang & qty, total bayar, metode pembayaran QRIS/Transfer/COD + ikon, info pengiriman Alamat/COD + `location-outline`, status badge, serta tombol aksi ubah status: `Proses Pesanan` (`cube-outline`) -> `Tandai Selesai` (`checkmark-done-outline`)).

### Alur Pembeli (`Page 04: Sisi Pembeli` · 12 Layar)
13. `B01_Katalog_Pembeli`: Top App Bar (Logo `40px` + `PakeLagi` + tombol Keranjang `cart-outline` dengan badge + tombol profil `person-circle-outline`), search & tombol Filter Harga, chip kategori, grid 2 kolom `BarangCard`, dan **Minimalist iOS Bottom Tab Bar** (`Katalog` aktif, `Pesanan`, `Akun`).
14. `B01b_Loading_Skeleton_Katalog`: Skeleton 2 kolom (`#E5DED2` / `#F2EDE4`) dengan label status `Memuat katalog barang...` dan Bottom Tab Bar.
15. `B02_Filter_Rentang_Harga`: Modal Bottom Sheet (`Harga Minimum`, `Harga Maksimum`, preset cepat `< Rp 50rb`, `Rp 50rb - 150rb`, `> Rp 150rb`, tombol `Reset` & `Terapkan Filter`).
16. `B02b_Filter_Error_State`: State error saat `min > max` atau input `<= 0` dengan border merah dan pesan `Harga minimum tidak boleh lebih besar dari harga maksimum.`
17. `B03_Katalog_Terfilter`: Katalog + `ActiveFilterBanner` + tombol filter ter-highlight hijau + Bottom Tab Bar (`Katalog`, `Pesanan`, `Akun`).
18. `B04_Empty_State_Filter`: Empty state filter (`Tidak ada barang di rentang harga ini` + tombol `Reset Filter`) + Bottom Tab Bar.
19. `B05_Detail_Pembeli`: Detail barang versi Pembeli dengan chip kriteria lengkap (**Kategori**, **Kondisi**: `Seperti Baru` / `Baik` / `Layak Pakai`, **Ukuran**, **Stok**), foto bersih tanpa overlay, dan bar aksi bawah: `Chat Penjual` (outlined) + **`+ Keranjang`** (primary `cart-outline`, validasi `qty <= stok`).
20. `B06_Akun_Pembeli`: Profil Pembeli (nama, email, badge peran `Pembeli`, dan tombol `Keluar Akun`) dengan Bottom Tab Bar aktif di `Akun`.
21. `B07_Keranjang_Belanja`: Header `arrow-back` + `Keranjang (2)`, daftar item dengan checkbox, foto `4:3`, kriteria kondisi/ukuran, stepper `-` / `qty` / `+` (validasi batas stok), tombol hapus `trash-outline`, dan bottom bar sticky (`Total` + tombol `Checkout`).
22. `B08_Checkout_Pembayaran`: Header `arrow-back` + `Checkout`, pilih metode pengiriman (`Antar Alamat` / `COD Ketemuan`) + alamat, pilih metode pembayaran (`QRIS` / `Transfer Bank` / `COD`), ringkasan biaya (`Subtotal`, `Ongkir`, `Total Bayar`), dan tombol `Bayar Sekarang`.
23. `B09_Pesanan_Berhasil`: Layar konfirmasi pesanan berhasil (`checkmark-circle-outline` hijau), ringkasan nomor pesanan, metode bayar, total, dan tombol `Kembali ke Katalog` + `Lihat Pesanan`.
24. `B10_Pesanan_Pembeli`: Halaman **Pesanan Saya** untuk Pembeli (Bottom Tab Bar aktif di `Pesanan`). Menampilkan filter tab status (`Semua`, `Menunggu`, `Diproses`, `Selesai`) dan daftar pesanan Pembeli (ID pesanan, nama toko, rincian item, metode bayar & kirim, total bayar, badge status `Menunggu Pembayaran` / `Diproses` / `Selesai`, serta tombol aksi kontekstual `Bayar QRIS` / `Chat Penjual`).

---

## 9. Standar Copywriting UMKM Indonesia (Anti-Slop)

- **Format Rupiah**: Selalu `Rp 50.000` (spasi setelah `Rp` + titik pemisah ribuan).
- **Bahasa Natural**: Hindari istilah database (`nama_barang`, `foto_barang`) dan istilah programmer (`angka positif (> 0)`, `tombol rana`, `~320 KB`) pada teks pengguna.
- **Placeholder Jujur**: Gunakan `nama@email.com`, `Masukkan kata sandi`, `Contoh: Toko Preloved Rina` (jangan isi input kosong dengan data fiktif seolah terisi).
- **Tanpa Em Dash**: Gunakan titik dua (`:`), koma, atau titik sebagai pemisah kalimat.

---

## 10. Panduan Eksekusi di MCP FigCraft

- **Dokumen Utama**: `design/umkm_preloved_ui.figcraft` (4 halaman, 24 layar).
  1. `01 Design System`: Logo Brand Showcase, Color Tokens (WCAG AA), Typography Scale (`Maison Neue`), `@expo/vector-icons` (`Ionicons`) Reference, Core Components (termasuk komponen `Minimalist iOS Bottom Tab Bar` versi Penjual 4 tab & Pembeli 3 tab).
  2. `02 Auth (Login & Daftar)`: `A01`, `A02` (gunakan gambar logo brand asli `96x96` di `A01`).
  3. `03 Sisi Penjual (Seller)`: 10 layar (`P01`, `P01b`, `P02`, `P03`, `P04a`, `P04b`, `P05`, `P05b`, `P07_Akun_Penjual`, `P08_Pesanan_Masuk`) dengan Minimalist iOS Bottom Tab Bar (`Katalog`, `Jual`, `Pesanan`, `Akun`) — fitur filter harga difokuskan pada sisi Pembeli saja.
  4. `04 Sisi Pembeli (Buyer)`: 12 layar (`B01`, `B01b`, `B02`, `B02b`, `B03`, `B04`, `B05`, `B06_Akun_Pembeli`, `B07_Keranjang_Belanja`, `B08_Checkout_Pembayaran`, `B09_Pesanan_Berhasil`, `B10_Pesanan_Pembeli`) dengan Minimalist iOS Bottom Tab Bar (`Katalog`, `Pesanan`, `Akun`).
- **Aturan Teknis**: Gunakan `batch` + Auto Layout (`$ref`), format warna `#RRGGBB`/`#RRGGBBAA`, verifikasi wajib lewat `inspect_document` + `screenshot` batched per halaman, lalu `save_file` dan `export` PNG (`scale: 2`) ke `design/exports/`.
