// Layar Detail Barang Pembeli (B05_Detail_Pembeli).
// Menampilkan foto barang bersih tanpa overlay, harga tabular, nama barang, info toko penjual,
// badge kriteria lengkap (kategori, kondisi, ukuran, stok), serta bar aksi bawah Chat Penjual & + Keranjang.

import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components';
import { useCart } from '@/context/CartContext';
import { formatRupiah, formatTanggalWaktu } from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { openSellerWhatsApp } from '@/lib/whatsapp';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';
import type { BuyerProductRecord, SellerSummary } from '@/types/buyer';
import type {
  SellerProductCategory,
  SellerProductCondition,
} from '@/types/seller';

// Struktur mentah baris hasil select detail produk + relasi profil penjual
interface RawProductDetailRow {
  id: string;
  seller_id: string;
  nama_barang: string;
  kategori: SellerProductCategory;
  kondisi: SellerProductCondition;
  ukuran: string;
  harga: number;
  stok: number;
  foto_url: string;
  deskripsi: string | null;
  storage_path: string | null;
  created_at: string;
  updated_at: string;
  seller: SellerSummary | SellerSummary[] | null;
}

// Ambil nilai ID tunggal dari parameter rute dinamis [id]
function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

// Normalkan data join seller dari Supabase agar selalu berbentuk objek tunggal atau null
function normalizeProductDetail(row: RawProductDetailRow): BuyerProductRecord {
  const normalizedSeller = Array.isArray(row.seller)
    ? (row.seller[0] ?? null)
    : (row.seller ?? null);

  return {
    id: row.id,
    seller_id: row.seller_id,
    nama_barang: row.nama_barang,
    kategori: row.kategori,
    kondisi: row.kondisi,
    ukuran: row.ukuran,
    harga: row.harga,
    stok: row.stok,
    foto_url: row.foto_url,
    deskripsi: row.deskripsi,
    storage_path: row.storage_path,
    created_at: row.created_at,
    updated_at: row.updated_at,
    seller: normalizedSeller,
  };
}

export default function DetailBarangPembeliScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const productId = getSingleParam(params.id);

  const {
    totalItemCount,
    getProductQtyInCart,
    addToCart,
    refreshCart,
  } = useCart();

  // State data produk, pemuatan, refresh, proses tambah keranjang, dan feedback pengguna
  const [product, setProduct] = useState<BuyerProductRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cartFeedback, setCartFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Ambil detail produk beserta profil toko penjual dari tabel public.products
  const fetchProductDetail = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!productId || !isSupabaseConfigured) {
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
            `
            id,
            seller_id,
            nama_barang,
            kategori,
            kondisi,
            ukuran,
            harga,
            stok,
            foto_url,
            deskripsi,
            storage_path,
            created_at,
            updated_at,
            seller:profiles!seller_id (
              id,
              nama,
              no_hp,
              alamat_toko
            )
          `
          )
          .eq('id', productId)
          .maybeSingle();

        if (error) {
          setErrorMessage(error.message || 'Gagal memuat detail barang.');
          return;
        }

        if (!data) {
          setProduct(null);
          setErrorMessage('Barang sudah tidak tersedia atau telah dihapus.');
          return;
        }

        setProduct(normalizeProductDetail(data as unknown as RawProductDetailRow));
      } catch {
        setErrorMessage('Koneksi bermasalah saat memuat detail barang.');
      } finally {
        setLoading(false);
      }
    },
    [productId]
  );

  // Segarkan detail barang dan status keranjang setiap kali halaman detail dibuka
  useFocusEffect(
    useCallback(() => {
      setCartFeedback(null);
      fetchProductDetail({
        silent: Boolean(product && product.id === productId),
      });
      refreshCart({ silent: true });
    }, [fetchProductDetail, product, productId, refreshCart])
  );

  // Tarik layar ke bawah untuk memuat ulang stok terbaru barang
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      fetchProductDetail({ silent: true }),
      refreshCart({ silent: true }),
    ]);
    setRefreshing(false);
  }, [fetchProductDetail, refreshCart]);

  // Tambah 1 unit barang ke keranjang dengan validasi batas stok (qty <= stok)
  const handleAddToCart = async () => {
    if (!product || addingToCart) {
      return;
    }

    setCartFeedback(null);
    setAddingToCart(true);

    const result = await addToCart(product, 1);
    setAddingToCart(false);

    if (!result.ok) {
      setCartFeedback({
        type: 'error',
        message: result.error ?? 'Gagal menambahkan barang ke keranjang.',
      });
      return;
    }

    setCartFeedback({
      type: 'success',
      message: `Berhasil ditambahkan ke keranjang (${result.newQty ?? 1} dari ${product.stok} stok).`,
    });
  };

  // Hubungi penjual lewat WhatsApp dengan pesan produk yang sedang dilihat
  const handleChatSeller = () => {
    if (!product) {
      return;
    }

    const sellerName = product.seller?.nama ?? 'Penjual PakeLagi';
    const message = `Halo ${sellerName}, saya tertarik dengan barang "${product.nama_barang}" (${formatRupiah(product.harga)}) di aplikasi PakeLagi. Apakah masih tersedia?`;

    openSellerWhatsApp({
      sellerName,
      phone: product.seller?.no_hp,
      message,
    });
  };

  // Hitung jumlah produk ini yang sudah masuk di keranjang & apakah stok masih bisa ditambah
  const qtyInCart = product ? getProductQtyInCart(product.id) : 0;
  const isOutOfStock = !product || product.stok <= 0;
  const isCartLimitReached = Boolean(product && product.stok > 0 && qtyInCart >= product.stok);
  const canAddMore = Boolean(product && !isOutOfStock && !isCartLimitReached);

  // Tentukan warna badge stok sesuai panduan warna DESIGN.md
  const getStockBadge = (stok: number) => {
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

  const stockBadge = product ? getStockBadge(product.stok) : null;
  const sellerName = product?.seller?.nama ?? 'Toko PakeLagi';
  const formattedBadge = totalItemCount > 99 ? '99+' : String(totalItemCount);

  return (
    <View style={styles.screen}>
      {/* Header navigasi atas dengan tombol kembali dan pintasan Keranjang ber-badge */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerBar}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Kembali ke katalog"
            style={({ pressed }) => [
              styles.headerIconButton,
              styles.backButtonOffset,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </Pressable>

          <Text numberOfLines={1} style={styles.headerTitle}>
            Detail Barang
          </Text>

          <Pressable
            onPress={() => router.push('/(pembeli)/keranjang')}
            accessibilityRole="button"
            accessibilityLabel={
              totalItemCount > 0
                ? `Buka keranjang belanja, ${totalItemCount} barang`
                : 'Buka keranjang belanja'
            }
            style={({ pressed }) => [
              styles.headerIconButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="cart-outline"
              size={24}
              color={colors.textPrimary}
            />
            {totalItemCount > 0 ? (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{formattedBadge}</Text>
              </View>
            ) : null}
          </Pressable>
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
              {errorMessage || 'Barang tidak ditemukan di katalog.'}
            </Text>
            <Button
              label="Kembali ke Katalog"
              variant="outlined"
              onPress={() => router.replace('/(pembeli)/katalog')}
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
            {/* Foto besar barang bersih tanpa overlay sesuai B05_Detail_Pembeli */}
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

            <View style={styles.bodyContainer}>
              {/* Banner feedback sukses atau gagal saat menambahkan barang ke keranjang */}
              {cartFeedback ? (
                <View
                  style={[
                    styles.feedbackBanner,
                    cartFeedback.type === 'success'
                      ? styles.successBanner
                      : styles.errorBanner,
                  ]}
                  accessibilityRole="alert"
                >
                  <Ionicons
                    name={
                      cartFeedback.type === 'success'
                        ? 'checkmark-circle'
                        : 'alert-circle-outline'
                    }
                    size={18}
                    color={
                      cartFeedback.type === 'success'
                        ? colors.success
                        : colors.error
                    }
                  />
                  <Text
                    style={[
                      styles.feedbackText,
                      cartFeedback.type === 'success'
                        ? styles.successText
                        : styles.errorText,
                    ]}
                  >
                    {cartFeedback.message}
                  </Text>
                  {cartFeedback.type === 'success' ? (
                    <Pressable
                      onPress={() => router.push('/(pembeli)/keranjang')}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Lihat keranjang"
                    >
                      <Text style={styles.viewCartLink}>Lihat</Text>
                    </Pressable>
                  ) : null}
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
                      style={[
                        styles.statusBadgeText,
                        { color: stockBadge.fg },
                      ]}
                    >
                      {stockBadge.label}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Info kuantitas barang ini di keranjang bila sudah ditambahkan */}
              {qtyInCart > 0 ? (
                <View style={styles.inCartNotice}>
                  <Ionicons
                    name="cart"
                    size={16}
                    color={colors.onPrimarySoft}
                  />
                  <Text style={styles.inCartNoticeText}>
                    {qtyInCart} barang sudah ada di keranjang Anda
                  </Text>
                </View>
              ) : null}

              {/* Kartu informasi toko penjual */}
              <View style={styles.sellerCard}>
                <View style={styles.sellerIconCircle}>
                  <Ionicons
                    name="storefront-outline"
                    size={22}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.sellerInfo}>
                  <Text numberOfLines={1} style={styles.sellerName}>
                    {sellerName}
                  </Text>
                  <Text style={styles.sellerSubtitle}>
                    {product.seller?.no_hp
                      ? `Toko Preloved · ${product.seller.no_hp}`
                      : 'Toko Preloved PakeLagi'}
                  </Text>
                  {product.seller?.alamat_toko ? (
                    <View style={styles.sellerAddressRow}>
                      <Ionicons
                        name="location-outline"
                        size={14}
                        color={colors.textSecondary}
                      />
                      <Text style={styles.sellerAddressText}>
                        {product.seller.alamat_toko}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {/* Kartu catatan kondisi fisik dari penjual */}
              <View style={styles.infoCard}>
                <Text style={styles.sectionHeading}>Catatan Kondisi Barang</Text>
                <Text style={styles.descriptionText}>
                  {product.deskripsi?.trim()
                    ? product.deskripsi.trim()
                    : 'Penjual tidak menambahkan catatan tambahan. Periksa foto dan informasi kondisi di atas sebelum membeli.'}
                </Text>
              </View>

              {/* Kartu ringkasan spesifikasi barang */}
              <View style={styles.infoCard}>
                <Text style={styles.sectionHeading}>Rincian Barang</Text>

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
                  <Text style={styles.metaLabel}>Stok Tersedia</Text>
                  <Text style={styles.metaValue}>{product.stok} barang</Text>
                </View>

                <View style={styles.metaDivider} />

                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Diperbarui</Text>
                  <Text style={styles.metaValue}>
                    {formatTanggalWaktu(product.updated_at)}
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Bar aksi bawah: Chat Penjual (outlined) + Tambah ke Keranjang (primary) tanpa tab bar */}
          <View
            style={[
              styles.bottomActionBar,
              { paddingBottom: Math.max(insets.bottom, spacing.md) },
            ]}
          >
            <Button
              label="Chat Penjual"
              variant="outlined"
              leftIcon="logo-whatsapp"
              onPress={handleChatSeller}
              style={styles.chatButton}
            />
            <Button
              label={
                isOutOfStock
                  ? 'Stok Habis'
                  : isCartLimitReached
                    ? 'Maks. di Keranjang'
                    : '+ Keranjang'
              }
              variant="primary"
              leftIcon="cart-outline"
              onPress={handleAddToCart}
              loading={addingToCart}
              disabled={!canAddMore}
              style={styles.cartButton}
            />
          </View>
        </>
      )}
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
  headerIconButton: {
    width: layout.iconButtonSize,
    height: layout.iconButtonSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  backButtonOffset: {
    marginLeft: -spacing.xs,
  },
  headerTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    flex: 1,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  cartBadge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.secondary,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: {
    color: colors.onPrimary,
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700',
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
  errorBanner: {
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
  errorText: {
    color: colors.onErrorSoft,
  },
  viewCartLink: {
    ...typography.label,
    color: colors.primary,
    paddingHorizontal: spacing.xs,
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
  inCartNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  inCartNoticeText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.onPrimarySoft,
  },
  sellerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  sellerIconCircle: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerInfo: {
    flex: 1,
    gap: 2,
  },
  sellerName: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  sellerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  sellerAddressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginTop: 2,
  },
  sellerAddressText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
    lineHeight: 17,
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
  chatButton: {
    flex: 0.95,
  },
  cartButton: {
    flex: 1.2,
  },
});
