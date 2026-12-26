// Layar Akun Pembeli (B06_Akun_Pembeli) sesuai rancangan DESIGN.md.
// Menampilkan badge peran Pembeli, nama lengkap, email, nomor HP opsional,
// dan tombol Keluar Akun.

import { Ionicons } from '@expo/vector-icons';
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
  const { user, profile, signOut, refreshProfile } = useAuth();

  // State refresh profil, proses keluar akun, dan pesan error
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [signingOut, setSigningOut] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  

  // Tarik layar ke bawah untuk memuat ulang profil terbaru dari database
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setErrorMessage(null);
    await refreshProfile();
    setRefreshing(false);
  }, [refreshProfile]);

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
            <Ionicons
              name="bag-handle-outline"
              size={13}
              color={colors.textPrimary}
            />
            <Text style={styles.roleBadgeText}>Pembeli</Text>
          </View>

          <Text style={styles.buyerName}>{displayName}</Text>

          <View style={styles.infoRow}>
            <Ionicons
              name="mail-outline"
              size={16}
              color={colors.textSecondary}
            />
            <Text style={styles.emailText}>{displayEmail}</Text>
          </View>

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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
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
    flex: 1,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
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
