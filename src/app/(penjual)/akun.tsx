// Layar Akun Penjual (P07_Akun_Penjual) sesuai rancangan DESIGN.md.
// Menampilkan badge peran Penjual, profil toko yang bisa diubah (nama, no HP, alamat toko),
// ringkasan jumlah katalog aktif, tombol pindah ke Mode Pembeli, dan tombol Keluar Akun.

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, InputField, TopAppBar } from '@/components';
import { useAuth } from '@/context/AuthContext';
import {
  describeSupabaseError,
  isSupabaseConfigured,
  supabase,
} from '@/lib/supabase';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';

export default function AkunPenjualScreen() {
  const router = useRouter();
  const {
    user,
    profile,
    signOut,
    refreshProfile,
    switchMode,
    canBuy,
  } = useAuth();

  // State jumlah produk aktif milik penjual, status refresh, dan proses keluar akun
  const [productCount, setProductCount] = useState<number>(0);
  const [loadingCount, setLoadingCount] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [signingOut, setSigningOut] = useState<boolean>(false);
  const [switchingMode, setSwitchingMode] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // State formulir profil toko (nama, nomor HP, alamat toko)
  const [namaToko, setNamaToko] = useState<string>(profile?.nama ?? '');
  const [noHpToko, setNoHpToko] = useState<string>(profile?.no_hp ?? '');
  const [alamatToko, setAlamatToko] = useState<string>(profile?.alamat_toko ?? '');
  const [savingProfile, setSavingProfile] = useState<boolean>(false);
  const [profileFieldErrors, setProfileFieldErrors] = useState<{
    nama?: string;
    alamat?: string;
  }>({});
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Sinkronkan isian formulir ketika data profil selesai dimuat atau disegarkan
  useEffect(() => {
    setNamaToko(profile?.nama ?? '');
    setNoHpToko(profile?.no_hp ?? '');
    setAlamatToko(profile?.alamat_toko ?? '');
  }, [profile?.nama, profile?.no_hp, profile?.alamat_toko]);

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

  // Simpan perubahan nama toko, nomor HP, dan alamat toko ke public.profiles
  const handleSaveProfile = async () => {
    if (savingProfile || !user?.id) {
      return;
    }

    const trimmedNama = namaToko.trim();
    const trimmedNoHp = noHpToko.trim();
    const trimmedAlamat = alamatToko.trim();

    // Alamat toko bersifat opsional: boleh kosong dan disimpan sebagai null,
    // sesuai perilaku form produk yang tidak memblokir simpan barang.
    const nextErrors: { nama?: string; alamat?: string } = {};
    if (!trimmedNama) {
      nextErrors.nama = 'Nama toko wajib diisi.';
    }

    setProfileFieldErrors(nextErrors);
    setProfileFeedback(null);

    if (Object.keys(nextErrors).length > 0) {
      setProfileFeedback({
        type: 'error',
        message: 'Periksa kembali data profil toko yang ditandai merah.',
      });
      return;
    }

    if (!isSupabaseConfigured) {
      setProfileFeedback({
        type: 'error',
        message: 'Konfigurasi Supabase belum terhubung. Lengkapi file .env terlebih dahulu.',
      });
      return;
    }

    setSavingProfile(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({
          nama: trimmedNama,
          no_hp: trimmedNoHp || null,
          alamat_toko: trimmedAlamat || null,
        })
        .eq('id', user.id)
        .select('id')
        .maybeSingle();

      if (error) {
        setProfileFeedback({
          type: 'error',
          message: `Gagal menyimpan profil toko: ${describeSupabaseError(
            error,
            'Update profil gagal dijalankan.'
          )}`,
        });
        return;
      }

      if (!data?.id) {
        setProfileFeedback({
          type: 'error',
          message:
            'Profil toko tidak ditemukan atau tidak dapat diubah (kemungkinan diblokir RLS). Pastikan migrasi SQL terbaru sudah dijalankan.',
        });
        return;
      }

      await refreshProfile();
      setProfileFeedback({
        type: 'success',
        message: 'Profil toko berhasil disimpan.',
      });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        message: describeSupabaseError(
          err,
          'Koneksi bermasalah saat menyimpan profil toko.'
        ),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  // Pindah ke tampilan Pembeli pada akun yang sama
  const handleSwitchToBuyer = async () => {
    if (switchingMode) {
      return;
    }
    setSwitchingMode(true);
    await switchMode('pembeli');
    setSwitchingMode(false);
    router.replace('/(pembeli)/katalog');
  };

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
        keyboardShouldPersistTaps="handled"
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

          {/* Ringkasan jumlah produk pada katalog toko */}
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Katalog Aktif</Text>
            <Text style={styles.summaryValue}>
              {loadingCount ? 'Memuat...' : `${productCount} Barang`}
            </Text>
          </View>
        </View>

        {/* Petunjuk bila alamat toko belum diisi (opsional; barang tetap bisa disimpan & tampil) */}
        {!profile?.alamat_toko?.trim() ? (
          <View style={styles.warningBanner} accessibilityRole="alert">
            <Ionicons
              name="warning-outline"
              size={18}
              color={colors.onSecondarySoft}
            />
            <Text style={styles.warningBannerText}>
              Alamat toko belum diisi. Lengkapi formulir Profil Toko di bawah agar
              alamat tampil di kartu barang. Barang tetap dapat disimpan dan
              tampil di katalog pembeli tanpa alamat.
            </Text>
          </View>
        ) : null}

        {/* Formulir edit profil toko (nama, no HP, alamat toko) */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Profil Toko</Text>
          <Text style={styles.sectionSubtitle}>
            Data ini tampil di katalog pembeli bersama barang preloved Anda.
          </Text>

          <InputField
            label="Nama Toko"
            leftIcon="storefront-outline"
            placeholder="Contoh: Toko Preloved Rina"
            value={namaToko}
            onChangeText={(text) => {
              setNamaToko(text);
              if (profileFieldErrors.nama) {
                setProfileFieldErrors((prev) => ({ ...prev, nama: undefined }));
              }
              if (profileFeedback) {
                setProfileFeedback(null);
              }
            }}
            error={profileFieldErrors.nama}
            editable={!savingProfile}
          />

          <InputField
            label="Nomor HP / WhatsApp"
            leftIcon="call-outline"
            placeholder="Contoh: 081234567890"
            value={noHpToko}
            onChangeText={(text) => {
              setNoHpToko(text);
              if (profileFeedback) {
                setProfileFeedback(null);
              }
            }}
            keyboardType="phone-pad"
            editable={!savingProfile}
          />

          <InputField
            label="Alamat Toko"
            leftIcon="location-outline"
            placeholder="Contoh: Jl. Merdeka No. 10, Bandung"
            value={alamatToko}
            onChangeText={(text) => {
              setAlamatToko(text);
              if (profileFieldErrors.alamat) {
                setProfileFieldErrors((prev) => ({
                  ...prev,
                  alamat: undefined,
                }));
              }
              if (profileFeedback) {
                setProfileFeedback(null);
              }
            }}
            error={profileFieldErrors.alamat}
            helperText="Wajib diisi agar pembeli tahu lokasi toko Anda."
            editable={!savingProfile}
          />

          {profileFeedback ? (
            <View
              style={[
                styles.feedbackBanner,
                profileFeedback.type === 'success'
                  ? styles.successBanner
                  : styles.feedbackErrorBanner,
              ]}
              accessibilityRole="alert"
            >
              <Ionicons
                name={
                  profileFeedback.type === 'success'
                    ? 'checkmark-circle'
                    : 'alert-circle-outline'
                }
                size={18}
                color={
                  profileFeedback.type === 'success'
                    ? colors.success
                    : colors.error
                }
              />
              <Text
                style={[
                  styles.feedbackText,
                  profileFeedback.type === 'success'
                    ? styles.successText
                    : styles.feedbackErrorText,
                ]}
              >
                {profileFeedback.message}
              </Text>
            </View>
          ) : null}

          <Button
            label="Simpan Profil Toko"
            leftIcon="save-outline"
            onPress={handleSaveProfile}
            loading={savingProfile}
            fullWidth
          />
        </View>

        {/* Kartu pindah ke Mode Pembeli untuk akun dua peran */}
        {canBuy ? (
          <View style={styles.modeCard}>
            <View style={styles.modeHeader}>
              <Ionicons
                name="bag-handle-outline"
                size={20}
                color={colors.primary}
              />
              <Text style={styles.modeTitle}>Belanja di Mode Pembeli</Text>
            </View>
            <Text style={styles.modeDescription}>
              Akun yang sama dapat dipakai berbelanja barang preloved. Pindah ke
              Mode Pembeli untuk melihat katalog, keranjang, dan pesanan Anda.
            </Text>
            <Button
              label="Mode Pembeli"
              variant="outlined"
              leftIcon="bag-handle-outline"
              onPress={handleSwitchToBuyer}
              loading={switchingMode}
              fullWidth
            />
          </View>
        ) : null}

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
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.secondarySoft,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
  },
  warningBannerText: {
    ...typography.caption,
    color: colors.onSecondarySoft,
    flex: 1,
    lineHeight: 18,
  },
  sectionCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  sectionSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
  },
  successBanner: {
    backgroundColor: colors.successSoft,
  },
  feedbackErrorBanner: {
    backgroundColor: colors.errorSoft,
  },
  feedbackText: {
    ...typography.caption,
    flex: 1,
  },
  successText: {
    color: colors.success,
    fontWeight: '600',
  },
  feedbackErrorText: {
    color: colors.onErrorSoft,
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
