// Layar Pesanan Masuk Penjual (P08_Pesanan_Masuk).
// Menampilkan daftar pesanan dari tabel public.orders beserta rincian order_items & profil pembeli,
// filter status resmi (Semua, Menunggu Pembayaran, Diproses, Selesai), dan tombol update status pesanan.

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, FilterChip, TopAppBar } from '@/components';
import { useAuth } from '@/context/AuthContext';
import {
  formatOrderCode,
  formatRupiah,
  formatTanggalWaktu,
} from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';
import {
  ORDER_STATUS_FILTERS,
  type BuyerSummary,
  type DeliveryMethod,
  type OrderItemRecord,
  type OrderStatus,
  type OrderStatusFilter,
  type PaymentMethod,
  type SellerOrderRecord,
} from '@/types/seller';

// Bentuk mentah baris hasil select relasi Supabase (buyer bisa berupa objek atau array tunggal)
interface RawSellerOrderRow {
  id: string;
  buyer_id: string;
  seller_id: string;
  total_harga: number;
  metode_pengiriman: DeliveryMethod;
  alamat: string;
  metode_pembayaran: PaymentMethod;
  status: OrderStatus;
  created_at: string;
  buyer: BuyerSummary | BuyerSummary[] | null;
  order_items: OrderItemRecord[] | null;
}

// Menormalkan hasil join Supabase agar selalu rapi bertipe SellerOrderRecord
function normalizeOrderRow(row: RawSellerOrderRow): SellerOrderRecord {
  const normalizedBuyer = Array.isArray(row.buyer)
    ? (row.buyer[0] ?? null)
    : (row.buyer ?? null);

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
    buyer: normalizedBuyer,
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

// Tentukan warna badge status sesuai token warna WCAG AA di DESIGN.md
function getStatusBadgeTheme(status: OrderStatus) {
  if (status === 'Menunggu Pembayaran') {
    return {
      bg: colors.secondarySoft,
      fg: colors.onSecondarySoft,
    };
  }
  if (status === 'Diproses') {
    return {
      bg: colors.primarySoft,
      fg: colors.onPrimarySoft,
    };
  }
  return {
    bg: colors.successSoft,
    fg: colors.success,
  };
}

export default function PesananPenjualScreen() {
  const router = useRouter();
  const { user } = useAuth();

  // State daftar pesanan, filter status aktif, loading, refresh, update per-order, dan error
  const [orders, setOrders] = useState<SellerOrderRecord[]>([]);
  const [selectedStatus, setSelectedStatus] =
    useState<OrderStatusFilter>('Semua');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Ambil daftar pesanan masuk milik penjual beserta item dan nama pembelinya
  const fetchIncomingOrders = useCallback(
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
            buyer:profiles!buyer_id (
              id,
              nama,
              no_hp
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
          .eq('seller_id', user.id)
          .order('created_at', { ascending: false });

        if (error) {
          setErrorMessage(
            error.message || 'Gagal memuat daftar pesanan masuk.'
          );
          return;
        }

        const normalized = ((data ?? []) as unknown as RawSellerOrderRow[]).map(
          normalizeOrderRow
        );
        setOrders(normalized);
      } catch {
        setErrorMessage(
          'Koneksi bermasalah saat memuat pesanan masuk. Tarik ke bawah untuk mencoba lagi.'
        );
      } finally {
        setLoading(false);
      }
    },
    [user?.id]
  );

  // Muat ulang pesanan masuk otomatis setiap kali tab Pesanan dibuka
  useFocusEffect(
    useCallback(() => {
      fetchIncomingOrders({ silent: orders.length > 0 });
    }, [fetchIncomingOrders, orders.length])
  );

  // Tarik layar ke bawah untuk menyegarkan daftar pesanan
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchIncomingOrders({ silent: true });
    setRefreshing(false);
  }, [fetchIncomingOrders]);

  // Perbarui status pesanan di tabel public.orders ('Menunggu Pembayaran' -> 'Diproses' -> 'Selesai')
  const handleUpdateOrderStatus = async (
    orderId: string,
    nextStatus: Extract<OrderStatus, 'Diproses' | 'Selesai'>
  ) => {
    if (!user?.id || !isSupabaseConfigured || updatingOrderId) {
      return;
    }

    setUpdatingOrderId(orderId);
    setErrorMessage(null);

    try {
      const { data, error } = await supabase
        .from('orders')
        .update({ status: nextStatus })
        .eq('id', orderId)
        .eq('seller_id', user.id)
        .select('id, status')
        .maybeSingle();

      if (error || !data) {
        setErrorMessage(
          error?.message ||
            'Gagal memperbarui status pesanan. Silakan coba lagi.'
        );
        return;
      }

      // Perbarui status kartu secara langsung agar tampilan segera selaras
      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? { ...order, status: data.status as OrderStatus }
            : order
        )
      );
    } catch {
      setErrorMessage(
        'Koneksi bermasalah saat memperbarui status pesanan. Silakan coba lagi.'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Saring daftar pesanan berdasarkan tab filter status yang dipilih
  const filteredOrders = useMemo(() => {
    if (selectedStatus === 'Semua') {
      return orders;
    }
    return orders.filter((order) => order.status === selectedStatus);
  }, [orders, selectedStatus]);

  // Hitung jumlah pesanan per status agar penjual mudah memantau antrean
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

  // Header daftar berisi filter status dan banner error bila ada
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
          <Text style={styles.loadingText}>Memuat pesanan masuk...</Text>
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
            : 'Belum Ada Pesanan Masuk'}
        </Text>
        <Text style={styles.emptySubtitle}>
          {isFilteredEmpty
            ? 'Pilih tab Semua untuk melihat seluruh pesanan yang masuk ke toko Anda.'
            : 'Pesanan dari pembeli akan muncul di halaman ini. Anda dapat memproses pesanan dan menandainya selesai setelah dikirim atau COD.'}
        </Text>
        {isFilteredEmpty ? (
          <Button
            label="Lihat Semua Pesanan"
            variant="outlined"
            leftIcon="list-outline"
            onPress={() => setSelectedStatus('Semua')}
            fullWidth
            style={styles.emptyCta}
          />
        ) : null}
      </View>
    );
  };

  // Render satu kartu pesanan masuk sesuai P08_Pesanan_Masuk
  const renderOrderCard = ({ item }: { item: SellerOrderRecord }) => {
    const statusTheme = getStatusBadgeTheme(item.status);
    const isUpdatingThis = updatingOrderId === item.id;
    const isAnyUpdating = updatingOrderId !== null;
    const buyerName = item.buyer?.nama || 'Pembeli PakeLagi';

    return (
      <View style={styles.orderCard}>
        {/* Baris atas: Kode pesanan, waktu transaksi, dan badge status */}
        <View style={styles.orderHeaderRow}>
          <View style={styles.orderIdBlock}>
            <Text style={styles.orderCode}>{formatOrderCode(item.id)}</Text>
            <Text style={styles.orderDate}>
              {formatTanggalWaktu(item.created_at)}
            </Text>
          </View>

          <View
            style={[styles.statusBadge, { backgroundColor: statusTheme.bg }]}
          >
            <Text style={[styles.statusBadgeText, { color: statusTheme.fg }]}>
              {item.status}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Info pembeli */}
        <View style={styles.buyerRow}>
          <Ionicons
            name="person-outline"
            size={16}
            color={colors.textSecondary}
          />
          <Text style={styles.buyerName}>{buyerName}</Text>
          {item.buyer?.no_hp ? (
            <Text style={styles.buyerPhone}>· {item.buyer.no_hp}</Text>
          ) : null}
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

        {/* Info metode pembayaran & alamat/COD pengiriman */}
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

        {/* Tombol aksi update status sesuai alur transaksi PakeLagi */}
        {item.status === 'Menunggu Pembayaran' ? (
          <Button
            label="Proses Pesanan"
            leftIcon="cube-outline"
            onPress={() => handleUpdateOrderStatus(item.id, 'Diproses')}
            loading={isUpdatingThis}
            disabled={isAnyUpdating && !isUpdatingThis}
            fullWidth
          />
        ) : item.status === 'Diproses' ? (
          <Button
            label="Tandai Selesai"
            leftIcon="checkmark-done-outline"
            onPress={() => handleUpdateOrderStatus(item.id, 'Selesai')}
            loading={isUpdatingThis}
            disabled={isAnyUpdating && !isUpdatingThis}
            fullWidth
          />
        ) : (
          <View style={styles.completedNote}>
            <Ionicons
              name="checkmark-circle"
              size={18}
              color={colors.success}
            />
            <Text style={styles.completedNoteText}>
              Pesanan telah selesai diproses
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      {/* Header atas menampilkan judul Pesanan Masuk dan pintasan profil */}
      <TopAppBar
        role="penjual"
        title="Pesanan Masuk"
        includeSafeAreaTop
        onProfilePress={() => router.navigate('/(penjual)/akun')}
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
  emptyCta: {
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
  buyerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  buyerName: {
    ...typography.cardTitle,
    color: colors.textPrimary,
  },
  buyerPhone: {
    ...typography.caption,
    color: colors.textSecondary,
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
});
