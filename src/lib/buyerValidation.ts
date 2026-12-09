// Helper validasi input sisi Pembeli untuk Filter Rentang Harga (B02/B02b) dan Checkout (B08).
// Memastikan input harga selalu angka bulat positif, min <= max, dan alamat pengiriman wajib terisi.

import type { DeliveryMethod, PaymentMethod } from '@/types/seller';

// Hasil validasi form filter rentang harga di bottom sheet B02
export interface PriceFilterValidationResult {
  valid: boolean;
  minPrice: number | null;
  maxPrice: number | null;
  minError?: string;
  maxError?: string;
  rangeError?: string;
}

// Nilai input form checkout sebelum dikirim ke fungsi RPC checkout_cart
export interface CheckoutFormValues {
  metodePengiriman: DeliveryMethod;
  alamat: string;
  catatan: string;
  metodePembayaran: PaymentMethod;
}

// Pesan error per kolom pada form checkout
export interface CheckoutFormErrors {
  alamat?: string;
}

// Hasil validasi form checkout beserta alamat final yang siap disimpan
export interface CheckoutValidationResult {
  valid: boolean;
  errors: CheckoutFormErrors;
  finalAlamat: string;
}

// Ubah teks angka (boleh mengandung titik pemisah ribuan atau spasi) menjadi bilangan bulat
function parseStrictInteger(raw: string): number | null {
  const cleaned = raw.trim().replace(/[.\s]/g, '');
  if (!cleaned) {
    return null;
  }
  if (!/^-?\d+$/.test(cleaned)) {
    return null;
  }
  const value = Number.parseInt(cleaned, 10);
  if (!Number.isSafeInteger(value)) {
    return null;
  }
  return value;
}

// Validasi rentang harga minimum dan maksimum sesuai aturan B02b_Filter_Error_State di DESIGN.md
export function validatePriceRangeFilter(
  minRaw: string,
  maxRaw: string
): PriceFilterValidationResult {
  const trimmedMin = minRaw.trim();
  const trimmedMax = maxRaw.trim();

  let minPrice: number | null = null;
  let maxPrice: number | null = null;
  let minError: string | undefined;
  let maxError: string | undefined;
  let rangeError: string | undefined;

  // Periksa input harga minimum jika diisi
  if (trimmedMin.length > 0) {
    const parsedMin = parseStrictInteger(trimmedMin);
    if (parsedMin === null) {
      minError = 'Harga minimum harus berupa angka bulat.';
    } else if (parsedMin <= 0) {
      minError = 'Harga minimum harus lebih dari Rp 0.';
    } else {
      minPrice = parsedMin;
    }
  }

  // Periksa input harga maksimum jika diisi
  if (trimmedMax.length > 0) {
    const parsedMax = parseStrictInteger(trimmedMax);
    if (parsedMax === null) {
      maxError = 'Harga maksimum harus berupa angka bulat.';
    } else if (parsedMax <= 0) {
      maxError = 'Harga maksimum harus lebih dari Rp 0.';
    } else {
      maxPrice = parsedMax;
    }
  }

  // Periksa agar harga minimum tidak lebih besar daripada harga maksimum
  if (
    !minError &&
    !maxError &&
    minPrice !== null &&
    maxPrice !== null &&
    minPrice > maxPrice
  ) {
    rangeError = 'Harga minimum tidak boleh lebih besar dari harga maksimum.';
  }

  const valid = !minError && !maxError && !rangeError;
  return {
    valid,
    minPrice: valid ? minPrice : null,
    maxPrice: valid ? maxPrice : null,
    minError,
    maxError,
    rangeError,
  };
}

// Validasi alamat/lokasi COD sebelum memanggil fungsi RPC checkout_cart di Supabase
export function validateCheckoutForm(
  values: CheckoutFormValues
): CheckoutValidationResult {
  const errors: CheckoutFormErrors = {};
  const trimmedAlamat = values.alamat.trim();
  const trimmedCatatan = values.catatan.trim();

  if (!trimmedAlamat) {
    errors.alamat =
      values.metodePengiriman === 'COD Ketemuan'
        ? 'Lokasi ketemuan COD wajib diisi.'
        : 'Alamat pengiriman lengkap wajib diisi.';
  } else if (trimmedAlamat.length < 6) {
    errors.alamat =
      values.metodePengiriman === 'COD Ketemuan'
        ? 'Tuliskan patokan lokasi COD yang lebih jelas.'
        : 'Tuliskan alamat pengiriman yang lebih lengkap.';
  }

  if (Object.keys(errors).length > 0) {
    return {
      valid: false,
      errors,
      finalAlamat: '',
    };
  }

  // Gabungkan catatan opsional ke kolom alamat agar tetap tersimpan rapi sesuai skema public.orders
  const finalAlamat = trimmedCatatan
    ? `${trimmedAlamat} (Catatan: ${trimmedCatatan})`
    : trimmedAlamat;

  return {
    valid: true,
    errors: {},
    finalAlamat,
  };
}
