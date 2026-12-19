// Context keranjang belanja PakeLagi yang terhubung langsung ke tabel public.cart_items di Supabase.
// Mengelola daftar item keranjang, pilihan item untuk checkout, validasi batas stok, total harga,
// serta eksekusi checkout atomik lewat fungsi RPC public.checkout_cart.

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

import { useAuth } from '@/context/AuthContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type {
  BuyerProductRecord,
  CartItemRecord,
  CreatedOrderRecord,
  SellerSummary,
} from '@/types/buyer';
import type {
  DeliveryMethod,
  PaymentMethod,
  SellerProductCategory,
  SellerProductCondition,
} from '@/types/seller';

// Struktur mentah baris hasil select cart_items beserta relasi produk & profil penjual
interface RawProductJoin {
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
  seller: SellerSummary | SellerSummary[] | null;
}

interface RawCartItemRow {
  id: string;
  buyer_id: string;
  product_id: string;
  qty: number;
  created_at: string;
  product: RawProductJoin | RawProductJoin[] | null;
}

// Hasil standar aksi perubahan keranjang agar UI mudah menampilkan feedback
export interface CartMutationResult {
  ok: boolean;
  error?: string;
  newQty?: number;
}

// Parameter eksekusi checkout ke fungsi RPC public.checkout_cart
export interface CheckoutParams {
  cartItemIds?: string[];
  metodePengiriman: DeliveryMethod;
  alamat: string;
  metodePembayaran: PaymentMethod;
}

// Hasil proses checkout (bisa menghasilkan >1 pesanan jika item berasal dari beberapa penjual)
export interface CheckoutResult {
  orders: CreatedOrderRecord[];
  error?: string;
}

// Kontrak data dan fungsi yang disediakan hook useCart()
export interface CartContextValue {
  // Seluruh item keranjang milik pembeli aktif
  items: CartItemRecord[];
  // Daftar ID cart_items yang sedang dicentang untuk checkout
  selectedIds: string[];
  // Item keranjang yang dicentang dan stoknya masih mencukupi untuk checkout
  selectedItems: CartItemRecord[];
  // Total kuantitas seluruh barang di keranjang (untuk badge TopAppBar)
  totalItemCount: number;
  // Total harga seluruh barang valid di keranjang
  totalPrice: number;
  // Total kuantitas barang yang dicentang untuk checkout
  selectedItemCount: number;
  // Total harga barang yang dicentang untuk checkout
  selectedTotalPrice: number;
  // True saat daftar keranjang pertama kali dimuat
  loading: boolean;
  // True saat sedang menyimpan perubahan ke Supabase
  mutating: boolean;
  // Pesan error terbaru jika gagal memuat/mengubah keranjang
  error: string | null;
  // Muat ulang isi keranjang dari tabel public.cart_items
  refreshCart: (options?: { silent?: boolean }) => Promise<void>;
  // Cek jumlah kuantitas produk tertentu yang sudah ada di keranjang
  getProductQtyInCart: (productId: string) => number;
  // Tambah produk ke keranjang dengan validasi stok (qty <= stok)
  addToCart: (
    product: BuyerProductRecord,
    qtyToAdd?: number
  ) => Promise<CartMutationResult>;
  // Ubah jumlah item keranjang secara langsung (1..stok)
  updateItemQty: (
    cartItemId: string,
    nextQty: number
  ) => Promise<CartMutationResult>;
  // Tambah 1 kuantitas item keranjang
  incrementItem: (cartItemId: string) => Promise<CartMutationResult>;
  // Kurangi 1 kuantitas item keranjang (minimal 1)
  decrementItem: (cartItemId: string) => Promise<CartMutationResult>;
  // Hapus satu item dari keranjang
  removeItem: (cartItemId: string) => Promise<CartMutationResult>;
  // Kosongkan seluruh isi keranjang pembeli
  clearCart: () => Promise<CartMutationResult>;
  // Centang / hapus centang satu item untuk checkout
  toggleSelectItem: (cartItemId: string) => void;
  // Centang semua atau hapus semua centang item yang tersedia
  toggleSelectAll: () => void;
  // Jalankan checkout atomik via RPC public.checkout_cart
  checkoutSelected: (params: CheckoutParams) => Promise<CheckoutResult>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

// Query select standar tabel public.cart_items dengan join produk & profil penjual
const CART_SELECT_QUERY = `
  id,
  buyer_id,
  product_id,
  qty,
  created_at,
  product:products!product_id (
    id,
    seller_id,
    nama_barang,
    kategori,
    kondisi,
    ukuran,
    harga,
    stok,
    foto_url,
    deskripsi,
    storage_path,
    created_at,
    updated_at,
    seller:profiles!seller_id (
      id,
      nama,
      no_hp,
      alamat_toko
    )
  )
`;

// Menormalkan hasil join Supabase agar selalu sesuai struktur CartItemRecord
function normalizeCartRow(row: RawCartItemRow): CartItemRecord {
  const rawProduct = Array.isArray(row.product)
    ? (row.product[0] ?? null)
    : (row.product ?? null);

  let normalizedProduct: BuyerProductRecord | null = null;
  if (rawProduct) {
    const normalizedSeller = Array.isArray(rawProduct.seller)
      ? (rawProduct.seller[0] ?? null)
      : (rawProduct.seller ?? null);

    normalizedProduct = {
      id: rawProduct.id,
      seller_id: rawProduct.seller_id,
      nama_barang: rawProduct.nama_barang,
      kategori: rawProduct.kategori,
      kondisi: rawProduct.kondisi,
      ukuran: rawProduct.ukuran,
      harga: rawProduct.harga,
      stok: rawProduct.stok,
      foto_url: rawProduct.foto_url,
      deskripsi: rawProduct.deskripsi,
      storage_path: rawProduct.storage_path,
      created_at: rawProduct.created_at,
      updated_at: rawProduct.updated_at,
      seller: normalizedSeller,
    };
  }

  return {
    id: row.id,
    buyer_id: row.buyer_id,
    product_id: row.product_id,
    qty: row.qty,
    created_at: row.created_at,
    product: normalizedProduct,
  };
}

// Mengecek apakah sebuah item keranjang siap dicentang dan di-checkout (produk ada & stok cukup)
export function isCartItemCheckoutEligible(item: CartItemRecord): boolean {
  return Boolean(
    item.product && item.product.stok > 0 && item.qty <= item.product.stok
  );
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, role, isAuthenticated } = useAuth();

  const [items, setItems] = useState<CartItemRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Simpan ID permintaan terbaru agar respons lama tidak menimpa data baru
  const fetchRequestIdRef = useRef(0);
  // Menandai apakah sinkronisasi seleksi awal sudah pernah dilakukan
  const hasInitializedSelectionRef = useRef(false);

  const isBuyerActive = isAuthenticated && role === 'pembeli' && Boolean(user?.id);

  // Sinkronkan daftar item terpilih ketika isi keranjang berubah dari database
  const syncSelectedIds = useCallback(
    (nextItems: CartItemRecord[], forceSelectIds?: string[]) => {
      const eligibleIds = nextItems
        .filter(isCartItemCheckoutEligible)
        .map((item) => item.id);
      const eligibleSet = new Set(eligibleIds);

      setSelectedIds((prev) => {
        // Saat pertama kali memuat keranjang, otomatis pilih semua item yang stoknya tersedia
        if (!hasInitializedSelectionRef.current) {
          hasInitializedSelectionRef.current = true;
          return eligibleIds;
        }

        // Pertahankan pilihan pengguna sebelumnya yang masih valid, lalu tambahkan item baru bila diminta
        const kept = prev.filter((id) => eligibleSet.has(id));
        if (forceSelectIds && forceSelectIds.length > 0) {
          const merged = new Set(kept);
          for (const id of forceSelectIds) {
            if (eligibleSet.has(id)) {
              merged.add(id);
            }
          }
          return Array.from(merged);
        }

        return kept;
      });
    },
    []
  );

  // Muat seluruh item keranjang milik pembeli dari tabel public.cart_items
  const refreshCart = useCallback(
    async (options?: { silent?: boolean; autoSelectIds?: string[] }) => {
      if (!isBuyerActive || !user?.id || !isSupabaseConfigured) {
        fetchRequestIdRef.current += 1;
        hasInitializedSelectionRef.current = false;
        setItems([]);
        setSelectedIds([]);
        setLoading(false);
        setError(null);
        return;
      }

      const requestId = ++fetchRequestIdRef.current;
      if (!options?.silent) {
        setLoading(true);
      }
      setError(null);

      try {
        const { data, error: fetchError } = await supabase
          .from('cart_items')
          .select(CART_SELECT_QUERY)
          .eq('buyer_id', user.id)
          .order('created_at', { ascending: false });

        if (fetchRequestIdRef.current !== requestId) {
          return;
        }

        if (fetchError) {
          setError(fetchError.message || 'Gagal memuat keranjang belanja.');
          return;
        }

        const normalized = ((data ?? []) as unknown as RawCartItemRow[]).map(
          normalizeCartRow
        );
        setItems(normalized);
        syncSelectedIds(normalized, options?.autoSelectIds);
      } catch {
        if (fetchRequestIdRef.current === requestId) {
          setError('Koneksi bermasalah saat memuat keranjang belanja.');
        }
      } finally {
        if (fetchRequestIdRef.current === requestId) {
          setLoading(false);
        }
      }
    },
    [isBuyerActive, user?.id, syncSelectedIds]
  );

  // Muat ulang keranjang otomatis setiap kali status login/role pembeli berubah
  useEffect(() => {
    hasInitializedSelectionRef.current = false;
    if (!isBuyerActive) {
      setItems([]);
      setSelectedIds([]);
      setLoading(false);
      setError(null);
      return;
    }

    refreshCart();
  }, [isBuyerActive, user?.id, refreshCart]);

  // Ambil jumlah kuantitas produk tertentu yang sedang berada di keranjang
  const getProductQtyInCart = useCallback(
    (productId: string): number => {
      const found = items.find((item) => item.product_id === productId);
      return found ? found.qty : 0;
    },
    [items]
  );

  // Tambah barang ke keranjang dengan validasi stok dan penyimpanan langsung ke public.cart_items
  const addToCart = useCallback(
    async (
      product: BuyerProductRecord,
      qtyToAdd = 1
    ): Promise<CartMutationResult> => {
      if (!isBuyerActive || !user?.id) {
        return {
          ok: false,
          error: 'Silakan masuk sebagai pembeli untuk menambahkan ke keranjang.',
        };
      }

      if (!isSupabaseConfigured) {
        return {
          ok: false,
          error: 'Konfigurasi Supabase belum terhubung.',
        };
      }

      if (product.seller_id === user.id) {
        return {
          ok: false,
          error: 'Tidak dapat menambahkan produk milik sendiri ke keranjang.',
        };
      }

      if (product.stok <= 0) {
        return {
          ok: false,
          error: 'Maaf, stok barang ini sedang habis.',
        };
      }

      const existing = items.find((item) => item.product_id === product.id);
      const nextQty = (existing?.qty ?? 0) + qtyToAdd;

      if (nextQty > product.stok) {
        return {
          ok: false,
          error: `Jumlah di keranjang sudah mencapai batas stok tersedia (${product.stok}).`,
        };
      }

      setMutating(true);
      setError(null);

      try {
        if (existing) {
          const { error: updateError } = await supabase
            .from('cart_items')
            .update({ qty: nextQty })
            .eq('id', existing.id)
            .eq('buyer_id', user.id);

          if (updateError) {
            return {
              ok: false,
              error:
                updateError.message ||
                'Gagal memperbarui jumlah barang di keranjang.',
            };
          }

          await refreshCart({ silent: true, autoSelectIds: [existing.id] });
          return { ok: true, newQty: nextQty };
        }

        const { data: inserted, error: insertError } = await supabase
          .from('cart_items')
          .insert({
            buyer_id: user.id,
            product_id: product.id,
            qty: qtyToAdd,
          })
          .select('id')
          .maybeSingle();

        if (insertError) {
          return {
            ok: false,
            error:
              insertError.message ||
              'Gagal menambahkan barang ke keranjang belanja.',
          };
        }

        await refreshCart({
          silent: true,
          autoSelectIds: inserted?.id ? [inserted.id] : undefined,
        });
        return { ok: true, newQty: nextQty };
      } catch {
        return {
          ok: false,
          error: 'Koneksi bermasalah saat menambahkan barang ke keranjang.',
        };
      } finally {
        setMutating(false);
      }
    },
    [isBuyerActive, user?.id, items, refreshCart]
  );

  // Perbarui kuantitas satu baris keranjang dengan validasi 1 <= qty <= stok
  const updateItemQty = useCallback(
    async (
      cartItemId: string,
      nextQty: number
    ): Promise<CartMutationResult> => {
      if (!isBuyerActive || !user?.id || !isSupabaseConfigured) {
        return { ok: false, error: 'Sesi pembeli tidak aktif.' };
      }

      const targetItem = items.find((item) => item.id === cartItemId);
      if (!targetItem) {
        return { ok: false, error: 'Item keranjang tidak ditemukan.' };
      }

      if (nextQty < 1) {
        return { ok: false, error: 'Jumlah minimal adalah 1 barang.' };
      }

      const maxStock = targetItem.product?.stok ?? 0;
      if (maxStock <= 0) {
        return { ok: false, error: 'Stok barang ini sedang habis.' };
      }

      if (nextQty > maxStock) {
        return {
          ok: false,
          error: `Stok tersedia hanya ${maxStock} barang.`,
        };
      }

      setMutating(true);
      setError(null);

      try {
        const { error: updateError } = await supabase
          .from('cart_items')
          .update({ qty: nextQty })
          .eq('id', cartItemId)
          .eq('buyer_id', user.id);

        if (updateError) {
          return {
            ok: false,
            error:
              updateError.message || 'Gagal memperbarui jumlah item keranjang.',
          };
        }

        setItems((prev) =>
          prev.map((item) =>
            item.id === cartItemId ? { ...item, qty: nextQty } : item
          )
        );
        return { ok: true, newQty: nextQty };
      } catch {
        return {
          ok: false,
          error: 'Koneksi bermasalah saat mengubah jumlah barang.',
        };
      } finally {
        setMutating(false);
      }
    },
    [isBuyerActive, user?.id, items]
  );

  // Tambah 1 kuantitas item keranjang
  const incrementItem = useCallback(
    async (cartItemId: string): Promise<CartMutationResult> => {
      const targetItem = items.find((item) => item.id === cartItemId);
      if (!targetItem) {
        return { ok: false, error: 'Item keranjang tidak ditemukan.' };
      }
      return updateItemQty(cartItemId, targetItem.qty + 1);
    },
    [items, updateItemQty]
  );

  // Kurangi 1 kuantitas item keranjang
  const decrementItem = useCallback(
    async (cartItemId: string): Promise<CartMutationResult> => {
      const targetItem = items.find((item) => item.id === cartItemId);
      if (!targetItem) {
        return { ok: false, error: 'Item keranjang tidak ditemukan.' };
      }
      return updateItemQty(cartItemId, targetItem.qty - 1);
    },
    [items, updateItemQty]
  );

  // Hapus satu item dari tabel public.cart_items
  const removeItem = useCallback(
    async (cartItemId: string): Promise<CartMutationResult> => {
      if (!isBuyerActive || !user?.id || !isSupabaseConfigured) {
        return { ok: false, error: 'Sesi pembeli tidak aktif.' };
      }

      setMutating(true);
      setError(null);

      try {
        const { error: deleteError } = await supabase
          .from('cart_items')
          .delete()
          .eq('id', cartItemId)
          .eq('buyer_id', user.id);

        if (deleteError) {
          return {
            ok: false,
            error: deleteError.message || 'Gagal menghapus item dari keranjang.',
          };
        }

        setItems((prev) => prev.filter((item) => item.id !== cartItemId));
        setSelectedIds((prev) => prev.filter((id) => id !== cartItemId));
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Koneksi bermasalah saat menghapus item keranjang.',
        };
      } finally {
        setMutating(false);
      }
    },
    [isBuyerActive, user?.id]
  );

  // Kosongkan seluruh keranjang pembeli di tabel public.cart_items
  const clearCart = useCallback(async (): Promise<CartMutationResult> => {
    if (!isBuyerActive || !user?.id || !isSupabaseConfigured) {
      setItems([]);
      setSelectedIds([]);
      return { ok: true };
    }

    setMutating(true);
    setError(null);

    try {
      const { error: deleteError } = await supabase
        .from('cart_items')
        .delete()
        .eq('buyer_id', user.id);

      if (deleteError) {
        return {
          ok: false,
          error: deleteError.message || 'Gagal mengosongkan keranjang belanja.',
        };
      }

      setItems([]);
      setSelectedIds([]);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Koneksi bermasalah saat mengosongkan keranjang.',
      };
    } finally {
      setMutating(false);
    }
  }, [isBuyerActive, user?.id]);

  // Centang / batal centang satu item keranjang untuk proses checkout
  const toggleSelectItem = useCallback(
    (cartItemId: string) => {
      const target = items.find((item) => item.id === cartItemId);
      if (!target || !isCartItemCheckoutEligible(target)) {
        return;
      }

      setSelectedIds((prev) =>
        prev.includes(cartItemId)
          ? prev.filter((id) => id !== cartItemId)
          : [...prev, cartItemId]
      );
    },
    [items]
  );

  // Centang seluruh item yang tersedia, atau kosongkan seluruh centang jika sudah tercentang semua
  const toggleSelectAll = useCallback(() => {
    const eligibleIds = items
      .filter(isCartItemCheckoutEligible)
      .map((item) => item.id);

    setSelectedIds((prev) =>
      prev.length === eligibleIds.length && eligibleIds.length > 0
        ? []
        : eligibleIds
    );
  }, [items]);

  // Hitung item terpilih, total item, dan total harga secara terpusat
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedItems = useMemo(
    () =>
      items.filter(
        (item) => selectedIdSet.has(item.id) && isCartItemCheckoutEligible(item)
      ),
    [items, selectedIdSet]
  );

  const totalItemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.qty, 0),
    [items]
  );

  const totalPrice = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (item.product ? item.product.harga * item.qty : 0),
        0
      ),
    [items]
  );

  const selectedItemCount = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.qty, 0),
    [selectedItems]
  );

  const selectedTotalPrice = useMemo(
    () =>
      selectedItems.reduce(
        (sum, item) => sum + (item.product ? item.product.harga * item.qty : 0),
        0
      ),
    [selectedItems]
  );

  // Eksekusi checkout atomik lewat fungsi RPC public.checkout_cart (otomatis kurangi stok & kelompokkan per penjual)
  const checkoutSelected = useCallback(
    async ({
      cartItemIds,
      metodePengiriman,
      alamat,
      metodePembayaran,
    }: CheckoutParams): Promise<CheckoutResult> => {
      if (!isBuyerActive || !user?.id || !isSupabaseConfigured) {
        return {
          orders: [],
          error: 'Silakan masuk terlebih dahulu untuk menyelesaikan checkout.',
        };
      }

      const targetIds =
        cartItemIds && cartItemIds.length > 0
          ? cartItemIds
          : selectedItems.map((item) => item.id);

      if (targetIds.length === 0) {
        return {
          orders: [],
          error: 'Pilih minimal 1 barang dari keranjang untuk checkout.',
        };
      }

      setMutating(true);
      setError(null);

      try {
        const { data, error: rpcError } = await supabase.rpc('checkout_cart', {
          p_cart_item_ids: targetIds,
          p_metode_pengiriman: metodePengiriman,
          p_alamat: alamat.trim(),
          p_metode_pembayaran: metodePembayaran,
        });

        if (rpcError) {
          // Segarkan keranjang agar stok terbaru langsung terlihat jika terjadi kekurangan stok
          await refreshCart({ silent: true });
          return {
            orders: [],
            error:
              rpcError.message ||
              'Gagal memproses pesanan. Periksa kembali ketersediaan stok barang.',
          };
        }

        const createdOrders: CreatedOrderRecord[] = Array.isArray(data)
          ? (data as CreatedOrderRecord[])
          : data
            ? [data as CreatedOrderRecord]
            : [];

        // Segarkan keranjang karena item yang berhasil di-checkout otomatis dihapus oleh RPC
        await refreshCart({ silent: true });

        return { orders: createdOrders };
      } catch {
        return {
          orders: [],
          error: 'Koneksi bermasalah saat memproses checkout. Silakan coba lagi.',
        };
      } finally {
        setMutating(false);
      }
    },
    [isBuyerActive, user?.id, selectedItems, refreshCart]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      selectedIds,
      selectedItems,
      totalItemCount,
      totalPrice,
      selectedItemCount,
      selectedTotalPrice,
      loading,
      mutating,
      error,
      refreshCart,
      getProductQtyInCart,
      addToCart,
      updateItemQty,
      incrementItem,
      decrementItem,
      removeItem,
      clearCart,
      toggleSelectItem,
      toggleSelectAll,
      checkoutSelected,
    }),
    [
      items,
      selectedIds,
      selectedItems,
      totalItemCount,
      totalPrice,
      selectedItemCount,
      selectedTotalPrice,
      loading,
      mutating,
      error,
      refreshCart,
      getProductQtyInCart,
      addToCart,
      updateItemQty,
      incrementItem,
      decrementItem,
      removeItem,
      clearCart,
      toggleSelectItem,
      toggleSelectAll,
      checkoutSelected,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// Hook praktis untuk membaca dan mengubah keranjang belanja di seluruh halaman Pembeli
export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart harus digunakan di dalam CartProvider.');
  }
  return context;
}
