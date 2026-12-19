// Layout navigasi tab khusus role Penjual dengan Minimalist iOS Bottom Tab Bar (4 tab).
// Tab utama: Katalog, Jual, Pesanan, Akun. Tab bar otomatis disembunyikan pada layar kamera, form, dan detail barang sesuai DESIGN.md Bagian 6.

import { Tabs } from 'expo-router';
import React from 'react';

import { BottomTabBar, type TabKey } from '@/components';
import { colors } from '@/theme/tokens';

// Daftar kunci rute tab resmi untuk role Penjual
const SELLER_TAB_KEYS: readonly TabKey[] = [
  'katalog',
  'jual',
  'pesanan',
  'akun',
];

// Layar yang menampilkan Bottom Tab Bar (P01, P01b, P07, P08); kamera/form/detail disembunyikan agar fokus penuh
const VISIBLE_TAB_BAR_ROUTES = new Set<string>(['katalog', 'pesanan', 'akun']);

function isSellerTabKey(name: string): name is TabKey {
  return (SELLER_TAB_KEYS as readonly string[]).includes(name);
}

export default function PenjualTabsLayout() {
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bgBase },
      }}
      tabBar={({ state, emitter, navigateToTab }) => {
        const currentRoute = state.routes[state.index];

        // Sembunyikan tab bar saat berada di layar kamera (jual), form tambah/edit, atau detail barang
        if (!currentRoute || !VISIBLE_TAB_BAR_ROUTES.has(currentRoute.name)) {
          return null;
        }

        const activeTab: TabKey = isSellerTabKey(currentRoute.name)
          ? currentRoute.name
          : 'katalog';

        return (
          <BottomTabBar
            role="penjual"
            activeTab={activeTab}
            onTabPress={(tabKey) => {
              const targetRoute = state.routes.find(
                (route) => route.name === tabKey
              );
              if (!targetRoute) {
                return;
              }

              const isFocused = currentRoute.key === targetRoute.key;
              const event = emitter.emit({
                type: 'tabPress',
                target: targetRoute.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigateToTab(targetRoute.key);
              }
            }}
          />
        );
      }}
    >
      {/* Empat rute utama tab Penjual */}
      <Tabs.Screen name="katalog" options={{ title: 'Katalog' }} />
      <Tabs.Screen name="jual" options={{ title: 'Jual' }} />
      <Tabs.Screen name="pesanan" options={{ title: 'Pesanan' }} />
      <Tabs.Screen name="akun" options={{ title: 'Akun' }} />

      {/* Rute pendukung Penjual (bukan item tab).
          Jangan memakai href: null di sini: pada Expo Router 58 rute ber-href null dianggap tab
          tersembunyi dan otomatis dialihkan kembali ke tab awal (katalog). Tab bar sudah
          disembunyikan lewat VISIBLE_TAB_BAR_ROUTES pada tabBar kustom di atas. */}
      <Tabs.Screen name="produk-form" options={{ title: 'Form Barang' }} />
      <Tabs.Screen name="produk/[id]" options={{ title: 'Detail Barang' }} />
    </Tabs>
  );
}
