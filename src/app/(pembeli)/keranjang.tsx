// Layar Keranjang Belanja Pembeli (B07_Keranjang_Belanja).
// Menampilkan daftar item keranjang dengan checkbox pilih item, foto 4:3, info toko & kriteria barang,
// stepper jumlah (- / qty / +) dengan batas stok, tombol hapus & kosongkan keranjang, serta sticky bar Checkout.

import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components';
import { isCartItemCheckoutEligible, useCart } from '@/context/CartContext';
import { formatRupiah } from '@/lib/format';
import { colors, fontFamilies, layout, radius, spacing, typography } from '@/theme/tokens';
import type { CartItemRecord } from '@/types/buyer';

export default function KeranjangPembeliScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    items,
    selectedIds,
    selectedItems,
    totalItemCount,
    selectedItemCount,
    selectedTotalPrice,
    loading,
    mutating,
    error,
    refreshCart,
    incrementItem,
    decrementItem,
    removeItem,
    clearCart,
    toggleSelectItem,
    toggleSelectAll,
  } = useCart();

  // State refresh tarik layar dan pesan feedback/error lokal saat ubah item
  const [refreshing, setRefreshing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Segarkan data keranjang dan stok produk terbaru setiap kali layar keranjang dibuka
  useFocusEffect(
    useCallback(() => {
      setActionError(null);
      refreshCart({ silent: items.length > 0 });
    }, [refreshCart, items.length])
  );

  // Tarik layar ke bawah untuk memeriksa pembaruan stok produk di keranjang
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setActionError(null);
    await refreshCart({ silent: true });
    setRefreshing(false);
  }, [refreshCart]);

  // Daftar item yang valid (produk masih ada & stok cukup) untuk penanda Pilih Semua
  const eligibleItems = useMemo(
    () => items.filter(isCartItemCheckoutEligible),
    [items]
  );

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const isAllSelected =
    eligibleItems.length > 0 && selectedItems.length === eligibleItems.length;

  // Hitung jumlah toko berbeda pada item yang dicentang untuk memberi info pemisahan order per penjual
  const uniqueSelectedSellersCount = useMemo(() => {
    const sellerIds = new Set<string>();
    for (const item of selectedItems) {
      if (item.product?.seller_id) {
        sellerIds.add(item.product.seller_id);
      }
    }
    return sellerIds.size;
  }, [selectedItems]);

  // Tambah kuantitas item dengan validasi batas stok
  const handleIncrement = async (item: CartItemRecord) => {
    setActionError(null);
    const result = await incrementItem(item.id);
    if (!result.ok && result.error) {
      setActionError(result.error);
    }
  };

  // Kurangi kuantitas item (minimal 1; gunakan ikon hapus untuk menghapus item)
  const handleDecrement = async (item: CartItemRecord) => {
    setActionError(null);
    const result = await decrementItem(item.id);
    if (!result.ok && result.error) {
      setActionError(result.error);
    }
  };

  // Hapus satu barang dari keranjang
  const handleRemoveItem = async (item: CartItemRecord) => {
    setActionError(null);
    const result = await removeItem(item.id);
    if (!result.ok && result.error) {
      setActionError(result.error);
    }
  };

  // Konfirmasi sebelum mengosongkan seluruh isi keranjang belanja
  const handleConfirmClearCart = () => {
    if (items.length === 0 || mutating) {
      return;
    }

    const executeClear = async () => {
      setActionError(null);
      const result = await clearCart();
      if (!result.ok && result.error) {
        setActionError(result.error);
      }
    };

    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined'
          ? window.confirm('Kosongkan seluruh barang di keranjang belanja?')
          : true;
      if (confirmed) {
        executeClear();
      }
      return;
    }

    Alert.alert(
      'Kosongkan Keranjang',
      'Semua barang yang tersimpan di keranjang belanja akan dihapus. Lanjutkan?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Kosongkan',
          style: 'destructive',
          onPress: () => {
            executeClear();
          },
        },
      ]
    );
  };

  // Lanjut ke layar Checkout & Pembayaran (B08)
  const handleProceedCheckout = () => {
    if (selectedItems.length === 0) {
      setActionError('Pilih minimal 1 barang yang tersedia untuk checkout.');
      return;
    }
    setActionError(null);
    router.push('/(pembeli)/checkout');
  };

  const displayError = actionError ?? error;

  // Header daftar berisi kontrol Pilih Semua, tombol Kosongkan, info multi-toko, dan banner error
  const renderListHeader = () => {
    if (items.length === 0) {
      return null;
    }

    return (
      <View style={styles.listHeader}>
        {/* Bar Pilih Semua & Kosongkan Keranjang */}
        <View style={styles.selectAllBar}>
          <Pressable
            onPress={toggleSelectAll}
            disabled={eligibleItems.length === 0}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isAllSelected }}
            style={({ pressed }) => [
              styles.selectAllLeft,
              pressed && styles.pressed,
            ]}
          >
            <View
              style={[
                styles.checkbox,
                isAllSelected && styles.checkboxChecked,
                eligibleItems.length === 0 && styles.checkboxDisabled,
              ]}
            >
              {isAllSelected ? (
                <Ionicons name="checkmark" size={14} color={colors.onPrimary} />
              ) : null}
            </View>
            <Text style={styles.selectAllText}>
              Pilih Semua ({eligibleItems.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={handleConfirmClearCart}
            disabled={mutating}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Kosongkan keranjang belanja"
            style={({ pressed }) => [
              styles.clearButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.clearButtonText}>Kosongkan</Text>
          </Pressable>
        </View>

        {/* Info singkat jika barang terpilih berasal dari lebih dari 1 toko penjual */}
        {uniqueSelectedSellersCount > 1 ? (
          <View style={styles.infoBanner}>
            <Ionicons
              name="storefront-outline"
              size={16}
              color={colors.onPrimarySoft}
            />
            <Text style={styles.infoBannerText}>
              Barang dari {uniqueSelectedSellersCount} toko berbeda akan dibuat
              menjadi {uniqueSelectedSellersCount} pesanan terpisah per penjual.
            </Text>
          </View>
        ) : null}

        {/* Banner error bila ada kendala stok atau jaringan */}
        {displayError ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={colors.error}
            />
            <Text style={styles.errorBannerText}>{displayError}</Text>
          </View>
        ) : null}
      </View>
    );
  };

  // Tampilan saat memuat atau keranjang belanja kosong
  const renderEmptyState = () => {
    if (loading) {
      return (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Memuat keranjang belanja...</Text>
        </View>
      );
    }

    return (
      <View style={styles.emptyCard}>
        <View style={styles.iconCircle}>
          <Ionicons name="cart-outline" size={28} color={colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>Keranjang Belanja Kosong</Text>
        <Text style={styles.emptySubtitle}>
          Pilih pakaian, sepatu, atau aksesoris preloved favorit Anda di katalog
          lalu tambahkan ke keranjang.
        </Text>
        <Button
          label="Jelajahi Katalog"
          variant="primary"
          leftIcon="storefront-outline"
          onPress={() => router.replace('/(pembeli)/katalog')}
          fullWidth
          style={styles.emptyCta}
        />
      </View>
    );
  };

  // Render satu kartu barang di keranjang belanja
  const renderCartItem = ({ item }: { item: CartItemRecord }) => {
    const product = item.product;
    const isEligible = isCartItemCheckoutEligible(item);
    const isChecked = isEligible && selectedIdSet.has(item.id);
    const sellerName = product?.seller?.nama ?? 'Toko PakeLagi';
    const maxStock = product?.stok ?? 0;
    const isOutOfStock = !product || maxStock <= 0;
    const isExceedingStock = Boolean(product && maxStock > 0 && item.qty > maxStock);

    return (
      <View style={styles.itemCard}>
        {/* Baris nama toko penjual */}
        <View style={styles.sellerHeaderRow}>
          <Ionicons
            name="storefront-outline"
            size={14}
            color={colors.textSecondary}
          />
          <Text numberOfLines={1} style={styles.sellerName}>
            {sellerName}
          </Text>
        </View>

        <View style={styles.itemMainRow}>
          {/* Checkbox pilih item untuk checkout (area sentuh aman 44x44dp) */}
          <Pressable
            onPress={() => toggleSelectItem(item.id)}
            disabled={!isEligible}
            accessibilityRole="checkbox"
            accessibilityLabel={`Pilih ${product?.nama_barang ?? 'barang'}`}
            accessibilityState={{ checked: isChecked, disabled: !isEligible }}
            style={styles.checkboxHitArea}
          >
            <View
              style={[
                styles.checkbox,
                isChecked && styles.checkboxChecked,
                !isEligible && styles.checkboxDisabled,
              ]}
            >
              {isChecked ? (
                <Ionicons name="checkmark" size={14} color={colors.onPrimary} />
              ) : null}
            </View>
          </Pressable>

          {/* Thumbnail foto barang rasio 4:3 */}
          <Pressable
            onPress={() => {
              if (product) {
                router.push({
                  pathname: '/(pembeli)/produk/[id]',
                  params: { id: product.id },
                });
              }
            }}
            style={styles.thumbWrapper}
          >
            {product?.foto_url ? (
              <Image
                source={{ uri: product.foto_url }}
                style={styles.thumbImage}
                contentFit="cover"
                transition={160}
              />
            ) : (
              <View style={styles.thumbPlaceholder}>
                <Ionicons
                  name="image-outline"
                  size={20}
                  color={colors.textSecondary}
                />
              </View>
            )}
          </Pressable>

          {/* Detail nama barang, kondisi/ukuran, harga, dan stok */}
          <View style={styles.itemDetails}>
            <Text numberOfLines={2} style={styles.itemName}>
              {product?.nama_barang ?? 'Produk tidak lagi tersedia'}
            </Text>

            {product ? (
              <Text numberOfLines={1} style={styles.itemMeta}>
                {product.kondisi} · Ukuran {product.ukuran}
              </Text>
            ) : null}

            <Text style={styles.itemPrice}>
              {product ? formatRupiah(product.harga) : '-'}
            </Text>

            {isOutOfStock ? (
              <Text style={styles.stockErrorText}>
                Stok habis. Hapus item ini dari keranjang.
              </Text>
            ) : isExceedingStock ? (
              <Text style={styles.stockErrorText}>
                Stok tersisa {maxStock}. Kurangi jumlah agar bisa checkout.
              </Text>
            ) : (
              <Text style={styles.stockInfoText}>Stok tersedia: {maxStock}</Text>
            )}
          </View>
        </View>

        {/* Baris kontrol bawah: tombol hapus & stepper jumlah (- / qty / +) */}
        <View style={styles.itemControlsRow}>
          <Pressable
            onPress={() => handleRemoveItem(item)}
            disabled={mutating}
            accessibilityRole="button"
            accessibilityLabel={`Hapus ${product?.nama_barang ?? 'barang'} dari keranjang`}
            style={({ pressed }) => [
              styles.deleteButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="trash-outline" size={18} color={colors.error} />
            <Text style={styles.deleteButtonText}>Hapus</Text>
          </Pressable>

          {!isOutOfStock ? (
            <View style={styles.stepper}>
              <Pressable
                onPress={() => handleDecrement(item)}
                disabled={mutating || item.qty <= 1}
                accessibilityRole="button"
                accessibilityLabel="Kurangi jumlah"
                style={({ pressed }) => [
                  styles.stepperButton,
                  (mutating || item.qty <= 1) && styles.stepperDisabled,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="remove"
                  size={16}
                  color={colors.textPrimary}
                />
              </Pressable>

              <Text style={styles.stepperQty}>{item.qty}</Text>

              <Pressable
                onPress={() => handleIncrement(item)}
                disabled={mutating || item.qty >= maxStock}
                accessibilityRole="button"
                accessibilityLabel="Tambah jumlah"
                style={({ pressed }) => [
                  styles.stepperButton,
                  (mutating || item.qty >= maxStock) && styles.stepperDisabled,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="add" size={16} color={colors.textPrimary} />
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      {/* Header navigasi atas dengan judul Keranjang (N) */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerBar}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </Pressable>

          <Text numberOfLines={1} style={styles.headerTitle}>
            Keranjang ({totalItemCount})
          </Text>

          <View style={styles.headerSpacer} />
        </View>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderCartItem}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={renderEmptyState}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />

      {/* Sticky bottom bar ringkasan total & tombol Checkout saat keranjang terisi */}
      {items.length > 0 ? (
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: Math.max(insets.bottom, spacing.md) },
          ]}
        >
          <View style={styles.totalBlock}>
            <Text style={styles.totalCaption}>
              Total ({selectedItemCount} barang)
            </Text>
            <Text style={styles.totalAmount}>
              {formatRupiah(selectedTotalPrice)}
            </Text>
          </View>

          <Button
            label="Checkout"
            variant="primary"
            leftIcon="card-outline"
            onPress={handleProceedCheckout}
            disabled={selectedItems.length === 0 || mutating}
            style={styles.checkoutButton}
          />
        </View>
      ) : null}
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
    opacity: 0.72,
  },
  listContent: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.sm,
  },
  listHeader: {
    gap: spacing.sm,
    marginBottom: spacing.xxs,
  },
  selectAllBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    minHeight: layout.touchTargetMinHeight,
  },
  selectAllLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  selectAllText: {
    ...typography.cardTitle,
    color: colors.textPrimary,
  },
  clearButton: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  clearButtonText: {
    ...typography.label,
    color: colors.error,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
  },
  infoBannerText: {
    ...typography.caption,
    color: colors.onPrimarySoft,
    flex: 1,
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
  itemCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  sellerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sellerName: {
    ...typography.label,
    color: colors.textSecondary,
    flex: 1,
  },
  itemMainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  checkboxHitArea: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -spacing.xs,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.borderControl,
    backgroundColor: colors.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkboxDisabled: {
    opacity: 0.4,
    backgroundColor: colors.bgSubtle,
  },
  thumbWrapper: {
    width: 88,
    aspectRatio: 4 / 3,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.bgSubtle,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemDetails: {
    flex: 1,
    gap: 3,
  },
  itemName: {
    ...typography.cardTitle,
    color: colors.textPrimary,
  },
  itemMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  itemPrice: {
    ...typography.cardPrice,
    color: colors.textPrimary,
    marginTop: 2,
  },
  stockInfoText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  stockErrorText: {
    ...typography.caption,
    fontFamily: fontFamilies.sansSemiBold,
    color: colors.error,
  },
  itemControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderDivider,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.xs,
    marginLeft: -spacing.xs,
  },
  deleteButtonText: {
    ...typography.label,
    color: colors.error,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderDivider,
  },
  stepperButton: {
    width: 38,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperDisabled: {
    opacity: 0.35,
  },
  stepperQty: {
    ...typography.cardTitle,
    color: colors.textPrimary,
    minWidth: 32,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  loadingCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  emptyCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxs,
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
  },
  emptyCta: {
    marginTop: spacing.xs,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    backgroundColor: colors.bgCard,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderDivider,
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.sm,
  },
  totalBlock: {
    flex: 1,
    gap: 2,
  },
  totalCaption: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  totalAmount: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  checkoutButton: {
    minWidth: 148,
  },
});
