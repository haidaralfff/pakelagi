// Penyimpanan memori sementara untuk URI foto hasil kamera (P02/P03 -> P04a).
// Mencegah path file lokal iOS/Expo Go yang mengandung karakter URL-encoded
// (seperti %2540 / %252F) rusak saat dikirim melalui parameter query Expo Router.

const capturedPhotoMap = new Map<string, string>();
let lastCaptureId = '';

// Simpan URI foto asli hasil expo-camera dan kembalikan ID singkat untuk dikirim lewat parameter rute
// URI disimpan dalam format yang tidak ter-encode untuk mencegah rusaknya path file di Expo Go
export function saveCapturedPhotoUri(uri: string): string {
  // Bersihkan URI dari karakter encoding yang sudah ada jika ada
  const cleanUri = uri.replace(/^data:/, '').replace(/^file:/, '').replace(/^content:/, '');

  const captureId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  // Jaga agar peta memori tetap ringkas (simpan maksimal 5 jepretan terakhir)
  if (capturedPhotoMap.size >= 5) {
    const oldestKey = capturedPhotoMap.keys().next().value;
    if (oldestKey) {
      capturedPhotoMap.delete(oldestKey);
    }
  }

  capturedPhotoMap.set(captureId, cleanUri);
  lastCaptureId = captureId;
  return captureId;
}

// Ambil URI foto asli berdasarkan captureId tanpa perubahan encoding URL
export function getCapturedPhotoUri(captureId: string): string {
  if (!captureId) {
    return '';
  }
  return capturedPhotoMap.get(captureId) ?? '';
}

// Ambil URI foto terakhir apabila diperlukan sebagai cadangan
export function getLatestCapturedPhotoUri(): string {
  if (!lastCaptureId) {
    return '';
  }
  return capturedPhotoMap.get(lastCaptureId) ?? '';
}

// Bersihkan URI foto dari memori setelah berhasil diunggah ke Supabase Storage
export function clearCapturedPhotoUri(captureId?: string): void {
  if (captureId) {
    capturedPhotoMap.delete(captureId);
    if (lastCaptureId === captureId) {
      lastCaptureId = '';
    }
    return;
  }
  capturedPhotoMap.clear();
  lastCaptureId = '';
}
