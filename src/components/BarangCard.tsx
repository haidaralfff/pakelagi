// Komponen kartu produk preloved untuk grid 2 kolom di katalog Penjual dan Pembeli.
// Mengikuti aturan Flat Cards: latar putih bersih, border tipis 1px, foto rasio 4:3, dan tanpa drop shadow.

import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { formatRupiah } from '@/lib/format';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';

// Jenis kategori resmi sesuai skema database PakeLagi
export type ProductCategory = 'Pakaian' | 'Sepatu' | 'Aksesoris';

// Jenis kondisi fisik barang preloved
export type ProductCondition = 'Seperti Baru' | 'Baik' | 'Layak Pakai';

export interface BarangCardProps {
  // Nama barang preloved (ditampilkan maksimal 2 baris)
  namaBarang: string;
  // Deskripsi singkat / catatan kondisi dari penjual (ditampilkan maksimal 2 baris)
  deskripsi?: string | null;
  // Harga barang dalam satuan Rupiah (angka bulat positif)
  harga: number;
  // Sisa stok barang (0 = habis, 1 = stok terbatas terakota, >1 = netral)
  stok: number;
  // URL atau sumber lokal foto barang hasil jepretan kamera
  fotoUrl?: string | number | null;
  // Label kategori yang tampil sebagai pil tipis di pojok kiri atas foto
  kategori?: ProductCategory | string;
  // Metadata opsional kondisi fisik barang (misal: "Seperti Baru")
  kondisi?: ProductCondition | string;
  // Metadata opsional ukuran barang (misal: "M", "41", "All Size")
  ukuran?: string;
  // Alamat toko penjual yang ditampilkan di bagian bawah kartu
  alamatToko?: string | null;
  // Fungsi saat kartu ditekan untuk membuka halaman detail barang
  onPress?: () => void;
  // Gaya tambahan untuk mengatur lebar/margin pada grid 2 kolom
  style?: StyleProp<ViewStyle>;
}

export function BarangCard({
  namaBarang,
  deskripsi,
  harga,
  stok,
  fotoUrl,
  kategori,
  kondisi,
  ukuran,
  alamatToko,
  onPress,
  style,
}: BarangCardProps) {
  // Tentukan gaya dan label badge stok berdasarkan jumlah stok tersisa
  const stockBadge =
    stok <= 0
      ? {
          label: 'Stok habis',
          bg: colors.errorSoft,
          fg: colors.onErrorSoft,
        }
      : stok === 1
        ? {
            label: 'Stok: 1 tersisa',
            bg: colors.secondarySoft,
            fg: colors.onSecondarySoft,
          }
        : {
            label: `Stok: ${stok}`,
            bg: colors.bgSubtle,
            fg: colors.textSecondary,
          };

  // Gabungkan info kondisi & ukuran bila diberikan agar pembeli cepat memindai
  const metaParts = [kondisi, ukuran].filter(Boolean).join(' · ');
  const trimmedDeskripsi = deskripsi?.trim() ?? '';
  const trimmedAlamat = alamatToko?.trim() ?? '';

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${namaBarang}, ${formatRupiah(harga)}, ${stockBadge.label}`}
      style={({ pressed }) => [
        styles.card,
        pressed && Boolean(onPress) && styles.pressed,
        style,
      ]}
    >
      {/* Area foto barang rasio 4:3 penuh di bagian atas kartu */}
      <View style={styles.imageWrapper}>
        {fotoUrl ? (
          <Image
            source={typeof fotoUrl === 'string' ? { uri: fotoUrl } : fotoUrl}
            style={styles.image}
            contentFit="cover"
            transition={180}
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Ionicons
              name="image-outline"
              size={28}
              color={colors.textSecondary}
            />
          </View>
        )}

        {/* Pil kategori tipis di pojok kiri atas foto */}
        {kategori ? (
          <View style={styles.categoryPill}>
            <Text numberOfLines={1} style={styles.categoryText}>
              {kategori}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Isi kartu: nama barang, harga tabular, metadata opsional, dan badge stok */}
      <View style={styles.body}>
        <Text numberOfLines={2} style={styles.title}>
          {namaBarang}
        </Text>

        {trimmedDeskripsi ? (
          <Text numberOfLines={2} style={styles.descriptionText}>
            {trimmedDeskripsi}
          </Text>
        ) : null}

        <Text numberOfLines={1} style={styles.price}>
          {formatRupiah(harga)}
        </Text>

        {metaParts ? (
          <Text numberOfLines={1} style={styles.metaText}>
            {metaParts}
          </Text>
        ) : null}

        {trimmedAlamat ? (
          <View style={styles.addressRow}>
            <Ionicons
              name="location-outline"
              size={13}
              color={colors.textSecondary}
            />
            <Text numberOfLines={2} style={styles.addressText}>
              {trimmedAlamat}
            </Text>
          </View>
        ) : null}

        <View style={[styles.stockBadge, { backgroundColor: stockBadge.bg }]}>
          <Text
            numberOfLines={1}
            style={[styles.stockBadgeText, { color: stockBadge.fg }]}
          >
            {stockBadge.label}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadows.flat,
  },
  pressed: {
    opacity: 0.9,
  },
  imageWrapper: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.bgSubtle,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgSubtle,
  },
  categoryPill: {
    position: 'absolute',
    top: spacing.xs,
    left: spacing.xs,
    backgroundColor: '#FAF7F2EB',
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
  },
  categoryText: {
    ...typography.label,
    fontSize: 11,
    lineHeight: 14,
    color: colors.textPrimary,
  },
  body: {
    padding: spacing.sm,
    gap: 6,
  },
  title: {
    ...typography.cardTitle,
    color: colors.textPrimary,
  },
  descriptionText: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  price: {
    ...typography.cardPrice,
    color: colors.textPrimary,
  },
  metaText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },
  addressText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
    lineHeight: 16,
  },
  stockBadge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 2,
  },
  stockBadgeText: {
    ...typography.label,
    fontSize: 11,
    lineHeight: 14,
  },
});
