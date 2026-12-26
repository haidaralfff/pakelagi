// Token Design System PakeLagi (Warm Curated Boutique · Tactile Mobile Commerce).
// Seluruh warna, jarak, sudut, bayangan, dan tipografi mengacu langsung pada DESIGN.md.

import { Platform, type TextStyle, type ViewStyle } from 'react-native';

// ============================================================================
// 1. PALET WARNA (TERVERIFIKASI KONTRAS WCAG AA)
// ============================================================================
export const colors = {
  // Permukaan netral hangat agar warna asli foto barang preloved tetap akurat
  bgBase: '#FAF7F2',
  bgCard: '#FFFFFF',
  bgSubtle: '#F2EDE4',

  // Garis pemisah dan batas kontrol form
  borderDivider: '#E5DED2',
  borderControl: '#857E73',

  // Hirarki warna teks
  textPrimary: '#191816',
  textSecondary: '#59554E',

  // Aksen utama hijau hutan untuk tombol utama, tab aktif, dan filter aktif
  primary: '#24513B',
  onPrimary: '#FFFFFF',
  primarySoft: '#D8EAE0',
  onPrimarySoft: '#103222',

  // Warna khas logo brand (hanya untuk identitas visual, bukan teks kecil)
  brandEmerald: '#139B5A',
  brandMint: '#B5E5C8',

  // Aksen sekunder terakota untuk penanda stok terbatas dan badge keranjang
  secondary: '#A34E2C',
  secondarySoft: '#F9E4DA',
  onSecondarySoft: '#4D1E0B',

  // Warna status validasi gagal dan aksi berbahaya (hapus / keluar akun)
  error: '#B42318',
  errorSoft: '#FEE4E2',
  onErrorSoft: '#55160C',

  // Warna status sukses simpan dan foto siap dipakai
  success: '#1B6B46',
  successSoft: '#DCFCE7',

  // Permukaan khusus layar kamera, tab bar transparan, dan lapisan gelap modal
  cameraDarkroom: '#111210',
  tabbarSurface: '#FFFFFFF2',
  scrim: '#00000066',
} as const;

// ============================================================================
// 2. SKALA SPASI & LAYOUT (KELIPATAN 4PT)
// ============================================================================
export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

// Ukuran standar area sentuh dan tata letak layar agar nyaman dijangkau satu jempol
export const layout = {
  screenMargin: 16,
  gridGutter: 12,
  listBottomPadding: 96,
  topAppBarHeight: 60,
  tabBarHeight: 56,
  touchTargetMinHeight: 48,
  touchTargetMinWidth: 48,
  touchTargetMinGap: 8,
  iconButtonSize: 44,
} as const;

// ============================================================================
// 3. BORDER RADIUS
// ============================================================================
export const radius = {
  sm: 8, // Chip kategori & preset filter
  md: 12, // Tombol, input field, banner filter aktif
  lg: 16, // Kartu barang (BarangCard)
  sheet: 24, // Modal bottom sheet & alert dialog
  pill: 999, // Badge stok & kapsul status
} as const;

// ============================================================================
// 4. ELEVATION & SHADOW (FLAT CARDS, LAYERED CONTROLS)
// ============================================================================
export const shadows: Record<'flat' | 'sheet' | 'dialog', ViewStyle> = {
  // Default datar untuk kartu produk (cukup gunakan border 1px borderDivider)
  flat: {
    elevation: 0,
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  // Bayangan halus khusus untuk Modal Bottom Sheet di atas scrim
  sheet: {
    elevation: 8,
    shadowColor: '#191816',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
  },
  // Bayangan halus khusus untuk Alert Dialog konfirmasi
  dialog: {
    elevation: 8,
    shadowColor: '#191816',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
  },
};

// ============================================================================
// 5. TIPOGRAFI (KOMBINASI FRAUNCES DISPLAY SERIF + PLUS JAKARTA SANS UI)
// ============================================================================
// - Fraunces (SemiBold / Bold): karakter editorial hangat khusus wordmark & judul layar.
// - Plus Jakarta Sans (Regular / Medium / SemiBold / Bold): sans-serif ergonomis karya desainer
//   Indonesia (Tokotype) untuk harga tabular, kartu barang, formulir, tombol, dan isi teks.

// Nama font resmi yang dimuat lewat expo-font di src/app/_layout.tsx
export const fontFamilies = {
  displaySemiBold: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
  sansRegular: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemiBold: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
} as const;

// Alias kompatibilitas bila ada referensi lama
export const maisonNeueFonts = {
  book: fontFamilies.sansRegular,
  demi: fontFamilies.sansSemiBold,
  bold: fontFamilies.sansBold,
} as const;

// Font cadangan per platform untuk fallback web
const fallbackSans = Platform.select({
  ios: fontFamilies.sansRegular,
  android: fontFamilies.sansRegular,
  web: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
  default: fontFamilies.sansRegular,
});

// Helper untuk memilih family font secara konsisten
export function getFontFamily(
  weight: keyof typeof maisonNeueFonts,
  useCustomFont = true
): string | undefined {
  if (useCustomFont) {
    return maisonNeueFonts[weight];
  }
  return fallbackSans;
}

// Skala tipografi standar PakeLagi (tanpa fontWeight ganda agar bobot font kustom akurat di iOS & Android)
export const typography = {
  // Wordmark brand PakeLagi di Top App Bar (Fraunces Bold hangat)
  brandWordmark: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.4,
  } satisfies TextStyle,

  // Harga sorotan utama di halaman Detail Barang (angka tabular lurus)
  displayPrice: {
    fontFamily: fontFamilies.sansBold,
    fontSize: 26,
    lineHeight: 34,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  } satisfies TextStyle,

  // Judul header layar dengan tombol kembali di tengah (Detail Barang, Keranjang, Checkout, Form Barang)
  topBarTitle: {
    fontFamily: fontFamilies.displaySemiBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
  } satisfies TextStyle,

  // Judul utama layar Auth, header halaman, dan layar konfirmasi (Fraunces Bold)
  screenTitle: {
    fontFamily: fontFamilies.displayBold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.4,
  } satisfies TextStyle,

  // Subjudul seksi, judul Modal Bottom Sheet, dan judul Alert Dialog
  sectionTitle: {
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.2,
  } satisfies TextStyle,

  // Harga di kartu katalog (Bold + tabular agar langsung kontras dengan nama barang)
  cardPrice: {
    fontFamily: fontFamilies.sansBold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  } satisfies TextStyle,

  // Nama barang pada kartu katalog & judul item daftar (Medium agar rapi di 2 baris)
  cardTitle: {
    fontFamily: fontFamilies.sansMedium,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
  } satisfies TextStyle,

  // Teks tombol aksi utama & sekunder
  button: {
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
  } satisfies TextStyle,

  // Isi teks umum, deskripsi barang, dan nilai input (leading lega 1.5x untuk keterbacaan Bahasa Indonesia)
  body: {
    fontFamily: fontFamilies.sansRegular,
    fontSize: 14,
    lineHeight: 21,
    letterSpacing: 0,
  } satisfies TextStyle,

  // Label input form, badge status, dan chip terpilih
  label: {
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
  } satisfies TextStyle,

  // Metadata sekunder, teks bantu, dan keterangan ringkas
  caption: {
    fontFamily: fontFamilies.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: 0,
  } satisfies TextStyle,

  // Label tab aktif pada Minimalist iOS Bottom Tab Bar
  tabLabelActive: {
    fontFamily: fontFamilies.sansSemiBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.1,
  } satisfies TextStyle,

  // Label tab tidak aktif pada Minimalist iOS Bottom Tab Bar
  tabLabelInactive: {
    fontFamily: fontFamilies.sansMedium,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0,
  } satisfies TextStyle,
} as const;

// Objek gabungan agar mudah diimpor sekaligus sebagai `theme`
export const theme = {
  colors,
  spacing,
  layout,
  radius,
  shadows,
  typography,
  fontFamilies,
  maisonNeueFonts,
} as const;

export type Theme = typeof theme;
