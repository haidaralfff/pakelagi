// Penyimpanan sementara untuk URI foto hasil kamera / galeri (P02/P03 -> P04a).
// Mencegah path file lokal iOS/Expo Go yang mengandung karakter URL-encoded
// (seperti %2540 / %252F) rusak saat dikirim melalui parameter query Expo Router.
// Data juga dipersist ke AsyncStorage agar tidak hilang bila JS runtime Expo Go dimuat ulang.

import AsyncStorage from '@react-native-async-storage/async-storage';

export interface CapturedPhoto {
  uri: string;
  mimeType: string | null;
}

interface PersistedCapturedPhoto extends CapturedPhoto {
  captureId: string;
}

const CAPTURED_PHOTO_STORAGE_KEY = '@pakelagi/captured-photo-v1';
const MAX_CAPTURED_PHOTOS = 5;

const capturedPhotoMap = new Map<string, CapturedPhoto>();
let lastCaptureId = '';

// Simpan satu foto ke peta memori sekaligus jaga jumlah entri tetap ringkas
function storePhotoInMemory(captureId: string, photo: CapturedPhoto): void {
  if (!capturedPhotoMap.has(captureId) && capturedPhotoMap.size >= MAX_CAPTURED_PHOTOS) {
    const oldestKey = capturedPhotoMap.keys().next().value;
    if (oldestKey) {
      capturedPhotoMap.delete(oldestKey);
    }
  }

  capturedPhotoMap.set(captureId, photo);
  lastCaptureId = captureId;
}

// Simpan URI asli hasil expo-camera / expo-image-picker dan kembalikan ID singkat untuk dikirim lewat parameter rute.
// URI TIDAK boleh dimodifikasi (skema file:, content:, data: harus tetap utuh agar bisa dibaca expo-image & fetch).
export async function saveCapturedPhotoUri(
  uri: string,
  mimeType?: string | null
): Promise<string> {
  const captureId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const photo: CapturedPhoto = {
    uri: uri.trim(),
    mimeType: mimeType?.trim() || null,
  };

  storePhotoInMemory(captureId, photo);

  try {
    const persisted: PersistedCapturedPhoto = { captureId, ...photo };
    await AsyncStorage.setItem(
      CAPTURED_PHOTO_STORAGE_KEY,
      JSON.stringify(persisted)
    );
  } catch (error) {
    // Peta memori tetap dipakai meskipun penyimpanan persisten gagal
    console.warn(
      '[capturedPhotoStore] Gagal menyimpan data foto sementara:',
      error
    );
  }

  return captureId;
}

// Pulihkan data foto dari AsyncStorage bila peta memori sudah kosong (misalnya setelah reload Expo Go)
export async function restoreCapturedPhoto(
  captureId: string
): Promise<CapturedPhoto | null> {
  if (!captureId) {
    return null;
  }

  const cached = capturedPhotoMap.get(captureId);
  if (cached) {
    return cached;
  }

  try {
    const raw = await AsyncStorage.getItem(CAPTURED_PHOTO_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<PersistedCapturedPhoto>;
    if (
      parsed.captureId !== captureId ||
      typeof parsed.uri !== 'string' ||
      !parsed.uri.trim()
    ) {
      return null;
    }

    const photo: CapturedPhoto = {
      uri: parsed.uri.trim(),
      mimeType:
        typeof parsed.mimeType === 'string' && parsed.mimeType.trim()
          ? parsed.mimeType.trim()
          : null,
    };
    storePhotoInMemory(captureId, photo);
    return photo;
  } catch (error) {
    console.warn(
      '[capturedPhotoStore] Gagal memulihkan data foto sementara:',
      error
    );
    return null;
  }
}

// Ambil data foto (URI asli + mime type) berdasarkan captureId
export function getCapturedPhoto(captureId: string): CapturedPhoto | null {
  if (!captureId) {
    return null;
  }
  return capturedPhotoMap.get(captureId) ?? null;
}

// Ambil URI foto asli berdasarkan captureId tanpa perubahan encoding URL
export function getCapturedPhotoUri(captureId: string): string {
  return getCapturedPhoto(captureId)?.uri ?? '';
}

// Ambil mime type foto (misalnya image/jpeg atau image/png) bila tersedia
export function getCapturedPhotoMimeType(captureId: string): string | null {
  return getCapturedPhoto(captureId)?.mimeType ?? null;
}

// Ambil URI foto terakhir apabila diperlukan sebagai cadangan
export function getLatestCapturedPhotoUri(): string {
  if (!lastCaptureId) {
    return '';
  }
  return capturedPhotoMap.get(lastCaptureId)?.uri ?? '';
}

// Bersihkan URI foto dari memori setelah berhasil diunggah ke Supabase Storage
export async function clearCapturedPhotoUri(captureId?: string): Promise<void> {
  let shouldClearPersisted = false;

  if (captureId) {
    capturedPhotoMap.delete(captureId);
    if (lastCaptureId === captureId) {
      lastCaptureId = '';
      shouldClearPersisted = true;
    }
  } else {
    capturedPhotoMap.clear();
    lastCaptureId = '';
    shouldClearPersisted = true;
  }

  if (!shouldClearPersisted) {
    return;
  }

  try {
    await AsyncStorage.removeItem(CAPTURED_PHOTO_STORAGE_KEY);
  } catch (error) {
    console.warn(
      '[capturedPhotoStore] Gagal menghapus data foto sementara:',
      error
    );
  }
}
