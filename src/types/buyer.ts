// Definisi tipe data domain sisi Pembeli yang selaras dengan skema Supabase (supabase/schema.sql).
// Dipakai bersama oleh CartContext, Katalog Pembeli, Filter Harga, Detail Barang, Keranjang, Checkout, dan Pesanan Saya.

import type {
  DeliveryMethod,
  OrderItemRecord,
  OrderStatus,
  PaymentMethod,
  ProductRecord,
  SellerProductCondition,
} from './seller';

// Daftar pilihan filter kondisi barang untuk pembeli (termasuk opsi Semua)
export const CONDITION_FILTERS = [
  'Semua',
  'Seperti Baru',
  'Baik',
  'Layak Pakai',
] as const;
export type ProductConditionFilter = (typeof CONDITION_FILTERS)[number];

// Daftar resmi metode pengiriman sesuai constraint tabel public.orders
export const DELIVERY_METHODS: readonly DeliveryMethod[] = [
  'Antar Alamat',
  'COD Ketemuan',
] as const;

// Daftar resmi metode pembayaran sesuai constraint tabel public.orders
export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'QRIS',
  'Transfer Bank',
  'COD',
] as const;

// Ringkasan profil penjual/toko yang berelasi dengan produk atau pesanan
export interface SellerSummary {
  id: string;
  nama: string;
  no_hp: string | null;
  alamat_toko: string | null;
}

// Struktur produk untuk katalog dan detail pembeli (dilengkapi info profil penjual)
export interface BuyerProductRecord extends ProductRecord {
  seller: SellerSummary | null;
}

// Struktur satu item di tabel public.cart_items beserta data produk terbarunya
export interface CartItemRecord {
  id: string;
  buyer_id: string;
  product_id: string;
  qty: number;
  created_at: string;
  product: BuyerProductRecord | null;
}

// Struktur filter aktif pada katalog pembeli (rentang harga dan kondisi barang)
export interface BuyerCatalogFilter {
  minPrice: number | null;
  maxPrice: number | null;
  kondisi: SellerProductCondition | 'Semua';
}

// Struktur baris pesanan yang dikembalikan oleh fungsi RPC public.checkout_cart
export interface CreatedOrderRecord {
  id: string;
  buyer_id: string;
  seller_id: string;
  total_harga: number;
  metode_pengiriman: DeliveryMethod;
  alamat: string;
  metode_pembayaran: PaymentMethod;
  status: OrderStatus;
  created_at: string;
}

// Struktur lengkap satu pesanan milik pembeli dari tabel public.orders beserta toko penjual & rincian item
export interface BuyerOrderRecord {
  id: string;
  buyer_id: string;
  seller_id: string;
  total_harga: number;
  metode_pengiriman: DeliveryMethod;
  alamat: string;
  metode_pembayaran: PaymentMethod;
  status: OrderStatus;
  created_at: string;
  seller: SellerSummary | null;
  order_items: OrderItemRecord[];
}
