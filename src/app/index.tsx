// Layar gerbang awal (/) yang mengarahkan pengguna langsung ke rute sesuai status login dan role.
// Menampilkan layar pemuatan hangat sementara AuthContext membaca sesi dan profil pengguna.

import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { colors, spacing, typography } from '@/theme/tokens';

// Muat logo brand untuk tampilan splash sementara sebelum pengalihan rute
const brandLogoSource = require('../../assets/images/brand-logo.png');

export default function IndexGateScreen() {
  const { loading, isAuthenticated, role } = useAuth();

  if (loading) {
    return (
      <View style={styles.container}>
        <Image
          source={brandLogoSource}
          style={styles.logo}
          contentFit="contain"
          accessibilityLabel="Logo PakeLagi"
        />
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={styles.caption}>Menyiapkan PakeLagi...</Text>
      </View>
    );
  }

  // Arahkan otomatis ke layar Login atau tab utama berdasarkan peran akun
  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  if (role === 'penjual') {
    return <Redirect href="/(penjual)/katalog" />;
  }

  return <Redirect href="/(pembeli)/katalog" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgBase,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  logo: {
    width: 84,
    height: 84,
  },
  caption: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
