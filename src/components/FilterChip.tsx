// Komponen chip pilihan untuk kategori, kondisi barang, dan preset rentang harga.
// Tinggi 44dp, radius 8px, otomatis menampilkan ikon centang Ionicons saat terpilih.

import { Ionicons } from '@expo/vector-icons';
import React, { type ComponentProps } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, fontFamilies, radius, typography } from '@/theme/tokens';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface FilterChipProps {
  // Teks yang ditampilkan pada chip (contoh: "Pakaian", "Rp 50rb - 150rb")
  label: string;
  // Status apakah chip sedang dipilih
  selected?: boolean;
  // Fungsi yang dipanggil ketika chip ditekan
  onPress?: () => void;
  // Ikon opsional di sebelah kiri saat chip tidak sedang terpilih
  leftIcon?: IoniconName;
  // Nonaktifkan interaksi chip jika diperlukan
  disabled?: boolean;
  // Gaya tambahan dari luar komponen
  style?: StyleProp<ViewStyle>;
}

export function FilterChip({
  label,
  selected = false,
  onPress,
  leftIcon,
  disabled = false,
  style,
}: FilterChipProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      // Tambah hitSlop vertikal 2dp agar total area sentuh memenuhi batas aman 48dp
      hitSlop={{ top: 2, bottom: 2, left: 2, right: 2 }}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.chip,
        selected ? styles.chipSelected : styles.chipDefault,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {/* Tampilkan centang hijau tua saat chip terpilih sesuai spesifikasi DESIGN.md */}
      {selected ? (
        <Ionicons name="checkmark" size={16} color={colors.onPrimarySoft} />
      ) : leftIcon ? (
        <Ionicons name={leftIcon} size={16} color={colors.textSecondary} />
      ) : null}

      <Text
        numberOfLines={1}
        style={[
          styles.label,
          selected ? styles.labelSelected : styles.labelDefault,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 44,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chipDefault: {
    backgroundColor: colors.bgSubtle,
  },
  chipSelected: {
    backgroundColor: colors.primarySoft,
  },
  label: {
    ...typography.label,
  },
  labelDefault: {
    fontFamily: fontFamilies.sansMedium,
    color: colors.textSecondary,
  },
  labelSelected: {
    fontFamily: fontFamilies.sansSemiBold,
    color: colors.onPrimarySoft,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.45,
  },
});
