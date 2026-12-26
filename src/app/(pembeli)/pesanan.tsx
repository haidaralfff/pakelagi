// Layar Pesanan Saya Pembeli (B10_Pesanan_Pembeli).
// Menampilkan daftar pesanan milik pembeli dari tabel public.orders beserta rincian order_items & toko penjual,
// filter status resmi (Semua, Menunggu Pembayaran, Diproses, Selesai), status badge ber-ikon Ionicons,
// pull-to-refresh, serta aksi kontekstual Bayar QRIS / Info Transfer dan Chat Penjual.

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, FilterChip, TopAppBar } from '@/components';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import {
  formatOrderCode,
  formatRupiah,
  formatTanggalWaktu,
} from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { openSellerWhatsApp } from '@/lib/whatsapp';
import {
  colors,
  layout,
  radius,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';
import type { BuyerOrderRecord, SellerSummary } from '@/types/buyer';
import {
  ORDER_STATUS_FILTERS,
  type DeliveryMethod,
  type OrderItemRecord,
  type OrderStatus,
  type OrderStatusFilter,
  type PaymentMethod,
} from '@/types/seller';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

// Bentuk mentah baris hasil select relasi Supabase (seller bisa berupa objek tunggal atau array)
interface RawBuyerOrderRow {
  id: string;
  buyer_id: string;
  seller_id: string;
  total_harga: number;
  metode_pengiriman: DeliveryMethod;
  alamat: string;
  metode_pembayaran: PaymentMethod;
  status: OrderStatus;
  created_at: string;
  seller: SellerSummary | SellerSummary[] | null;
  order_items: OrderItemRecord[] | null;
}

// Menormalkan baris join Supabase agar selalu rapi bertipe BuyerOrderRecord
function normalizeBuyerOrderRow(row: RawBuyerOrderRow): BuyerOrderRecord {
  const normalizedSeller = Array.isArray(row.seller)
    ? (row.seller[0] ?? null)
    : (row.seller ?? null);

  return {
    id: row.id,
    buyer_id: row.buyer_id,
    seller_id: row.seller_id,
    total_harga: row.total_harga,
    metode_pengiriman: row.metode_pengiriman,
    alamat: row.alamat,
    metode_pembayaran: row.metode_pembayaran,
    status: row.status,
    created_at: row.created_at,
    seller: normalizedSeller,
    order_items: Array.isArray(row.order_items) ? row.order_items : [],
  };
}

// Pilih ikon Ionicons sesuai metode pembayaran pada pesanan
function getPaymentIcon(
  method: PaymentMethod
): 'qr-code-outline' | 'card-outline' | 'cash-outline' {
  if (method === 'QRIS') return 'qr-code-outline';
  if (method === 'Transfer Bank') return 'card-outline';
  return 'cash-outline';
}

// Tentukan warna dan ikon Ionicons pada badge status pesanan sesuai DESIGN.md
function getStatusBadgeMeta(status: OrderStatus): {
  bg: string;
  fg: string;
  icon: IoniconName;
} {
  if (status === 'Menunggu Pembayaran') {
    return {
      bg: colors.secondarySoft,
      fg: colors.onSecondarySoft,
      icon: 'time-outline',
    };
  }
  if (status === 'Diproses') {
    return {
      bg: colors.primarySoft,
      fg: colors.onPrimarySoft,
      icon: 'cube-outline',
    };
  }
  return {
    bg: colors.successSoft,
    fg: colors.success,
    icon: 'checkmark-circle-outline',
  };
}

export default function PesananPembeliScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { totalItemCount, refreshCart } = useCart();

  // State daftar pesanan pembeli, filter status aktif, loading, refresh, error, dan modal panduan bayar
  const [orders, setOrders] = useState<BuyerOrderRecord[]>([]);
  const [selectedStatus, setSelectedStatus] =
    useState<OrderStatusFilter>('Semua');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paymentModalOrder, setPaymentModalOrder] =
    useState<BuyerOrderRecord | null>(null);

  // Ambil daftar pesanan milik pembeli aktif dari tabel public.orders beserta item dan info penjual
  const fetchBuyerOrders = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!user?.id || !isSupabaseConfigured) {
        setOrders([]);
        setLoading(false);
        return;
      }

      if (!options?.silent) {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        const { data, error } = await supabase
          .from('orders')
          .select(
            `
            id,
            buyer_id,
            seller_id,
            total_harga,
            metode_pengiriman,
            alamat,
            metode_pembayaran,
            status,
            created_at,
            seller:profiles!seller_id (
              id,
              nama,
              no_hp,
              alamat_toko
            ),
            order_items (
              id,
              product_id,
              nama_barang,
              harga,
              qty,
              subtotal
            )
          `
          )
          .eq('buyer_id', user.id)
          .order('created_at', { ascending: false });

        if (error) {
          setErrorMessage(error.message || 'Gagal memuat daftar pesanan Anda.');
          return;
        }

        const normalized = ((data ?? []) as unknown as RawBuyerOrderRow[]).map(
          normalizeBuyerOrderRow
        );
        setOrders(normalized);
      } catch {
        setErrorMessage(
          'Koneksi bermasalah saat memuat pesanan. Tarik layar ke bawah untuk mencoba lagi.'
        );
      } finally {
        setLoading(false);
      }
    },
    [user?.id]
  );

  // Muat ulang pesanan dan badge keranjang setiap kali tab Pesanan dibuka
  useFocusEffect(
    useCallback(() => {
      fetchBuyerOrders({ silent: orders.length > 0 });
      refreshCart({ silent: true });
    }, [fetchBuyerOrders, orders.length, refreshCart])
  );

  // Tarik layar ke bawah untuk menyegarkan status terbaru pesanan
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      fetchBuyerOrders({ silent: true }),
      refreshCart({ silent: true }),
    ]);
    setRefreshing(false);
  }, [fetchBuyerOrders, refreshCart]);

  // Saring daftar pesanan berdasarkan tab filter status resmi
  const filteredOrders = useMemo(() => {
    if (selectedStatus === 'Semua') {
      return orders;
    }
    return orders.filter((order) => order.status === selectedStatus);
  }, [orders, selectedStatus]);

  // Hitung jumlah pesanan per status untuk ditampilkan pada chip filter
  const countByStatus = useMemo(() => {
    const counts: Record<OrderStatusFilter, number> = {
      Semua: orders.length,
      'Menunggu Pembayaran': 0,
      Diproses: 0,
      Selesai: 0,
    };

    for (const order of orders) {
      counts[order.status] = (counts[order.status] ?? 0) + 1;
    }
    return counts;
  }, [orders]);

  // Hubungi penjual terkait pesanan ini lewat WhatsApp
  const handleChatSeller = (
    order: BuyerOrderRecord,
    isPaymentConfirmation = false
  ) => {
    const sellerName = order.seller?.nama ?? 'Penjual PakeLagi';
    const orderCode = formatOrderCode(order.id);
    const totalText = formatRupiah(order.total_harga);

    const message = isPaymentConfirmation
      ? `Halo ${sellerName}, saya ingin konfirmasi pembayaran untuk pesanan ${orderCode} senilai ${totalText} (${order.metode_pembayaran}) di PakeLagi.`
      : `Halo ${sellerName}, saya ingin menanyakan pesanan ${orderCode} senilai ${totalText} di aplikasi PakeLagi.`;

    openSellerWhatsApp({
      sellerName,
      phone: order.seller?.no_hp,
      message,
    });
  };

  // Header daftar berisi filter status resmi dan banner error bila ada
  const renderListHeader = () => (
    <View style={styles.headerSection}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {ORDER_STATUS_FILTERS.map((status) => {
          const count = countByStatus[status];
          const label = count > 0 ? `${status} (${count})` : status;

          return (
            <FilterChip
              key={status}
              label={label}
              selected={selectedStatus === status}
              onPress={() => setSelectedStatus(status)}
            />
          );
        })}
      </ScrollView>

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
    </View>
  );

  // Tampilan pemuatan atau kondisi kosong saat belum ada pesanan
  const renderEmptyState = () => {
    if (loading) {
      return (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Memuat pesanan Anda...</Text>
        </View>
      );
    }

    const isFilteredEmpty = orders.length > 0 && selectedStatus !== 'Semua';

    return (
      <View style={styles.emptyCard}>
        <View style={styles.iconCircle}>
          <Ionicons name="receipt-outline" size={28} color={colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>
          {isFilteredEmpty
            ? `Belum ada pesanan ${selectedStatus}`
            : 'Belum Ada Pesanan'}
        </Text>
        <Text style={styles.emptySubtitle}>
          {isFilteredEmpty
            ? 'Pilih tab Semua untuk melihat seluruh riwayat pesanan Anda.'
            : 'Riwayat pembelian beserta status pembayaran QRIS, Transfer Bank, atau COD Anda akan tampil di sini.'}
        </Text>
        <Button
          label={isFilteredEmpty ? 'Lihat Semua Pesanan' : 'Lihat Katalog'}
          variant="outlined"
          leftIcon={isFilteredEmpty ? 'list-outline' : 'storefront-outline'}
          onPress={() => {
            if (isFilteredEmpty) {
              setSelectedStatus('Semua');
            } else {
              router.navigate('/(pembeli)/katalog');
            }
          }}
          fullWidth
          style={styles.ctaButton}
        />
      </View>
    );
  };

  // Render satu kartu pesanan Pembeli sesuai B10_Pesanan_Pembeli di DESIGN.md
  const renderOrderCard = ({ item }: { item: BuyerOrderRecord }) => {
    const statusMeta = getStatusBadgeMeta(item.status);
    const sellerName = item.seller?.nama ?? 'Toko PakeLagi';
    const needsOnlinePayment =
      item.status === 'Menunggu Pembayaran' &&
      (item.metode_pembayaran === 'QRIS' ||
        item.metode_pembayaran === 'Transfer Bank');

    return (
      <View style={styles.orderCard}>
        {/* Baris atas: Kode pesanan, tanggal transaksi, dan status badge ber-ikon Ionicons */}
        <View style={styles.orderHeaderRow}>
          <View style={styles.orderIdBlock}>
            <Text style={styles.orderCode}>{formatOrderCode(item.id)}</Text>
            <Text style={styles.orderDate}>
              {formatTanggalWaktu(item.created_at)}
            </Text>
          </View>

          <View
            style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}
          >
            <Ionicons name={statusMeta.icon} size={13} color={statusMeta.fg} />
            <Text style={[styles.statusBadgeText, { color: statusMeta.fg }]}>
              {item.status}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Nama toko penjual */}
        <View style={styles.sellerRow}>
          <Ionicons
            name="storefront-outline"
            size={16}
            color={colors.textSecondary}
          />
          <Text numberOfLines={1} style={styles.sellerName}>
            {sellerName}
          </Text>
        </View>

        {/* Rincian barang yang dipesan dari tabel public.order_items */}
        <View style={styles.itemsBox}>
          {item.order_items.length > 0 ? (
            item.order_items.map((orderItem) => (
              <View key={orderItem.id} style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text numberOfLines={2} style={styles.itemName}>
                    {orderItem.nama_barang}
                  </Text>
                  <Text style={styles.itemQtyPrice}>
                    {orderItem.qty} x {formatRupiah(orderItem.harga)}
                  </Text>
                </View>
                <Text style={styles.itemSubtotal}>
                  {formatRupiah(orderItem.subtotal)}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.itemQtyPrice}>
              Rincian barang tidak tersedia.
            </Text>
          )}
        </View>

        {/* Info metode pembayaran & pengiriman dengan ikon Ionicons */}
        <View style={styles.metaGroup}>
          <View style={styles.metaLine}>
            <Ionicons
              name={getPaymentIcon(item.metode_pembayaran)}
              size={16}
              color={colors.textSecondary}
            />
            <Text style={styles.metaText}>
              Pembayaran: {item.metode_pembayaran}
            </Text>
          </View>

          <View style={styles.metaLine}>
            <Ionicons
              name="location-outline"
              size={16}
              color={colors.textSecondary}
            />
            <Text style={styles.metaText}>
              {item.metode_pengiriman}: {item.alamat}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Ringkasan total pembayaran */}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total Bayar</Text>
          <Text style={styles.totalPrice}>
            {formatRupiah(item.total_harga)}
          </Text>
        </View>

        {/* Aksi kontekstual pembeli: Bayar QRIS / Info Transfer, Chat Penjual, atau status Selesai */}
        {needsOnlinePayment ? (
          <View style={styles.actionsRow}>
            <Button
              label="Chat Penjual"
              variant="outlined"
              leftIcon="logo-whatsapp"
              onPress={() => handleChatSeller(item, false)}
              style={styles.actionButton}
            />
            <Button
              label={
                item.metode_pembayaran === 'QRIS'
                  ? 'Bayar QRIS'
                  : 'Info Transfer'
              }
              variant="primary"
              leftIcon={getPaymentIcon(item.metode_pembayaran)}
              onPress={() => setPaymentModalOrder(item)}
              style={styles.actionButton}
            />
          </View>
        ) : item.status === 'Selesai' ? (
          <View style={styles.completedNote}>
            <Ionicons
              name="checkmark-circle"
              size={18}
              color={colors.success}
            />
            <Text style={styles.completedNoteText}>Pesanan telah selesai</Text>
          </View>
        ) : (
          <Button
            label="Chat Penjual"
            variant="outlined"
            leftIcon="logo-whatsapp"
            onPress={() => handleChatSeller(item, false)}
            fullWidth
          />
        )}
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      {/* Header atas menampilkan judul Pesanan Saya, ikon Keranjang ber-badge, dan pintasan Profil */}
      <TopAppBar
        role="pembeli"
        title="Pesanan Saya"
        cartCount={totalItemCount}
        includeSafeAreaTop
        onCartPress={() => router.push('/(pembeli)/keranjang')}
        onProfilePress={() => router.navigate('/(pembeli)/akun')}
      />

      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        renderItem={renderOrderCard}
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

      {/* Modal Instruksi Pembayaran QRIS / Transfer Bank untuk pesanan Menunggu Pembayaran */}
      <Modal
        visible={Boolean(paymentModalOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setPaymentModalOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPaymentModalOrder(null)}
            accessibilityRole="button"
            accessibilityLabel="Tutup panduan pembayaran"
          />

          {paymentModalOrder ? (
            <View
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom, spacing.md) },
              ]}
            >
              <View style={styles.modalHandle} />

              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  {paymentModalOrder.metode_pembayaran === 'QRIS'
                    ? 'Pembayaran QRIS'
                    : 'Pembayaran Transfer Bank'}
                </Text>
                <Pressable
                  onPress={() => setPaymentModalOrder(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Tutup"
                  style={styles.modalCloseButton}
                >
                  <Ionicons name="close" size={22} color={colors.textPrimary} />
                </Pressable>
              </View>

              <View style={styles.paymentPreviewBox}>
                <Ionicons
                  name={getPaymentIcon(paymentModalOrder.metode_pembayaran)}
                  size={40}
                  color={colors.primary}
                />
                <Text style={styles.paymentPreviewCode}>
                  {formatOrderCode(paymentModalOrder.id)}
                </Text>
                <Text style={styles.paymentPreviewTotal}>
                  {formatRupiah(paymentModalOrder.total_harga)}
                </Text>
                <Text style={styles.paymentPreviewSeller}>
                  Penerima: {paymentModalOrder.seller?.nama ?? 'Toko PakeLagi'}
                </Text>
              </View>

              <Text style={styles.paymentGuideText}>
                {paymentModalOrder.metode_pembayaran === 'QRIS'
                  ? 'Minta kode QRIS resmi toko atau kirim bukti bayar ke penjual melalui WhatsApp. Penjual akan memverifikasi dan mengubah status pesanan menjadi Diproses.'
                  : 'Minta nomor rekening toko dan kirim bukti transfer ke penjual melalui WhatsApp. Setelah diverifikasi, status pesanan akan otomatis diperbarui menjadi Diproses.'}
              </Text>

              <View style={styles.modalActions}>
                <Button
                  label="Tutup"
                  variant="outlined"
                  leftIcon="close-outline"
                  onPress={() => setPaymentModalOrder(null)}
                  style={styles.actionButton}
                />
                <Button
                  label="Konfirmasi via WA"
                  variant="primary"
                  leftIcon="logo-whatsapp"
                  onPress={() => {
                    const targetOrder = paymentModalOrder;
                    setPaymentModalOrder(null);
                    handleChatSeller(targetOrder, true);
                  }}
                  style={styles.modalPrimaryAction}
                />
              </View>
            </View>
          ) : null}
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
  listContent: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.xs,
    paddingBottom: layout.listBottomPadding,
    gap: spacing.md,
  },
  headerSection: {
    gap: spacing.sm,
  },
  chipRow: {
    gap: spacing.xs,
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
  loadingCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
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
  ctaButton: {
    marginTop: spacing.xs,
  },
  orderCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  orderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  orderIdBlock: {
    gap: 2,
    flexShrink: 1,
  },
  orderCode: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  orderDate: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusBadgeText: {
    ...typography.label,
    fontSize: 11,
    lineHeight: 14,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderDivider,
  },
  sellerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sellerName: {
    ...typography.cardTitle,
    color: colors.textPrimary,
    flex: 1,
  },
  itemsBox: {
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    ...typography.cardTitle,
    color: colors.textPrimary,
  },
  itemQtyPrice: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  itemSubtotal: {
    ...typography.cardTitle,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  metaGroup: {
    gap: 6,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  totalPrice: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
  },
  completedNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.successSoft,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  completedNoteText: {
    ...typography.label,
    color: colors.success,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.scrim,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.bgCard,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.xs,
    gap: spacing.md,
    ...shadows.sheet,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderDivider,
    alignSelf: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  modalCloseButton: {
    width: layout.iconButtonSize,
    height: layout.iconButtonSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.xs,
  },
  paymentPreviewBox: {
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.xxs,
  },
  paymentPreviewCode: {
    ...typography.label,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  paymentPreviewTotal: {
    ...typography.displayPrice,
    color: colors.primary,
  },
  paymentPreviewSeller: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  paymentGuideText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  modalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  modalPrimaryAction: {
    flex: 1.4,
  },
});
