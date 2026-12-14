// Komponen header atas (Top App Bar) untuk layar katalog PakeLagi.
// Kiri: logo brand 40x40dp + wordmark "PakeLagi" (jarak 10px).
// Kanan: ikon profil (Penjual) atau ikon keranjang ber-badge + ikon profil (Pembeli).

import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  colors,
  fontFamilies,
  layout,
  radius,
  spacing,
  typography,
} from '@/theme/tokens';

// Muat aset logo brand PakeLagi secara statis agar langsung tampil tanpa jeda jaringan
const brandLogoSource = require('../../assets/images/brand-logo.png');

export type AppUserRole = 'penjual' | 'pembeli';

export interface TopAppBarProps {
  // Peran pengguna saat ini untuk menentukan ikon aksi di sisi kanan
  role: AppUserRole;
  // Judul wordmark di sebelah logo (default: "PakeLagi")
  title?: string;
  // Jumlah item di keranjang belanja (hanya ditampilkan untuk role pembeli)
  cartCount?: number;
  // Fungsi saat tombol keranjang ditekan
  onCartPress?: () => void;
  // Fungsi saat tombol profil ditekan
  onProfilePress?: () => void;
  // Tampilkan tombol aksi di sisi kanan header (default: true)
  showRightActions?: boolean;
  // Tambahkan padding safe area atas secara otomatis bila dipasang di puncak layar
  includeSafeAreaTop?: boolean;
  // Tampilkan garis pemisah tipis di bagian bawah header
  showBottomBorder?: boolean;
  // Gaya tambahan untuk wadah luar
  style?: StyleProp<ViewStyle>;
}

export function TopAppBar({
  role,
  title = 'PakeLagi',
  cartCount = 0,
  onCartPress,
  onProfilePress,
  showRightActions = true,
  includeSafeAreaTop = false,
  showBottomBorder = false,
  style,
}: TopAppBarProps) {
  const insets = useSafeAreaInsets();

  // Batasi tampilan angka badge maksimal "99+" agar tetap rapi di lingkaran kecil
  const formattedBadge = cartCount > 99 ? '99+' : String(cartCount);

  return (
    <View
      style={[
        styles.wrapper,
        includeSafeAreaTop && { paddingTop: insets.top },
        showBottomBorder && styles.bottomBorder,
        style,
      ]}
    >
      <View style={styles.bar}>
        {/* Sisi kiri: logo brand PakeLagi (40x40dp, rasio 1:1 tanpa bayangan) + wordmark */}
        <View style={styles.brandGroup}>
          <Image
            source={brandLogoSource}
            style={styles.logo}
            contentFit="contain"
            accessibilityLabel="Logo PakeLagi"
          />
          <Text numberOfLines={1} style={styles.wordmark}>
            {title}
          </Text>
        </View>

        {/* Sisi kanan: tombol aksi sesuai role (Keranjang hanya untuk Pembeli) */}
        {showRightActions ? (
          <View style={styles.actionsGroup}>
            {role === 'pembeli' ? (
              <Pressable
                onPress={onCartPress}
                accessibilityRole="button"
                accessibilityLabel={
                  cartCount > 0
                    ? `Keranjang belanja, ${cartCount} barang`
                    : 'Keranjang belanja'
                }
                style={({ pressed }) => [
                  styles.iconButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="cart-outline"
                  size={24}
                  color={colors.textPrimary}
                />
                {cartCount > 0 ? (
                  <View style={styles.cartBadge}>
                    <Text style={styles.cartBadgeText}>{formattedBadge}</Text>
                  </View>
                ) : null}
              </Pressable>
            ) : null}

            <Pressable
              onPress={onProfilePress}
              accessibilityRole="button"
              accessibilityLabel="Buka profil akun"
              style={({ pressed }) => [
                styles.iconButton,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="person-circle-outline"
                size={26}
                color={colors.textPrimary}
              />
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: colors.bgBase,
    width: '100%',
  },
  bottomBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderDivider,
  },
  bar: {
    height: layout.topAppBarHeight,
    paddingHorizontal: layout.screenMargin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  logo: {
    width: 40,
    height: 40,
  },
  wordmark: {
    ...typography.brandWordmark,
    color: colors.textPrimary,
  },
  actionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  iconButton: {
    width: layout.iconButtonSize,
    height: layout.iconButtonSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pressed: {
    opacity: 0.65,
  },
  cartBadge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: {
    fontFamily: fontFamilies.sansBold,
    color: colors.onPrimary,
    fontSize: 10,
    lineHeight: 12,
    fontVariant: ['tabular-nums'],
  },
});
