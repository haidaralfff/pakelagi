// Layar Katalog Pembeli (B01, B01b Skeleton, B02 Filter Harga, B03 Terfilter, B04 Empty State Filter).
// Mengambil produk tersedia (stok > 0) beserta profil penjual dari Supabase, menyediakan pencarian,
// filter kategori, bottom sheet filter rentang harga & kondisi, pull-to-refresh, dan akses ke Keranjang Belanja.

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  ActiveFilterBanner,
  BarangCard,
  Button,
  FilterChip,
  InputField,
  PriceFilterModal,
  TopAppBar,
} from '@/components';
import { useCart } from '@/context/CartContext';
import { formatRupiah } from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';
import type {
  BuyerCatalogFilter,
  BuyerProductRecord,
  SellerSummary,
} from '@/types/buyer';
import {
  PRODUCT_CATEGORIES,
  type SellerProductCategory,
  type SellerProductCondition,
} from '@/types/seller';

// Daftar tab kategori resmi untuk katalog Pembeli
const CATEGORY_TABS = ['Semua', ...PRODUCT_CATEGORIES] as const;

// Nilai awal filter harga dan kondisi saat belum ada penyaringan diterapkan
const DEFAULT_CATALOG_FILTER: BuyerCatalogFilter = {
  minPrice: null,
  maxPrice: null,
  kondisi: 'Semua',
};

// Bentuk mentah baris hasil select produk + relasi profil penjual dari Supabase
interface RawBuyerProductRow {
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

// Satu kelompok kategori pada SectionList katalog (berisi baris grid 2 kolom)
interface BuyerCatalogSection {
  title: SellerProductCategory;
  count: number;
  data: Array<{ key: string; items: BuyerProductRecord[] }>;
}

// Menormalkan hasil join Supabase agar relasi seller selalu berupa objek tunggal atau null
function normalizeBuyerProduct(row: RawBuyerProductRow): BuyerProductRecord {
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

// Susun label ringkas untuk ActiveFilterBanner sesuai kombinasi filter harga dan kondisi
function buildActiveFilterLabel(
  filter: BuyerCatalogFilter,
  resultCount: number
): string {
  const parts: string[] = [];

  if (filter.minPrice != null && filter.maxPrice != null) {
    parts.push(
      `Harga: ${formatRupiah(filter.minPrice)} - ${formatRupiah(filter.maxPrice)}`
    );
  } else if (filter.minPrice != null) {
    parts.push(`Harga mulai ${formatRupiah(filter.minPrice)}`);
  } else if (filter.maxPrice != null) {
    parts.push(`Harga maksimal ${formatRupiah(filter.maxPrice)}`);
  }

  if (filter.kondisi !== 'Semua') {
    parts.push(`Kondisi: ${filter.kondisi}`);
  }

  const baseSummary = parts.length > 0 ? parts.join(' · ') : 'Filter aktif';
  return `${baseSummary} · ${resultCount} barang`;
}

// Komponen kartu skeleton 2 kolom untuk state pemuatan (B01b_Loading_Skeleton_Katalog)
function CatalogSkeletonGrid() {
  const placeholders = [1, 2, 3, 4];

  return (
    <View style={styles.skeletonWrapper}>
      <Text style={styles.skeletonStatusText}>Memuat katalog barang...</Text>
      <View style={styles.skeletonGrid}>
        {placeholders.map((item) => (
          <View key={item} style={styles.skeletonCard}>
            <View style={styles.skeletonImage} />
            <View style={styles.skeletonBody}>
              <View style={styles.skeletonLineLong} />
              <View style={styles.skeletonLineShort} />
              <View style={styles.skeletonPrice} />
              <View style={styles.skeletonBadge} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function KatalogPembeliScreen() {
  const router = useRouter();
  const { totalItemCount, refreshCart } = useCart();

  // State data produk tersedia, pencarian, kategori, filter harga/kondisi, modal, dan pemuatan
  const [products, setProducts] = useState<BuyerProductRecord[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [catalogFilter, setCatalogFilter] = useState<BuyerCatalogFilter>(
    DEFAULT_CATALOG_FILTER
  );
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Ambil seluruh produk tersedia (stok > 0) beserta profil penjual dari Supabase
  const fetchAvailableProducts = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!isSupabaseConfigured) {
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
          .gt('stok', 0)
          .order('created_at', { ascending: false });

        if (error) {
          setErrorMessage(
            error.message || 'Gagal memuat katalog barang preloved.'
          );
          return;
        }

        const normalized = ((data ?? []) as unknown as RawBuyerProductRow[]).map(
          normalizeBuyerProduct
        );
        setProducts(normalized);
      } catch {
        setErrorMessage(
          'Koneksi bermasalah saat memuat katalog. Tarik layar ke bawah untuk mencoba lagi.'
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Segarkan katalog dan jumlah badge keranjang setiap kali tab Katalog kembali fokus
  useFocusEffect(
    useCallback(() => {
      fetchAvailableProducts({ silent: products.length > 0 });
      refreshCart({ silent: true });
    }, [fetchAvailableProducts, products.length, refreshCart])
  );

  // Tarik layar ke bawah untuk memuat ulang daftar barang dan keranjang
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      fetchAvailableProducts({ silent: true }),
      refreshCart({ silent: true }),
    ]);
    setRefreshing(false);
  }, [fetchAvailableProducts, refreshCart]);

  // Penanda apakah filter rentang harga atau kondisi dari modal sedang aktif
  const hasPriceOrConditionFilter =
    catalogFilter.minPrice != null ||
    catalogFilter.maxPrice != null ||
    catalogFilter.kondisi !== 'Semua';

  const hasSearchOrCategoryFilter =
    searchQuery.trim().length > 0 || selectedCategory !== 'Semua';

  // Saring daftar barang berdasarkan kategori, pencarian teks, rentang harga, dan kondisi
  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return products.filter((item) => {
      // Saring kategori
      if (
        selectedCategory !== 'Semua' &&
        item.kategori !== selectedCategory
      ) {
        return false;
      }

      // Saring kondisi barang
      if (
        catalogFilter.kondisi !== 'Semua' &&
        item.kondisi !== catalogFilter.kondisi
      ) {
        return false;
      }

      // Saring batas harga minimum dan maksimum
      if (
        catalogFilter.minPrice != null &&
        item.harga < catalogFilter.minPrice
      ) {
        return false;
      }
      if (
        catalogFilter.maxPrice != null &&
        item.harga > catalogFilter.maxPrice
      ) {
        return false;
      }

      // Saring kata kunci pencarian (nama barang, kategori, kondisi, ukuran, atau nama toko)
      if (!normalizedQuery) {
        return true;
      }

      const searchableText = [
        item.nama_barang,
        item.kategori,
        item.kondisi,
        item.ukuran,
        item.seller?.nama ?? '',
      ]
        .join(' ')
        .toLowerCase();

      return searchableText.includes(normalizedQuery);
    });
  }, [products, selectedCategory, searchQuery, catalogFilter]);

  // Kelompokkan barang terfilter per kategori resmi (Pakaian, Sepatu, Aksesoris)
  // lalu pasangkan menjadi baris 2 kolom. Kategori kosong tidak ditampilkan.
  const groupedSections = useMemo<BuyerCatalogSection[]>(() => {
    return PRODUCT_CATEGORIES.map((category) => {
      const items = filteredProducts.filter(
        (item) => item.kategori === category
      );

      if (items.length === 0) {
        return null;
      }

      const rows: Array<{ key: string; items: BuyerProductRecord[] }> = [];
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
    }).filter((section): section is BuyerCatalogSection => section !== null);
  }, [filteredProducts]);

  // Terapkan filter baru dari bottom sheet lalu tutup modal
  const handleApplyFilter = (nextFilter: BuyerCatalogFilter) => {
    setCatalogFilter(nextFilter);
    setFilterModalVisible(false);
  };

  // Reset filter harga dan kondisi dari banner atau bottom sheet
  const handleResetPriceFilter = () => {
    setCatalogFilter(DEFAULT_CATALOG_FILTER);
    setFilterModalVisible(false);
  };

  // Reset seluruh pencarian, kategori, dan filter harga sekaligus
  const handleResetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('Semua');
    setCatalogFilter(DEFAULT_CATALOG_FILTER);
  };

  // Buka layar detail barang versi Pembeli (B05_Detail_Pembeli)
  const handleOpenDetail = (productId: string) => {
    router.push({
      pathname: '/(pembeli)/produk/[id]',
      params: { id: productId },
    });
  };

  // Header daftar: pencarian + tombol Filter Harga, chip kategori, ActiveFilterBanner, dan error banner
  const renderListHeader = () => (
    <View style={styles.headerSection}>
      {/* Baris pencarian berdampingan dengan tombol Filter Harga (hijau saat aktif sesuai DESIGN.md) */}
      <View style={styles.searchRow}>
        <InputField
          variant="subtle"
          leftIcon="search-outline"
          rightIcon={searchQuery.length > 0 ? 'close' : undefined}
          onRightIconPress={
            searchQuery.length > 0 ? () => setSearchQuery('') : undefined
          }
          placeholder="Cari barang, ukuran, atau nama toko..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
          containerStyle={styles.searchInput}
        />

        <Pressable
          onPress={() => setFilterModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={
            hasPriceOrConditionFilter
              ? 'Filter harga aktif, ketuk untuk mengubah'
              : 'Buka filter rentang harga'
          }
          style={({ pressed }) => [
            styles.filterButton,
            hasPriceOrConditionFilter && styles.filterButtonActive,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name={hasPriceOrConditionFilter ? 'options' : 'options-outline'}
            size={20}
            color={
              hasPriceOrConditionFilter ? colors.onPrimary : colors.textPrimary
            }
          />
        </Pressable>
      </View>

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

      {/* ActiveFilterBanner (B03_Katalog_Terfilter) saat filter harga/kondisi diterapkan */}
      {hasPriceOrConditionFilter ? (
        <ActiveFilterBanner
          label={buildActiveFilterLabel(catalogFilter, filteredProducts.length)}
          onReset={handleResetPriceFilter}
        />
      ) : null}

      {/* Banner error jika gagal memuat katalog dari Supabase */}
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

      {/* Ringkasan jumlah barang yang tersedia saat tidak menampilkan banner filter */}
      {!loading && products.length > 0 && !hasPriceOrConditionFilter ? (
        <Text style={styles.summaryText}>
          {hasSearchOrCategoryFilter
            ? `Menampilkan ${filteredProducts.length} dari ${products.length} barang tersedia`
            : `${products.length} barang pilihan siap dibeli`}
        </Text>
      ) : null}
    </View>
  );

  // Tampilan skeleton loading (B01b), empty state filter (B04), atau katalog kosong
  const renderEmptyState = () => {
    if (loading) {
      return <CatalogSkeletonGrid />;
    }

    // B04_Empty_State_Filter saat rentang harga/kondisi tidak menemukan barang
    if (products.length > 0 && hasPriceOrConditionFilter) {
      return (
        <View style={styles.emptyCard}>
          <View style={styles.iconCircle}>
            <Ionicons
              name="options-outline"
              size={28}
              color={colors.primary}
            />
          </View>
          <Text style={styles.emptyTitle}>
            Belum ada barang di rentang ini
          </Text>
          <Text style={styles.emptySubtitle}>
            Coba longgarkan batas harga atau ubah pilihan kondisi untuk melihat
            koleksi lainnya.
          </Text>
          <Button
            label="Atur Ulang Filter"
            variant="outlined"
            leftIcon="refresh-outline"
            onPress={handleResetPriceFilter}
            fullWidth
            style={styles.ctaButton}
          />
        </View>
      );
    }

    // Empty state saat kata kunci atau kategori tidak cocok dengan produk manapun
    if (products.length > 0 && hasSearchOrCategoryFilter) {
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
            Coba kata kunci lain atau lihat semua kategori.
          </Text>
          <Button
            label="Tampilkan Semua"
            variant="outlined"
            leftIcon="refresh-outline"
            onPress={handleResetAllFilters}
            fullWidth
            style={styles.ctaButton}
          />
        </View>
      );
    }

    // Empty state ketika belum ada produk tersedia sama sekali di katalog
    return (
      <View style={styles.emptyCard}>
        <View style={styles.iconCircle}>
          <Ionicons
            name="bag-handle-outline"
            size={28}
            color={colors.primary}
          />
        </View>
        <Text style={styles.emptyTitle}>Katalog masih kosong</Text>
        <Text style={styles.emptySubtitle}>
          Belum ada barang yang tersedia saat ini. Tarik layar ke bawah untuk
          memuat koleksi terbaru.
        </Text>
        <Button
          label="Muat Ulang Katalog"
          variant="outlined"
          leftIcon="refresh-outline"
          onPress={() => fetchAvailableProducts()}
          fullWidth
          style={styles.ctaButton}
        />
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      {/* Header atas menampilkan logo PakeLagi, ikon Keranjang ber-badge, dan pintasan Profil */}
      <TopAppBar
        role="pembeli"
        title="PakeLagi"
        cartCount={totalItemCount}
        includeSafeAreaTop
        onCartPress={() => router.push('/(pembeli)/keranjang')}
        onProfilePress={() => router.navigate('/(pembeli)/akun')}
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
                  alamatToko={item.seller?.alamat_toko}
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

      {/* Modal Bottom Sheet Filter Rentang Harga & Kondisi (B02 / B02b) */}
      <PriceFilterModal
        visible={filterModalVisible}
        initialFilter={catalogFilter}
        onClose={() => setFilterModalVisible(false)}
        onApply={handleApplyFilter}
        onReset={handleResetPriceFilter}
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  searchInput: {
    flex: 1,
  },
  filterButton: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderControl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pressed: {
    opacity: 0.78,
  },
  chipRow: {
    gap: spacing.xs,
  },
  summaryText: {
    ...typography.caption,
    color: colors.textSecondary,
    paddingTop: spacing.xxs,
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
  skeletonWrapper: {
    gap: spacing.sm,
    marginTop: spacing.xxs,
  },
  skeletonStatusText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: layout.gridGutter,
  },
  skeletonCard: {
    width: '48%',
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  skeletonImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.borderDivider,
  },
  skeletonBody: {
    padding: spacing.sm,
    gap: spacing.xs,
  },
  skeletonLineLong: {
    height: 14,
    width: '88%',
    borderRadius: radius.sm,
    backgroundColor: colors.bgSubtle,
  },
  skeletonLineShort: {
    height: 12,
    width: '60%',
    borderRadius: radius.sm,
    backgroundColor: colors.bgSubtle,
  },
  skeletonPrice: {
    height: 16,
    width: '55%',
    borderRadius: radius.sm,
    backgroundColor: colors.borderDivider,
  },
  skeletonBadge: {
    height: 20,
    width: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.bgSubtle,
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
