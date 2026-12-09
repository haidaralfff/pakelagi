// Helper pemformatan angka, mata uang, tanggal, dan kode pesanan sesuai standar copywriting PakeLagi.
// Standar Rupiah: selalu gunakan spasi setelah "Rp" dan titik pemisah ribuan (contoh: Rp 50.000).

// Daftar singkatan nama bulan dalam Bahasa Indonesia
const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

/**
 * Mengubah angka harga menjadi format Rupiah Indonesia.
 * Contoh: 145000 -> "Rp 145.000"
 */
export function formatRupiah(nominal: number): string {
  // Pastikan angka dibulatkan agar tidak muncul desimal yang membingungkan pembeli
  const nilaiBulat = Math.max(0, Math.round(nominal));
  // Sisipkan titik setiap 3 digit dari belakang secara konsisten di Android, iOS, dan Web
  const angkaTerformat = nilaiBulat
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${angkaTerformat}`;
}

/**
 * Memformat string tanggal ISO dari Supabase menjadi tampilan lokal ringkas.
 * Contoh: "2026-12-10T07:30:00Z" -> "10 Des 2026, 14:30"
 */
export function formatTanggalWaktu(isoString?: string | null): string {
  if (!isoString) {
    return '-';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }

  const day = date.getDate();
  const month = SHORT_MONTHS_ID[date.getMonth()] ?? '';
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${day} ${month} ${year}, ${hours}:${minutes}`;
}

/**
 * Mengubah UUID pesanan menjadi kode pesanan pendek yang mudah dibaca penjual dan pembeli.
 * Contoh: "a1b2c3d4-..." -> "#PKL-A1B2C3"
 */
export function formatOrderCode(orderId: string): string {
  const shortHex = orderId.replace(/-/g, '').slice(0, 6).toUpperCase();
  return `#PKL-${shortHex || '000000'}`;
}
