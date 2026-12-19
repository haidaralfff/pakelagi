// Layout akar Expo Router untuk aplikasi PakeLagi.
// Menyediakan SafeAreaProvider, AuthProvider, CartProvider, serta navigation guard otomatis berdasarkan status login (akun login bebas masuk mode penjual maupun pembeli).

import {
  Fraunces_600SemiBold,
  Fraunces_700Bold,
} from '@expo-google-fonts/fraunces';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import {
  Stack,
  useRootNavigationState,
  useRouter,
  useSegments,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { colors, spacing, typography } from '@/theme/tokens';

// Tahan splash screen bawaan sampai font kustom Fraunces & Plus Jakarta Sans siap dipakai
SplashScreen.preventAutoHideAsync().catch(() => {
  // Abaikan jika splash screen sudah tertutup lebih dulu pada mode hot reload
});

// Muat logo brand untuk tampilan pemuatan sesi awal agar transisi terasa mulus
const brandLogoSource = require('../../assets/images/brand-logo.png');

// Komponen penjaga rute (navigation guard) yang mengarahkan pengguna otomatis sesuai status auth.
// Akun yang sudah login boleh membuka grup (penjual) maupun (pembeli) karena satu akun punya dua peran.
function RootNavigator() {
  const { loading, isAuthenticated, role, canSell, canBuy } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();

  const isNavigationReady = Boolean(rootNavigationState?.key);
  const rootSegment = segments[0];

  useEffect(() => {
    // Tunggu sampai router siap dan status autentikasi serta profil selesai dibaca
    if (!isNavigationReady || loading) {
      return;
    }

    const inAuthGroup = rootSegment === '(auth)';
    const inPenjualGroup = rootSegment === '(penjual)';
    const inPembeliGroup = rootSegment === '(pembeli)';

    // Pengguna belum login: selalu arahkan ke alur autentikasi
    if (!isAuthenticated) {
      if (!inAuthGroup) {
        router.replace('/(auth)/login');
      }
      return;
    }

    // Pengguna yang sudah login tetapi masih di layar auth: arahkan ke mode aktifnya
    if (inAuthGroup) {
      if (role === 'penjual') {
        router.replace('/(penjual)/katalog');
      } else {
        router.replace('/(pembeli)/katalog');
      }
      return;
    }

    // Akun login bebas berpindah antara mode penjual dan pembeli;
    // hanya arahkan ulang bila kemampuan tersebut tidak dimiliki akun.
    if (inPenjualGroup && !canSell) {
      router.replace('/(pembeli)/katalog');
      return;
    }

    if (inPembeliGroup && !canBuy) {
      router.replace('/(penjual)/katalog');
    }
  }, [
    isNavigationReady,
    loading,
    isAuthenticated,
    role,
    canSell,
    canBuy,
    rootSegment,
    router,
  ]);

  return (
    <View style={styles.root}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bgBase },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(penjual)" />
        <Stack.Screen name="(pembeli)" />
      </Stack>

      {/* Lapisan pemuatan saat membaca sesi & profil awal agar tidak terjadi kedipan layar salah */}
      {loading ? (
        <View
          style={[StyleSheet.absoluteFill, styles.loadingOverlay]}
          accessibilityRole="progressbar"
        >
          <Image
            source={brandLogoSource}
            style={styles.logo}
            contentFit="contain"
            accessibilityLabel="Logo PakeLagi"
          />
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Memuat akun PakeLagi...</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  // Muat hanya 6 bobot font yang dipakai aplikasi agar cepat dan bebas FOUT
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        {/* Sediakan state keranjang belanja terpusat bagi seluruh halaman sisi Pembeli */}
        <CartProvider>
          {/* Gunakan ikon status bar gelap agar kontras jelas di atas latar krem hangat */}
          <StatusBar style="dark" />
          <RootNavigator />
        </CartProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  loadingOverlay: {
    backgroundColor: colors.bgBase,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  logo: {
    width: 84,
    height: 84,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
