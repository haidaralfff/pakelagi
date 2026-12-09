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
