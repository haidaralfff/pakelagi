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
// 5. TIPOGRAFI (MAISON NEUE BOOK / DEMI / BOLD + FALLBACK AMAN)
// ============================================================================

// Nama font resmi jika file .otf/.ttf Maison Neue dimuat lewat expo-font
export const maisonNeueFonts = {
  book: 'MaisonNeue-Book',
  demi: 'MaisonNeue-Demi',
  bold: 'MaisonNeue-Bold',
} as const;

// Font cadangan per platform agar aplikasi tetap bersih bila file font kustom belum ditambahkan
const fallbackSans = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  web: '"Maison Neue", "Inter", system-ui, -apple-system, sans-serif',
  default: 'System',
});

// Helper untuk memilih family font sesuai status pemuatan Maison Neue
export function getFontFamily(
  weight: keyof typeof maisonNeueFonts,
  useCustomMaisonNeue = false
): string | undefined {
  if (useCustomMaisonNeue) {
    return maisonNeueFonts[weight];
  }
  return fallbackSans;
}

// Skala tipografi standar PakeLagi (angka harga wajib tabular agar lurus sejajar)
export const typography = {
  displayPrice: {
    fontFamily: fallbackSans,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.48,
    fontVariant: ['tabular-nums'],
  } satisfies TextStyle,

  screenTitle: {
    fontFamily: fallbackSans,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.44,
  } satisfies TextStyle,

  sectionTitle: {
    fontFamily: fallbackSans,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.16,
  } satisfies TextStyle,

  cardPrice: {
    fontFamily: fallbackSans,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.16,
    fontVariant: ['tabular-nums'],
  } satisfies TextStyle,

  cardTitle: {
    fontFamily: fallbackSans,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    letterSpacing: 0,
  } satisfies TextStyle,

  button: {
    fontFamily: fallbackSans,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    letterSpacing: 0,
  } satisfies TextStyle,

  body: {
    fontFamily: fallbackSans,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    letterSpacing: 0,
  } satisfies TextStyle,

  label: {
    fontFamily: fallbackSans,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.12,
  } satisfies TextStyle,

  caption: {
    fontFamily: fallbackSans,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
    letterSpacing: 0,
  } satisfies TextStyle,

  tabLabelActive: {
    fontFamily: fallbackSans,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    letterSpacing: 0,
  } satisfies TextStyle,

  tabLabelInactive: {
    fontFamily: fallbackSans,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '400',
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
  maisonNeueFonts,
} as const;

export type Theme = typeof theme;
