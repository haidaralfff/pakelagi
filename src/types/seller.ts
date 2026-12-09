// Definisi tipe data domain sisi Penjual yang selaras dengan skema tabel Supabase (supabase/schema.sql).
// Dipakai bersama oleh layar Katalog, Form Barang, Detail Barang, dan Pesanan Masuk.

// Daftar resmi kategori barang preloved sesuai constraint public.products.kategori
export const PRODUCT_CATEGORIES = ['Pakaian', 'Sepatu', 'Aksesoris'] as const;
export type SellerProductCategory = (typeof PRODUCT_CATEGORIES)[number];

// Daftar resmi kondisi fisik barang sesuai constraint public.products.kondisi
export const PRODUCT_CONDITIONS = [
  'Seperti Baru',
  'Baik',
  'Layak Pakai',
] as const;
export type SellerProductCondition = (typeof PRODUCT_CONDITIONS)[number];

// Daftar resmi status pesanan sesuai constraint public.orders.status
export const ORDER_STATUSES = [
  'Menunggu Pembayaran',
  'Diproses',
  'Selesai',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

// Filter tab status pesanan (termasuk opsi Semua)
export const ORDER_STATUS_FILTERS = ['Semua', ...ORDER_STATUSES] as const;
export type OrderStatusFilter = (typeof ORDER_STATUS_FILTERS)[number];

// Metode pengiriman dan pembayaran sesuai constraint public.orders
export type DeliveryMethod = 'Antar Alamat' | 'COD Ketemuan';
export type PaymentMethod = 'QRIS' | 'Transfer Bank' | 'COD';

// Struktur baris produk dari tabel public.products
export interface ProductRecord {
  id: string;
  seller_id: string;
  nama_barang: string;
  kategori: SellerProductCategory;
  kondisi: SellerProductCondition;
  ukuran: string;
  harga: number;
  stok: number;
  foto_url: string;
  deskripsi: string | null;
  storage_path: string | null;
  created_at: string;
  updated_at: string;
}

// Ringkasan profil pembeli yang berelasi dengan pesanan
export interface BuyerSummary {
  id: string;
  nama: string;
  no_hp: string | null;
}

// Struktur rincian item pesanan dari tabel public.order_items
export interface OrderItemRecord {
  id: string;
  product_id: string | null;
  nama_barang: string;
  harga: number;
  qty: number;
  subtotal: number;
}

// Struktur lengkap satu pesanan masuk milik penjual dari public.orders + relasi
export interface SellerOrderRecord {
  id: string;
  buyer_id: string;
  seller_id: string;
  total_harga: number;
  metode_pengiriman: DeliveryMethod;
  alamat: string;
  metode_pembayaran: PaymentMethod;
  status: OrderStatus;
  created_at: string;
  buyer: BuyerSummary | null;
  order_items: OrderItemRecord[];
}
