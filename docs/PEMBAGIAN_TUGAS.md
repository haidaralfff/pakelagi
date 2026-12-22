# Pembagian Tugas Aplikasi PakeLagi

Aplikasi PakeLagi sudah selesai dibuat. Semua halamannya sudah ada.

Jadi tugas kita sekarang bukan membuat aplikasi dari awal, tetapi:

1. Mencoba setiap bagian aplikasi apakah berjalan dengan benar.
2. Memperbaiki kesalahan yang ditemukan di bagian masing-masing.
3. Menyiapkan bukti berupa foto layar atau video.
4. Menulis sebagian isi laporan sesuai bagian yang kita pegang.
5. Berlatih mempresentasikan bagian masing-masing.

Tujuannya supaya tidak ada pekerjaan yang sama-sama dikerjakan oleh dua orang.

## Ringkasan Tugas

| Nama | NIM | Bagian yang Dipegang |
|---|---|---|
| Fauzatul Farhanah | 240202834 | Halaman katalog dan halaman detail barang untuk pembeli |
| Salma Zaidah | 240202884 | Keranjang belanja, cara memesan barang, dan pesanan pembeli |
| Slamet Akmal | 240202906 | Cara penjual menambah, mengubah, dan menghapus barang |
| Haidar Habibi Al Farisi | 240202862 | Masuk/daftar akun, halaman akun, pesanan penjual, dan pemeriksaan akhir aplikasi |

## 1. Fauzatul Farhanah — Halaman Katalog dan Detail Barang

Bagian ini adalah halaman yang pertama dilihat pembeli. Di sini pembeli bisa
mencari barang, menyaring barang berdasarkan kategori, kondisi, dan harga,
lalu membuka halaman detail untuk melihat keterangan barangnya secara lengkap.

Yang perlu dicoba:

- Pencarian barang berjalan atau tidak.
- Penyaringan barang berdasarkan kategori dan kondisi berjalan atau tidak.
- Penyaringan berdasarkan harga termurah dan termahal berjalan atau tidak.
- Tombol untuk membatalkan penyaringan berjalan atau tidak.
- Halaman detail barang tampil dengan benar, termasuk alamat toko penjual
  apabila penjual mengisinya. Alamat toko boleh kosong, jadi barang tetap
  boleh tampil walaupun alamat toko belum diisi.

Yang harus diserahkan:

- Foto layar atau video saat mencoba halaman katalog dan detail barang.
- Tulisan untuk laporan tentang halaman katalog dan penyaringan barang.

Lokasi file bagian ini (untuk yang membuka kode aplikasi):

- Halaman katalog pembeli: `src/app/(pembeli)/katalog.tsx`
- Halaman detail barang pembeli: `src/app/(pembeli)/produk/[id].tsx`
- Tampilan kartu barang: `src/components/BarangCard.tsx`
- Jendela penyaringan harga: `src/components/PriceFilterModal.tsx`
- Pilihan penyaringan: `src/components/FilterChip.tsx`
- Pemberitahuan penyaringan aktif: `src/components/ActiveFilterBanner.tsx`

## 2. Salma Zaidah — Keranjang, Cara Memesan, dan Pesanan Pembeli

Bagian ini adalah bagian belanja. Pembeli memasukkan barang ke keranjang,
mengatur jumlahnya, mengisi alamat dan cara membayar, lalu pesanannya dibuat.
Setelah pesanan berhasil dibuat, jumlah barang yang tersedia harus berkurang
dengan sendirinya.

Yang perlu dicoba:

- Menambah barang ke keranjang.
- Mengubah jumlah barang, dan jumlahnya tidak boleh lebih banyak daripada
  stok yang tersedia.
- Menghapus barang dari keranjang.
- Total harga yang tampil sudah benar.
- Pesanan berhasil dibuat setelah pembeli menekan tombol pesan.
- Jumlah stok barang berkurang setelah pesanan dibuat.
- Status pesanan yang dilihat pembeli sudah benar.

Yang harus diserahkan:

- Foto layar atau video saat mencoba keranjang sampai pesanan berhasil dibuat.
- Tulisan untuk laporan tentang keranjang belanja dan cara memesan barang.

Lokasi file bagian ini (untuk yang membuka kode aplikasi):

- Pengaturan isi keranjang: `src/context/CartContext.tsx`
- Halaman keranjang: `src/app/(pembeli)/keranjang.tsx`
- Halaman cara memesan: `src/app/(pembeli)/checkout.tsx`
- Halaman pesanan berhasil: `src/app/(pembeli)/pesanan-berhasil.tsx`
- Halaman pesanan pembeli: `src/app/(pembeli)/pesanan.tsx`
- Aturan pengisian untuk pembeli: `src/lib/buyerValidation.ts`

## 3. Slamet Akmal — Penjual Menambah dan Mengelola Barang

Bagian ini adalah bagian penjual. Penjual memotret barangnya langsung dari
kamera ponsel atau memilih foto dari galeri, mengisi keterangan barang, lalu
menyimpannya. Barang yang disimpan akan tampil di halaman katalog. Penjual
juga bisa mengubah atau menghapus barang miliknya sendiri.

Yang perlu dicoba:

- Memotret barang langsung dari kamera ponsel.
- Memilih foto barang dari galeri.
- Tampilan foto sebelum disimpan sudah benar.
- Foto berhasil tersimpan di tempat penyimpanan foto daring yang dipakai
  aplikasi.
- Harga tidak boleh nol dan tidak boleh minus.
- Jumlah stok tidak boleh minus.
- Tambah barang, ubah barang, dan hapus barang milik sendiri berjalan dengan
  benar.

Yang harus diserahkan:

- Foto layar atau video saat mencoba menambah barang sampai barangnya tampil
  di katalog.
- Tulisan untuk laporan tentang cara penjual menambah barang dan mengambil
  fotonya.

Lokasi file bagian ini (untuk yang membuka kode aplikasi):

- Halaman menjual barang: `src/app/(penjual)/jual.tsx`
- Formulir tambah dan ubah barang: `src/app/(penjual)/produk-form.tsx`
- Halaman barang-barang milik penjual: `src/app/(penjual)/katalog.tsx`
- Halaman detail barang penjual: `src/app/(penjual)/produk/[id].tsx`
- Bagian kamera: `src/lib/camera/`
- Penyimpanan foto yang baru diambil: `src/lib/capturedPhotoStore.ts`
- Pengiriman foto ke tempat penyimpanan: `src/lib/storage.ts`
- Aturan pengisian formulir barang: `src/lib/validation.ts`

## 4. Haidar Habibi Al Farisi — Akun, Pesanan Penjual, dan Pemeriksaan Akhir

Bagian ini mencakup masuk dan daftar akun, halaman akun, serta pesanan yang
masuk ke penjual. Satu akun bisa dipakai sebagai penjual sekaligus pembeli,
dan pengguna bisa berpindah antara kedua mode itu dari halaman akun.

Yang perlu dicoba:

- Daftar akun baru dan masuk dengan akun yang sudah ada.
- Satu akun bisa dipakai sebagai penjual sekaligus pembeli.
- Berpindah dari mode pembeli ke mode penjual, dan sebaliknya, dari halaman
  akun.
- Penjual bisa mengubah status pesanan yang masuk:
  "Menunggu Pembayaran" menjadi "Diproses", lalu menjadi "Selesai".
- Pengaturan penghubung aplikasi ke layanannya (tempat data dan foto
  disimpan secara daring) sudah benar. Pengaturan ini sudah selesai dan
  sudah diperiksa.

Yang harus diserahkan:

- Foto layar atau video saat mencoba daftar, masuk, berpindah mode, dan
  mengubah status pesanan sebagai penjual.
- Gabungan tulisan laporan dari semua anggota menjadi satu laporan akhir.
- Gabungan bahan presentasi menjadi satu bahan presentasi akhir.

Tugas tambahan Haidar sebagai penanggung jawab pemeriksaan akhir:

- Memastikan aplikasi bisa dibuka dan tidak ada kesalahan saat dijalankan.
- Memastikan semua bagian sudah tergabung dan bisa dipakai bersama-sama
  dalam satu aplikasi.
- Memastikan laporan akhir dan bahan presentasi akhir sudah lengkap.

Lokasi file bagian ini (untuk yang membuka kode aplikasi):

- Pengaturan akun yang sedang masuk: `src/context/AuthContext.tsx`
- Halaman masuk: `src/app/(auth)/login.tsx`
- Halaman daftar: `src/app/(auth)/register.tsx`
- Halaman akun pembeli: `src/app/(pembeli)/akun.tsx`
- Halaman akun penjual: `src/app/(penjual)/akun.tsx`
- Halaman pesanan masuk penjual: `src/app/(penjual)/pesanan.tsx`
- Penghubung ke layanan daring aplikasi: `src/lib/supabase.ts`
- Susunan tabel tempat data disimpan: `supabase/schema.sql`
- Susunan menu bagian bawah aplikasi: file `_layout.tsx` di folder penjual
  dan pembeli

## Kesepakatan Bersama

1. Setiap orang hanya mengubah file bagiannya sendiri.
2. Bagian yang dipakai bersama-sama, seperti tombol, kolom isian, dan menu
   bawah aplikasi, tidak diubah sendiri-sendiri. Kalau perlu diubah,
   dibicarakan dulu dengan Haidar.
3. Setiap orang mengumpulkan:
   - Hasil percobaan bagiannya di ponsel asli atau di tampilan ponsel pada
     komputer, dan memastikan bagiannya berjalan dengan benar.
   - Perbaikan atas kesalahan yang ditemukan di bagiannya sendiri.
   - Foto layar atau video sebagai bukti bagiannya sudah dicoba.
   - Tulisan untuk laporan sesuai bagiannya masing-masing.
4. Urutan pekerjaan:
   1. Masing-masing mencoba bagiannya sendiri.
   2. Memperbaiki kesalahan yang ditemukan.
   3. Semua bagian digabungkan menjadi satu aplikasi utuh.
   4. Berlatih presentasi, masing-masing membawakan bagiannya sendiri.
