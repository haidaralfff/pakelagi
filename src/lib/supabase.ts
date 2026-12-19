// Konfigurasi klien Supabase untuk aplikasi mobile PakeLagi (Auth, Database, dan Storage).
// Sesi login disimpan di AsyncStorage agar pengguna tetap masuk saat aplikasi dibuka kembali.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

// Baca kredensial proyek Supabase dari variabel lingkungan Expo (.env)
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

// Penanda apakah konfigurasi .env sudah diisi dengan nilai asli (bukan kosong/placeholder)
export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('your-project-ref');

// Nilai cadangan aman agar klien tidak langsung crash saat file .env belum disiapkan
const safeSupabaseUrl = supabaseUrl || 'https://placeholder.supabase.co';
const safeSupabaseAnonKey = supabaseAnonKey || 'placeholder-anon-key';

// Bentuk error dari Supabase (PostgREST maupun Storage) yang membawa kode & detail tambahan
interface SupabaseErrorLike {
  message?: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
  error?: string;
  statusCode?: string | number;
}

// Terjemahkan kode/pesan error Supabase menjadi pesan Indonesia yang actionable
// sekaligus sertakan kode & detail aslinya untuk diagnosis.
export function describeSupabaseError(
  error: unknown,
  fallback: string
): string {
  if (!error) {
    return fallback;
  }

  const raw: SupabaseErrorLike =
    typeof error === 'string'
      ? { message: error }
      : (error as SupabaseErrorLike);

  const rawMessage =
    (typeof raw?.message === 'string' && raw.message.trim()) ||
    (typeof raw?.error === 'string' && raw.error.trim()) ||
    (error instanceof Error && error.message.trim()) ||
    '';

  const message = rawMessage || fallback;
  const lower = message.toLowerCase();
  const code = raw?.code ? String(raw.code) : '';

  let friendly = message;

  if (
    code === '42501' ||
    lower.includes('row-level security') ||
    lower.includes('permission denied') ||
    lower.includes('unauthorized') ||
    lower.includes('new row violates')
  ) {
    friendly = `${message} — akses database/storage ditolak. Pastikan akun ber-role penjual (baris profiles.role = 'penjual') dan policy/GRANT dari supabase/schema.sql sudah diterapkan.`;
  } else if (code === '23503' || lower.includes('violates foreign key')) {
    friendly = `${message} — profil penjual belum tersimpan di tabel public.profiles. Keluar lalu masuk kembali, atau jalankan sinkronisasi profil di SQL Editor.`;
  } else if (code === '23514' || lower.includes('violates check constraint')) {
    friendly = `${message} — data barang melanggar aturan validasi database (mis. harga > 0, stok >= 0, kategori/kondisi harus sesuai pilihan).`;
  } else if (
    code === 'PGRST204' ||
    code === '42703' ||
    lower.includes('schema cache') ||
    lower.includes('could not find the') ||
    lower.includes('does not exist')
  ) {
    friendly = `${message} — struktur tabel database belum sesuai schema.sql. Jalankan ulang supabase/schema.sql di SQL Editor Supabase lalu muat ulang aplikasi.`;
  } else if (lower.includes('bucket not found')) {
    friendly = `${message} — bucket product-images belum dibuat di Supabase Storage. Jalankan supabase/schema.sql.`;
  } else if (
    lower.includes('maximum allowed size') ||
    lower.includes('payload too large') ||
    lower.includes('file size')
  ) {
    friendly = `${message} — ukuran foto melebihi batas bucket 5 MB. Gunakan foto yang lebih kecil.`;
  } else if (
    lower.includes('mime type') ||
    lower.includes('invalid_mime_type')
  ) {
    friendly = `${message} — format foto ditolak bucket. Gunakan JPG, PNG, atau WEBP.`;
  } else if (
    lower.includes('failed to fetch') ||
    lower.includes('network request failed')
  ) {
    friendly = 'Koneksi internet bermasalah saat menghubungi Supabase. Periksa jaringan lalu coba lagi.';
  }

  const metaParts: string[] = [];
  if (code) metaParts.push(`kode ${code}`);
  if (raw?.statusCode !== undefined && raw.statusCode !== null) {
    metaParts.push(`status ${raw.statusCode}`);
  }
  if (raw?.details) metaParts.push(`detail ${raw.details}`);
  if (raw?.hint) metaParts.push(`saran ${raw.hint}`);

  return metaParts.length > 0
    ? `${friendly} [${metaParts.join('; ')}]`
    : friendly;
}

// Nama bucket Supabase Storage tempat foto barang hasil kamera disimpan
export const PRODUCT_IMAGES_BUCKET = 'product-images';

// Adaptor penyimpanan sesi: hindari pemanggilan AsyncStorage saat render server (SSR Web)
const authStorage =
  Platform.OS === 'web' && typeof window === 'undefined'
    ? undefined
    : AsyncStorage;

// Inisialisasi instance tunggal Supabase untuk dipakai di seluruh halaman aplikasi
export const supabase = createClient(safeSupabaseUrl, safeSupabaseAnonKey, {
  auth: {
    storage: authStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Sinkronkan pembaruan token otomatis hanya saat aplikasi sedang aktif di layar
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
