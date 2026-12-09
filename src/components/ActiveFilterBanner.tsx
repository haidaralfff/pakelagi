// Komponen banner penanda filter aktif di atas grid katalog Pembeli.
// Menampilkan ringkasan rentang harga beserta tombol silang (reset) dengan area sentuh 44x44dp.

import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { formatRupiah } from '@/lib/format';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';

export interface ActiveFilterBannerProps {
  // Teks ringkasan khusus; jika kosong akan disusun otomatis dari minPrice/maxPrice/resultCount
  label?: string;
  // Batas harga minimum filter (opsional)
  minPrice?: number | null;
  // Batas harga maksimum filter (opsional)
  maxPrice?: number | null;
  // Jumlah barang yang cocok dengan filter aktif (opsional)
  resultCount?: number;
  // Fungsi untuk menghapus / mereset filter aktif
  onReset: () => void;
  // Gaya tambahan untuk mengatur jarak dari luar
  style?: StyleProp<ViewStyle>;
}

// Menyusun teks ringkasan filter harga yang natural dalam Bahasa Indonesia
function buildFilterSummary(
  minPrice?: number | null,
  maxPrice?: number | null,
  resultCount?: number
): string {
  let rentangText = 'Filter aktif';

  if (minPrice != null && maxPrice != null) {
    rentangText = `Harga: ${formatRupiah(minPrice)} - ${formatRupiah(maxPrice)}`;
  } else if (minPrice != null) {
    rentangText = `Harga mulai ${formatRupiah(minPrice)}`;
  } else if (maxPrice != null) {
    rentangText = `Harga maksimal ${formatRupiah(maxPrice)}`;
  }

  if (typeof resultCount === 'number') {
    return `${rentangText} · ${resultCount} barang`;
  }

  return rentangText;
}

export function ActiveFilterBanner({
  label,
  minPrice,
  maxPrice,
  resultCount,
  onReset,
  style,
}: ActiveFilterBannerProps) {
  const summaryText =
    label ?? buildFilterSummary(minPrice, maxPrice, resultCount);

  return (
    <View style={[styles.container, style]}>
      <Text numberOfLines={1} style={styles.text}>
        {summaryText}
      </Text>

      {/* Tombol reset filter dengan area sentuh 44x44dp sesuai standar aksesibilitas */}
      <Pressable
        onPress={onReset}
        accessibilityRole="button"
        accessibilityLabel="Reset filter harga"
        style={({ pressed }) => [styles.resetButton, pressed && styles.pressed]}
      >
        <Ionicons name="close" size={20} color={colors.onPrimarySoft} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: layout.touchTargetMinHeight,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingLeft: 14,
    paddingRight: spacing.xxs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  text: {
    ...typography.label,
    color: colors.onPrimarySoft,
    flex: 1,
  },
  resetButton: {
    width: layout.iconButtonSize,
    height: layout.iconButtonSize,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
