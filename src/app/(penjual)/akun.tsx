// Layar Akun Penjual (P07_Akun_Penjual) sesuai rancangan DESIGN.md.
// Menampilkan badge peran Penjual, nama toko, email, ringkasan jumlah katalog aktif, dan tombol Keluar Akun.

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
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
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';

export default function AkunPenjualScreen() {
  const { user, profile, signOut, refreshProfile } = useAuth();

  // State jumlah produk aktif milik penjual, status refresh, dan proses keluar akun
  const [productCount, setProductCount] = useState<number>(0);
  const [loadingCount, setLoadingCount] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [signingOut, setSigningOut] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Ambil jumlah produk aktif milik penjual dari tabel public.products
  const fetchSellerProductCount = useCallback(async () => {
    if (!user?.id || !isSupabaseConfigured) {
      setProductCount(0);
      return;
    }

    setLoadingCount(true);
    try {
      const { count, error } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('seller_id', user.id);

      if (!error && typeof count === 'number') {
        setProductCount(count);
      }
    } finally {
      setLoadingCount(false);
    }
  }, [user?.id]);

  // Muat ulang jumlah katalog aktif setiap kali layar Akun Penjual kembali fokus
  useFocusEffect(
    useCallback(() => {
      fetchSellerProductCount();
    }, [fetchSellerProductCount])
  );

  // Tarik ke bawah untuk memperbarui data profil dan jumlah katalog aktif
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setErrorMessage(null);
    await Promise.all([refreshProfile(), fetchSellerProductCount()]);
    setRefreshing(false);
  }, [refreshProfile, fetchSellerProductCount]);

  // Jalankan proses keluar akun Supabase
  const executeSignOut = async () => {
    setErrorMessage(null);
    setSigningOut(true);
    const result = await signOut();
    setSigningOut(false);

    if (result.error) {
      setErrorMessage(result.error);
    }
  };

  // Konfirmasi sebelum keluar agar penjual tidak keluar secara tidak sengaja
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
      'Anda yakin ingin keluar dari akun penjual ini?',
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

  const displayName = profile?.nama || 'Toko Penjual';
  const displayEmail = profile?.email || user?.email || '-';

  return (
    <View style={styles.screen}>
      {/* Header Akun Penjual dengan logo PakeLagi 40x40dp dan judul halaman */}
      <TopAppBar
        role="penjual"
        title="Akun Penjual"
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
        {/* Kartu profil utama Penjual sesuai P07_Akun_Penjual */}
        <View style={styles.profileCard}>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>Penjual</Text>
          </View>

          <Text style={styles.storeName}>{displayName}</Text>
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

          {/* Ringkasan jumlah produk pada katalog toko */}
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Katalog Aktif</Text>
            <Text style={styles.summaryValue}>
              {loadingCount ? 'Memuat...' : `${productCount} Barang`}
            </Text>
          </View>
        </View>

        {/* Pesan error apabila gagal keluar akun */}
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
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    marginBottom: spacing.xxs,
  },
  roleBadgeText: {
    ...typography.label,
    color: colors.onPrimarySoft,
  },
  storeName: {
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
  summaryRow: {
    marginTop: spacing.sm,
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  summaryValue: {
    ...typography.cardTitle,
    color: colors.textPrimary,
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
