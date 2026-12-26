// Layar Kamera Real-Time (P02_Kamera_RealTime) dan Pratinjau Foto Barang (P03_Preview_Foto_Barang).
// Menggunakan expo-camera (CameraView) pada permukaan darkroom #111210 tanpa tab bar, lengkap dengan izin kamera,
// toggle flash, panduan bingkai 4:3, tombol jepret, serta tombol Ulangi Foto & Pakai Foto Ini.

import { Ionicons } from '@expo/vector-icons';
import {
  CameraView,
  useCameraPermissions,
  type CameraType,
  type FlashMode,
} from 'expo-camera';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';
import { saveCapturedPhotoUri } from '@/lib/camera';

// Ambil nilai tunggal dari parameter rute Expo Router
function getSingleParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

// Label singkat untuk mode flash kamera yang sedang aktif
function getFlashLabel(mode: FlashMode): string {
  if (mode === 'on') return 'Flash Nyala';
  if (mode === 'auto') return 'Flash Auto';
  return 'Flash Mati';
}

export default function JualKameraScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const params = useLocalSearchParams<{
    returnTo?: string | string[];
    mode?: string | string[];
    editId?: string | string[];
  }>();

  const returnTo = getSingleParam(params.returnTo);
  const returnMode = getSingleParam(params.mode) === 'edit' ? 'edit' : 'create';
  const editId = getSingleParam(params.editId);
  const isRetakeFromForm = returnTo === 'form';

  // Hook resmi expo-camera untuk memeriksa dan meminta izin akses kamera
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);

  // State kamera: posisi lensa, mode flash, kesiapan kamera, proses jepret, hasil URI, dan error
  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [cameraReady, setCameraReady] = useState(Platform.OS === 'web');
  const [capturing, setCapturing] = useState(false);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [capturedMimeType, setCapturedMimeType] = useState<string | null>(null);
  const [capturedSource, setCapturedSource] = useState<'camera' | 'gallery'>(
    'camera'
  );
  const [pickingGallery, setPickingGallery] = useState(false);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Bersihkan pratinjau dan error saat layar kamera ditinggalkan agar selalu segar saat dibuka lagi
  useEffect(() => {
    if (!isFocused) {
      setCapturedUri(null);
      setCapturedMimeType(null);
      setCapturedSource('camera');
      setPickingGallery(false);
      setPreparingPhoto(false);
      setCameraError(null);
      setCapturing(false);
      setCameraReady(Platform.OS === 'web');
    }
  }, [isFocused]);

  // Tutup layar kamera dan kembali ke halaman asal (form barang jika foto ulang, atau katalog penjual)
  const handleClose = useCallback(() => {
    setCapturedUri(null);
    setCapturedMimeType(null);
    setCapturedSource('camera');
    setCameraError(null);

    if (isRetakeFromForm) {
      router.replace({
        pathname: '/(penjual)/produk-form',
        params: {
          mode: returnMode,
          ...(editId ? { editId } : {}),
          retake: '1',
        },
      });
      return;
    }

    router.navigate('/(penjual)/katalog');
  }, [isRetakeFromForm, returnMode, editId, router]);

  // Ubah mode flash kamera secara berurutan: off -> on -> auto -> off
  const handleToggleFlash = () => {
    setFlash((prev) => {
      if (prev === 'off') return 'on';
      if (prev === 'on') return 'auto';
      return 'off';
    });
  };

  // Ganti antara kamera belakang (default untuk foto produk) dan kamera depan
  const handleToggleFacing = () => {
    setFacing((prev) => (prev === 'back' ? 'front' : 'back'));
  };

  // Ambil foto barang secara real-time dari CameraView lalu buka layar pratinjau (P03)
  const handleCapturePhoto = async () => {
    if (capturing || !cameraRef.current) {
      return;
    }

    setCameraError(null);
    setCapturing(true);

    try {
      const result = await cameraRef.current.takePictureAsync({
        quality: 0.78,
        skipProcessing: false,
      });

      if (!result?.uri) {
        setCameraError('Foto tidak berhasil disimpan. Silakan coba lagi.');
        return;
      }

      setCapturedMimeType('image/jpeg');
      setCapturedSource('camera');
      setCapturedUri(result.uri);
    } catch {
      setCameraError(
        'Gagal mengambil foto dari kamera. Pastikan kamera perangkat siap lalu coba lagi.'
      );
    } finally {
      setCapturing(false);
    }
  };

  // Pilih foto barang dari galeri HP sebagai alternatif kamera real-time
  const handlePickFromGallery = async () => {
    if (capturing || pickingGallery) {
      return;
    }

    setCameraError(null);
    setPickingGallery(true);

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.78,
        selectionLimit: 1,
      });

      if (result.canceled) {
        return;
      }

      const asset = result.assets?.[0];
      if (!asset?.uri) {
        setCameraError(
          'Foto tidak berhasil dibaca dari galeri. Silakan pilih foto lain.'
        );
        return;
      }

      setCapturedMimeType(asset.mimeType ?? null);
      setCapturedSource('gallery');
      setCapturedUri(asset.uri);
    } catch {
      setCameraError(
        'Gagal membuka galeri. Periksa izin akses foto lalu coba lagi.'
      );
    } finally {
      setPickingGallery(false);
    }
  };

  // Ulangi pengambilan foto dari pratinjau (kembali ke viewfinder kamera)
  const handleRetakePhoto = () => {
    setCameraReady(Platform.OS === 'web');
    setCapturedUri(null);
    setCapturedMimeType(null);
    setCapturedSource('camera');
    setCameraError(null);
  };

  // Lanjut ke Form Tambah/Edit Barang (P04a) membawa captureId agar URI asli tidak rusak oleh URL decoding
  const handleUsePhoto = async () => {
    if (!capturedUri || preparingPhoto) {
      return;
    }

    setPreparingPhoto(true);
    setCameraError(null);

    try {
      // Simpan juga ke AsyncStorage agar foto tidak hilang bila Expo Go memuat ulang JS runtime
      const captureId = await saveCapturedPhotoUri(
        capturedUri,
        capturedMimeType
      );

      router.push({
        pathname: '/(penjual)/produk-form',
        params: {
          captureId,
          mode: isRetakeFromForm ? returnMode : 'create',
          ...(isRetakeFromForm && editId ? { editId } : {}),
          retake: isRetakeFromForm ? '1' : '0',
          captureTs: String(Date.now()),
        },
      });
    } catch (err) {
      console.error('[jual] Gagal menyiapkan foto untuk form:', err);
      setCameraError(
        'Gagal menyiapkan foto. Silakan tekan "Pakai Foto Ini" sekali lagi.'
      );
    } finally {
      setPreparingPhoto(false);
    }
  };

  // Tampilan pemuatan awal sementara status izin kamera sedang dibaca
  if (!permission && !capturedUri) {
    return (
      <View style={styles.darkroomScreen}>
        {isFocused ? <StatusBar style="light" /> : null}
        <View style={styles.centerState}>
          <ActivityIndicator size="small" color={colors.onPrimary} />
          <Text style={styles.darkroomSubtitle}>Menyiapkan kamera...</Text>
        </View>
      </View>
    );
  }

  // Tampilan permintaan izin kamera apabila pengguna belum memberi akses
  if (!permission?.granted && !capturedUri) {
    const canAskAgain = permission?.canAskAgain ?? true;

    return (
      <View
        style={[
          styles.darkroomScreen,
          {
            paddingTop: insets.top + spacing.sm,
            paddingBottom: insets.bottom + spacing.lg,
          },
        ]}
      >
        {isFocused ? <StatusBar style="light" /> : null}

        {/* Bar atas dengan tombol tutup agar penjual tetap bisa kembali ke katalog */}
        <View style={[styles.topBar, styles.topBarHorizontalPadding]}>
          <Pressable
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Tutup kamera"
            style={({ pressed }) => [
              styles.iconCircleButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="close" size={22} color={colors.onPrimary} />
          </Pressable>
          <Text style={styles.topTitle}>Izin Kamera</Text>
          <View style={styles.topBarSpacer} />
        </View>

        {/* Kartu penjelasan mengapa PakeLagi memerlukan akses kamera HP */}
        <View style={styles.permissionContainer}>
          <View style={styles.permissionCard}>
            <View style={styles.permissionIconBox}>
              <Ionicons
                name="camera-outline"
                size={32}
                color={colors.brandMint}
              />
            </View>
            <Text style={styles.permissionTitle}>
              Izinkan Akses Kamera PakeLagi
            </Text>
            <Text style={styles.permissionSubtitle}>
              PakeLagi memotret kondisi fisik barang preloved secara langsung
              dari kamera HP agar pembeli percaya pada kualitas barang Anda.
            </Text>

            <View style={styles.permissionActions}>
              {canAskAgain ? (
                <Button
                  label="Izinkan Kamera"
                  leftIcon="camera-outline"
                  onPress={() => {
                    requestPermission();
                  }}
                  fullWidth
                />
              ) : (
                <Button
                  label="Buka Pengaturan Perangkat"
                  leftIcon="settings-outline"
                  onPress={() => {
                    Linking.openSettings();
                  }}
                  fullWidth
                />
              )}

              <Button
                label="Pilih dari Galeri"
                leftIcon="images-outline"
                variant="outlined"
                onPress={handlePickFromGallery}
                loading={pickingGallery}
                fullWidth
              />

              <Button
                label={isRetakeFromForm ? 'Kembali ke Form' : 'Kembali ke Katalog'}
                variant="outlined"
                leftIcon="arrow-back-outline"
                onPress={handleClose}
                fullWidth
              />

              {cameraError ? (
                <Text style={styles.permissionErrorText}>{cameraError}</Text>
              ) : null}
            </View>
          </View>
        </View>
      </View>
    );
  }

  // Layar P03_Preview_Foto_Barang setelah penjual berhasil memotret barang
  if (capturedUri) {
    return (
      <View
        style={[
          styles.darkroomScreen,
          {
            paddingTop: insets.top + spacing.sm,
            paddingBottom: insets.bottom + spacing.md,
          },
        ]}
      >
        {isFocused ? <StatusBar style="light" /> : null}

        {/* Bar atas layar pratinjau foto */}
        <View style={[styles.topBar, styles.topBarHorizontalPadding]}>
          <Pressable
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Tutup pratinjau foto"
            style={({ pressed }) => [
              styles.iconCircleButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="close" size={22} color={colors.onPrimary} />
          </Pressable>
          <Text style={styles.topTitle}>Pratinjau Foto</Text>
          <View style={styles.topBarSpacer} />
        </View>

        {/* Area pratinjau foto barang dengan rasio 4:3 */}
        <View style={styles.previewBody}>
          <View style={styles.previewFrame}>
            <Image
              source={{ uri: capturedUri }}
              style={styles.previewImage}
              contentFit="cover"
              transition={150}
              accessibilityLabel="Pratinjau foto barang hasil kamera"
            />
          </View>

          {/* Status kesiapan foto sesuai desain P03_Preview_Foto_Barang */}
          <View style={styles.readyBadge}>
            <Ionicons
              name="checkmark-circle"
              size={18}
              color={colors.brandMint}
            />
            <Text style={styles.readyBadgeText}>
              Foto tajam dan siap dipasang
            </Text>
          </View>
        </View>

        {/* Bar aksi bawah: Ulangi/Ganti Foto & Pakai Foto Ini */}
        <View style={styles.previewActions}>
          <Pressable
            onPress={
              capturedSource === 'gallery'
                ? handlePickFromGallery
                : handleRetakePhoto
            }
            disabled={pickingGallery || preparingPhoto}
            accessibilityRole="button"
            accessibilityLabel={
              capturedSource === 'gallery' ? 'Ganti Foto' : 'Ulangi Foto'
            }
            style={({ pressed }) => [
              styles.darkOutlinedButton,
              pressed && styles.pressed,
            ]}
          >
            {pickingGallery ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Ionicons
                name={
                  capturedSource === 'gallery'
                    ? 'images-outline'
                    : 'refresh-outline'
                }
                size={18}
                color={colors.onPrimary}
              />
            )}
            <Text style={styles.darkOutlinedButtonText}>
              {capturedSource === 'gallery' ? 'Ganti Foto' : 'Potret Ulang'}
            </Text>
          </Pressable>

          <Button
            label="Pakai Foto Ini"
            leftIcon="checkmark"
            onPress={handleUsePhoto}
            loading={preparingPhoto}
            disabled={pickingGallery || preparingPhoto}
            style={styles.usePhotoButton}
          />
        </View>
      </View>
    );
  }

  // Layar P02_Kamera_RealTime: viewfinder aktif saat layar sedang fokus
  return (
    <View style={styles.darkroomScreen}>
      {isFocused ? <StatusBar style="light" /> : null}

      {/* Viewfinder kamera hanya aktif saat layar sedang dibuka agar hemat daya */}
      {isFocused ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing={facing}
          flash={flash}
          mode="picture"
          onCameraReady={() => setCameraReady(true)}
          onMountError={(event) => {
            setCameraError(
              event.message || 'Kamera tidak dapat dijalankan pada perangkat ini.'
            );
          }}
        />
      ) : null}

      {/* Lapisan kontrol di atas viewfinder (bar atas, panduan 4:3, tombol shutter) */}
      <View
        style={[
          styles.cameraOverlay,
          {
            paddingTop: insets.top + spacing.sm,
            paddingBottom: insets.bottom + spacing.lg,
          },
        ]}
      >
        {/* Bar atas: Tutup, judul, dan tombol toggle Flash */}
        <View style={styles.topBar}>
          <Pressable
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Tutup kamera"
            style={({ pressed }) => [
              styles.iconCircleButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="close" size={22} color={colors.onPrimary} />
          </Pressable>

          <View style={styles.topCenterBadge}>
            <Text style={styles.topTitle}>Foto Barang</Text>
            <Text style={styles.flashStatusText}>{getFlashLabel(flash)}</Text>
          </View>

          <Pressable
            onPress={handleToggleFlash}
            accessibilityRole="button"
            accessibilityLabel={`Ubah mode flash, saat ini ${getFlashLabel(flash)}`}
            style={({ pressed }) => [
              styles.iconCircleButton,
              flash !== 'off' && styles.iconCircleButtonActive,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name={flash === 'off' ? 'flash-outline' : 'flash'}
              size={22}
              color={flash === 'off' ? colors.onPrimary : colors.onPrimarySoft}
            />
          </Pressable>
        </View>

        {/* Panduan bingkai 4:3 di tengah layar untuk menjaga komposisi foto katalog */}
        <View style={styles.guideContainer} pointerEvents="none">
          <View style={styles.frameGuide}>
            <View style={[styles.corner, styles.cornerTopLeft]} />
            <View style={[styles.corner, styles.cornerTopRight]} />
            <View style={[styles.corner, styles.cornerBottomLeft]} />
            <View style={[styles.corner, styles.cornerBottomRight]} />
          </View>
          <View style={styles.guidePill}>
            <Text style={styles.guideText}>
              Arahkan barang di dalam bingkai 4:3 dengan cahaya cukup
            </Text>
          </View>
        </View>

        {/* Pesan error apabila pemotretan gagal */}
        {cameraError ? (
          <View style={styles.cameraErrorBanner} accessibilityRole="alert">
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={colors.error}
            />
            <Text style={styles.cameraErrorText}>{cameraError}</Text>
          </View>
        ) : null}

        {/* Kontrol bawah: tombol balik kamera, tombol shutter 72x72, dan penyeimbang kanan */}
        <View style={styles.bottomControls}>
          <Pressable
            onPress={handleToggleFacing}
            disabled={capturing}
            accessibilityRole="button"
            accessibilityLabel="Ganti kamera depan atau belakang"
            style={({ pressed }) => [
              styles.iconCircleButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="camera-reverse-outline"
              size={22}
              color={colors.onPrimary}
            />
          </Pressable>

          <Pressable
            onPress={handleCapturePhoto}
            disabled={capturing || !cameraReady}
            accessibilityRole="button"
            accessibilityLabel="Ambil foto barang"
            style={({ pressed }) => [
              styles.shutterOuter,
              (!cameraReady || capturing) && styles.shutterDisabled,
              pressed && styles.shutterPressed,
            ]}
          >
            <View style={styles.shutterInner}>
              {capturing ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : null}
            </View>
          </Pressable>

          <Pressable
            onPress={handlePickFromGallery}
            disabled={pickingGallery || capturing}
            accessibilityRole="button"
            accessibilityLabel="Pilih foto dari galeri"
            style={({ pressed }) => [
              styles.iconCircleButton,
              pressed && styles.pressed,
            ]}
          >
            {pickingGallery ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Ionicons
                name="images-outline"
                size={22}
                color={colors.onPrimary}
              />
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  darkroomScreen: {
    flex: 1,
    backgroundColor: colors.cameraDarkroom,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  darkroomSubtitle: {
    ...typography.body,
    color: '#D6D3CD',
  },
  cameraOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenMargin,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBarHorizontalPadding: {
    paddingHorizontal: layout.screenMargin,
  },
  topCenterBadge: {
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#11121099',
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  topTitle: {
    ...typography.topBarTitle,
    color: colors.onPrimary,
  },
  flashStatusText: {
    ...typography.caption,
    fontSize: 11,
    lineHeight: 14,
    color: '#D6D3CD',
  },
  topBarSpacer: {
    width: layout.touchTargetMinWidth,
    height: layout.touchTargetMinHeight,
  },
  iconCircleButton: {
    width: layout.touchTargetMinWidth,
    height: layout.touchTargetMinHeight,
    borderRadius: radius.pill,
    backgroundColor: '#111210A6',
    borderWidth: 1,
    borderColor: '#FFFFFF33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleButtonActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primarySoft,
  },
  pressed: {
    opacity: 0.78,
  },
  guideContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  frameGuide: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#FFFFFF40',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: colors.onPrimary,
  },
  cornerTopLeft: {
    top: -1,
    left: -1,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: radius.lg,
  },
  cornerTopRight: {
    top: -1,
    right: -1,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: radius.lg,
  },
  cornerBottomLeft: {
    bottom: -1,
    left: -1,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: radius.lg,
  },
  cornerBottomRight: {
    bottom: -1,
    right: -1,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: radius.lg,
  },
  guidePill: {
    backgroundColor: '#111210B3',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  guideText: {
    ...typography.caption,
    color: colors.onPrimary,
    textAlign: 'center',
  },
  cameraErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.errorSoft,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
  },
  cameraErrorText: {
    ...typography.caption,
    color: colors.onErrorSoft,
    flex: 1,
  },
  bottomControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
  },
  shutterOuter: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    borderWidth: 4,
    borderColor: colors.onPrimary,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: '100%',
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.onPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterPressed: {
    transform: [{ scale: 0.94 }],
  },
  shutterDisabled: {
    opacity: 0.45,
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: layout.screenMargin,
  },
  permissionCard: {
    backgroundColor: '#1C1E1B',
    borderWidth: 1,
    borderColor: '#2F322E',
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  permissionIconBox: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: '#24513B55',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxs,
  },
  permissionTitle: {
    ...typography.sectionTitle,
    color: colors.onPrimary,
    textAlign: 'center',
  },
  permissionSubtitle: {
    ...typography.body,
    color: '#D6D3CD',
    textAlign: 'center',
  },
  permissionActions: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  permissionErrorText: {
    ...typography.caption,
    color: '#FCA5A5',
    textAlign: 'center',
  },
  previewBody: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: layout.screenMargin,
    gap: spacing.md,
  },
  previewFrame: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: '#1C1E1B',
    borderWidth: 1,
    borderColor: '#FFFFFF24',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: '#24513B80',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  readyBadgeText: {
    ...typography.label,
    color: colors.onPrimary,
  },
  previewActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.sm,
  },
  darkOutlinedButton: {
    flex: 1,
    height: layout.touchTargetMinHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#FFFFFF55',
    backgroundColor: '#1C1E1B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  darkOutlinedButtonText: {
    ...typography.button,
    color: colors.onPrimary,
  },
  usePhotoButton: {
    flex: 1,
  },
});
