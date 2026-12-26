// Layar Checkout & Pembayaran (B08_Checkout_Pembayaran).
// Menyediakan ringkasan item per penjual, pilihan metode pengiriman (Antar Alamat / COD Ketemuan),
// form alamat & catatan opsional, pilihan metode pembayaran (QRIS / Transfer Bank / COD),
// ringkasan biaya, serta eksekusi pesanan atomik via RPC public.checkout_cart (auto-potong stok).

import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useMemo, useState, type ComponentProps } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, InputField } from '@/components';
import { useCart } from '@/context/CartContext';
import { validateCheckoutForm } from '@/lib/buyerValidation';
import { formatOrderCode, formatRupiah } from '@/lib/format';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';
import type { CartItemRecord } from '@/types/buyer';
import type { DeliveryMethod, PaymentMethod } from '@/types/seller';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

// Opsi metode pengiriman sesuai constraint tabel public.orders di supabase/schema.sql
interface DeliveryOption {
  value: DeliveryMethod;
  title: string;
  subtitle: string;
  icon: IoniconName;
}

const DELIVERY_OPTIONS: readonly DeliveryOption[] = [
  {
    value: 'Antar Alamat',
    title: 'Antar Alamat',
    subtitle: 'Barang diantar ke alamat rumah atau kos Anda',
    icon: 'location-outline',
  },
  {
    value: 'COD Ketemuan',
    title: 'COD Ketemuan',
    subtitle: 'Ketemuan langsung di titik temu bersama penjual',
    icon: 'people-outline',
  },
] as const;

// Opsi metode pembayaran sesuai constraint tabel public.orders di supabase/schema.sql
interface PaymentOption {
  value: PaymentMethod;
  title: string;
  subtitle: string;
  icon: IoniconName;
}

const PAYMENT_OPTIONS: readonly PaymentOption[] = [
  {
    value: 'QRIS',
    title: 'QRIS',
    subtitle: 'Bayar cepat lewat e-wallet atau mobile banking',
    icon: 'qr-code-outline',
  },
  {
    value: 'Transfer Bank',
    title: 'Transfer Bank',
    subtitle: 'Transfer langsung ke rekening toko penjual',
    icon: 'card-outline',
  },
  {
    value: 'COD',
    title: 'COD',
    subtitle: 'Bayar tunai saat barang diterima di lokasi',
    icon: 'cash-outline',
  },
] as const;

// Kelompok item checkout berdasarkan penjual (selaras dengan RPC checkout_cart)
interface SellerCheckoutGroup {
  sellerId: string;
  sellerName: string;
  items: CartItemRecord[];
  subtotal: number;
}

export default function CheckoutPembayaranScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    selectedItems,
    selectedItemCount,
    selectedTotalPrice,
    checkoutSelected,
  } = useCart();

  // State input metode pengiriman, alamat/COD, catatan opsional, metode pembayaran, dan error
  const [metodePengiriman, setMetodePengiriman] =
    useState<DeliveryMethod>('Antar Alamat');
  const [alamat, setAlamat] = useState('');
  const [catatan, setCatatan] = useState('');
  const [metodePembayaran, setMetodePembayaran] =
    useState<PaymentMethod>('QRIS');
  const [alamatError, setAlamatError] = useState<string | undefined>(undefined);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Kelompokkan item terpilih per toko penjual agar pembeli melihat rincian pesanan dengan transparan
  const sellerGroups = useMemo<SellerCheckoutGroup[]>(() => {
    const map = new Map<string, SellerCheckoutGroup>();

    for (const item of selectedItems) {
      if (!item.product) continue;
      const sellerId = item.product.seller_id;
      const sellerName = item.product.seller?.nama ?? 'Toko PakeLagi';
      const itemSubtotal = item.product.harga * item.qty;

      const existing = map.get(sellerId);
      if (existing) {
        existing.items.push(item);
        existing.subtotal += itemSubtotal;
      } else {
        map.set(sellerId, {
          sellerId,
          sellerName,
          items: [item],
          subtotal: itemSubtotal,
        });
      }
    }

    return Array.from(map.values());
  }, [selectedItems]);

  // Validasi dan proses pembuatan pesanan ke Supabase lewat RPC public.checkout_cart
  const handleConfirmCheckout = async () => {
    if (submitting || selectedItems.length === 0) {
      return;
    }

    setSubmitError(null);
    const validation = validateCheckoutForm({
      metodePengiriman,
      alamat,
      catatan,
      metodePembayaran,
    });

    if (!validation.valid) {
      setAlamatError(validation.errors.alamat);
      return;
    }

    setAlamatError(undefined);
    setSubmitting(true);

    const result = await checkoutSelected({
      cartItemIds: selectedItems.map((item) => item.id),
      metodePengiriman,
      alamat: validation.finalAlamat,
      metodePembayaran,
    });

    setSubmitting(false);

    if (result.error || result.orders.length === 0) {
      setSubmitError(
        result.error ??
          'Pesanan belum berhasil dibuat. Periksa kembali ketersediaan stok.'
      );
      return;
    }

    // Susun ringkasan hasil pesanan dari respons RPC untuk ditampilkan di layar B09_Pesanan_Berhasil
    const orderCodes = result.orders
      .map((order) => formatOrderCode(order.id))
      .join(', ');
    const totalFromServer = result.orders.reduce(
      (sum, order) => sum + order.total_harga,
      0
    );

    router.replace({
      pathname: '/(pembeli)/pesanan-berhasil',
      params: {
        orderCodes,
        orderCount: String(result.orders.length),
        totalHarga: String(totalFromServer || selectedTotalPrice),
        metodePembayaran,
        metodePengiriman,
      },
    });
  };

  return (
    <View style={styles.screen}>
      {/* Header navigasi atas dengan tombol kembali ke Keranjang */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerBar}>
          <Pressable
            onPress={() => router.back()}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Kembali ke keranjang"
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </Pressable>

          <Text numberOfLines={1} style={styles.headerTitle}>
            Checkout
          </Text>

          <View style={styles.headerSpacer} />
        </View>
      </View>

      {selectedItems.length === 0 ? (
        <View style={styles.emptyWrapper}>
          <View style={styles.emptyCard}>
            <View style={styles.iconCircle}>
              <Ionicons name="cart-outline" size={28} color={colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>Belum Ada Barang Dipilih</Text>
            <Text style={styles.emptySubtitle}>
              Kembali ke keranjang belanja dan centang minimal satu barang yang
              ingin dibeli.
            </Text>
            <Button
              label="Kembali ke Keranjang"
              variant="outlined"
              leftIcon="cart-outline"
              onPress={() => router.replace('/(pembeli)/keranjang')}
              fullWidth
            />
          </View>
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {/* Banner error apabila stok habis mendadak atau gagal simpan di Supabase */}
            {submitError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={colors.error}
                />
                <Text style={styles.errorBannerText}>{submitError}</Text>
              </View>
            ) : null}

            {/* Bagian 1: Ringkasan Barang yang Dipesan (dikelompokkan per toko penjual) */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Ringkasan Barang ({selectedItemCount})
              </Text>

              {sellerGroups.length > 1 ? (
                <View style={styles.multiSellerNotice}>
                  <Ionicons
                    name="information-circle-outline"
                    size={16}
                    color={colors.onPrimarySoft}
                  />
                  <Text style={styles.multiSellerText}>
                    Karena berasal dari {sellerGroups.length} toko berbeda,
                    sistem akan membuat {sellerGroups.length} pesanan terpisah.
                  </Text>
                </View>
              ) : null}

              {sellerGroups.map((group, groupIndex) => (
                <View key={group.sellerId} style={styles.sellerGroup}>
                  {groupIndex > 0 ? <View style={styles.divider} /> : null}

                  <View style={styles.sellerRow}>
                    <Ionicons
                      name="storefront-outline"
                      size={15}
                      color={colors.primary}
                    />
                    <Text style={styles.sellerName}>{group.sellerName}</Text>
                  </View>

                  {group.items.map((item) => {
                    const product = item.product;
                    if (!product) return null;

                    return (
                      <View key={item.id} style={styles.itemRow}>
                        <View style={styles.itemThumb}>
                          {product.foto_url ? (
                            <Image
                              source={{ uri: product.foto_url }}
                              style={styles.itemThumbImg}
                              contentFit="cover"
                            />
                          ) : (
                            <View style={styles.itemThumbPlaceholder}>
                              <Ionicons
                                name="image-outline"
                                size={16}
                                color={colors.textSecondary}
                              />
                            </View>
                          )}
                        </View>

                        <View style={styles.itemInfo}>
                          <Text numberOfLines={2} style={styles.itemName}>
                            {product.nama_barang}
                          </Text>
                          <Text style={styles.itemMeta}>
                            {item.qty} x {formatRupiah(product.harga)} ·{' '}
                            {product.ukuran}
                          </Text>
                        </View>

                        <Text style={styles.itemSubtotal}>
                          {formatRupiah(product.harga * item.qty)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* Bagian 2: Pilihan Metode Pengiriman + Alamat / Lokasi COD */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Metode Pengiriman</Text>

              <View style={styles.optionList}>
                {DELIVERY_OPTIONS.map((option) => {
                  const selected = metodePengiriman === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => {
                        setMetodePengiriman(option.value);
                        if (alamatError) setAlamatError(undefined);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.optionCard,
                        selected && styles.optionCardSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.optionIconBox,
                          selected && styles.optionIconBoxSelected,
                        ]}
                      >
                        <Ionicons
                          name={option.icon}
                          size={20}
                          color={
                            selected ? colors.primary : colors.textSecondary
                          }
                        />
                      </View>

                      <View style={styles.optionTextBlock}>
                        <Text style={styles.optionTitle}>{option.title}</Text>
                        <Text style={styles.optionSubtitle}>
                          {option.subtitle}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.radioOuter,
                          selected && styles.radioOuterSelected,
                        ]}
                      >
                        {selected ? <View style={styles.radioInner} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              <InputField
                label={
                  metodePengiriman === 'COD Ketemuan'
                    ? 'Lokasi Ketemuan COD'
                    : 'Alamat Pengiriman'
                }
                leftIcon="location-outline"
                placeholder={
                  metodePengiriman === 'COD Ketemuan'
                    ? 'Contoh: Depan Perpustakaan Kota, pukul 16.00'
                    : 'Contoh: Jl. Kaliurang KM 6 No. 12, Sleman'
                }
                value={alamat}
                onChangeText={(text) => {
                  setAlamat(text);
                  if (alamatError) setAlamatError(undefined);
                }}
                error={alamatError}
              />

              <InputField
                label="Catatan untuk Penjual (Opsional)"
                leftIcon="chatbox-ellipses-outline"
                placeholder="Contoh: Tolong bungkus rapi ya"
                value={catatan}
                onChangeText={setCatatan}
              />
            </View>

            {/* Bagian 3: Pilihan Metode Pembayaran (QRIS / Transfer Bank / COD) */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Metode Pembayaran</Text>

              <View style={styles.optionList}>
                {PAYMENT_OPTIONS.map((option) => {
                  const selected = metodePembayaran === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => setMetodePembayaran(option.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.optionCard,
                        selected && styles.optionCardSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.optionIconBox,
                          selected && styles.optionIconBoxSelected,
                        ]}
                      >
                        <Ionicons
                          name={option.icon}
                          size={20}
                          color={
                            selected ? colors.primary : colors.textSecondary
                          }
                        />
                      </View>

                      <View style={styles.optionTextBlock}>
                        <Text style={styles.optionTitle}>{option.title}</Text>
                        <Text style={styles.optionSubtitle}>
                          {option.subtitle}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.radioOuter,
                          selected && styles.radioOuterSelected,
                        ]}
                      >
                        {selected ? <View style={styles.radioInner} /> : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {/* Keterangan alur pembayaran sesuai metode yang dipilih */}
              <View style={styles.paymentNoteBox}>
                <Ionicons
                  name={
                    metodePembayaran === 'QRIS'
                      ? 'qr-code-outline'
                      : metodePembayaran === 'Transfer Bank'
                        ? 'card-outline'
                        : 'cash-outline'
                  }
                  size={16}
                  color={colors.textSecondary}
                />
                <Text style={styles.paymentNoteText}>
                  {metodePembayaran === 'QRIS'
                    ? 'Setelah konfirmasi, instruksi pembayaran QRIS tersedia di halaman Pesanan Saya.'
                    : metodePembayaran === 'Transfer Bank'
                      ? 'Setelah konfirmasi, hubungi penjual atau cek instruksi transfer di halaman Pesanan Saya.'
                      : 'Siapkan uang pas sesuai total bayar saat barang diserahkan oleh penjual.'}
                </Text>
              </View>
            </View>

            {/* Bagian 4: Ringkasan Biaya (Subtotal, Ongkir, Total Bayar) */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Ringkasan Biaya</Text>

              <View style={styles.costRow}>
                <Text style={styles.costLabel}>
                  Subtotal ({selectedItemCount} barang)
                </Text>
                <Text style={styles.costValue}>
                  {formatRupiah(selectedTotalPrice)}
                </Text>
              </View>

              <View style={styles.costRow}>
                <Text style={styles.costLabel}>Ongkir</Text>
                <Text style={styles.costFree}>Gratis</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.costRow}>
                <Text style={styles.totalLabel}>Total Bayar</Text>
                <Text style={styles.totalValue}>
                  {formatRupiah(selectedTotalPrice)}
                </Text>
              </View>
            </View>
          </ScrollView>

          {/* Bar aksi bawah sticky: Total Bayar + tombol Bayar Sekarang */}
          <View
            style={[
              styles.bottomBar,
              { paddingBottom: Math.max(insets.bottom, spacing.md) },
            ]}
          >
            <View style={styles.bottomTotalBlock}>
              <Text style={styles.bottomTotalLabel}>Total Bayar</Text>
              <Text style={styles.bottomTotalAmount}>
                {formatRupiah(selectedTotalPrice)}
              </Text>
            </View>

            <Button
              label="Bayar Sekarang"
              variant="primary"
              leftIcon="checkmark-circle-outline"
              onPress={handleConfirmCheckout}
              loading={submitting}
              disabled={submitting}
              style={styles.payButton}
            />
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  flex: {
    flex: 1,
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
    opacity: 0.78,
  },
  scrollContent: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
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
  card: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  multiSellerNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  multiSellerText: {
    ...typography.caption,
    color: colors.onPrimarySoft,
    flex: 1,
  },
  sellerGroup: {
    gap: spacing.sm,
  },
  sellerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sellerName: {
    ...typography.label,
    color: colors.primary,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemThumb: {
    width: 56,
    aspectRatio: 4 / 3,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.bgSubtle,
  },
  itemThumbImg: {
    width: '100%',
    height: '100%',
  },
  itemThumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    ...typography.cardTitle,
    color: colors.textPrimary,
  },
  itemMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  itemSubtotal: {
    ...typography.cardTitle,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  optionList: {
    gap: spacing.xs,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.md,
    padding: spacing.sm,
    minHeight: 60,
  },
  optionCardSelected: {
    borderColor: colors.primary,
    borderWidth: 1.5,
    backgroundColor: '#F4F9F6',
  },
  optionIconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconBoxSelected: {
    backgroundColor: colors.primarySoft,
  },
  optionTextBlock: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    ...typography.cardTitle,
    color: colors.textPrimary,
  },
  optionSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderControl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  paymentNoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  paymentNoteText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  costRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  costLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  costValue: {
    ...typography.cardTitle,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  costFree: {
    ...typography.label,
    color: colors.success,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderDivider,
  },
  totalLabel: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  totalValue: {
    ...typography.sectionTitle,
    color: colors.primary,
    fontVariant: ['tabular-nums'],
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
  bottomTotalBlock: {
    flex: 1,
    gap: 2,
  },
  bottomTotalLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  bottomTotalAmount: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  payButton: {
    minWidth: 168,
  },
  emptyWrapper: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: layout.screenMargin,
  },
  emptyCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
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
    marginBottom: spacing.xs,
  },
});
