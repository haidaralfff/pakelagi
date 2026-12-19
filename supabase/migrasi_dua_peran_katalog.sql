-- ============================================================================
-- PakeLagi — Migrasi: Satu Akun Dua Peran + Alamat Toko Katalog
-- ============================================================================
-- Jalankan file ini sekali di Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- Aman dijalankan ulang (idempotent) dan tidak menonaktifkan RLS.
--
-- Yang dilakukan file ini:
-- 1. Menambah kolom profiles: alamat_toko, can_sell, can_buy (default true).
-- 2. Mengaktifkan kemampuan jual & beli untuk semua akun lama.
-- 3. Mengubah is_penjual()/is_pembeli() agar membaca can_sell/can_buy.
-- 4. Memperbarui trigger pendaftaran agar akun baru langsung bisa dua peran.
-- 5. Menyinkronkan profil yang belum ada dari auth.users.
-- 6. Memasang ulang policy RLS profil/Storage, GRANT tabel, dan bucket foto.
-- 7. Meminta PostgREST memuat ulang skema.
-- ============================================================================

-- 1. Kolom baru pada public.profiles
alter table public.profiles add column if not exists alamat_toko text;
alter table public.profiles add column if not exists can_sell boolean not null default true;
alter table public.profiles add column if not exists can_buy boolean not null default true;

-- 2. Semua akun lama otomatis bisa menjadi penjual sekaligus pembeli
update public.profiles
set can_sell = true,
    can_buy = true
where can_sell is distinct from true
   or can_buy is distinct from true;

-- 3. Trigger pendaftaran akun baru mengisi dua kemampuan sekaligus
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

-- 4. Sinkronisasi profil akun lama yang belum punya baris di public.profiles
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

-- 5. RLS helper membaca kemampuan, bukan role tunggal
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

-- 6. Policy RLS public.profiles
alter table public.profiles enable row level security;

drop policy if exists "Pengguna login dapat membaca profil" on public.profiles;
create policy "Pengguna login dapat membaca profil"
on public.profiles for select
to authenticated
using (true);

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

-- 7. GRANT dasar agar tidak muncul "permission denied for table ..."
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
grant execute on function public.checkout_cart(uuid[], text, text, text) to authenticated;

-- 8. Pastikan bucket dan policy Storage memakai is_penjual() terbaru
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Publik dapat melihat foto produk" on storage.objects;
create policy "Publik dapat melihat foto produk"
on storage.objects for select
to public
using (bucket_id = 'product-images');

drop policy if exists "Hanya penjual dapat mengunggah foto produk" on storage.objects;
create policy "Hanya penjual dapat mengunggah foto produk"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'product-images'
  and public.is_penjual()
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Hanya penjual pemilik dapat memperbarui foto produk" on storage.objects;
create policy "Hanya penjual pemilik dapat memperbarui foto produk"
on storage.objects for update
to authenticated
using (
  bucket_id = 'product-images'
  and public.is_penjual()
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Hanya penjual pemilik dapat menghapus foto produk" on storage.objects;
create policy "Hanya penjual pemilik dapat menghapus foto produk"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'product-images'
  and public.is_penjual()
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- 9. Muat ulang cache skema PostgREST
notify pgrst, 'reload schema';
