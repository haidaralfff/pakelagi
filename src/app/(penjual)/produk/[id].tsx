// Layar Detail Barang Penjual (P05_Detail_Penjual) dan Dialog Konfirmasi Hapus (P05b_Dialog_Konfirmasi_Hapus).
// Menampilkan foto barang bersih tanpa overlay, harga & stok, badge kriteria lengkap (kategori, kondisi, ukuran),
// tombol Edit Barang menuju form edit, serta tombol Hapus dengan modal konfirmasi sebelum menghapus di Supabase.

import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components';
import { useAuth } from '@/context/AuthContext';
import { formatRupiah, formatTanggalWaktu } from '@/lib/format';
import { removeProductImage } from '@/lib/storage';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  colors,
  layout,
  radius,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';
import type { ProductRecord } from '@/types/seller';

// Ambil nilai ID tunggal dari parameter rute dinamis [id]
function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

export default function DetailBarangPenjualScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, profile } = useAuth();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const productId = getSingleParam(params.id);

  // State data produk, pemuatan, tarik-segarkan, dialog hapus, dan pesan error
  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Ambil detail satu barang milik penjual dari tabel public.products
  const fetchProductDetail = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!productId || !user?.id || !isSupabaseConfigured) {
        setProduct(null);
        setLoading(false);
        setErrorMessage('Data barang tidak ditemukan.');
        return;
      }

      if (!options?.silent) {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const { data, error } = await supabase
          .from('products')
          .select(
            'id, seller_id, nama_barang, kategori, kondisi, ukuran, harga, stok, foto_url, deskripsi, storage_path, created_at, updated_at'
          )
          .eq('id', productId)
          .eq('seller_id', user.id)
          .maybeSingle();

        if (error) {
          setErrorMessage(error.message || 'Gagal memuat detail barang.');
          return;
        }

        if (!data) {
          setProduct(null);
          setErrorMessage('Barang sudah dihapus atau tidak ditemukan.');
          return;
        }

        setProduct(data as ProductRecord);
      } catch {
        setErrorMessage('Koneksi bermasalah saat memuat detail barang.');
      } finally {
        setLoading(false);
      }
    },
    [productId, user?.id]
  );

  // Muat ulang detail barang saat layar fokus (misalnya sesudah selesai mengedit barang)
  useFocusEffect(
    useCallback(() => {
      fetchProductDetail({ silent: true });
    }, [fetchProductDetail])
  );

  // Tarik layar ke bawah untuk menyegarkan detail barang
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchProductDetail({ silent: true });
    setRefreshing(false);
  }, [fetchProductDetail]);

  // Buka Form Edit Barang membawa ID produk saat ini
  const handleEditProduct = () => {
    if (!product) {
      return;
    }

    router.push({
      pathname: '/(penjual)/produk-form',
      params: {
        mode: 'edit',
        editId: product.id,
        captureTs: String(Date.now()),
      },
    });
  };

  // Buka dialog konfirmasi hapus (P05b_Dialog_Konfirmasi_Hapus)
  const handleOpenDeleteDialog = () => {
    setDeleteError(null);
    setDeleteDialogVisible(true);
  };

  // Tutup dialog konfirmasi hapus selama tidak sedang proses hapus
  const handleCloseDeleteDialog = () => {
    if (deleting) {
      return;
    }
    setDeleteError(null);
    setDeleteDialogVisible(false);
  };

  // Hapus produk dari tabel public.products dan bersihkan foto di Storage (best-effort)
  const handleConfirmDelete = async () => {
    if (!product || !user?.id || deleting) {
      return;
    }

    setDeleting(true);
    setDeleteError(null);

    try {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', product.id)
        .eq('seller_id', user.id);

      if (error) {
        setDeleteError(error.message || 'Gagal menghapus barang. Coba lagi.');
        return;
      }

      // Bersihkan berkas gambar di bucket product-images bila path tersimpan
      if (product.storage_path) {
        await removeProductImage(product.storage_path);
      }

      setDeleteDialogVisible(false);
      router.replace('/(penjual)/katalog');
    } catch {
      setDeleteError(
        'Koneksi bermasalah saat menghapus barang. Silakan coba lagi.'
      );
    } finally {
      setDeleting(false);
    }
  };

  // Tentukan warna badge stok berdasarkan sisa stok barang
  const getStockBadgeStyle = (stok: number) => {
    if (stok <= 0) {
      return {
        label: 'Stok habis',
        bg: colors.errorSoft,
        fg: colors.onErrorSoft,
      };
    }
    if (stok === 1) {
      return {
        label: 'Stok: 1 tersisa',
        bg: colors.secondarySoft,
        fg: colors.onSecondarySoft,
      };
    }
    return {
      label: `Stok: ${stok}`,
      bg: colors.primarySoft,
      fg: colors.onPrimarySoft,
    };
  };

  const stockBadge = product ? getStockBadgeStyle(product.stok) : null;

  return (
    <View style={styles.screen}>
      {/* Header navigasi atas dengan tombol kembali ke Katalog Penjual */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerBar}>
          <Pressable
            onPress={() => router.replace('/(penjual)/katalog')}
            accessibilityRole="button"
            accessibilityLabel="Kembali ke katalog"
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </Pressable>
          <Text numberOfLines={1} style={styles.headerTitle}>
            Detail Barang
          </Text>
          <View style={styles.headerSpacer} />
        </View>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.centerText}>Memuat detail barang...</Text>
        </View>
      ) : !product ? (
        <View style={styles.centerState}>
          <View style={styles.emptyCard}>
            <Ionicons
              name="alert-circle-outline"
              size={28}
              color={colors.error}
            />
            <Text style={styles.emptyTitle}>Barang Tidak Tersedia</Text>
            <Text style={styles.emptySubtitle}>
              {errorMessage || 'Data barang tidak ditemukan di katalog Anda.'}
            </Text>
            <Button
              label="Kembali ke Katalog"
              variant="outlined"
              leftIcon="arrow-back-outline"
              onPress={() => router.replace('/(penjual)/katalog')}
              fullWidth
            />
          </View>
        </View>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
          >
            {/* Foto besar barang bersih tanpa overlay sesuai P05_Detail_Penjual */}
            <View style={styles.heroImageContainer}>
              {product.foto_url ? (
                <Image
                  source={{ uri: product.foto_url }}
                  style={styles.heroImage}
                  contentFit="cover"
                  transition={180}
                  accessibilityLabel={product.nama_barang}
                />
              ) : (
                <View style={styles.heroPlaceholder}>
                  <Ionicons
                    name="image-outline"
                    size={36}
                    color={colors.textSecondary}
                  />
                </View>
              )}
            </View>

            {/* Konten informasi harga, nama barang, badge kriteria, deskripsi, dan metadata */}
            <View style={styles.bodyContainer}>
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

              {/* Harga utama tabular & nama barang */}
              <View style={styles.titleBlock}>
                <Text style={styles.priceText}>
                  {formatRupiah(product.harga)}
                </Text>
                <Text style={styles.productName}>{product.nama_barang}</Text>
              </View>

              {/* Deretan badge kriteria lengkap: Kategori, Kondisi, Ukuran, dan Stok */}
              <View style={styles.badgesWrap}>
                <View style={styles.neutralBadge}>
                  <Ionicons
                    name="pricetag-outline"
                    size={14}
                    color={colors.textPrimary}
                  />
                  <Text style={styles.neutralBadgeText}>
                    {product.kategori}
                  </Text>
                </View>

                <View style={styles.neutralBadge}>
                  <Ionicons
                    name="sparkles-outline"
                    size={14}
                    color={colors.textPrimary}
                  />
                  <Text style={styles.neutralBadgeText}>{product.kondisi}</Text>
                </View>

                <View style={styles.neutralBadge}>
                  <Ionicons
                    name="resize-outline"
                    size={14}
                    color={colors.textPrimary}
                  />
                  <Text style={styles.neutralBadgeText}>
                    Ukuran {product.ukuran}
                  </Text>
                </View>

                {stockBadge ? (
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: stockBadge.bg },
                    ]}
                  >
                    <Text
                      style={[styles.statusBadgeText, { color: stockBadge.fg }]}
                    >
                      {stockBadge.label}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Kartu rincian spesifikasi & catatan kondisi fisik */}
              <View style={styles.infoCard}>
                <Text style={styles.sectionHeading}>Catatan Kondisi Barang</Text>
                <Text style={styles.descriptionText}>
                  {product.deskripsi?.trim()
                    ? product.deskripsi.trim()
                    : 'Tidak ada catatan tambahan untuk kondisi fisik barang ini.'}
                </Text>
              </View>

              {/* Kartu alamat toko yang tampil di katalog pembeli */}
              <View style={styles.infoCard}>
                <Text style={styles.sectionHeading}>Alamat Toko</Text>
                <Text style={styles.descriptionText}>
                  {profile?.alamat_toko?.trim()
                    ? profile.alamat_toko.trim()
                    : 'Alamat toko belum diisi. Lengkapi di menu Akun > Profil Toko agar tampil di katalog pembeli.'}
                </Text>
              </View>

              {/* Kartu ringkasan metadata produk */}
              <View style={styles.infoCard}>
                <Text style={styles.sectionHeading}>Informasi Katalog</Text>

                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Kategori</Text>
                  <Text style={styles.metaValue}>{product.kategori}</Text>
                </View>

                <View style={styles.metaDivider} />

                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Kondisi Fisik</Text>
                  <Text style={styles.metaValue}>{product.kondisi}</Text>
                </View>

                <View style={styles.metaDivider} />

                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Ukuran</Text>
                  <Text style={styles.metaValue}>{product.ukuran}</Text>
                </View>

                <View style={styles.metaDivider} />

                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Ditambahkan</Text>
                  <Text style={styles.metaValue}>
                    {formatTanggalWaktu(product.created_at)}
                  </Text>
                </View>

                <View style={styles.metaDivider} />

                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Terakhir Diubah</Text>
                  <Text style={styles.metaValue}>
                    {formatTanggalWaktu(product.updated_at)}
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Bar aksi bawah: Hapus (destructiveOutlined) & Edit Barang (primary) tanpa tab bar */}
          <View
            style={[
              styles.bottomActionBar,
              { paddingBottom: Math.max(insets.bottom, spacing.md) },
            ]}
          >
            <Button
              label="Hapus"
              variant="destructiveOutlined"
              leftIcon="trash-outline"
              onPress={handleOpenDeleteDialog}
              style={styles.actionButton}
            />
            <Button
              label="Edit Barang"
              variant="primary"
              leftIcon="create-outline"
              onPress={handleEditProduct}
              style={styles.actionButton}
            />
          </View>
        </>
      )}

      {/* Modal Dialog Konfirmasi Hapus (P05b_Dialog_Konfirmasi_Hapus) di atas scrim */}
      <Modal
        visible={deleteDialogVisible}
        transparent
        animationType="fade"
        onRequestClose={handleCloseDeleteDialog}
      >
        <View style={styles.dialogBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleCloseDeleteDialog}
            accessibilityRole="button"
            accessibilityLabel="Tutup dialog konfirmasi hapus"
          />

          <View style={styles.dialogCard}>
            <View style={styles.dialogIconCircle}>
              <Ionicons
                name="trash-outline"
                size={26}
                color={colors.error}
              />
            </View>

            <Text style={styles.dialogTitle}>Hapus barang ini?</Text>
            <Text style={styles.dialogBody}>
              {product
                ? `"${product.nama_barang}" akan dihapus permanen dari katalog toko Anda dan tidak bisa dikembalikan.`
                : 'Barang ini akan dihapus permanen dari katalog toko Anda.'}
            </Text>

            {deleteError ? (
              <View style={styles.dialogErrorBanner} accessibilityRole="alert">
                <Ionicons
                  name="alert-circle-outline"
                  size={16}
                  color={colors.error}
                />
                <Text style={styles.dialogErrorText}>{deleteError}</Text>
              </View>
            ) : null}

            <View style={styles.dialogActions}>
              <Button
                label="Batal"
                variant="outlined"
                leftIcon="close-outline"
                onPress={handleCloseDeleteDialog}
                disabled={deleting}
                style={styles.dialogButton}
              />
              <Button
                label="Hapus"
                variant="destructive"
                leftIcon="trash-outline"
                onPress={handleConfirmDelete}
                loading={deleting}
                style={styles.dialogButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  header: {
    backgroundColor: colors.bgBase,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderDivider,
  },
  headerBar: {
    height: layout.topAppBarHeight,
    paddingHorizontal: layout.screenMargin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: layout.iconButtonSize,
    height: layout.iconButtonSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -spacing.xs,
  },
  headerTitle: {
    ...typography.topBarTitle,
    color: colors.textPrimary,
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: {
    width: layout.iconButtonSize,
  },
  pressed: {
    opacity: 0.7,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: layout.screenMargin,
    gap: spacing.sm,
  },
  centerText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  emptyCard: {
    width: '100%',
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  heroImageContainer: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.bgSubtle,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyContainer: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.lg,
    gap: spacing.md,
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
  titleBlock: {
    gap: spacing.xxs,
  },
  priceText: {
    ...typography.displayPrice,
    color: colors.textPrimary,
  },
  productName: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  neutralBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  neutralBadgeText: {
    ...typography.label,
    color: colors.textPrimary,
  },
  statusBadge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  statusBadgeText: {
    ...typography.label,
  },
  infoCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  descriptionText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  metaLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  metaValue: {
    ...typography.cardTitle,
    color: colors.textPrimary,
    textAlign: 'right',
    flexShrink: 1,
  },
  metaDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderDivider,
  },
  bottomActionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bgCard,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderDivider,
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.sm,
  },
  actionButton: {
    flex: 1,
  },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.bgCard,
    borderRadius: radius.sheet,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    ...shadows.dialog,
  },
  dialogIconCircle: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxs,
  },
  dialogTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  dialogBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  dialogErrorBanner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.errorSoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  dialogErrorText: {
    ...typography.caption,
    color: colors.onErrorSoft,
    flex: 1,
  },
  dialogActions: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  dialogButton: {
    flex: 1,
  },
});
