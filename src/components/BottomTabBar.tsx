// Komponen Minimalist iOS Bottom Tab Bar berbasis role (Penjual: 4 tab, Pembeli: 3 tab).
// Permukaan putih transparan #FFFFFFF2, garis atas hairline, ikon Ionicons outline/filled,
// dan tinggi bar 56dp + bottom safe area dinamis sesuai DESIGN.md Bagian 6.

import { Ionicons } from '@expo/vector-icons';
import React, { type ComponentProps } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, spacing, typography } from '@/theme/tokens';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

// Peran pengguna yang menentukan daftar tab navigasi bawah
export type TabUserRole = 'penjual' | 'pembeli';

// Kunci tab yang tersedia di aplikasi PakeLagi
export type TabKey = 'katalog' | 'jual' | 'pesanan' | 'akun';

// Definisi item tab beserta pasangan ikon non-aktif (-outline) dan aktif (filled)
export interface BottomTabItem {
  key: TabKey;
  label: string;
  inactiveIcon: IoniconName;
  activeIcon: IoniconName;
}

// Daftar 4 tab untuk Penjual (Katalog · Jual · Pesanan · Akun)
const SELLER_TABS: readonly BottomTabItem[] = [
  {
    key: 'katalog',
    label: 'Katalog',
    inactiveIcon: 'storefront-outline',
    activeIcon: 'storefront',
  },
  {
    key: 'jual',
    label: 'Jual',
    inactiveIcon: 'camera-outline',
    activeIcon: 'camera',
  },
  {
    key: 'pesanan',
    label: 'Pesanan',
    inactiveIcon: 'receipt-outline',
    activeIcon: 'receipt',
  },
  {
    key: 'akun',
    label: 'Akun',
    inactiveIcon: 'person-outline',
    activeIcon: 'person',
  },
];

// Daftar 3 tab untuk Pembeli (Katalog · Pesanan · Akun) tanpa dead tab
const BUYER_TABS: readonly BottomTabItem[] = [
  {
    key: 'katalog',
    label: 'Katalog',
    inactiveIcon: 'storefront-outline',
    activeIcon: 'storefront',
  },
  {
    key: 'pesanan',
    label: 'Pesanan',
    inactiveIcon: 'receipt-outline',
    activeIcon: 'receipt',
  },
  {
    key: 'akun',
    label: 'Akun',
    inactiveIcon: 'person-outline',
    activeIcon: 'person',
  },
];

// Helper untuk mengambil daftar tab sesuai peran pengguna
export function getTabsByRole(role: TabUserRole): readonly BottomTabItem[] {
  return role === 'penjual' ? SELLER_TABS : BUYER_TABS;
}

export interface BottomTabBarProps {
  // Peran pengguna saat ini ('penjual' atau 'pembeli')
  role: TabUserRole;
  // Tab yang sedang aktif
  activeTab: TabKey;
  // Fungsi callback ketika pengguna menekan salah satu tab
  onTabPress: (tab: TabKey) => void;
  // Tambahkan padding safe area bawah otomatis (default: true)
  includeSafeAreaBottom?: boolean;
  // Gaya tambahan untuk wadah luar
  style?: StyleProp<ViewStyle>;
}

export function BottomTabBar({
  role,
  activeTab,
  onTabPress,
  includeSafeAreaBottom = true,
  style,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const tabs = getTabsByRole(role);
  const bottomInset = includeSafeAreaBottom ? insets.bottom : 0;

  return (
    <View
      style={[
        styles.container,
        {
          paddingBottom: bottomInset,
          height: layout.tabBarHeight + bottomInset,
        },
        style,
      ]}
    >
      <View style={styles.row}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          const tintColor = isActive ? colors.primary : colors.textSecondary;

          return (
            <Pressable
              key={tab.key}
              onPress={() => onTabPress(tab.key)}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive }}
              style={({ pressed }) => [
                styles.tabItem,
                pressed && styles.tabPressed,
              ]}
            >
              <Ionicons
                name={isActive ? tab.activeIcon : tab.inactiveIcon}
                size={24}
                color={tintColor}
              />
              <Text
                numberOfLines={1}
                style={[
                  isActive
                    ? typography.tabLabelActive
                    : typography.tabLabelInactive,
                  { color: tintColor },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: colors.tabbarSurface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderDivider,
  },
  row: {
    height: layout.tabBarHeight,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  tabItem: {
    flex: 1,
    minHeight: layout.tabBarHeight,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
  },
  tabPressed: {
    opacity: 0.72,
  },
});
