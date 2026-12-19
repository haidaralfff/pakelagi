// Layar Akun Pembeli (B06_Akun_Pembeli) sesuai rancangan DESIGN.md.
// Menampilkan badge peran Pembeli, nama lengkap, email, nomor HP opsional,
// tombol pindah ke Mode Penjual (satu akun dua peran), dan tombol Keluar Akun.

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, TopAppBar } from '@/components';
import { useAuth } from '@/context/AuthContext';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';

export default function AkunPembeliScreen() {
  const router = useRouter();
  const {
    user,
    profile,
    signOut,
    refreshProfile,
    switchMode,
    canSell,
  } = useAuth();

  // State refresh profil, proses keluar akun, pindah mode, dan pesan error
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [signingOut, setSigningOut] = useState<boolean>(false);
  const [switchingMode, setSwitchingMode] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  

  // Tarik layar ke bawah untuk memuat ulang profil terbaru dari database
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setErrorMessage(null);
    await refreshProfile();
    setRefreshing(false);
  }, [refreshProfile]);

  // Pindah ke tampilan Penjual pada akun yang sama
  const handleSwitchToSeller = async () => {
    if (switchingMode) {
      return;
    }
    setSwitchingMode(true);
    await switchMode('penjual');
    setSwitchingMode(false);
    router.replace('/(penjual)/katalog');
  };

  // Jalankan proses keluar akun dari Supabase Auth
  const executeSignOut = async () => {
    setErrorMessage(null);
    setSigningOut(true);
    const result = await signOut();
    setSigningOut(false);

    if (result.error) {
      setErrorMessage(result.error);
    }
  };

  // Konfirmasi sebelum keluar akun agar pembeli tidak keluar tanpa sengaja
  const handleConfirmSignOut = () => {
    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined'
          ? window.confirm('Keluar dari akun PakeLagi sekarang?')
          : true;
      if (confirmed) {
        executeSignOut();
      }
      return;
    }

    Alert.alert(
      'Keluar Akun',
      'Anda yakin ingin keluar dari akun ini?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Keluar',
          style: 'destructive',
          onPress: () => {
            executeSignOut();
          },
        },
      ]
    );
  };

  const displayName = profile?.nama || 'Pembeli PakeLagi';
  const displayEmail = profile?.email || user?.email || '-';
  

  return (
    <View style={styles.screen}>
      {/* Header Akun Pembeli dengan logo PakeLagi 40x40dp dan judul halaman */}
      <TopAppBar
        role="pembeli"
        title="Akun Pembeli"
        includeSafeAreaTop
        showRightActions={false}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Kartu profil utama Pembeli sesuai B06_Akun_Pembeli */}
        <View style={styles.profileCard}>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>Pembeli</Text>
          </View>

          <Text style={styles.buyerName}>{displayName}</Text>
          <Text style={styles.emailText}>{displayEmail}</Text>

          {profile?.no_hp ? (
            <View style={styles.phoneRow}>
              <Ionicons
                name="call-outline"
                size={16}
                color={colors.textSecondary}
              />
              <Text style={styles.phoneText}>{profile.no_hp}</Text>
            </View>
          ) : null}

          {profile?.alamat_toko ? (
            <View style={styles.addressRow}>
              <Ionicons
                name="location-outline"
                size={16}
                color={colors.textSecondary}
              />
              <Text style={styles.addressText}>{profile.alamat_toko}</Text>
            </View>
          ) : null}
        </View>

        {/* Kartu pindah ke Mode Penjual untuk akun dua peran */}
        {canSell ? (
          <View style={styles.modeCard}>
            <View style={styles.modeHeader}>
              <Ionicons
                name="storefront-outline"
                size={20}
                color={colors.primary}
              />
              <Text style={styles.modeTitle}>Jual Barang di Mode Penjual</Text>
            </View>
            <Text style={styles.modeDescription}>
              Akun ini juga dapat dipakai berjualan barang preloved. Pindah ke
              Mode Penjual untuk memotret barang, mengatur profil toko, dan
              menerima pesanan.
            </Text>
            <Button
              label="Mode Penjual"
              variant="outlined"
              leftIcon="storefront-outline"
              onPress={handleSwitchToSeller}
              loading={switchingMode}
              fullWidth
            />
          </View>
        ) : null}

        {/* Pesan error apabila proses keluar akun gagal */}
        {errorMessage ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={colors.error}
            />
            <Text style={styles.errorBannerText}>{errorMessage}</Text>
          </View>
        ) : null}

        {/* Tombol Keluar Akun outlined merah sesuai spesifikasi DESIGN.md */}
        <Button
          label="Keluar Akun"
          variant="destructiveOutlined"
          leftIcon="log-out-outline"
          onPress={handleConfirmSignOut}
          loading={signingOut}
          fullWidth
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  content: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  profileCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    marginBottom: spacing.xxs,
  },
  roleBadgeText: {
    ...typography.label,
    color: colors.textPrimary,
  },
  buyerName: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
  emailText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  phoneText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 2,
  },
  addressText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
    lineHeight: 18,
  },
  modeCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  modeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  modeTitle: {
    ...typography.cardTitle,
    color: colors.textPrimary,
    flex: 1,
  },
  modeDescription: {
    ...typography.body,
    color: colors.textSecondary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.errorSoft,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
  },
  errorBannerText: {
    ...typography.caption,
    color: colors.onErrorSoft,
    flex: 1,
  },
});
