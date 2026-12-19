// Context autentikasi PakeLagi yang terhubung ke Supabase Auth dan tabel public.profiles.
// Mengelola sesi login, profil, kemampuan ganda (penjual & pembeli), mode aktif, serta aksi masuk, daftar, dan keluar.

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, User } from '@supabase/supabase-js';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { isSupabaseConfigured, supabase } from '@/lib/supabase';

// Peran pengguna resmi sesuai constraint tabel public.profiles di supabase/schema.sql
export type UserRole = 'penjual' | 'pembeli';

// Struktur baris profil pengguna pada tabel public.profiles
export interface UserProfile {
  id: string;
  nama: string;
  email: string;
  role: UserRole;
  no_hp: string | null;
  alamat_toko: string | null;
  can_sell: boolean;
  can_buy: boolean;
  created_at?: string;
  updated_at?: string;
}

// Parameter pendaftaran akun baru untuk dikirim ke Supabase Auth
export interface SignUpParams {
  nama: string;
  email: string;
  password: string;
  role: UserRole;
  noHp?: string;
}

// Hasil standar aksi autentikasi agar layar bisa menampilkan pesan yang jelas
export interface AuthActionResult {
  error: string | null;
  needsEmailVerification?: boolean;
}

// Nilai yang tersedia melalui hook useAuth()
export interface AuthContextValue {
  // Sesi Supabase Auth yang sedang aktif (null jika belum masuk)
  session: Session | null;
  // Objek user dari sesi aktif
  user: User | null;
  // Data profil dari tabel public.profiles
  profile: UserProfile | null;
  // Peran efektif yang sedang dibuka (penjual atau pembeli)
  role: UserRole | null;
  // Mode tampilan aktif yang bisa diganti kapan saja oleh pengguna
  activeMode: UserRole | null;
  // Kemampuan akun berdasarkan kolom profiles.can_sell / can_buy
  canSell: boolean;
  canBuy: boolean;
  // True selama sesi awal atau profil pengguna sedang dimuat
  loading: boolean;
  // Penanda singkat apakah pengguna sudah login
  isAuthenticated: boolean;
  // Ganti mode aktif antara penjual dan pembeli
  switchMode: (mode: UserRole) => Promise<void>;
  // Masuk menggunakan email dan kata sandi
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  // Daftar akun baru beserta metadata role ke Supabase Auth
  signUp: (params: SignUpParams) => Promise<AuthActionResult>;
  // Keluar dari sesi akun saat ini
  signOut: () => Promise<AuthActionResult>;
  // Muat ulang data profil dari tabel public.profiles
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// Memastikan nilai role yang dibaca selalu salah satu dari 'penjual' atau 'pembeli'
function normalizeRole(value: unknown): UserRole | null {
  if (value === 'penjual' || value === 'pembeli') {
    return value;
  }
  return null;
}

// Menyusun profil cadangan dari metadata auth.users jika baris public.profiles belum terbaca
function buildFallbackProfile(user: User): UserProfile {
  const metadata = user.user_metadata ?? {};
  const rawNama = typeof metadata.nama === 'string' ? metadata.nama.trim() : '';
  const email = user.email ?? '';
  const fallbackNama = rawNama || (email ? email.split('@')[0] : 'Pengguna');
  const fallbackRole = normalizeRole(metadata.role) ?? 'pembeli';
  const rawNoHp =
    typeof metadata.no_hp === 'string' ? metadata.no_hp.trim() : '';
  const rawAlamatToko =
    typeof metadata.alamat_toko === 'string'
      ? metadata.alamat_toko.trim()
      : '';

  return {
    id: user.id,
    nama: fallbackNama,
    email,
    role: fallbackRole,
    no_hp: rawNoHp || null,
    alamat_toko: rawAlamatToko || null,
    can_sell: true,
    can_buy: true,
  };
}

// Menerjemahkan pesan error umum dari Supabase Auth ke Bahasa Indonesia yang ramah
function mapAuthErrorMessage(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('invalid login credentials') ||
    lower.includes('invalid_credentials')
  ) {
    return 'Email atau kata sandi tidak sesuai. Periksa kembali lalu coba lagi.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email belum diverifikasi. Silakan buka kotak masuk email Anda terlebih dahulu.';
  }
  if (
    lower.includes('user already registered') ||
    lower.includes('already been registered')
  ) {
    return 'Email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.';
  }
  if (lower.includes('password should be at least')) {
    return 'Kata sandi minimal 6 karakter.';
  }
  if (
    lower.includes('invalid email') ||
    lower.includes('unable to validate email')
  ) {
    return 'Format alamat email tidak valid.';
  }
  if (
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('only request this after')
  ) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Tunggu beberapa menit lalu coba lagi.';
  }
  if (lower.includes('database error saving new user')) {
    return 'Gagal menyimpan profil akun di server. Pastikan skema database Supabase sudah dijalankan.';
  }
  if (
    lower.includes('signup is disabled') ||
    lower.includes('signups not allowed')
  ) {
    return 'Pendaftaran akun baru sedang dinonaktifkan pada server.';
  }
  if (
    lower.includes('network') ||
    lower.includes('fetch') ||
    lower.includes('timeout')
  ) {
    return 'Koneksi internet bermasalah. Pastikan jaringan aktif lalu coba lagi.';
  }

  return rawMessage || 'Terjadi kendala saat memproses permintaan akun.';
}

// Membaca profil dari tabel public.profiles, dengan upaya pembuatan cadangan jika trigger belum selesai
async function loadUserProfile(user: User): Promise<UserProfile> {
  if (!isSupabaseConfigured) {
    return buildFallbackProfile(user);
  }

  const PROFILE_COLUMNS =
    'id, nama, email, role, no_hp, alamat_toko, can_sell, can_buy, created_at, updated_at';

  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', user.id)
    .maybeSingle();

  if (!error && data) {
    return {
      id: data.id,
      nama: data.nama,
      email: data.email,
      role: normalizeRole(data.role) ?? 'pembeli',
      no_hp: data.no_hp ?? null,
      alamat_toko: data.alamat_toko ?? null,
      can_sell: data.can_sell !== false,
      can_buy: data.can_buy !== false,
      created_at: data.created_at,
      updated_at: data.updated_at,
    };
  }

  // Jika baris profil belum tersedia sesaat setelah signUp, coba buat baris profil milik sendiri
  // (diizinkan oleh policy RLS "Pengguna hanya dapat membuat profil sendiri" di schema.sql)
  const fallback = buildFallbackProfile(user);
  const { data: inserted, error: insertError } = await supabase
    .from('profiles')
    .upsert(
      {
        id: fallback.id,
        nama: fallback.nama,
        email: fallback.email,
        role: fallback.role,
        no_hp: fallback.no_hp,
        alamat_toko: fallback.alamat_toko,
        can_sell: true,
        can_buy: true,
      },
      { onConflict: 'id' }
    )
    .select(PROFILE_COLUMNS)
    .maybeSingle();

  if (!insertError && inserted) {
    return {
      id: inserted.id,
      nama: inserted.nama,
      email: inserted.email,
      role: normalizeRole(inserted.role) ?? fallback.role,
      no_hp: inserted.no_hp ?? null,
      alamat_toko: inserted.alamat_toko ?? null,
      can_sell: inserted.can_sell !== false,
      can_buy: inserted.can_buy !== false,
      created_at: inserted.created_at,
      updated_at: inserted.updated_at,
    };
  }

  return fallback;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  // Pilihan mode aktif (penjual/pembeli) yang disimpan per pengguna; null = ikuti role awal profil
  const [modeSelection, setModeSelection] = useState<{
    userId: string;
    mode: UserRole;
  } | null>(null);

  // Menyimpan ID permintaan profil terbaru agar respons lama tidak menimpa data terbaru
  const profileRequestIdRef = useRef(0);
  // Simpan referensi user terbaru agar pembaruan token tidak memicu ulang pemuatan profil
  const latestUserRef = useRef<User | null>(null);
  latestUserRef.current = session?.user ?? null;

  // Ambil sesi tersimpan saat aplikasi dibuka lalu dengarkan perubahan status autentikasi
  useEffect(() => {
    let isMounted = true;

    async function bootstrapSession() {
      try {
        if (!isSupabaseConfigured) {
          if (isMounted) {
            setSession(null);
            setProfile(null);
            setSessionReady(true);
          }
          return;
        }

        const { data } = await supabase.auth.getSession();
        if (isMounted) {
          setSession(data.session ?? null);
          setSessionReady(true);
        }
      } catch {
        if (isMounted) {
          setSession(null);
          setProfile(null);
          setSessionReady(true);
        }
      }
    }

    bootstrapSession();

    // Sinkronisasi real-time ketika user login, logout, atau token diperbarui
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) {
        return;
      }
      setSession(nextSession ?? null);
      setSessionReady(true);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Muat profil dari public.profiles setiap kali pengguna yang sedang login berubah
  const activeUserId = session?.user?.id ?? null;

  useEffect(() => {
    if (!sessionReady) {
      return;
    }

    const currentUser = latestUserRef.current;
    if (!activeUserId || !currentUser) {
      profileRequestIdRef.current += 1;
      setProfile(null);
      setProfileLoading(false);
      return;
    }

    const requestId = ++profileRequestIdRef.current;
    setProfileLoading(true);

    loadUserProfile(currentUser)
      .then((loadedProfile) => {
        if (profileRequestIdRef.current === requestId) {
          setProfile(loadedProfile);
        }
      })
      .catch(() => {
        if (profileRequestIdRef.current === requestId) {
          setProfile(buildFallbackProfile(currentUser));
        }
      })
      .finally(() => {
        if (profileRequestIdRef.current === requestId) {
          setProfileLoading(false);
        }
      });
  }, [sessionReady, activeUserId]);

  // Helper untuk menyegarkan profil secara manual (misalnya lewat tarik layar / setelah edit profil)
  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (!session?.user) {
      setProfile(null);
      return null;
    }

    const requestId = ++profileRequestIdRef.current;
    try {
      const freshProfile = await loadUserProfile(session.user);
      if (profileRequestIdRef.current === requestId) {
        setProfile(freshProfile);
      }
      return freshProfile;
    } catch {
      return profile;
    }
  }, [session, profile]);

  // Fungsi login ke Supabase Auth dengan penanganan error jaringan agar tombol tidak macet
  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!isSupabaseConfigured) {
        return {
          error:
            'Konfigurasi Supabase belum terhubung. Lengkapi file .env terlebih dahulu.',
        };
      }

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

        if (error) {
          return { error: mapAuthErrorMessage(error.message) };
        }

        if (data.session?.user) {
          setSession(data.session);
        }

        return { error: null };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Koneksi internet bermasalah.';
        return { error: mapAuthErrorMessage(message) };
      }
    },
    []
  );

  // Fungsi daftar akun baru dengan options.data (nama, role, no_hp) sesuai trigger schema.sql
  const signUp = useCallback(
    async ({
      nama,
      email,
      password,
      role,
      noHp,
    }: SignUpParams): Promise<AuthActionResult> => {
      if (!isSupabaseConfigured) {
        return {
          error:
            'Konfigurasi Supabase belum terhubung. Lengkapi file .env terlebih dahulu.',
        };
      }

      const trimmedNama = nama.trim();
      const trimmedEmail = email.trim().toLowerCase();
      const trimmedNoHp = noHp?.trim() ?? '';

      try {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              nama: trimmedNama,
              role,
              no_hp: trimmedNoHp || null,
            },
          },
        });

        if (error) {
          return { error: mapAuthErrorMessage(error.message) };
        }

        // Deteksi email yang sudah terdaftar saat verifikasi email aktif di Supabase:
        // Supabase mengembalikan user tanpa error namun array identities kosong
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          return {
            error:
              'Email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.',
          };
        }

        // Jika verifikasi email aktif di proyek Supabase, sesi belum langsung dibuat
        if (!data.session) {
          return { error: null, needsEmailVerification: true };
        }

        setSession(data.session);
        return { error: null, needsEmailVerification: false };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Koneksi internet bermasalah.';
        return { error: mapAuthErrorMessage(message) };
      }
    },
    []
  );

  // Fungsi keluar akun yang membersihkan sesi Supabase dan state lokal
  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase.auth.signOut();
        if (error) {
          return { error: mapAuthErrorMessage(error.message) };
        }
      }
      profileRequestIdRef.current += 1;
      setSession(null);
      setProfile(null);
      setModeSelection(null);
      setProfileLoading(false);
      return { error: null };
    } catch {
      return { error: 'Gagal keluar dari akun. Silakan coba lagi.' };
    }
  }, []);

  // Tentukan kemampuan akun (satu akun bisa memiliki can_sell & can_buy sekaligus)
  const user = session?.user ?? null;
  const canSell = profile ? profile.can_sell !== false : true;
  const canBuy = profile ? profile.can_buy !== false : true;

  // Role awal mengikuti profil database (atau metadata sesi jika profil belum termuat)
  const roleFromAccount: UserRole | null = user
    ? profile?.role ?? normalizeRole(user.user_metadata?.role) ?? 'pembeli'
    : null;

  // Mode aktif: pilihan pengguna (jika ada) atau role awal, dengan validasi kemampuan akun
  const preferredMode: UserRole | null =
    user && modeSelection && modeSelection.userId === user.id
      ? modeSelection.mode
      : roleFromAccount;

  let activeMode: UserRole | null = null;
  if (user) {
    if (preferredMode === 'penjual' && canSell) {
      activeMode = 'penjual';
    } else if (preferredMode === 'pembeli' && canBuy) {
      activeMode = 'pembeli';
    } else if (canSell) {
      activeMode = 'penjual';
    } else if (canBuy) {
      activeMode = 'pembeli';
    } else {
      activeMode = preferredMode;
    }
  }
  const effectiveRole = activeMode;

  // Ganti mode tampilan antara penjual dan pembeli tanpa mengubah data role akun
  const switchMode = useCallback(
    async (mode: UserRole): Promise<void> => {
      if (!user) {
        return;
      }
      if (mode === 'penjual' && !canSell) {
        return;
      }
      if (mode === 'pembeli' && !canBuy) {
        return;
      }
      setModeSelection({ userId: user.id, mode });
    },
    [user, canSell, canBuy]
  );

  // Loading bernilai true saat sesi awal belum siap atau profil user yang login sedang dimuat
  const isWaitingForProfile = Boolean(user && (!profile || profile.id !== user.id));
  const loading = !sessionReady || profileLoading || isWaitingForProfile;

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      role: effectiveRole,
      activeMode,
      canSell,
      canBuy,
      loading,
      isAuthenticated: Boolean(user),
      switchMode,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [
      session,
      user,
      profile,
      effectiveRole,
      activeMode,
      canSell,
      canBuy,
      loading,
      switchMode,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Hook praktis untuk mengakses state autentikasi di seluruh layar dan komponen
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return context;
}
