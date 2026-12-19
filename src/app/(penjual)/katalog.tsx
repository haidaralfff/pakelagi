// Layar Katalog Penjual (P01_Katalog_Penjual & P01b_Empty_Katalog_Penjual).
// Menampilkan daftar barang milik penjual dari tabel public.products, pencarian cepat, chip kategori,
// pull-to-refresh, auto-refresh saat layar kembali fokus, dan navigasi ke Detail Barang Penjual (P05).

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  BarangCard,
  Button,
  FilterChip,
  InputField,
  TopAppBar,
} from '@/components';
import { useAuth } from '@/context/AuthContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';
import {
  PRODUCT_CATEGORIES,
  type ProductRecord,
  type SellerProductCategory,
} from '@/types/seller';

// Daftar pilihan filter kategori untuk katalog Penjual (tanpa filter harga sesuai DESIGN.md)
const CATEGORY_TABS = ['Semua', ...PRODUCT_CATEGORIES] as const;

// Satu kelompok kategori pada SectionList katalog penjual (berisi baris grid 2 kolom)
interface SellerCatalogSection {
  title: SellerProductCategory;
  count: number;
  data: Array<{ key: string; items: ProductRecord[] }>;
}

export default function KatalogPenjualScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();

  // State data produk penjual, pencarian, kategori, loading, refresh, dan pesan error
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Ambil daftar barang milik penjual yang sedang login dari tabel public.products
  const fetchSellerProducts = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!user?.id || !isSupabaseConfigured) {
        setProducts([]);
        setLoading(false);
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
          .eq('seller_id', user.id)
          .order('created_at', { ascending: false });

        if (error) {
          setErrorMessage(
            error.message || 'Gagal memuat katalog barang toko Anda.'
          );
          return;
        }

        setProducts((data ?? []) as ProductRecord[]);
      } catch {
        setErrorMessage(
          'Koneksi bermasalah saat memuat katalog. Tarik layar ke bawah untuk mencoba lagi.'
        );
      } finally {
        setLoading(false);
      }
    },
    [user?.id]
  );

  // Muat ulang katalog otomatis setiap kali layar kembali fokus (setelah tambah, edit, atau hapus barang)
  useFocusEffect(
    useCallback(() => {
      fetchSellerProducts({ silent: products.length > 0 });
    }, [fetchSellerProducts, products.length])
  );

  // Tarik layar ke bawah untuk menyegarkan daftar barang dari Supabase
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchSellerProducts({ silent: true });
    setRefreshing(false);
  }, [fetchSellerProducts]);

  // Saring daftar barang berdasarkan kategori terpilih dan kata kunci pencarian
  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return products.filter((item) => {
      const matchCategory =
        selectedCategory === 'Semua' || item.kategori === selectedCategory;

      if (!matchCategory) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const searchableText = [
        item.nama_barang,
        item.kategori,
        item.kondisi,
        item.ukuran,
      ]
        .join(' ')
        .toLowerCase();

      return searchableText.includes(normalizedQuery);
    });
  }, [products, selectedCategory, searchQuery]);

  // Kelompokkan barang terfilter per kategori resmi (Pakaian, Sepatu, Aksesoris)
  // lalu pasangkan menjadi baris 2 kolom. Kategori kosong tidak ditampilkan.
  const groupedSections = useMemo<SellerCatalogSection[]>(() => {
    return PRODUCT_CATEGORIES.map((category) => {
      const items = filteredProducts.filter(
        (item) => item.kategori === category
      );

      if (items.length === 0) {
        return null;
      }

      const rows: Array<{ key: string; items: ProductRecord[] }> = [];
      for (let index = 0; index < items.length; index += 2) {
        rows.push({
          key: `${category}-${index}`,
          items: items.slice(index, index + 2),
        });
      }

      return {
        title: category,
        count: items.length,
        data: rows,
      };
    }).filter((section): section is SellerCatalogSection => section !== null);
  }, [filteredProducts]);

  // Penanda apakah pencarian atau filter kategori sedang aktif
  const isFiltering =
    searchQuery.trim().length > 0 || selectedCategory !== 'Semua';

  // Reset kata kunci dan kategori kembali ke tampilan semua barang
  const handleResetSearch = () => {
    setSearchQuery('');
    setSelectedCategory('Semua');
  };

  // Buka layar detail barang penjual (P05_Detail_Penjual) saat kartu ditekan
  const handleOpenDetail = (productId: string) => {
    router.push({
      pathname: '/(penjual)/produk/[id]',
      params: { id: productId },
    });
  };

  // Header daftar di atas grid 2 kolom: pencarian, chip kategori, error banner, dan ringkasan jumlah
  const renderListHeader = () => (
    <View style={styles.headerSection}>
      {/* Bilah pencarian katalog Penjual tanpa tombol filter harga */}
      <InputField
        variant="subtle"
        leftIcon="search-outline"
        rightIcon={searchQuery.length > 0 ? 'close' : undefined}
        onRightIconPress={
          searchQuery.length > 0 ? () => setSearchQuery('') : undefined
        }
        placeholder="Cari nama barang, ukuran, atau kategori..."
        value={searchQuery}
        onChangeText={setSearchQuery}
        returnKeyType="search"
      />

      {/* Deretan chip filter kategori barang */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {CATEGORY_TABS.map((category) => (
          <FilterChip
            key={category}
            label={category}
            selected={selectedCategory === category}
            onPress={() => setSelectedCategory(category)}
          />
        ))}
      </ScrollView>

      {/* Banner error jika gagal mengambil data dari Supabase */}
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

      {/* Ringkasan jumlah barang yang tampil */}
      {!loading && products.length > 0 ? (
        <View style={styles.summaryRow}>
          <Text style={styles.summaryText}>
            {isFiltering
              ? `Menampilkan ${filteredProducts.length} dari ${products.length} barang`
              : `${products.length} barang aktif di ${profile?.nama ?? 'toko Anda'}`}
          </Text>
        </View>
      ) : null}
    </View>
  );

  // Tampilan saat katalog kosong (P01b) atau hasil pencarian tidak ditemukan
  const renderEmptyState = () => {
    if (loading) {
      return (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Memuat katalog barang...</Text>
        </View>
      );
    }

    if (products.length > 0 && isFiltering) {
      return (
        <View style={styles.emptyCard}>
          <View style={styles.iconCircle}>
            <Ionicons
              name="search-outline"
              size={28}
              color={colors.primary}
            />
          </View>
          <Text style={styles.emptyTitle}>Barang tidak ditemukan</Text>
          <Text style={styles.emptySubtitle}>
            Coba ganti kata kunci atau pilih kategori lain.
          </Text>
          <Button
            label="Tampilkan Semua"
            variant="outlined"
            leftIcon="refresh-outline"
            onPress={handleResetSearch}
            fullWidth
            style={styles.ctaButton}
          />
        </View>
      );
    }

    return (
      <View style={styles.emptyCard}>
        <View style={styles.iconCircle}>
          <Ionicons
            name="storefront-outline"
            size={28}
            color={colors.primary}
          />
        </View>
        <Text style={styles.emptyTitle}>Katalog toko masih kosong</Text>
        <Text style={styles.emptySubtitle}>
          Potret barang preloved pertama Anda langsung dari kamera agar segera
          tampil untuk pembeli.
        </Text>
        <Button
          label="Potret & Jual Barang"
          leftIcon="camera-outline"
          onPress={() => router.navigate('/(penjual)/jual')}
          fullWidth
          style={styles.ctaButton}
        />
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      {/* Header atas menampilkan logo PakeLagi dan pintasan ikon profil */}
      <TopAppBar
        role="penjual"
        title="PakeLagi"
        includeSafeAreaTop
        onProfilePress={() => router.navigate('/(penjual)/akun')}
      />

      <SectionList
        sections={loading ? [] : groupedSections}
        keyExtractor={(row) => row.key}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={renderEmptyState}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <View style={styles.sectionCountBadge}>
              <Text style={styles.sectionCountText}>
                {section.count} barang
              </Text>
            </View>
          </View>
        )}
        renderItem={({ item: row }) => (
          <View style={styles.gridRow}>
            {row.items.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.gridItem,
                  row.items.length === 1 && styles.gridItemSingle,
                ]}
              >
                <BarangCard
                  namaBarang={item.nama_barang}
                  deskripsi={item.deskripsi}
                  harga={item.harga}
                  stok={item.stok}
                  fotoUrl={item.foto_url}
                  kategori={item.kategori}
                  kondisi={item.kondisi}
                  ukuran={item.ukuran}
                  alamatToko={profile?.alamat_toko}
                  onPress={() => handleOpenDetail(item.id)}
                />
              </View>
            ))}
          </View>
        )}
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
  },
  headerSection: {
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  chipRow: {
    gap: spacing.xs,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xxs,
  },
  summaryText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    flex: 1,
  },
  sectionCountBadge: {
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  sectionCountText: {
    ...typography.label,
    color: colors.textSecondary,
  },
  gridRow: {
    flexDirection: 'row',
    gap: layout.gridGutter,
    alignItems: 'stretch',
    marginBottom: layout.gridGutter,
  },
  gridItem: {
    flex: 1,
  },
  gridItemSingle: {
    flex: 0,
    width: '48.5%',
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
    marginTop: spacing.xs,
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
    marginTop: spacing.xs,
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
});
