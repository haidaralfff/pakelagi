// Layar Konfirmasi Pesanan Berhasil (B09_Pesanan_Berhasil).
// Menampilkan ikon centang hijau, ringkasan nomor pesanan, metode pembayaran, pengiriman, total bayar,
// serta tombol navigasi Lihat Pesanan dan Kembali ke Katalog.

import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components';
import { formatRupiah } from '@/lib/format';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';

// Ambil nilai string tunggal dari parameter rute Expo Router
function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

// Pilih ikon Ionicons sesuai metode pembayaran yang digunakan
function getPaymentIcon(
  method: string
): 'qr-code-outline' | 'card-outline' | 'cash-outline' {
  if (method === 'QRIS') return 'qr-code-outline';
  if (method === 'Transfer Bank') return 'card-outline';
  return 'cash-outline';
}

export default function PesananBerhasilScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    orderCodes?: string | string[];
    orderCount?: string | string[];
    totalHarga?: string | string[];
    metodePembayaran?: string | string[];
    metodePengiriman?: string | string[];
  }>();

  const orderCodes = getSingleParam(params.orderCodes) || '#PKL-000000';
  const orderCount = Number.parseInt(getSingleParam(params.orderCount) || '1', 10);
  const totalHarga = Number.parseInt(getSingleParam(params.totalHarga) || '0', 10);
  const metodePembayaran = getSingleParam(params.metodePembayaran) || 'QRIS';
  const metodePengiriman =
    getSingleParam(params.metodePengiriman) || 'Antar Alamat';

  const safeOrderCount = Number.isNaN(orderCount) || orderCount < 1 ? 1 : orderCount;
  const safeTotalHarga = Number.isNaN(totalHarga) ? 0 : totalHarga;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, spacing.xl) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Ikon sukses besar berwarna hijau sesuai spesifikasi B09_Pesanan_Berhasil */}
        <View style={styles.heroBlock}>
          <View style={styles.successCircle}>
            <Ionicons
              name="checkmark-circle-outline"
              size={52}
              color={colors.success}
            />
          </View>

          <Text style={styles.title}>Pesanan Berhasil Dibuat</Text>
          <Text style={styles.subtitle}>
            {safeOrderCount > 1
              ? `${safeOrderCount} pesanan telah tercatat dan stok barang berhasil diamankan untuk Anda.`
              : 'Pesanan Anda telah tercatat dan stok barang berhasil diamankan.'}
          </Text>
        </View>

        {/* Kartu ringkasan transaksi yang baru saja dibuat */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Nomor Pesanan</Text>
            <Text style={styles.summaryValue}>{orderCodes}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Metode Bayar</Text>
            <View style={styles.inlineValue}>
              <Ionicons
                name={getPaymentIcon(metodePembayaran)}
                size={16}
                color={colors.primary}
              />
              <Text style={styles.summaryValue}>{metodePembayaran}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Pengiriman</Text>
            <Text style={styles.summaryValue}>{metodePengiriman}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.summaryRow}>
            <Text style={styles.totalLabel}>Total Bayar</Text>
            <Text style={styles.totalValue}>
              {formatRupiah(safeTotalHarga)}
            </Text>
          </View>
        </View>

        {/* Panduan singkat langkah berikutnya sesuai metode pembayaran */}
        <View style={styles.nextStepBox}>
          <Ionicons
            name="information-circle-outline"
            size={18}
            color={colors.onPrimarySoft}
          />
          <Text style={styles.nextStepText}>
            {metodePembayaran === 'COD'
              ? 'Penjual akan segera memproses pesanan Anda. Siapkan pembayaran tunai saat barang diterima.'
              : 'Buka halaman Pesanan Saya untuk melihat instruksi pembayaran dan menghubungi penjual agar pesanan segera diproses.'}
          </Text>
        </View>

        {/* Tombol navigasi utama: Lihat Pesanan & Kembali ke Katalog */}
        <View style={styles.actionsBlock}>
          <Button
            label="Lihat Pesanan"
            variant="primary"
            leftIcon="receipt-outline"
            onPress={() => router.replace('/(pembeli)/pesanan')}
            fullWidth
          />
          <Button
            label="Kembali ke Katalog"
            variant="outlined"
            leftIcon="storefront-outline"
            onPress={() => router.replace('/(pembeli)/katalog')}
            fullWidth
          />
        </View>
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
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.xl,
    gap: spacing.lg,
  },
  heroBlock: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  successCircle: {
    width: 84,
    height: 84,
    borderRadius: radius.pill,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.screenTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 320,
  },
  summaryCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  summaryLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  summaryValue: {
    ...typography.cardTitle,
    color: colors.textPrimary,
    textAlign: 'right',
    flexShrink: 1,
  },
  inlineValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  nextStepBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
  },
  nextStepText: {
    ...typography.caption,
    color: colors.onPrimarySoft,
    flex: 1,
  },
  actionsBlock: {
    gap: spacing.sm,
  },
});
