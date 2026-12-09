// Komponen tombol utama PakeLagi dengan tinggi tetap 48dp dan radius 12px.
// Mendukung 4 varian sesuai DESIGN.md: primary, outlined, destructive, dan destructiveOutlined.

import { Ionicons } from '@expo/vector-icons';
import React, { type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, layout, radius, spacing, typography } from '@/theme/tokens';

// Tipe nama ikon Ionicons agar selalu aman secara TypeScript
export type IoniconName = ComponentProps<typeof Ionicons>['name'];

// Varian tampilan tombol yang tersedia pada Design System PakeLagi
export type ButtonVariant =
  | 'primary'
  | 'outlined'
  | 'destructive'
  | 'destructiveOutlined';

export interface ButtonProps {
  // Teks label yang ditampilkan di dalam tombol
  label: string;
  // Fungsi yang dipanggil saat tombol ditekan
  onPress?: () => void;
  // Gaya visual tombol (default: primary hijau hutan)
  variant?: ButtonVariant;
  // Nonaktifkan tombol (opacity turun ke 0.45 dan tidak bisa diklik)
  disabled?: boolean;
  // Tampilkan indikator muat saat sedang menyimpan/memproses data
  loading?: boolean;
  // Ikon opsional di sebelah kiri teks
  leftIcon?: IoniconName;
  // Ikon opsional di sebelah kanan teks
  rightIcon?: IoniconName;
  // Jika true, tombol melebar memenuhi seluruh lebar wadahnya
  fullWidth?: boolean;
  // Gaya tambahan untuk mengatur margin atau flex dari luar
  style?: StyleProp<ViewStyle>;
  // Label aksesibilitas untuk pembaca layar
  accessibilityLabel?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  style,
  accessibilityLabel,
}: ButtonProps) {
  // Tombol dianggap nonaktif jika disabled bernilai true atau sedang loading
  const isNonInteractive = disabled || loading;

  // Tentukan warna teks dan ikon sesuai varian tombol
  const foregroundColor =
    variant === 'primary' || variant === 'destructive'
      ? colors.onPrimary
      : variant === 'destructiveOutlined'
        ? colors.error
        : colors.textPrimary;

  return (
    <Pressable
      onPress={onPress}
      disabled={isNonInteractive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isNonInteractive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        variantStyles[variant],
        fullWidth && styles.fullWidth,
        // Efek sentuhan ringan agar terasa responsif saat ditekan jari
        pressed && !isNonInteractive && styles.pressed,
        // Opacity 0.45 saat dinonaktifkan sesuai panduan DESIGN.md
        isNonInteractive && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={foregroundColor} />
      ) : (
        <>
          {leftIcon ? (
            <Ionicons name={leftIcon} size={18} color={foregroundColor} />
          ) : null}
          <Text
            numberOfLines={1}
            style={[styles.label, { color: foregroundColor }]}
          >
            {label}
          </Text>
          {rightIcon ? (
            <Ionicons name={rightIcon} size={18} color={foregroundColor} />
          ) : null}
        </>
      )}
    </Pressable>
  );
}

// Gaya khusus untuk masing-masing varian tombol
const variantStyles: Record<ButtonVariant, ViewStyle> = {
  primary: {
    backgroundColor: colors.primary,
    borderWidth: 0,
  },
  outlined: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderControl,
  },
  destructive: {
    backgroundColor: colors.error,
    borderWidth: 0,
  },
  destructiveOutlined: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.error,
  },
};

const styles = StyleSheet.create({
  base: {
    minHeight: layout.touchTargetMinHeight,
    height: layout.touchTargetMinHeight,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  fullWidth: {
    width: '100%',
  },
  label: {
    ...typography.button,
  },
  pressed: {
    opacity: 0.86,
  },
  disabled: {
    opacity: 0.45,
  },
});
