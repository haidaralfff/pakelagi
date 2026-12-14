// Layar Form Tambah & Edit Barang (P04a_Form_Tambah_Barang & P04b_Form_Validasi_Error).
// Mendukung unggah foto ke Supabase Storage bucket product-images (<user.id>/<timestamp>.jpg),
// validasi input ketat (harga > 0, stok >= 0), mode Tambah (insert) dan mode Edit (prefill & update).

import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, FilterChip, InputField } from '@/components';
import { useAuth } from '@/context/AuthContext';
import {
  clearCapturedPhotoUri,
  getCapturedPhotoUri,
} from '@/lib/camera';
import { removeProductImage, uploadProductImage } from '@/lib/storage';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  validateProductForm,
  type ProductFormErrors,
} from '@/lib/validation';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';
import {
  PRODUCT_CATEGORIES,
  PRODUCT_CONDITIONS,
  type ProductRecord,
  type SellerProductCategory,
  type SellerProductCondition,
} from '@/types/seller';

// Ambil nilai string tunggal dari parameter pencarian Expo Router
function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

export default function ProdukFormScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const params = useLocalSearchParams<{
    mode?: string | string[];
    editId?: string | string[];
    captureId?: string | string[];
    photoUri?: string | string[];
    retake?: string | string[];
    captureTs?: string | string[];
  }>();

  const mode = getSingleParam(params.mode) === 'edit' ? 'edit' : 'create';
  const editId = getSingleParam(params.editId);
  const captureId = getSingleParam(params.captureId);
  // Prioritaskan URI asli dari memori store agar path file iOS tidak rusak oleh URL decoding
  const incomingPhotoUri =
    getCapturedPhotoUri(captureId) || getSingleParam(params.photoUri);
  const isRetakeReturn = getSingleParam(params.retake) === '1';
  const captureTs = getSingleParam(params.captureTs);
  const isEditMode = mode === 'edit' && Boolean(editId);

  // State foto baru dari kamera dan foto lama dari database (khusus mode Edit)
  const [newPhotoUri, setNewPhotoUri] = useState('');
  const [existingFotoUrl, setExistingFotoUrl] = useState('');
  const [existingStoragePath, setExistingStoragePath] = useState<string | null>(
    null
  );

  // State seluruh field input barang sesuai public.products di supabase/schema.sql
  const [namaBarang, setNamaBarang] = useState('');
  const [kategori, setKategori] = useState<SellerProductCategory>('Pakaian');
  const [kondisi, setKondisi] = useState<SellerProductCondition>('Baik');
  const [ukuran, setUkuran] = useState('');
  const [harga, setHarga] = useState('');
  const [stok, setStok] = useState('1');
  const [deskripsi, setDeskripsi] = useState('');
  const [isDeskripsiFocused, setIsDeskripsiFocused] = useState(false);

  // State pemuatan data edit, proses simpan, dan error validasi / server
  const [loadingProduct, setLoadingProduct] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitStage, setSubmitStage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ProductFormErrors>({});
  const [summaryError, setSummaryError] = useState<string | null>(null);

  // Catat kunci sesi navigasi terakhir agar data yang sedang diketik tidak tertimpa ulang
  const lastHandledEventRef = useRef<string>('');

  // Muat data barang lama dari Supabase ketika masuk dalam mode Edit
  const loadProductForEdit = useCallback(
    async (targetId: string) => {
      if (!user?.id || !isSupabaseConfigured) {
        setLoadError(
          'Konfigurasi Supabase belum aktif atau sesi penjual tidak ditemukan.'
        );
        return;
      }

      setLoadingProduct(true);
      setLoadError(null);
      setFieldErrors({});
      setSummaryError(null);

      try {
        const { data, error } = await supabase
          .from('products')
          .select(
            'id, seller_id, nama_barang, kategori, kondisi, ukuran, harga, stok, foto_url, deskripsi, storage_path, created_at, updated_at'
          )
          .eq('id', targetId)
          .eq('seller_id', user.id)
          .maybeSingle();

        if (error || !data) {
          setLoadError(
            error?.message ||
              'Data barang tidak ditemukan atau bukan milik toko Anda.'
          );
          return;
        }

        const product = data as ProductRecord;
        setNamaBarang(product.nama_barang);
        setKategori(product.kategori);
        setKondisi(product.kondisi);
        setUkuran(product.ukuran);
        setHarga(String(product.harga));
        setStok(String(product.stok));
        setDeskripsi(product.deskripsi ?? '');
        setExistingFotoUrl(product.foto_url);
        setExistingStoragePath(product.storage_path ?? null);
        setNewPhotoUri('');
      } catch {
        setLoadError('Gagal memuat data barang untuk diedit. Coba lagi.');
      } finally {
        setLoadingProduct(false);
      }
    },
    [user?.id]
  );

  // Sinkronkan state form setiap kali parameter navigasi berubah (buat baru, foto ulang, atau edit)
  useEffect(() => {
    const eventKey = `${mode}|${editId}|${incomingPhotoUri}|${isRetakeReturn}|${captureTs}`;
    if (lastHandledEventRef.current === eventKey) {
      return;
    }
    lastHandledEventRef.current = eventKey;

    // Jika kembali dari kamera lewat tombol "Foto Ulang", cukup perbarui foto tanpa menghapus isian teks
    if (isRetakeReturn) {
      if (incomingPhotoUri) {
        setNewPhotoUri(incomingPhotoUri);
        setFieldErrors((prev) => ({ ...prev, fotoUri: undefined }));
        setSummaryError(null);
      }
      return;
    }

    // Jika masuk mode Edit dari halaman Detail Barang, muat data produk yang sudah ada
    if (isEditMode) {
      loadProductForEdit(editId);
      return;
    }

    // Mode Tambah Barang baru dari alur Kamera -> Pratinjau Foto
    setNewPhotoUri(incomingPhotoUri);
    setExistingFotoUrl('');
    setExistingStoragePath(null);
    setNamaBarang('');
    setKategori('Pakaian');
    setKondisi('Baik');
    setUkuran('');
    setHarga('');
    setStok('1');
    setDeskripsi('');
    setFieldErrors({});
    setSummaryError(null);
    setLoadError(null);
  }, [
    mode,
    editId,
    incomingPhotoUri,
    isRetakeReturn,
    captureTs,
    isEditMode,
    loadProductForEdit,
  ]);

  // Hapus pesan error pada satu field begitu penjual mulai memperbaiki isiannya
  const clearFieldError = (key: keyof ProductFormErrors) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      return { ...prev, [key]: undefined };
    });
    if (summaryError) {
      setSummaryError(null);
    }
  };

  // Buka kembali layar kamera real-time untuk memotret ulang barang
  const handleRetakePhoto = () => {
    router.push({
      pathname: '/(penjual)/jual',
      params: {
        returnTo: 'form',
        mode: isEditMode ? 'edit' : 'create',
        ...(isEditMode ? { editId } : {}),
      },
    });
  };

  // Kembali ke halaman sebelumnya (Detail Barang saat Edit, atau Katalog saat Tambah)
  const handleBack = () => {
    if (isEditMode) {
      router.replace({
        pathname: '/(penjual)/produk/[id]',
        params: { id: editId },
      });
      return;
    }
    router.replace('/(penjual)/katalog');
  };

  // Validasi formulir, unggah foto ke Storage jika ada foto baru, lalu simpan ke public.products
  const handleSubmit = async () => {
    if (submitting) {
      return;
    }

    const activePhotoUri = newPhotoUri || existingFotoUrl;
    const validation = validateProductForm({
      fotoUri: activePhotoUri,
      namaBarang,
      kategori,
      kondisi,
      ukuran,
      harga,
      stok,
      deskripsi,
    });

    if (!validation.valid || !validation.parsed) {
      setFieldErrors(validation.errors);
      setSummaryError(
        'Beberapa data belum valid. Periksa kolom yang ditandai merah di bawah ini.'
      );
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    if (!user?.id || !isSupabaseConfigured) {
      setSummaryError(
        'Sesi penjual atau konfigurasi Supabase belum siap. Silakan coba lagi.'
      );
      return;
    }

    setFieldErrors({});
    setSummaryError(null);
    setSubmitting(true);

    let uploadedStoragePath: string | null = null;

    try {
      let finalFotoUrl = existingFotoUrl;
      let finalStoragePath = existingStoragePath;

      // Unggah foto baru ke bucket product-images dengan path <user.id>/<timestamp>.jpg
      if (newPhotoUri) {
        setSubmitStage('Mengunggah foto barang...');
        const uploaded = await uploadProductImage(user.id, newPhotoUri);
        finalFotoUrl = uploaded.publicUrl;
        finalStoragePath = uploaded.storagePath;
        uploadedStoragePath = uploaded.storagePath;
      }

      setSubmitStage(
        isEditMode ? 'Menyimpan perubahan...' : 'Menyimpan barang ke katalog...'
      );

      if (isEditMode) {
        // Perbarui data barang milik penjual di tabel public.products
        const { error: updateError } = await supabase
          .from('products')
          .update({
            nama_barang: validation.parsed.nama_barang,
            kategori: validation.parsed.kategori,
            kondisi: validation.parsed.kondisi,
            ukuran: validation.parsed.ukuran,
            harga: validation.parsed.harga,
            stok: validation.parsed.stok,
            foto_url: finalFotoUrl,
            storage_path: finalStoragePath,
            deskripsi: validation.parsed.deskripsi,
          })
          .eq('id', editId)
          .eq('seller_id', user.id);

        if (updateError) {
          throw new Error(
            updateError.message || 'Gagal memperbarui data barang.'
          );
        }

        // Hapus file foto lama secara best-effort bila penjual mengganti foto barang
        if (
          uploadedStoragePath &&
          existingStoragePath &&
          existingStoragePath !== uploadedStoragePath
        ) {
          await removeProductImage(existingStoragePath);
        }

        clearCapturedPhotoUri(captureId);

        router.replace({
          pathname: '/(penjual)/produk/[id]',
          params: { id: editId },
        });
        return;
      }

      // Simpan barang baru ke tabel public.products
      const { error: insertError } = await supabase.from('products').insert({
        seller_id: user.id,
        nama_barang: validation.parsed.nama_barang,
        kategori: validation.parsed.kategori,
        kondisi: validation.parsed.kondisi,
        ukuran: validation.parsed.ukuran,
        harga: validation.parsed.harga,
        stok: validation.parsed.stok,
        foto_url: finalFotoUrl,
        storage_path: finalStoragePath,
        deskripsi: validation.parsed.deskripsi,
      });

      if (insertError) {
        throw new Error(
          insertError.message || 'Gagal menyimpan barang baru ke katalog.'
        );
      }

      clearCapturedPhotoUri(captureId);
      router.replace('/(penjual)/katalog');
    } catch (err) {
      // Jika penyimpanan database gagal setelah foto baru terunggah, hapus file yatim di Storage
      if (uploadedStoragePath) {
        await removeProductImage(uploadedStoragePath);
      }

      const message =
        err instanceof Error
          ? err.message
          : 'Terjadi kendala saat menyimpan barang. Silakan coba lagi.';
      setSummaryError(message);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } finally {
      setSubmitting(false);
      setSubmitStage('');
    }
  };

  const previewPhotoUri = newPhotoUri || existingFotoUrl;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header navigasi atas tanpa Bottom Tab Bar agar fokus penuh pada pengisian form */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerBar}>
          <Pressable
            onPress={handleBack}
            disabled={submitting}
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
            {isEditMode ? 'Edit Barang' : 'Tambah Barang'}
          </Text>
          <View style={styles.headerSpacer} />
        </View>
      </View>

      {loadingProduct ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.centerText}>Memuat data barang...</Text>
        </View>
      ) : loadError ? (
        <View style={styles.centerState}>
          <View style={styles.errorStateCard}>
            <Ionicons
              name="alert-circle-outline"
              size={28}
              color={colors.error}
            />
            <Text style={styles.errorStateTitle}>Gagal Memuat Barang</Text>
            <Text style={styles.errorStateSubtitle}>{loadError}</Text>
            <Button
              label="Kembali ke Katalog"
              variant="outlined"
              onPress={() => router.replace('/(penjual)/katalog')}
              fullWidth
            />
          </View>
        </View>
      ) : (
        <>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Banner ringkasan validasi error (P04b_Form_Validasi_Error) atau error server */}
            {summaryError ? (
              <View style={styles.errorBanner} accessibilityRole="alert">
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={colors.error}
                />
                <Text style={styles.errorBannerText}>{summaryError}</Text>
              </View>
            ) : null}

            {/* Bagian pratinjau foto barang + tombol Foto Ulang lewat kamera real-time */}
            <View style={styles.sectionBlock}>
              <Text
                style={[
                  styles.fieldLabel,
                  fieldErrors.fotoUri && styles.fieldLabelError,
                ]}
              >
                Foto Barang
              </Text>

              <View
                style={[
                  styles.photoCard,
                  fieldErrors.fotoUri && styles.photoCardError,
                ]}
              >
                {previewPhotoUri ? (
                  <Image
                    source={{ uri: previewPhotoUri }}
                    style={styles.photoPreview}
                    contentFit="cover"
                    transition={150}
                    accessibilityLabel="Pratinjau foto barang"
                  />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons
                      name="camera-outline"
                      size={32}
                      color={
                        fieldErrors.fotoUri ? colors.error : colors.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.photoPlaceholderText,
                        fieldErrors.fotoUri && styles.errorHelperText,
                      ]}
                    >
                      Belum ada foto barang
                    </Text>
                  </View>
                )}

                <View style={styles.photoFooter}>
                  <View style={styles.photoStatusRow}>
                    <Ionicons
                      name={
                        previewPhotoUri
                          ? 'checkmark-circle'
                          : 'alert-circle-outline'
                      }
                      size={16}
                      color={
                        previewPhotoUri ? colors.success : colors.textSecondary
                      }
                    />
                    <Text style={styles.photoStatusText}>
                      {newPhotoUri
                        ? 'Foto baru siap diunggah'
                        : existingFotoUrl
                          ? 'Menggunakan foto saat ini'
                          : 'Ambil foto asli dari kamera HP'}
                    </Text>
                  </View>

                  <Button
                    label={previewPhotoUri ? 'Foto Ulang' : 'Buka Kamera'}
                    variant="outlined"
                    leftIcon="camera-outline"
                    onPress={handleRetakePhoto}
                    disabled={submitting}
                  />
                </View>
              </View>

              {fieldErrors.fotoUri ? (
                <Text style={styles.errorHelperText}>{fieldErrors.fotoUri}</Text>
              ) : null}
            </View>

            {/* Input Nama Barang */}
            <InputField
              label="Nama Barang"
              placeholder="Contoh: Kemeja Flanel Uniqlo"
              value={namaBarang}
              onChangeText={(text) => {
                setNamaBarang(text);
                clearFieldError('namaBarang');
              }}
              error={fieldErrors.namaBarang}
              returnKeyType="next"
              editable={!submitting}
            />

            {/* Pilihan Chip Kategori (Pakaian / Sepatu / Aksesoris) */}
            <View style={styles.sectionBlock}>
              <Text
                style={[
                  styles.fieldLabel,
                  fieldErrors.kategori && styles.fieldLabelError,
                ]}
              >
                Kategori
              </Text>
              <View style={styles.chipWrap}>
                {PRODUCT_CATEGORIES.map((item) => (
                  <FilterChip
                    key={item}
                    label={item}
                    selected={kategori === item}
                    disabled={submitting}
                    onPress={() => {
                      setKategori(item);
                      clearFieldError('kategori');
                    }}
                  />
                ))}
              </View>
              {fieldErrors.kategori ? (
                <Text style={styles.errorHelperText}>{fieldErrors.kategori}</Text>
              ) : null}
            </View>

            {/* Pilihan Chip Kondisi Fisik (Seperti Baru / Baik / Layak Pakai) */}
            <View style={styles.sectionBlock}>
              <Text
                style={[
                  styles.fieldLabel,
                  fieldErrors.kondisi && styles.fieldLabelError,
                ]}
              >
                Kondisi Fisik
              </Text>
              <View style={styles.chipWrap}>
                {PRODUCT_CONDITIONS.map((item) => (
                  <FilterChip
                    key={item}
                    label={item}
                    selected={kondisi === item}
                    disabled={submitting}
                    onPress={() => {
                      setKondisi(item);
                      clearFieldError('kondisi');
                    }}
                  />
                ))}
              </View>
              {fieldErrors.kondisi ? (
                <Text style={styles.errorHelperText}>{fieldErrors.kondisi}</Text>
              ) : null}
            </View>

            {/* Input Ukuran Barang */}
            <InputField
              label="Ukuran"
              leftIcon="resize-outline"
              placeholder="Contoh: M, 41, atau All Size"
              value={ukuran}
              onChangeText={(text) => {
                setUkuran(text);
                clearFieldError('ukuran');
              }}
              error={fieldErrors.ukuran}
              returnKeyType="next"
              editable={!submitting}
            />

            {/* Input Harga (wajib > 0) dan Stok (wajib >= 0) */}
            <View style={styles.numericRow}>
              <View style={styles.numericColLarge}>
                <InputField
                  label="Harga"
                  prefixText="Rp"
                  placeholder="85000"
                  value={harga}
                  onChangeText={(text) => {
                    setHarga(text);
                    clearFieldError('harga');
                  }}
                  error={fieldErrors.harga}
                  helperText="Wajib lebih dari Rp 0"
                  keyboardType="number-pad"
                  returnKeyType="next"
                  editable={!submitting}
                />
              </View>

              <View style={styles.numericColSmall}>
                <InputField
                  label="Stok"
                  placeholder="1"
                  value={stok}
                  onChangeText={(text) => {
                    setStok(text);
                    clearFieldError('stok');
                  }}
                  error={fieldErrors.stok}
                  helperText="Minimal 0"
                  keyboardType="number-pad"
                  returnKeyType="done"
                  editable={!submitting}
                />
              </View>
            </View>

            {/* Input Deskripsi Kondisi Opsional sesuai kolom public.products.deskripsi */}
            <View style={styles.sectionBlock}>
              <Text style={styles.fieldLabel}>
                Catatan Kondisi (Opsional)
              </Text>
              <View
                style={[
                  styles.textAreaContainer,
                  isDeskripsiFocused && styles.textAreaFocused,
                ]}
              >
                <TextInput
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  placeholder="Ceritakan detail kain, pemakaian, atau kekurangan kecil bila ada."
                  placeholderTextColor={colors.textSecondary}
                  value={deskripsi}
                  onChangeText={setDeskripsi}
                  onFocus={() => setIsDeskripsiFocused(true)}
                  onBlur={() => setIsDeskripsiFocused(false)}
                  editable={!submitting}
                  style={styles.textAreaInput}
                />
              </View>
            </View>
          </ScrollView>

          {/* Bar aksi sticky di bagian bawah untuk menyimpan barang */}
          <View
            style={[
              styles.bottomBar,
              { paddingBottom: Math.max(insets.bottom, spacing.md) },
            ]}
          >
            {submitting && submitStage ? (
              <Text style={styles.stageText}>{submitStage}</Text>
            ) : null}

            <Button
              label={isEditMode ? 'Simpan Perubahan' : 'Simpan Barang'}
              leftIcon="checkmark-circle-outline"
              onPress={handleSubmit}
              loading={submitting}
              fullWidth
            />
          </View>
        </>
      )}
    </KeyboardAvoidingView>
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
    ...typography.sectionTitle,
    color: colors.textPrimary,
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: {
    width: layout.iconButtonSize,
  },
  pressed: {
    opacity: 0.7,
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
  errorStateCard: {
    width: '100%',
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorStateTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  errorStateSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  scrollContent: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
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
  sectionBlock: {
    gap: 6,
  },
  fieldLabel: {
    ...typography.label,
    color: colors.textPrimary,
  },
  fieldLabelError: {
    color: colors.error,
  },
  errorHelperText: {
    ...typography.caption,
    color: colors.error,
  },
  photoCard: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderDivider,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  photoCardError: {
    borderWidth: 1.5,
    borderColor: colors.error,
  },
  photoPreview: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.bgSubtle,
  },
  photoPlaceholder: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: colors.bgSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  photoPlaceholderText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  photoFooter: {
    padding: spacing.sm,
    gap: spacing.sm,
  },
  photoStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  photoStatusText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  numericRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  numericColLarge: {
    flex: 1.5,
  },
  numericColSmall: {
    flex: 1,
  },
  textAreaContainer: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderControl,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
    minHeight: 108,
  },
  textAreaFocused: {
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  textAreaInput: {
    ...typography.body,
    color: colors.textPrimary,
    minHeight: 84,
    paddingVertical: 0,
  },
  bottomBar: {
    backgroundColor: colors.bgCard,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderDivider,
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  stageText: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
