// Komponen Modal Bottom Sheet Filter Rentang Harga & Kondisi (B02_Filter_Rentang_Harga & B02b_Filter_Error_State).
// Menyediakan preset cepat (< Rp 50rb, Rp 50rb - 150rb, > Rp 150rb), input Harga Minimum & Maksimum,
// filter Kondisi fisik barang, validasi ketat (min <= max dan > Rp 0), serta tombol Reset & Terapkan Filter.

import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { validatePriceRangeFilter } from '@/lib/buyerValidation';
import {
  colors,
  layout,
  radius,
  shadows,
  spacing,
  typography,
} from '@/theme/tokens';
import {
  CONDITION_FILTERS,
  type BuyerCatalogFilter,
  type ProductConditionFilter,
} from '@/types/buyer';

import { Button } from './Button';
import { FilterChip } from './FilterChip';
import { InputField } from './InputField';

// Daftar preset cepat rentang harga sesuai B02_Filter_Rentang_Harga di DESIGN.md
interface PricePreset {
  key: string;
  label: string;
  minPrice: number | null;
  maxPrice: number | null;
}

const PRICE_PRESETS: readonly PricePreset[] = [
  {
    key: 'under_50k',
    label: '< Rp 50rb',
    minPrice: null,
    maxPrice: 50000,
  },
  {
    key: '50k_to_150k',
    label: 'Rp 50rb - 150rb',
    minPrice: 50000,
    maxPrice: 150000,
  },
  {
    key: 'over_150k',
    label: '> Rp 150rb',
    minPrice: 150000,
    maxPrice: null,
  },
] as const;

export interface PriceFilterModalProps {
  // Status apakah bottom sheet sedang tampil
  visible: boolean;
  // Nilai filter yang sedang aktif di halaman Katalog Pembeli
  initialFilter: BuyerCatalogFilter;
  // Tutup modal tanpa menyimpan perubahan
  onClose: () => void;
  // Terapkan filter baru yang sudah lulus validasi
  onApply: (nextFilter: BuyerCatalogFilter) => void;
  // Reset seluruh filter harga dan kondisi kembali ke awal
  onReset: () => void;
}

export function PriceFilterModal({
  visible,
  initialFilter,
  onClose,
  onApply,
  onReset,
}: PriceFilterModalProps) {
  const insets = useSafeAreaInsets();

  // State nilai sementara di dalam modal sebelum pengguna menekan Terapkan Filter
  const [minText, setMinText] = useState('');
  const [maxText, setMaxText] = useState('');
  const [kondisi, setKondisi] = useState<ProductConditionFilter>('Semua');

  // State pesan error validasi (B02b_Filter_Error_State)
  const [minError, setMinError] = useState<string | undefined>(undefined);
  const [maxError, setMaxError] = useState<string | undefined>(undefined);
  const [rangeError, setRangeError] = useState<string | undefined>(undefined);

  // Sinkronkan nilai sementara setiap kali bottom sheet dibuka
  useEffect(() => {
    if (!visible) {
      return;
    }
    setMinText(
      initialFilter.minPrice != null ? String(initialFilter.minPrice) : ''
    );
    setMaxText(
      initialFilter.maxPrice != null ? String(initialFilter.maxPrice) : ''
    );
    setKondisi(initialFilter.kondisi);
    setMinError(undefined);
    setMaxError(undefined);
    setRangeError(undefined);
  }, [visible, initialFilter]);

  // Bersihkan seluruh error validasi saat pengguna mengubah input
  const clearValidationErrors = () => {
    if (minError) setMinError(undefined);
    if (maxError) setMaxError(undefined);
    if (rangeError) setRangeError(undefined);
  };

  // Cek apakah sebuah preset cepat sedang cocok dengan input saat ini
  const isPresetSelected = (preset: PricePreset): boolean => {
    const expectedMin = preset.minPrice != null ? String(preset.minPrice) : '';
    const expectedMax = preset.maxPrice != null ? String(preset.maxPrice) : '';
    return minText.trim() === expectedMin && maxText.trim() === expectedMax;
  };

  // Pilih atau batalkan preset cepat rentang harga
  const handlePressPreset = (preset: PricePreset) => {
    clearValidationErrors();
    if (isPresetSelected(preset)) {
      setMinText('');
      setMaxText('');
      return;
    }
    setMinText(preset.minPrice != null ? String(preset.minPrice) : '');
    setMaxText(preset.maxPrice != null ? String(preset.maxPrice) : '');
  };

  // Validasi dan terapkan filter ke katalog
  const handleApplyPress = () => {
    const result = validatePriceRangeFilter(minText, maxText);
    if (!result.valid) {
      setMinError(result.minError);
      setMaxError(result.maxError);
      setRangeError(result.rangeError);
      return;
    }

    onApply({
      minPrice: result.minPrice,
      maxPrice: result.maxPrice,
      kondisi,
    });
  };

  // Reset seluruh input filter dan terapkan katalog tanpa filter harga/kondisi
  const handleResetPress = () => {
    setMinText('');
    setMaxText('');
    setKondisi('Semua');
    setMinError(undefined);
    setMaxError(undefined);
    setRangeError(undefined);
    onReset();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        {/* Area scrim gelap di belakang bottom sheet */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Tutup filter harga"
        />

        {/* Permukaan Modal Bottom Sheet dengan sudut atas 24px dan bayangan halus */}
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, spacing.md) },
          ]}
        >
          {/* Garis pegangan kecil di puncak sheet */}
          <View style={styles.handleBar} />

          {/* Header modal: judul dan tombol tutup */}
          <View style={styles.headerRow}>
            <Text style={styles.title}>Filter Harga & Kondisi</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup modal filter"
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="close" size={22} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {/* Preset cepat rentang harga */}
            <View style={styles.section}>
              <View style={styles.sectionLabelRow}>
                <Ionicons
                  name="flash-outline"
                  size={14}
                  color={colors.textSecondary}
                />
                <Text style={styles.sectionLabel}>Pilihan Cepat Harga</Text>
              </View>
              <View style={styles.chipsWrap}>
                {PRICE_PRESETS.map((preset) => (
                  <FilterChip
                    key={preset.key}
                    label={preset.label}
                    selected={isPresetSelected(preset)}
                    onPress={() => handlePressPreset(preset)}
                  />
                ))}
              </View>
            </View>

            {/* Input manual Harga Minimum dan Harga Maksimum */}
            <View style={styles.section}>
              <View style={styles.sectionLabelRow}>
                <Ionicons
                  name="cash-outline"
                  size={14}
                  color={colors.textSecondary}
                />
                <Text style={styles.sectionLabel}>Rentang Harga (Rp)</Text>
              </View>

              <View style={styles.priceInputsRow}>
                <InputField
                  label="Harga Minimum"
                  prefixText="Rp"
                  placeholder="Contoh: 50000"
                  keyboardType="number-pad"
                  value={minText}
                  onChangeText={(text) => {
                    clearValidationErrors();
                    setMinText(text);
                  }}
                  error={minError ?? (rangeError ? ' ' : undefined)}
                  containerStyle={styles.priceInputItem}
                />

                <InputField
                  label="Harga Maksimum"
                  prefixText="Rp"
                  placeholder="Contoh: 150000"
                  keyboardType="number-pad"
                  value={maxText}
                  onChangeText={(text) => {
                    clearValidationErrors();
                    setMaxText(text);
                  }}
                  error={maxError ?? (rangeError ? ' ' : undefined)}
                  containerStyle={styles.priceInputItem}
                />
              </View>

              {/* Banner ringkasan error validasi rentang (B02b_Filter_Error_State) */}
              {rangeError ? (
                <View style={styles.errorBanner} accessibilityRole="alert">
                  <Ionicons
                    name="alert-circle-outline"
                    size={18}
                    color={colors.error}
                  />
                  <Text style={styles.errorBannerText}>{rangeError}</Text>
                </View>
              ) : null}
            </View>

            {/* Pilihan filter kondisi fisik barang preloved */}
            <View style={styles.section}>
              <View style={styles.sectionLabelRow}>
                <Ionicons
                  name="sparkles-outline"
                  size={14}
                  color={colors.textSecondary}
                />
                <Text style={styles.sectionLabel}>Kondisi Barang</Text>
              </View>
              <View style={styles.chipsWrap}>
                {CONDITION_FILTERS.map((option) => (
                  <FilterChip
                    key={option}
                    label={option}
                    selected={kondisi === option}
                    onPress={() => setKondisi(option)}
                  />
                ))}
              </View>
            </View>
          </ScrollView>

          {/* Bar tombol aksi bawah: Reset (outlined) & Terapkan Filter (primary) */}
          <View style={styles.footerRow}>
            <Button
              label="Reset"
              variant="outlined"
              leftIcon="refresh-outline"
              onPress={handleResetPress}
              style={styles.footerButton}
            />
            <Button
              label="Terapkan Filter"
              variant="primary"
              leftIcon="funnel-outline"
              onPress={handleApplyPress}
              style={styles.footerButtonPrimary}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.scrim,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.bgCard,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.xs,
    maxHeight: '85%',
    ...shadows.sheet,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderDivider,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderDivider,
  },
  title: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  closeButton: {
    width: layout.iconButtonSize,
    height: layout.iconButtonSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  scrollContent: {
    paddingVertical: spacing.md,
    gap: spacing.lg,
  },
  section: {
    gap: spacing.xs,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionLabel: {
    ...typography.label,
    color: colors.textPrimary,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  priceInputsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  priceInputItem: {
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
    marginTop: spacing.xxs,
  },
  errorBannerText: {
    ...typography.caption,
    color: colors.onErrorSoft,
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderDivider,
  },
  footerButton: {
    flex: 1,
  },
  footerButtonPrimary: {
    flex: 1.4,
  },
});
