// Helper validasi formulir tambah dan edit barang preloved untuk sisi Penjual.
// Menjaga agar data yang dikirim ke Supabase selalu memenuhi constraint harga > 0 dan stok >= 0.

import {
  PRODUCT_CATEGORIES,
  PRODUCT_CONDITIONS,
  type SellerProductCategory,
  type SellerProductCondition,
} from '@/types/seller';

// Nilai mentah input formulir barang (berupa string dari TextInput dan pilihan chip)
export interface ProductFormValues {
  fotoUri: string;
  namaBarang: string;
  kategori: SellerProductCategory | '';
  kondisi: SellerProductCondition | '';
  ukuran: string;
  harga: string;
  stok: string;
  deskripsi: string;
}

// Daftar pesan error per field untuk ditampilkan tepat di bawah masing-masing input (P04b)
export interface ProductFormErrors {
  fotoUri?: string;
  namaBarang?: string;
  kategori?: string;
  kondisi?: string;
  ukuran?: string;
  harga?: string;
  stok?: string;
}

// Nilai bersih siap simpan ke tabel public.products setelah validasi lulus
export interface ValidatedProductPayload {
  fotoUri: string;
  nama_barang: string;
  kategori: SellerProductCategory;
  kondisi: SellerProductCondition;
  ukuran: string;
  harga: number;
  stok: number;
  deskripsi: string | null;
}

export interface ProductValidationResult {
  valid: boolean;
  errors: ProductFormErrors;
  parsed: ValidatedProductPayload | null;
}

// Hapus pemisah ribuan seperti titik atau spasi lalu pastikan isi hanya bilangan bulat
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

// Memvalidasi seluruh field formulir barang sebelum proses unggah foto dan simpan database
export function validateProductForm(
  values: ProductFormValues
): ProductValidationResult {
  const errors: ProductFormErrors = {};

  // Validasi foto barang wajib tersedia (baik hasil kamera baru maupun foto lama saat edit)
  const trimmedFoto = values.fotoUri.trim();
  if (!trimmedFoto) {
    errors.fotoUri = 'Foto barang wajib diambil dari kamera.';
  }

  // Validasi nama barang wajib diisi
  const trimmedNama = values.namaBarang.trim();
  if (!trimmedNama) {
    errors.namaBarang = 'Nama barang wajib diisi.';
  }

  // Validasi kategori sesuai pilihan resmi database
  const isCategoryValid = (PRODUCT_CATEGORIES as readonly string[]).includes(
    values.kategori
  );
  if (!isCategoryValid) {
    errors.kategori = 'Pilih kategori barang terlebih dahulu.';
  }

  // Validasi kondisi fisik barang sesuai pilihan resmi database
  const isConditionValid = (PRODUCT_CONDITIONS as readonly string[]).includes(
    values.kondisi
  );
  if (!isConditionValid) {
    errors.kondisi = 'Pilih kondisi fisik barang terlebih dahulu.';
  }

  // Validasi ukuran barang wajib diisi
  const trimmedUkuran = values.ukuran.trim();
  if (!trimmedUkuran) {
    errors.ukuran = 'Ukuran barang wajib diisi.';
  }

  // Validasi harga wajib bilangan bulat positif lebih dari Rp 0
  const parsedHarga = parseStrictInteger(values.harga);
  if (!values.harga.trim()) {
    errors.harga = 'Harga barang wajib diisi.';
  } else if (parsedHarga === null) {
    errors.harga = 'Harga harus berupa angka bulat tanpa huruf.';
  } else if (parsedHarga <= 0) {
    errors.harga = 'Harga harus lebih dari Rp 0.';
  }

  // Validasi stok wajib bilangan bulat 0 atau lebih (>= 0 sesuai constraint schema.sql)
  const parsedStok = parseStrictInteger(values.stok);
  if (!values.stok.trim()) {
    errors.stok = 'Jumlah stok wajib diisi.';
  } else if (parsedStok === null) {
    errors.stok = 'Stok harus berupa angka bulat.';
  } else if (parsedStok < 0) {
    errors.stok = 'Stok tidak boleh kurang dari 0.';
  }

  const hasError = Object.keys(errors).length > 0;
  if (
    hasError ||
    parsedHarga === null ||
    parsedStok === null ||
    !isCategoryValid ||
    !isConditionValid
  ) {
    return {
      valid: false,
      errors,
      parsed: null,
    };
  }

  const trimmedDeskripsi = values.deskripsi.trim();

  return {
    valid: true,
    errors: {},
    parsed: {
      fotoUri: trimmedFoto,
      nama_barang: trimmedNama,
      kategori: values.kategori as SellerProductCategory,
      kondisi: values.kondisi as SellerProductCondition,
      ukuran: trimmedUkuran,
      harga: parsedHarga,
      stok: parsedStok,
      deskripsi: trimmedDeskripsi.length > 0 ? trimmedDeskripsi : null,
    },
  };
}
