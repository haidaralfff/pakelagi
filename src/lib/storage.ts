// Helper unggah dan hapus foto barang ke Supabase Storage bucket "product-images".
// Menggunakan konversi biner kompatibel Android (file:// & content://), iOS, dan Web tanpa dependensi tambahan.

import { File } from 'expo-file-system';
import * as FileSystemLegacy from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import {
  describeSupabaseError,
  isSupabaseConfigured,
  PRODUCT_IMAGES_BUCKET,
  supabase,
} from '@/lib/supabase';

// Batas ukuran file 5 MB sesuai konfigurasi bucket product-images di supabase/schema.sql
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface ImageTypeInfo {
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
  extension: 'jpg' | 'png' | 'webp';
}

// Ambil pesan error asli dari berbagai bentuk error (Error, Supabase error object, string)
function getErrorMessage(error: unknown): string {
  if (typeof error === 'string') {
    return error;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (error && typeof error === 'object') {
    const record = error as { message?: unknown; error?: unknown; details?: unknown };
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message.trim();
    }
    if (typeof record.error === 'string' && record.error.trim()) {
      return record.error.trim();
    }
    if (typeof record.details === 'string' && record.details.trim()) {
      return record.details.trim();
    }
  }
  return String(error);
}

// Pertahankan error asli Supabase sebagai cause agar log & diagnosis tidak kehilangan detail
function createErrorWithCause(message: string, cause?: unknown): Error {
  const error = new Error(message);
  if (cause !== undefined) {
    (error as Error & { cause?: unknown }).cause = cause;
  }
  return error;
}

// Tentukan content-type & ekstensi file berdasarkan mime type dari picker, data URI, atau ekstensi path.
// Bucket product-images hanya mengizinkan jpeg, png, dan webp.
function resolveImageType(
  photoUri: string,
  mimeType?: string | null
): ImageTypeInfo {
  const normalizedMime = mimeType?.split(';')[0]?.trim().toLowerCase() ?? '';
  const dataUriMatch = /^data:([^;,]+)/i.exec(photoUri);
  const detectedMime =
    normalizedMime || (dataUriMatch?.[1]?.toLowerCase() ?? '');

  if (detectedMime) {
    if (detectedMime === 'image/jpeg' || detectedMime === 'image/jpg') {
      return { contentType: 'image/jpeg', extension: 'jpg' };
    }
    if (detectedMime === 'image/png') {
      return { contentType: 'image/png', extension: 'png' };
    }
    if (detectedMime === 'image/webp') {
      return { contentType: 'image/webp', extension: 'webp' };
    }
    if (detectedMime.startsWith('image/')) {
      throw new Error(
        'Format foto tidak didukung. Gunakan foto berformat JPG, PNG, atau WEBP.'
      );
    }
  }

  const pathOnly = photoUri.split(/[?#]/)[0]?.toLowerCase() ?? '';
  if (pathOnly.endsWith('.png')) {
    return { contentType: 'image/png', extension: 'png' };
  }
  if (pathOnly.endsWith('.webp')) {
    return { contentType: 'image/webp', extension: 'webp' };
  }
  if (/\.(heic|heif|gif|bmp|tiff?)$/.test(pathOnly)) {
    throw new Error(
      'Format foto tidak didukung. Gunakan foto berformat JPG, PNG, atau WEBP.'
    );
  }

  // Foto kamera umumnya tersimpan sebagai .jpg
  return { contentType: 'image/jpeg', extension: 'jpg' };
}

// Baca signature (magic bytes) agar tipe foto tetap akurat walau URI content:// tidak punya ekstensi/mime
function detectImageTypeFromBytes(bytes: Uint8Array): ImageTypeInfo | null {
  if (
    bytes.byteLength >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return { contentType: 'image/jpeg', extension: 'jpg' };
  }

  if (
    bytes.byteLength >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { contentType: 'image/png', extension: 'png' };
  }

  if (
    bytes.byteLength >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { contentType: 'image/webp', extension: 'webp' };
  }

  return null;
}

// Tolak format yang tidak didukung bucket berdasarkan signature file (mis. GIF/HEIC dari galeri)
function assertSupportedSignature(bytes: Uint8Array): void {
  if (
    bytes.byteLength >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    throw new Error(
      'Format foto tidak didukung. Gunakan foto berformat JPG, PNG, atau WEBP.'
    );
  }

  if (bytes.byteLength >= 12) {
    const ftyp = String.fromCharCode(
      bytes[4],
      bytes[5],
      bytes[6],
      bytes[7]
    ).toLowerCase();
    if (ftyp === 'ftyp') {
      const brand = String.fromCharCode(
        bytes[8],
        bytes[9],
        bytes[10],
        bytes[11]
      ).toLowerCase();
      if (
        ['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1', 'avif'].includes(
          brand
        )
      ) {
        throw new Error(
          'Format foto tidak didukung. Gunakan foto berformat JPG, PNG, atau WEBP.'
        );
      }
    }
  }
}

// Tabel karakter base64 standar untuk konversi data URI/base64 menjadi Uint8Array secara murni di JavaScript
const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const BASE64_LOOKUP = (() => {
  const table = new Int16Array(256).fill(-1);
  for (let index = 0; index < BASE64_CHARS.length; index += 1) {
    table[BASE64_CHARS.charCodeAt(index)] = index;
  }
  return table;
})();

// Mengubah string base64 murni menjadi Uint8Array agar siap diunggah ke Supabase Storage
function decodeBase64ToUint8Array(base64Input: string): Uint8Array {
  const sanitized = base64Input.replace(/[^A-Za-z0-9+/=]/g, '');
  const paddingLength = sanitized.endsWith('==')
    ? 2
    : sanitized.endsWith('=')
      ? 1
      : 0;
  const outputLength = Math.floor((sanitized.length * 3) / 4) - paddingLength;
  const bytes = new Uint8Array(Math.max(0, outputLength));

  let byteIndex = 0;
  for (let i = 0; i < sanitized.length; i += 4) {
    const enc1 = BASE64_LOOKUP[sanitized.charCodeAt(i)];
    const enc2 = BASE64_LOOKUP[sanitized.charCodeAt(i + 1)];
    const enc3 =
      sanitized[i + 2] === '=' ? 0 : BASE64_LOOKUP[sanitized.charCodeAt(i + 2)];
    const enc4 =
      sanitized[i + 3] === '=' ? 0 : BASE64_LOOKUP[sanitized.charCodeAt(i + 3)];

    if (enc1 < 0 || enc2 < 0 || enc3 < 0 || enc4 < 0) {
      break;
    }

    const combined = (enc1 << 18) | (enc2 << 12) | (enc3 << 6) | enc4;

    if (byteIndex < outputLength) {
      bytes[byteIndex++] = (combined >> 16) & 255;
    }
    if (byteIndex < outputLength) {
      bytes[byteIndex++] = (combined >> 8) & 255;
    }
    if (byteIndex < outputLength) {
      bytes[byteIndex++] = combined & 255;
    }
  }

  return byteIndex === outputLength ? bytes : bytes.slice(0, byteIndex);
}

// Membaca Blob menjadi data URL base64 menggunakan FileReader
function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('FileReader tidak tersedia di perangkat ini.'));
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca berkas foto menjadi data gambar.'));
      }
    };
    reader.onerror = () => {
      reject(new Error('Gagal membaca berkas foto dari perangkat.'));
    };
    reader.readAsDataURL(blob);
  });
}

// Salin Uint8Array menjadi ArrayBuffer murni sesuai rekomendasi Supabase Storage di React Native
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
}

// Baca byte dari URI lokal via fetch sebagai jalur cadangan terakhir
async function readUriWithFetch(photoUri: string): Promise<ArrayBuffer> {
  const response = await fetch(photoUri);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} saat membaca file foto.`);
  }

  if (typeof response.arrayBuffer === 'function') {
    try {
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength > 0) {
        return buffer;
      }
      throw new Error('response.arrayBuffer mengembalikan data kosong.');
    } catch (error) {
      console.warn(
        '[storage] Gagal membaca foto via response.arrayBuffer, mencoba blob:',
        error
      );
    }
  }

  const blob = await response.blob();
  if (!blob || blob.size === 0) {
    throw new Error('response.blob mengembalikan data kosong.');
  }
  const dataUrl = await readBlobAsDataUrl(blob);
  const commaIndex = dataUrl.indexOf(',');
  if (commaIndex === -1) {
    throw new Error('Data foto tidak dapat diproses untuk diunggah.');
  }
  const bytes = decodeBase64ToUint8Array(dataUrl.slice(commaIndex + 1));
  if (bytes.byteLength === 0) {
    throw new Error('Hasil pembacaan blob foto kosong.');
  }
  return toArrayBuffer(bytes);
}

// Mengubah URI lokal (atau base64 langsung dari picker) menjadi ArrayBuffer siap upload.
async function readImageAsArrayBuffer(
  photoUri: string,
  base64?: string | null
): Promise<ArrayBuffer> {
  // 1. Prioritas utama: pakai base64 dari picker/kamera jika tersedia (aman dari hapus cache Expo Go)
  const trimmedBase64 = base64?.trim() ?? '';
  if (trimmedBase64) {
    const rawBase64 = trimmedBase64.startsWith('data:')
      ? trimmedBase64.slice(trimmedBase64.indexOf(',') + 1)
      : trimmedBase64;
    const bytes = decodeBase64ToUint8Array(rawBase64);
    if (bytes.byteLength > 0) {
      return toArrayBuffer(bytes);
    }
  }

  const trimmedUri = photoUri.trim();
  if (!trimmedUri) {
    throw new Error(
      'Data foto sudah tidak tersedia. Silakan ambil ulang foto barang.'
    );
  }

  // 2. Data URI base64
  if (trimmedUri.startsWith('data:')) {
    const commaIndex = trimmedUri.indexOf(',');
    if (commaIndex === -1) {
      throw new Error('Format data foto tidak valid.');
    }
    const bytes = decodeBase64ToUint8Array(trimmedUri.slice(commaIndex + 1));
    if (bytes.byteLength === 0) {
      throw new Error('Data foto kosong. Silakan ambil ulang foto barang.');
    }
    return toArrayBuffer(bytes);
  }

  const nativeErrors: string[] = [];

  if (Platform.OS !== 'web') {
    // 3. Jalur native: File API
    try {
      const localFile = new File(trimmedUri);
      if (!localFile.exists) {
        throw new Error('file tidak ditemukan atau tidak dapat diakses.');
      }
      const bytes = await localFile.bytes();
      if (bytes.byteLength === 0) {
        throw new Error('File.bytes() mengembalikan 0 byte.');
      }
      return toArrayBuffer(bytes);
    } catch (error) {
      nativeErrors.push(`File.bytes(): ${getErrorMessage(error)}`);
    }

    // 4. Cadangan native: expo-file-system/legacy
    try {
      const base64Data = await FileSystemLegacy.readAsStringAsync(trimmedUri, {
        encoding: FileSystemLegacy.EncodingType.Base64,
      });
      if (!base64Data) {
        throw new Error('readAsStringAsync mengembalikan data kosong.');
      }
      const bytes = decodeBase64ToUint8Array(base64Data);
      if (bytes.byteLength === 0) {
        throw new Error('hasil decode base64 kosong.');
      }
      return toArrayBuffer(bytes);
    } catch (error) {
      nativeErrors.push(
        `readAsStringAsync(base64): ${getErrorMessage(error)}`
      );
    }
  }

  // 5. Cadangan terakhir: fetch
  try {
    return await readUriWithFetch(trimmedUri);
  } catch (error) {
    nativeErrors.push(`fetch: ${getErrorMessage(error)}`);
  }

  const combined = nativeErrors.join(' | ');
  if (/ENOENT|FileNotFoundException|tidak ditemukan/i.test(combined)) {
    throw new Error(
      'File foto sementara di perangkat sudah terhapus oleh Expo Go. Silakan ambil ulang foto lalu simpan langsung.'
    );
  }

  throw new Error(`Gagal membaca file foto dari perangkat. ${combined}`);
}

export interface UploadedImageResult {
  publicUrl: string;
  storagePath: string;
}

/**
 * Mengunggah foto hasil jepretan kamera/galeri ke Supabase Storage bucket "product-images".
 * Format path mengikuti policy RLS schema.sql: "<userId>/<timestamp>-<acak>.<ext>"
 */
export async function uploadProductImage(
  userId: string,
  photoUri: string,
  mimeType?: string | null,
  base64?: string | null
): Promise<UploadedImageResult> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Konfigurasi Supabase belum aktif. Periksa file .env terlebih dahulu.'
    );
  }

  if (!userId) {
    throw new Error('Sesi penjual tidak ditemukan. Silakan masuk kembali.');
  }

  const imageBuffer = await readImageAsArrayBuffer(photoUri, base64);

  if (imageBuffer.byteLength === 0) {
    throw new Error('Berkas foto kosong. Silakan ulangi pemotretan.');
  }

  if (imageBuffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error(
      'Ukuran foto melebihi batas 5 MB. Silakan potret ulang barang.'
    );
  }

  const imageBytes = new Uint8Array(imageBuffer);
  assertSupportedSignature(imageBytes);
  const imageType =
    detectImageTypeFromBytes(imageBytes) ??
    resolveImageType(photoUri, mimeType);

  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();
  if (sessionError) {
    throw createErrorWithCause(
      `Gagal membaca sesi login: ${describeSupabaseError(
        sessionError,
        'Sesi tidak tersedia.'
      )}`,
      sessionError
    );
  }
  if (!sessionData.session?.user?.id) {
    throw new Error(
      'Sesi login sudah berakhir. Silakan masuk kembali lalu coba simpan.'
    );
  }
  if (sessionData.session.user.id !== userId) {
    throw new Error(
      'Sesi login tidak sesuai dengan akun penjual. Silakan masuk kembali.'
    );
  }

  const storagePath = `${userId}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${imageType.extension}`;

  const { data: uploadData, error: uploadError } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(storagePath, imageBuffer, {
      contentType: imageType.contentType,
      upsert: false,
    });

  if (uploadError) {
    throw createErrorWithCause(
      describeSupabaseError(
        uploadError,
        'Gagal mengunggah foto ke penyimpanan.'
      ),
      uploadError
    );
  }

  if (!uploadData?.path) {
    throw new Error(
      'Upload foto tidak mengembalikan path penyimpanan dari Supabase Storage. Coba lagi.'
    );
  }

  const { data: publicUrlData } = supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(storagePath);

  if (!publicUrlData?.publicUrl) {
    throw new Error(
      'Foto berhasil diunggah, tetapi URL publik tidak ditemukan.'
    );
  }

  return {
    publicUrl: publicUrlData.publicUrl,
    storagePath,
  };
}

/**
 * Menghapus file foto lama di bucket "product-images" secara best-effort
 * (misalnya setelah produk dihapus atau fotonya diganti saat edit).
 */
export async function removeProductImage(
  storagePath?: string | null
): Promise<void> {
  if (!storagePath || !isSupabaseConfigured) {
    return;
  }

  try {
    await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove([storagePath]);
  } catch (error) {
    console.warn('[storage] Gagal menghapus foto lama:', error);
  }
}