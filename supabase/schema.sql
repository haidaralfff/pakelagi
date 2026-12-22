-- ============================================================================
-- PakeLagi (UMKM PRELOVED) — Skema Database, RLS, Auto-Stok & Storage Supabase
-- ============================================================================
-- Cara pakai:
-- 1. Buka Supabase Dashboard -> SQL Editor -> New Query.
-- 2. Copy-paste seluruh isi file ini lalu klik "Run".
-- 3. Skrip ini aman dijalankan ulang (idempotent).
--
-- Catatan integrasi Expo Auth:
-- Saat supabase.auth.signUp(), kirim metadata user:
--   options: { data: { nama: 'Nama Toko / Pembeli', role: 'penjual' | 'pembeli', no_hp: '08...' } }
-- Trigger otomatis akan mengisi tabel public.profiles dari metadata tersebut.
-- Model akun saat ini: satu akun dapat memiliki can_sell = true dan
-- can_buy = true sekaligus (dual-role). Role awal hanya tampilan awal;
-- izin dibaca dari can_sell / can_buy. File ini satu-satunya skema kanonis,
-- berlaku untuk instalasi baru maupun database lama (termasuk hasil
-- migrasi dua-peran: kolom alamat_toko/can_sell/can_buy, sinkronisasi
-- profil dari auth.users, dan bucket product-images sudah termasuk di sini).
-- ============================================================================

-- Aktifkan ekstensi UUID jika belum aktif (umumnya sudah aktif di Supabase)
create extension if not exists pgcrypto;


-- ============================================================================
-- 1. TABEL PROFIL PENGGUNA (ROLE AWAL + KEMAMPUAN can_sell / can_buy)
-- ============================================================================
-- Menyimpan nama tampilan/toko, nomor HP opsional (untuk tombol Chat Penjual),
-- alamat_toko yang OPSIONAL (boleh NULL; tidak memblokir simpan barang dan
-- hanya ditampilkan di kartu barang bila terisi), role awal pengguna, serta
-- kemampuan can_sell / can_buy yang terkunci dari sisi klien agar pengguna
-- tidak bisa menaikkan kemampuan sendiri di luar alur resmi aplikasi.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nama text not null check (char_length(trim(nama)) > 0),
  email text not null,
  role text not null check (role in ('penjual', 'pembeli')),
  no_hp text,
  alamat_toko text,
  can_sell boolean not null default true,
  can_buy boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Pastikan database lama ikut mendapat kolom dua peran & alamat toko opsional (aman dijalankan ulang)
alter table public.profiles add column if not exists alamat_toko text;
alter table public.profiles add column if not exists can_sell boolean not null default true;
alter table public.profiles add column if not exists can_buy boolean not null default true;

-- Semua akun lama otomatis bisa menjadi penjual sekaligus pembeli
-- (hasil gabungan migrasi dua-peran; pada instalasi baru tabel masih kosong
-- sehingga statement ini tidak mengubah apa pun)
update public.profiles
set can_sell = true,
    can_buy = true
where can_sell is distinct from true
   or can_buy is distinct from true;

create index if not exists idx_profiles_role on public.profiles (role);


-- ============================================================================
-- 2. TABEL PRODUK (KATALOG BARANG PRELOVED)
-- ============================================================================
-- Menyimpan daftar barang bekas layak pakai milik penjual.
-- Validasi ketat di level database: harga wajib > 0 dan stok wajib >= 0.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  nama_barang text not null check (char_length(trim(nama_barang)) > 0),
  kategori text not null default 'Pakaian'
    check (kategori in ('Pakaian', 'Sepatu', 'Aksesoris')),
  kondisi text not null default 'Baik'
    check (kondisi in ('Seperti Baru', 'Baik', 'Layak Pakai')),
  ukuran text not null default 'All Size'
    check (char_length(trim(ukuran)) > 0),
  harga integer not null check (harga > 0),
  stok integer not null check (stok >= 0),
  foto_url text not null check (char_length(trim(foto_url)) > 0),
  deskripsi text,
  storage_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indeks untuk mempercepat filter rentang harga, kategori, kondisi, dan katalog toko
create index if not exists idx_products_harga on public.products (harga);
create index if not exists idx_products_kategori on public.products (kategori);
create index if not exists idx_products_kondisi on public.products (kondisi);
create index if not exists idx_products_seller_id on public.products (seller_id);
create index if not exists idx_products_created_at on public.products (created_at desc);


-- ============================================================================
-- 3. TABEL KERANJANG BELANJA (CART_ITEMS)
-- ============================================================================
-- Menyimpan item yang dipilih pembeli sebelum checkout.
-- Constraint unique (buyer_id, product_id) mencegah produk sama dobel di keranjang.
create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  qty integer not null check (qty > 0),
  created_at timestamptz not null default now(),
  unique (buyer_id, product_id)
);

create index if not exists idx_cart_items_buyer_id on public.cart_items (buyer_id);
create index if not exists idx_cart_items_product_id on public.cart_items (product_id);


-- ============================================================================
-- 4. TABEL PESANAN (ORDERS)
-- ============================================================================
-- Menyimpan header transaksi pesanan dari pembeli ke penjual.
-- Alur status: 'Menunggu Pembayaran' -> 'Diproses' -> 'Selesai'
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  total_harga integer not null check (total_harga > 0),
  metode_pengiriman text not null
    check (metode_pengiriman in ('Antar Alamat', 'COD Ketemuan')),
  alamat text not null check (char_length(trim(alamat)) > 0),
  metode_pembayaran text not null
    check (metode_pembayaran in ('QRIS', 'Transfer Bank', 'COD')),
  status text not null default 'Menunggu Pembayaran'
    check (status in ('Menunggu Pembayaran', 'Diproses', 'Selesai')),
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_buyer_id on public.orders (buyer_id, created_at desc);
create index if not exists idx_orders_seller_id on public.orders (seller_id, created_at desc);
create index if not exists idx_orders_status on public.orders (status);


-- ============================================================================
-- 5. TABEL RINCIAN ITEM PESANAN (ORDER_ITEMS)
-- ============================================================================
-- Menyimpan snapshot nama_barang & harga saat transaksi agar riwayat tetap akurat
-- meskipun penjual nanti mengubah harga atau menghapus produknya.
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  nama_barang text not null check (char_length(trim(nama_barang)) > 0),
  harga integer not null check (harga > 0),
  qty integer not null check (qty > 0),
  subtotal integer not null check (subtotal > 0 and subtotal = harga * qty)
);

create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_order_items_product_id on public.order_items (product_id);


-- ============================================================================
-- 6. FUNGSI HELPER & TRIGGER OTOMATIS
-- ============================================================================

-- 6a. Perbarui kolom updated_at otomatis setiap kali baris di-update
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.handle_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
before update on public.products
for each row execute function public.handle_updated_at();

-- 6b. Buat baris public.profiles otomatis saat user baru daftar lewat Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nama, email, role, no_hp, alamat_toko, can_sell, can_buy)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'nama'), ''),
      split_part(new.email, '@', 1)
    ),
    coalesce(new.email, ''),
    case
      when new.raw_user_meta_data->>'role' in ('penjual', 'pembeli')
        then new.raw_user_meta_data->>'role'
      else 'pembeli'
    end,
    nullif(trim(new.raw_user_meta_data->>'no_hp'), ''),
    null,
    true,
    true
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Sinkronisasi profil untuk user yang mungkin sudah terdaftar sebelum skrip ini dijalankan
insert into public.profiles (id, nama, email, role, no_hp, alamat_toko, can_sell, can_buy)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data->>'nama'), ''), split_part(u.email, '@', 1)),
  coalesce(u.email, ''),
  case
    when u.raw_user_meta_data->>'role' in ('penjual', 'pembeli')
      then u.raw_user_meta_data->>'role'
    else 'pembeli'
  end,
  nullif(trim(u.raw_user_meta_data->>'no_hp'), ''),
  null,
  true,
  true
from auth.users u
on conflict (id) do nothing;

-- 6c. Helper pengecekan kemampuan pengguna aktif di server (dipakai oleh RLS)
-- Satu akun dapat memiliki can_sell = true dan can_buy = true sekaligus.
create or replace function public.is_penjual()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and can_sell = true
  );
$$;

create or replace function public.is_pembeli()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and can_buy = true
  );
$$;

-- 6d. Validasi jumlah keranjang (qty tidak boleh melebihi stok barang)
create or replace function public.validate_cart_item_qty()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stok integer;
  v_seller_id uuid;
begin
  select stok, seller_id
  into v_stok, v_seller_id
  from public.products
  where id = new.product_id;

  if not found then
    raise exception 'Produk tidak ditemukan.';
  end if;

  if v_seller_id = new.buyer_id then
    raise exception 'Tidak dapat menambahkan produk milik sendiri ke keranjang.';
  end if;

  if v_stok <= 0 then
    raise exception 'Stok produk sedang habis.';
  end if;

  if new.qty > v_stok then
    raise exception 'Jumlah melebihi stok tersedia (tersisa %).', v_stok;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_cart_items_validate_qty on public.cart_items;
create trigger trg_cart_items_validate_qty
before insert or update of qty, product_id on public.cart_items
for each row execute function public.validate_cart_item_qty();

-- 6e. Trigger pengurangan stok otomatis saat item pesanan (order_items) dibuat
-- Berjalan secara atomik: jika stok kurang, transaksi otomatis gagal & rollback.
create or replace function public.decrement_product_stock_on_order_item()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated_id uuid;
begin
  if new.product_id is null then
    raise exception 'Produk wajib diisi saat membuat item pesanan.';
  end if;

  update public.products
  set stok = stok - new.qty
  where id = new.product_id
    and stok >= new.qty
  returning id into v_updated_id;

  if v_updated_id is null then
    raise exception 'Stok produk "%" tidak mencukupi untuk jumlah %.', new.nama_barang, new.qty;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_order_items_decrement_stock on public.order_items;
create trigger trg_order_items_decrement_stock
before insert on public.order_items
for each row execute function public.decrement_product_stock_on_order_item();

-- 6f. Jaga integritas update pesanan: penjual hanya boleh mengubah kolom status
-- sesuai urutan ('Menunggu Pembayaran' -> 'Diproses' -> 'Selesai')
create or replace function public.guard_order_status_update()
returns trigger
language plpgsql
as $$
begin
  if new.buyer_id <> old.buyer_id
     or new.seller_id <> old.seller_id
     or new.total_harga <> old.total_harga
     or new.metode_pengiriman <> old.metode_pengiriman
     or new.alamat <> old.alamat
     or new.metode_pembayaran <> old.metode_pembayaran then
    raise exception 'Detail pesanan tidak dapat diubah; hanya status pesanan yang boleh diperbarui.';
  end if;

  if new.status <> old.status then
    if old.status = 'Menunggu Pembayaran' and new.status not in ('Diproses', 'Selesai') then
      raise exception 'Transisi status tidak valid dari % ke %.', old.status, new.status;
    elsif old.status = 'Diproses' and new.status <> 'Selesai' then
      raise exception 'Pesanan yang sedang Diproses hanya dapat diubah ke Selesai.';
    elsif old.status = 'Selesai' then
      raise exception 'Pesanan yang sudah Selesai tidak dapat diubah lagi.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_orders_guard_update on public.orders;
create trigger trg_orders_guard_update
before update on public.orders
for each row execute function public.guard_order_status_update();


-- ============================================================================
-- 7. FUNGSI RPC CHECKOUT ATOMIK (DIREKOMENDASIKAN DIPANGGIL DARI APLIKASI EXPO)
-- ============================================================================
-- Contoh pemanggilan di Expo (supabase-js):
--   const { data, error } = await supabase.rpc('checkout_cart', {
--     p_cart_item_ids: ['uuid-cart-1', 'uuid-cart-2'],
--     p_metode_pengiriman: 'Antar Alamat',
--     p_alamat: 'Jl. Malioboro No. 10, Yogyakarta',
--     p_metode_pembayaran: 'QRIS',
--   });
--
-- Fungsi ini otomatis:
-- 1. Mengunci stok produk (FOR UPDATE) agar bebas race condition saat 2 pembeli checkout bersamaan.
-- 2. Menghitung harga resmi langsung dari tabel products (mencegah manipulasi harga dari client).
-- 3. Mengelompokkan item per penjual (jika keranjang berisi barang dari >1 penjual, dibuat 1 order per penjual).
-- 4. Menyimpan orders & order_items (trigger otomatis memotong stok di products).
-- 5. Menghapus item yang sudah di-checkout dari cart_items.
create or replace function public.checkout_cart(
  p_cart_item_ids uuid[],
  p_metode_pengiriman text,
  p_alamat text,
  p_metode_pembayaran text
)
returns setof public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_buyer_id uuid := auth.uid();
  v_seller_rec record;
  v_item_rec record;
  v_order public.orders%rowtype;
  v_total_harga integer;
  v_expected_count integer := 0;
  v_item_count integer := 0;
begin
  -- Pastikan user sudah login dan berperan sebagai pembeli
  if v_buyer_id is null then
    raise exception 'Silakan masuk terlebih dahulu untuk melakukan checkout.';
  end if;

  if not public.is_pembeli() then
    raise exception 'Hanya akun pembeli yang dapat melakukan checkout.';
  end if;

  -- Validasi parameter input
  if p_cart_item_ids is null or array_length(p_cart_item_ids, 1) is null then
    raise exception 'Pilih minimal 1 barang dari keranjang untuk checkout.';
  end if;

  if p_metode_pengiriman not in ('Antar Alamat', 'COD Ketemuan') then
    raise exception 'Metode pengiriman tidak valid.';
  end if;

  if char_length(trim(coalesce(p_alamat, ''))) = 0 then
    raise exception 'Alamat pengiriman atau lokasi COD wajib diisi.';
  end if;

  if p_metode_pembayaran not in ('QRIS', 'Transfer Bank', 'COD') then
    raise exception 'Metode pembayaran tidak valid.';
  end if;

  -- Kunci baris produk terkait (FOR UPDATE) agar stok aman dari transaksi bersamaan
  perform p.id
  from public.cart_items ci
  join public.products p on p.id = ci.product_id
  where ci.buyer_id = v_buyer_id
    and ci.id = any(p_cart_item_ids)
  order by p.id
  for update of p;

  -- Pastikan seluruh cart item yang dipilih benar-benar milik pembeli & ada di database
  select count(distinct cid)
  into v_expected_count
  from unnest(p_cart_item_ids) as cid;

  select count(*)
  into v_item_count
  from public.cart_items ci
  where ci.buyer_id = v_buyer_id
    and ci.id = any(p_cart_item_ids);

  if v_item_count = 0 or v_item_count <> v_expected_count then
    raise exception 'Sebagian atau seluruh item keranjang tidak ditemukan atau sudah di-checkout.';
  end if;

  -- Proses pembuatan pesanan dikelompokkan per penjual (seller_id)
  for v_seller_rec in
    select distinct p.seller_id
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    where ci.buyer_id = v_buyer_id
      and ci.id = any(p_cart_item_ids)
    order by p.seller_id
  loop
    -- Hitung total harga resmi dari tabel products (bukan input client)
    select sum(p.harga * ci.qty)::integer
    into v_total_harga
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    where ci.buyer_id = v_buyer_id
      and ci.id = any(p_cart_item_ids)
      and p.seller_id = v_seller_rec.seller_id;

    -- Buat header pesanan di tabel orders
    insert into public.orders (
      buyer_id,
      seller_id,
      total_harga,
      metode_pengiriman,
      alamat,
      metode_pembayaran,
      status
    )
    values (
      v_buyer_id,
      v_seller_rec.seller_id,
      v_total_harga,
      p_metode_pengiriman,
      trim(p_alamat),
      p_metode_pembayaran,
      'Menunggu Pembayaran'
    )
    returning * into v_order;

    -- Masukkan rincian item ke order_items (trigger akan otomatis mengurangi stok)
    for v_item_rec in
      select
        p.id as product_id,
        p.nama_barang,
        p.harga,
        ci.qty,
        (p.harga * ci.qty)::integer as subtotal
      from public.cart_items ci
      join public.products p on p.id = ci.product_id
      where ci.buyer_id = v_buyer_id
        and ci.id = any(p_cart_item_ids)
        and p.seller_id = v_seller_rec.seller_id
      order by ci.created_at asc
    loop
      insert into public.order_items (
        order_id,
        product_id,
        nama_barang,
        harga,
        qty,
        subtotal
      )
      values (
        v_order.id,
        v_item_rec.product_id,
        v_item_rec.nama_barang,
        v_item_rec.harga,
        v_item_rec.qty,
        v_item_rec.subtotal
      );
    end loop;

    return next v_order;
  end loop;

  -- Bersihkan item yang berhasil di-checkout dari keranjang pembeli
  delete from public.cart_items
  where buyer_id = v_buyer_id
    and id = any(p_cart_item_ids);

  return;
end;
$$;

-- Izinkan user yang sudah login untuk memanggil fungsi checkout_cart
revoke all on function public.checkout_cart(uuid[], text, text, text) from public;
grant execute on function public.checkout_cart(uuid[], text, text, text) to authenticated;


-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) — PROTEKSI KEMAMPUAN (can_sell / can_buy)
-- Nama policy lama yang mengandung kata "penjual"/"pembeli" dipertahankan
-- agar skrip ini aman dijalankan ulang pada database yang sudah ada; arti
-- sesungguhnya mengikuti fungsi is_penjual() / is_pembeli() di bagian 6c.
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- ---- Policies: public.profiles ----
-- User terautentikasi bisa membaca profil (untuk menampilkan nama toko / nama pembeli)
drop policy if exists "Pengguna login dapat membaca profil" on public.profiles;
create policy "Pengguna login dapat membaca profil"
on public.profiles for select
to authenticated
using (true);

-- User hanya bisa membuat profil untuk dirinya sendiri (cadangan selain trigger signUp)
-- Semua akun baru otomatis memiliki kemampuan jual dan beli.
drop policy if exists "Pengguna hanya dapat membuat profil sendiri" on public.profiles;
create policy "Pengguna hanya dapat membuat profil sendiri"
on public.profiles for insert
to authenticated
with check (
  auth.uid() = id
  and role in ('penjual', 'pembeli')
  and can_sell = true
  and can_buy = true
);

-- User hanya bisa mengubah data profil miliknya (nama, no_hp, alamat_toko) tanpa mengubah role/kemampuan
drop policy if exists "Pengguna hanya dapat mengubah profil sendiri tanpa ubah role" on public.profiles;
create policy "Pengguna hanya dapat mengubah profil sendiri tanpa ubah role"
on public.profiles for update
to authenticated
using (auth.uid() = id)
with check (
  auth.uid() = id
  and role = (select p.role from public.profiles p where p.id = auth.uid())
  and can_sell = (select p.can_sell from public.profiles p where p.id = auth.uid())
  and can_buy = (select p.can_buy from public.profiles p where p.id = auth.uid())
);

-- ---- Policies: public.products ----
-- Semua pengguna (publik maupun login) dapat melihat katalog barang
drop policy if exists "Semua pengguna dapat melihat katalog produk" on public.products;
create policy "Semua pengguna dapat melihat katalog produk"
on public.products for select
to anon, authenticated
using (true);

-- Hanya penjual yang boleh menambah produk miliknya sendiri
drop policy if exists "Hanya penjual dapat menambah produk" on public.products;
create policy "Hanya penjual dapat menambah produk"
on public.products for insert
to authenticated
with check (public.is_penjual() and auth.uid() = seller_id);

-- Hanya penjual pemilik barang yang boleh mengubah produknya
drop policy if exists "Hanya penjual pemilik dapat mengubah produk" on public.products;
create policy "Hanya penjual pemilik dapat mengubah produk"
on public.products for update
to authenticated
using (public.is_penjual() and auth.uid() = seller_id)
with check (public.is_penjual() and auth.uid() = seller_id);

-- Hanya penjual pemilik barang yang boleh menghapus produknya
drop policy if exists "Hanya penjual pemilik dapat menghapus produk" on public.products;
create policy "Hanya penjual pemilik dapat menghapus produk"
on public.products for delete
to authenticated
using (public.is_penjual() and auth.uid() = seller_id);

-- ---- Policies: public.cart_items ----
-- Pembeli hanya boleh melihat, menambah, mengubah, dan menghapus keranjangnya sendiri
drop policy if exists "Pembeli hanya dapat melihat keranjang sendiri" on public.cart_items;
create policy "Pembeli hanya dapat melihat keranjang sendiri"
on public.cart_items for select
to authenticated
using (public.is_pembeli() and auth.uid() = buyer_id);

drop policy if exists "Pembeli hanya dapat menambah ke keranjang sendiri" on public.cart_items;
create policy "Pembeli hanya dapat menambah ke keranjang sendiri"
on public.cart_items for insert
to authenticated
with check (public.is_pembeli() and auth.uid() = buyer_id);

drop policy if exists "Pembeli hanya dapat mengubah keranjang sendiri" on public.cart_items;
create policy "Pembeli hanya dapat mengubah keranjang sendiri"
on public.cart_items for update
to authenticated
using (public.is_pembeli() and auth.uid() = buyer_id)
with check (public.is_pembeli() and auth.uid() = buyer_id);

drop policy if exists "Pembeli hanya dapat menghapus item keranjang sendiri" on public.cart_items;
create policy "Pembeli hanya dapat menghapus item keranjang sendiri"
on public.cart_items for delete
to authenticated
using (public.is_pembeli() and auth.uid() = buyer_id);

-- ---- Policies: public.orders ----
-- Pembeli dapat melihat pesanannya sendiri; Penjual dapat melihat pesanan yang masuk ke tokonya
drop policy if exists "Pembeli dan penjual terkait dapat melihat pesanan" on public.orders;
create policy "Pembeli dan penjual terkait dapat melihat pesanan"
on public.orders for select
to authenticated
using (auth.uid() = buyer_id or auth.uid() = seller_id);

-- Hanya pembeli yang boleh membuat pesanan atas namanya sendiri
drop policy if exists "Hanya pembeli dapat membuat pesanan sendiri" on public.orders;
create policy "Hanya pembeli dapat membuat pesanan sendiri"
on public.orders for insert
to authenticated
with check (public.is_pembeli() and auth.uid() = buyer_id);

-- Hanya penjual terkait yang boleh memperbarui status pesanan masuknya
drop policy if exists "Hanya penjual terkait dapat memperbarui status pesanan" on public.orders;
create policy "Hanya penjual terkait dapat memperbarui status pesanan"
on public.orders for update
to authenticated
using (public.is_penjual() and auth.uid() = seller_id)
with check (public.is_penjual() and auth.uid() = seller_id);

-- ---- Policies: public.order_items ----
-- Pembeli dan penjual yang terkait dengan pesanan dapat melihat rincian item pesanan
drop policy if exists "Pembeli dan penjual terkait dapat melihat item pesanan" on public.order_items;
create policy "Pembeli dan penjual terkait dapat melihat item pesanan"
on public.order_items for select
to authenticated
using (
  exists (
    select 1
    from public.orders o
    where o.id = order_id
      and (o.buyer_id = auth.uid() or o.seller_id = auth.uid())
  )
);

-- Hanya pembeli pemilik pesanan yang boleh menambahkan rincian item saat checkout
drop policy if exists "Hanya pembeli pemilik pesanan dapat menambah item pesanan" on public.order_items;
create policy "Hanya pembeli pemilik pesanan dapat menambah item pesanan"
on public.order_items for insert
to authenticated
with check (
  public.is_pembeli()
  and exists (
    select 1
    from public.orders o
    where o.id = order_id
      and o.buyer_id = auth.uid()
  )
);


-- ============================================================================
-- 9. HAK AKSES TABEL (GRANT) — MENCEGAH "permission denied for table ..."
-- ============================================================================
-- RLS tetap menjadi penjaga utama; GRANT hanya membuka izin dasar bagi role login.
grant usage on schema public to anon, authenticated, service_role;

grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;

grant select, insert, update on table public.profiles to authenticated;

grant select, insert, update, delete on table public.cart_items to authenticated;
grant select, insert, update, delete on table public.orders to authenticated;
grant select, insert on table public.order_items to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

grant execute on function public.is_penjual() to authenticated;
grant execute on function public.is_pembeli() to authenticated;

-- ============================================================================
-- 10. SUPABASE STORAGE BUCKET: product-images (FOTO BARANG DARI KAMERA)
-- ============================================================================
-- Bucket bersifat publik untuk dibaca agar expo-image bisa langsung memuat foto_url.
-- Upload, ubah, dan hapus dibatasi hanya untuk penjual di folder miliknya:
--   Format path upload: "<seller_id>/<timestamp>.jpg"
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880, -- Batas ukuran file maksimal 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Semua orang dapat melihat foto barang di bucket product-images
drop policy if exists "Publik dapat melihat foto produk" on storage.objects;
create policy "Publik dapat melihat foto produk"
on storage.objects for select
to public
using (bucket_id = 'product-images');

-- Hanya penjual yang boleh mengunggah foto ke folder miliknya ({auth.uid()}/...)
drop policy if exists "Hanya penjual dapat mengunggah foto produk" on storage.objects;
create policy "Hanya penjual dapat mengunggah foto produk"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'product-images'
  and public.is_penjual()
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Hanya penjual pemilik folder yang boleh memperbarui fotonya
drop policy if exists "Hanya penjual pemilik dapat memperbarui foto produk" on storage.objects;
create policy "Hanya penjual pemilik dapat memperbarui foto produk"
on storage.objects for update
to authenticated
using (
  bucket_id = 'product-images'
  and public.is_penjual()
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Hanya penjual pemilik folder yang boleh menghapus fotonya
drop policy if exists "Hanya penjual pemilik dapat menghapus foto produk" on storage.objects;
create policy "Hanya penjual pemilik dapat menghapus foto produk"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'product-images'
  and public.is_penjual()
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Minta PostgREST memuat ulang cache skema agar kolom/policy baru langsung dikenali aplikasi
notify pgrst, 'reload schema';
