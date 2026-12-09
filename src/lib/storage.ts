// Helper unggah dan hapus foto barang ke Supabase Storage bucket "product-images".
// Menggunakan konversi biner kompatibel Android, iOS, dan Web tanpa dependensi tambahan.

import {
  isSupabaseConfigured,
  PRODUCT_IMAGES_BUCKET,
  supabase,
} from '@/lib/supabase';

// Batas ukuran file 5 MB sesuai konfigurasi bucket product-images di supabase/schema.sql
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// Tabel karakter base64 standar untuk konversi data URI ke Uint8Array secara murni di JavaScript
const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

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
    const enc1 = BASE64_CHARS.indexOf(sanitized[i]);
    const enc2 = BASE64_CHARS.indexOf(sanitized[i + 1]);
    const enc3 =
      sanitized[i + 2] === '=' ? 0 : BASE64_CHARS.indexOf(sanitized[i + 2]);
    const enc4 =
      sanitized[i + 3] === '=' ? 0 : BASE64_CHARS.indexOf(sanitized[i + 3]);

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

  return bytes;
}

// Membaca Blob menjadi data URL base64 menggunakan FileReader (cadangan bila response.arrayBuffer tidak tersedia)
function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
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

// Mengubah URI lokal hasil kamera (file://, content://, atau data:) menjadi array byte siap upload
async function readImageUriAsBytes(photoUri: string): Promise<Uint8Array> {
  // Kasus Web atau data URI base64 langsung dari expo-camera
  if (photoUri.startsWith('data:')) {
    const commaIndex = photoUri.indexOf(',');
    if (commaIndex === -1) {
      throw new Error('Format data foto tidak valid.');
    }
    const base64Payload = photoUri.slice(commaIndex + 1);
    return decodeBase64ToUint8Array(base64Payload);
  }

  // Ambil berkas gambar dari URI lokal perangkat (Android / iOS) atau blob URL (Web)
  const response = await fetch(photoUri);
  if (!response.ok) {
    throw new Error('Gagal membaca file foto dari perangkat.');
  }

  // Gunakan response.arrayBuffer jika didukung runtime saat ini
  if (typeof response.arrayBuffer === 'function') {
    try {
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength > 0) {
        return new Uint8Array(buffer);
      }
    } catch {
      // Lanjut ke jalur cadangan blob + FileReader di bawah
    }
  }

  // Jalur cadangan aman untuk runtime React Native yang hanya mendukung response.blob()
  const blob = await response.blob();
  const dataUrl = await readBlobAsDataUrl(blob);
  const commaIndex = dataUrl.indexOf(',');
  if (commaIndex === -1) {
    throw new Error('Data foto tidak dapat diproses untuk diunggah.');
  }
  return decodeBase64ToUint8Array(dataUrl.slice(commaIndex + 1));
}

export interface UploadedImageResult {
  publicUrl: string;
  storagePath: string;
}

/**
 * Mengunggah foto hasil jepretan kamera ke Supabase Storage bucket "product-images".
 * Format path mengikuti policy RLS schema.sql: "<userId>/<timestamp>.jpg"
 */
export async function uploadProductImage(
  userId: string,
  photoUri: string
): Promise<UploadedImageResult> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Konfigurasi Supabase belum aktif. Periksa file .env terlebih dahulu.'
    );
  }

  if (!userId) {
    throw new Error('Sesi penjual tidak ditemukan. Silakan masuk kembali.');
  }

  // Konversi foto dari URI kamera menjadi data biner
  const imageBytes = await readImageUriAsBytes(photoUri);

  if (imageBytes.byteLength === 0) {
    throw new Error('Berkas foto kosong. Silakan ulangi pemotretan.');
  }

  if (imageBytes.byteLength > MAX_IMAGE_BYTES) {
    throw new Error(
      'Ukuran foto melebihi batas 5 MB. Silakan potret ulang barang.'
    );
  }

  // Path wajib diawali folder user.id agar lolos RLS policy bucket product-images
  const storagePath = `${userId}/${Date.now()}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(storagePath, imageBytes, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(
      uploadError.message || 'Gagal mengunggah foto ke penyimpanan.'
    );
  }

  // Ambil URL publik agar expo-image bisa langsung menampilkan foto di katalog
  const { data: publicUrlData } = supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(storagePath);

  if (!publicUrlData?.publicUrl) {
    throw new Error('Foto berhasil diunggah, tetapi URL publik tidak ditemukan.');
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
  } catch {
    // Abaikan kegagalan hapus file lama agar tidak mengganggu alur utama penjual
  }
}
