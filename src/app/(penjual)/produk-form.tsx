// Layar Form Tambah & Edit Barang (P04a_Form_Tambah_Barang & P04b_Form_Validasi_Error).
// Mendukung unggah foto ke Supabase Storage bucket product-images (<user.id>/<timestamp>.jpg),
// validasi input ketat (harga > 0, stok >= 0), mode Tambah (insert) dan mode Edit (prefill & update).

import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
} from 'react';
import {
  ActivityIndicator,
  Alert,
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
  getCapturedPhoto,
  getCapturedPhotoMimeType,
  restoreCapturedPhoto,
  saveCapturedPhotoUri,
} from '@/lib/camera';
import { removeProductImage, uploadProductImage } from '@/lib/storage';
import {
  describeSupabaseError,
  isSupabaseConfigured,
  supabase,
} from '@/lib/supabase';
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

// Label seksi form dengan ikon kecil agar hierarki visual konsisten di seluruh layar
function SectionFieldLabel({
  icon,
  label,
  error,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  error?: string;
}) {
  return (
    <View style={styles.fieldLabelRow}>
      <Ionicons
        name={icon}
        size={14}
        color={error ? colors.error : colors.textSecondary}
      />
      <Text style={[styles.fieldLabel, error && styles.fieldLabelError]}>
        {label}
      </Text>
    </View>
  );
}

// Tampilkan dialog error ke penjual; React Native Web belum mengimplementasikan Alert.alert
function showAlert(title: string, message: string): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert(`${title}\n\n${message}`);
    }
    return;
  }
  Alert.alert(title, message);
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
  // Ambil nilai foto awal dari memori store (jika ada) agar pratinjau langsung tampil di render pertama
  const initialStoredPhoto = captureId ? getCapturedPhoto(captureId) : null;
  const incomingPhotoUri =
    initialStoredPhoto?.uri || getSingleParam(params.photoUri);
  const incomingPhotoMimeType =
    initialStoredPhoto?.mimeType || getCapturedPhotoMimeType(captureId);
  const isRetakeReturn = getSingleParam(params.retake) === '1';
  const captureTs = getSingleParam(params.captureTs);
  const isEditMode = mode === 'edit' && Boolean(editId);

  // State foto baru dari kamera/galeri dan foto lama dari database (khusus mode Edit)
  const [newPhotoUri, setNewPhotoUri] = useState(() => incomingPhotoUri);
  const [newPhotoBase64, setNewPhotoBase64] = useState<string | null>(
    () => (initialStoredPhoto as { base64?: string | null } | null)?.base64 ?? null
  );
  const [newPhotoMimeType, setNewPhotoMimeType] = useState<string | null>(
    () => incomingPhotoMimeType
  
  );
  const [activeCaptureId, setActiveCaptureId] = useState(captureId);
  const [pickingGallery, setPickingGallery] = useState(false);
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
  const [needsStoreAddress, setNeedsStoreAddress] = useState(false);

  // Catat kunci sesi navigasi terakhir agar data yang sedang diketik tidak tertimpa ulang
  const lastHandledEventRef = useRef<string>('');
  // Catat produk edit yang sudah dimuat agar retake foto tidak menimpa isian yang sedang diedit
  const loadedEditIdRef = useRef<string>('');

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
        loadedEditIdRef.current = product.id;
      } catch (err) {
        console.error('[produk-form] Gagal memuat data barang:', err);
        setLoadError(
          describeSupabaseError(
            err,
            'Gagal memuat data barang untuk diedit. Coba lagi.'
          )
        );
      } finally {
        setLoadingProduct(false);
      }
    },
    [user?.id]
  );

  // Pulihkan foto dari AsyncStorage bila store memori kosong (mis. JS runtime Expo Go sempat dimuat ulang)
  useEffect(() => {
    if (!captureId || getCapturedPhoto(captureId)?.uri) {
      return;
    }

    let cancelled = false;

    restoreCapturedPhoto(captureId)
      .then((photo) => {
        if (cancelled) {
          return;
        }
        if (photo?.uri) {
          setNewPhotoUri((prev) => prev || photo.uri);
          setNewPhotoMimeType((prev) => prev ?? photo.mimeType);
          setFieldErrors((prev) =>
            prev.fotoUri ? { ...prev, fotoUri: undefined } : prev
          );
          setSummaryError(null);
        } else {
          console.warn(
            '[produk-form] Data foto sementara tidak ditemukan untuk captureId:',
            captureId
          );
          setSummaryError(
            (prev) =>
              prev ??
              'Data foto sementara tidak ditemukan. Silakan pilih ulang foto dari kamera atau galeri.'
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('[produk-form] Gagal memulihkan foto:', err);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [captureId]);

  // Sinkronkan state form setiap kali parameter navigasi berubah (buat baru, foto ulang, atau edit)
  useEffect(() => {
    const eventKey = `${mode}|${editId}|${
      isRetakeReturn ? 'retake' : 'open'
    }|${captureId || captureTs || incomingPhotoUri}`;
    if (lastHandledEventRef.current === eventKey) {
      return;
    }
    lastHandledEventRef.current = eventKey;

    // Jika kembali dari kamera lewat tombol "Foto Ulang", cukup perbarui foto tanpa menghapus isian teks
    if (isRetakeReturn) {
      if (captureId) {
        setActiveCaptureId(captureId);
      }
      if (incomingPhotoUri) {
        setNewPhotoUri(incomingPhotoUri);
        setNewPhotoMimeType(incomingPhotoMimeType);
        setFieldErrors((prev) => ({ ...prev, fotoUri: undefined }));
        setSummaryError(null);
      }
      // Saat retake dilakukan di mode Edit, pastikan data produk tetap dimuat (mis. instance layar baru)
      if (isEditMode && loadedEditIdRef.current !== editId) {
        loadProductForEdit(editId);
      }
      return;
    }

    // Jika masuk mode Edit dari halaman Detail Barang, muat data produk yang sudah ada
    if (isEditMode) {
      if (captureId) {
        setActiveCaptureId(captureId);
      }
      setNewPhotoUri(incomingPhotoUri);
      setNewPhotoMimeType(incomingPhotoMimeType);
      setExistingFotoUrl('');
      setExistingStoragePath(null);
      loadProductForEdit(editId);
      return;
    }

    // Mode Tambah Barang baru dari alur Kamera/Galeri -> Pratinjau Foto
    if (captureId) {
      setActiveCaptureId(captureId);
    }
    setNewPhotoUri(incomingPhotoUri);
    setNewPhotoMimeType(incomingPhotoMimeType);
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
    incomingPhotoMimeType,
    isRetakeReturn,
    captureTs,
    captureId,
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

  // Pilih foto barang langsung dari galeri HP untuk menggantikan / mengisi foto form
  const handlePickFromGallery = async () => {
    if (submitting || pickingGallery) {
      return;
    }

    setPickingGallery(true);
    setSummaryError(null);

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.7,
        base64: true,
        selectionLimit: 1,
      });

      if (result.canceled) {
        return;
      }

      const asset = result.assets?.[0];
      if (!asset?.uri) {
        setSummaryError(
          'Foto tidak berhasil dibaca dari galeri. Silakan pilih foto lain.'
        );
        return;
      }

      // Simpan juga ke store (memori + AsyncStorage) agar foto baru tahan reset/remount
      const newCaptureId = await saveCapturedPhotoUri(
        asset.uri,
        asset.mimeType ?? null
      );

      setActiveCaptureId(newCaptureId);
      setNewPhotoUri(asset.uri);
      setNewPhotoMimeType(asset.mimeType ?? null);
      setNewPhotoBase64(asset.base64 ?? null);
      setFieldErrors((prev) => ({ ...prev, fotoUri: undefined }));
  
    } catch (err) {
      console.error('[produk-form] Gagal memilih foto dari galeri:', err);
      const message = `Gagal membuka atau membaca galeri: ${describeSupabaseError(
        err,
        'Periksa izin akses foto lalu coba lagi.'
      )}`;
      setSummaryError(message);
      showAlert('Gagal Membaca Galeri', message);
    } finally {
      setPickingGallery(false);
    }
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
    if (submitting || pickingGallery) {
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
      const message =
        'Sesi penjual atau konfigurasi Supabase belum siap. Silakan coba lagi.';
      console.error('[produk-form] Tidak dapat menyimpan barang:', {
        hasUser: Boolean(user?.id),
        isSupabaseConfigured,
      });
      setSummaryError(message);
      showAlert('Sesi Belum Siap', message);
      return;
    }

    setFieldErrors({});
    setSummaryError(null);
    setNeedsStoreAddress(false);
    setSubmitting(true);

    let uploadedStoragePath: string | null = null;
    let currentStage: 'profile' | 'upload' | 'save' = 'profile';

    try {
      // Pastikan profil penjual ada dan akun tidak dinonaktifkan dari kemampuan menjual.
      // select('*') membuat pengecekan tetap jalan meskipun kolom baru belum dimigrasikan.
      setSubmitStage('Memeriksa profil penjual...');
      const { data: profileRow, error: profileLookupError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      if (profileLookupError) {
        throw profileLookupError;
      }

      let sellerProfile = profileRow as Record<string, unknown> | null;

      if (!sellerProfile) {
        // Buat profil minimal (tanpa kolom opsional) agar akun lama tetap bisa menyimpan barang
        const metadata = user.user_metadata ?? {};
        const metadataRole =
          metadata.role === 'penjual' || metadata.role === 'pembeli'
            ? metadata.role
            : 'pembeli';
        const rawNama =
          typeof metadata.nama === 'string' ? metadata.nama.trim() : '';
        const email = user.email ?? '';
        const nama =
          rawNama || (email ? email.split('@')[0] : 'Pengguna PakeLagi');
        const rawNoHp =
          typeof metadata.no_hp === 'string' ? metadata.no_hp.trim() : '';

        const { data: createdProfile, error: createProfileError } =
          await supabase
            .from('profiles')
            .insert({
              id: user.id,
              nama,
              email,
              role: metadataRole,
              no_hp: rawNoHp || null,
            })
            .select('*')
            .single();

        if (createProfileError) {
          throw createProfileError;
        }

        sellerProfile = createdProfile as Record<string, unknown> | null;
      }

      if (sellerProfile?.role !== 'penjual') {
        throw new Error(
          'Akun ini tidak berperan sebagai penjual dan tidak dapat menyimpan barang.'
        );
      }

      // Alamat toko kosong tidak boleh memblokir simpan barang: tampilkan CTA pelengkap, lalu lanjutkan
      const storeAddress =
        typeof sellerProfile?.alamat_toko === 'string'
          ? sellerProfile.alamat_toko.trim()
          : '';
      if (!storeAddress) {
        setNeedsStoreAddress(true);
        console.warn(
          '[produk-form] Alamat toko masih kosong; proses simpan barang tetap dilanjutkan.'
        );
      }

      currentStage = 'upload';
      let finalFotoUrl = existingFotoUrl;
      let finalStoragePath = existingStoragePath;

      // Unggah foto baru ke bucket product-images dengan path <user.id>/<timestamp>-<acak>.<ext>
     if (newPhotoUri) {
        setSubmitStage('Mengunggah foto barang...');
        const stored = activeCaptureId ? getCapturedPhoto(activeCaptureId) : null;
        const fallbackBase64 =
          newPhotoBase64 ??
          (stored as { base64?: string | null } | null)?.base64 ??
          null;

        const uploaded = await uploadProductImage(
          user.id,
          newPhotoUri,
          newPhotoMimeType,
          fallbackBase64
        );
        finalFotoUrl = uploaded.publicUrl;
        finalStoragePath = uploaded.storagePath;
        uploadedStoragePath = uploaded.storagePath;
      }

      currentStage = 'save';

      if (isEditMode) {
        setSubmitStage('Menyimpan perubahan...');
        // Perbarui data barang milik penjual lalu verifikasi baris benar-benar berubah
        const { data: updatedProduct, error: updateError } = await supabase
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
          .eq('seller_id', user.id)
          .select('id')
          .maybeSingle();

        if (updateError) {
          throw updateError;
        }

        if (!updatedProduct?.id) {
          throw new Error(
            'Gagal simpan perubahan produk: data barang tidak ditemukan atau bukan milik akun penjual ini (kemungkinan diblokir RLS).'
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

        await clearCapturedPhotoUri(activeCaptureId);

        router.replace({
          pathname: '/(penjual)/produk/[id]',
          params: { id: editId },
        });
        return;
      }

      // Simpan barang baru ke tabel public.products lalu pastikan baris benar-benar tersimpan
      setSubmitStage('Menyimpan barang ke katalog...');
      const { data: insertedProduct, error: insertError } = await supabase
        .from('products')
        .insert({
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
        })
        .select('id')
        .single();

      if (insertError) {
        throw insertError;
      }

      if (!insertedProduct?.id) {
        throw new Error(
          'Gagal simpan produk: database tidak mengembalikan data produk yang baru dibuat.'
        );
      }

      await clearCapturedPhotoUri(activeCaptureId);
      router.replace('/(penjual)/katalog');
    } catch (err) {
      // Jika penyimpanan database gagal setelah foto baru terunggah, hapus file yatim di Storage.
      // State foto lokal (newPhotoUri) sengaja TIDAK di-reset agar penjual bisa mencoba lagi.
      if (uploadedStoragePath) {
        await removeProductImage(uploadedStoragePath);
      }

      const fallbackMessage =
        currentStage === 'profile'
          ? 'Gagal memeriksa profil penjual. Silakan coba lagi.'
          : currentStage === 'upload'
            ? 'Gagal unggah foto. Silakan coba lagi.'
            : 'Gagal simpan produk. Silakan coba lagi.';
      const message = describeSupabaseError(err, fallbackMessage);
      const errorTitle =
        currentStage === 'profile'
          ? 'Gagal Memeriksa Profil Penjual'
          : currentStage === 'upload'
            ? 'Gagal Mengunggah Foto'
            : isEditMode
              ? 'Gagal Menyimpan Perubahan'
              : 'Gagal Menyimpan Barang';

      console.error(`[produk-form] ${errorTitle}:`, {
        stage: currentStage,
        friendlyMessage: message,
        error: err,
      });

      setSummaryError(message);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      showAlert(errorTitle, message);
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
              leftIcon="arrow-back-outline"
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

            {/* Pintasan ke Akun untuk melengkapi alamat toko bila belum diisi */}
            {needsStoreAddress ? (
              <Button
                label="Lengkapi Alamat Toko di Akun"
                variant="outlined"
                leftIcon="storefront-outline"
                onPress={() => router.replace('/(penjual)/akun')}
                fullWidth
              />
            ) : null}

            {/* Bagian pratinjau foto barang + tombol Foto Ulang lewat kamera real-time */}
            <View style={styles.sectionBlock}>
              <SectionFieldLabel
                icon="camera-outline"
                label="Foto Barang"
                error={fieldErrors.fotoUri}
              />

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
                          : 'Ambil dari kamera atau galeri HP'}
                    </Text>
                  </View>

                  <View style={styles.photoActionRow}>
                    <Button
                      label={
                        previewPhotoUri ? 'Foto Ulang' : 'Buka Kamera'
                      }
                      variant="outlined"
                      leftIcon="camera-outline"
                      onPress={handleRetakePhoto}
                      disabled={submitting || pickingGallery}
                      style={styles.photoActionButton}
                    />
                    <Button
                      label="Galeri"
                      variant="outlined"
                      leftIcon="images-outline"
                      onPress={handlePickFromGallery}
                      loading={pickingGallery}
                      disabled={submitting}
                      style={styles.photoActionButton}
                    />
                  </View>
                </View>
              </View>

              {fieldErrors.fotoUri ? (
                <Text style={styles.errorHelperText}>{fieldErrors.fotoUri}</Text>
              ) : null}
            </View>

            {/* Input Nama Barang */}
            <InputField
              label="Nama Barang"
              leftIcon="pricetag-outline"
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
              <SectionFieldLabel
                icon="grid-outline"
                label="Kategori"
                error={fieldErrors.kategori}
              />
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
              <SectionFieldLabel
                icon="sparkles-outline"
                label="Kondisi Fisik"
                error={fieldErrors.kondisi}
              />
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
                  leftIcon="cash-outline"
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
                  leftIcon="cube-outline"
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
              <SectionFieldLabel
                icon="document-text-outline"
                label="Catatan Kondisi (Opsional)"
              />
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
    ...typography.topBarTitle,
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
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  photoActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  photoActionButton: {
    flex: 1,
    paddingHorizontal: spacing.sm,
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
