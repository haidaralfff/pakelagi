// Layout navigasi tab khusus role Pembeli dengan Minimalist iOS Bottom Tab Bar (3 tab).
// Tab utama: Katalog, Pesanan, dan Akun. Tab bar otomatis disembunyikan pada layar detail barang,
// keranjang, checkout, dan konfirmasi pesanan berhasil sesuai DESIGN.md Bagian 6.

import { Tabs } from 'expo-router';
import React from 'react';

import { BottomTabBar, type TabKey } from '@/components';
import { colors } from '@/theme/tokens';

// Daftar kunci rute tab resmi untuk role Pembeli
const BUYER_TAB_KEYS: readonly TabKey[] = ['katalog', 'pesanan', 'akun'];

// Layar utama Pembeli yang menampilkan Bottom Tab Bar (B01, B03, B04, B06, B10)
const VISIBLE_TAB_BAR_ROUTES = new Set<string>(['katalog', 'pesanan', 'akun']);

function isBuyerTabKey(name: string): name is TabKey {
  return (BUYER_TAB_KEYS as readonly string[]).includes(name);
}

export default function PembeliTabsLayout() {
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bgBase },
      }}
      tabBar={({ state, emitter, navigateToTab }) => {
        const currentRoute = state.routes[state.index];

        // Sembunyikan tab bar saat berada di detail barang, keranjang, checkout, atau pesanan berhasil
        if (!currentRoute || !VISIBLE_TAB_BAR_ROUTES.has(currentRoute.name)) {
          return null;
        }

        const activeTab: TabKey = isBuyerTabKey(currentRoute.name)
          ? currentRoute.name
          : 'katalog';

        return (
          <BottomTabBar
            role="pembeli"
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
      {/* Tiga rute utama tab Pembeli */}
      <Tabs.Screen name="katalog" options={{ title: 'Katalog' }} />
      <Tabs.Screen name="pesanan" options={{ title: 'Pesanan' }} />
      <Tabs.Screen name="akun" options={{ title: 'Akun' }} />

      {/* Rute pendukung alur belanja Pembeli (bukan item tab).
          Jangan memakai href: null di sini: pada Expo Router 58 rute ber-href null dianggap tab
          tersembunyi dan otomatis dialihkan kembali ke tab awal (katalog). Tab bar sudah
          disembunyikan lewat VISIBLE_TAB_BAR_ROUTES pada tabBar kustom di atas. */}
      <Tabs.Screen name="produk/[id]" options={{ title: 'Detail Produk' }} />
      <Tabs.Screen name="keranjang" options={{ title: 'Keranjang' }} />
      <Tabs.Screen name="checkout" options={{ title: 'Checkout' }} />
      <Tabs.Screen
        name="pesanan-berhasil"
        options={{ title: 'Pesanan Berhasil' }}
      />
    </Tabs>
  );
}
