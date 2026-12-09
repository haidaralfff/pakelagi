// Helper untuk membuka chat WhatsApp ke penjual dari halaman Detail Barang (B05) dan Pesanan Saya (B10).
// Menormalkan format nomor telepon Indonesia dan memberi pemberitahuan ramah bila nomor belum tersedia.

import { Alert, Linking, Platform } from 'react-native';

export interface OpenSellerWhatsAppParams {
  sellerName: string;
  phone: string | null | undefined;
  message: string;
}

// Ubah nomor HP lokal (contoh: 0812-3456-7890) menjadi format internasional WhatsApp (6281234567890)
function normalizeIndonesianPhone(rawPhone: string): string {
  const digitsOnly = rawPhone.replace(/\D/g, '');
  if (!digitsOnly) {
    return '';
  }
  if (digitsOnly.startsWith('0')) {
    return `62${digitsOnly.slice(1)}`;
  }
  if (digitsOnly.startsWith('8')) {
    return `62${digitsOnly}`;
  }
  return digitsOnly;
}

// Tampilkan pesan pemberitahuan yang bekerja di Android, iOS, maupun Web
function showInfoMessage(title: string, message: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

// Buka tautan wa.me untuk menghubungi penjual secara langsung
export async function openSellerWhatsApp({
  sellerName,
  phone,
  message,
}: OpenSellerWhatsAppParams): Promise<void> {
  const normalizedPhone = phone ? normalizeIndonesianPhone(phone) : '';

  if (!normalizedPhone) {
    showInfoMessage(
      'Nomor WhatsApp Belum Tersedia',
      `Penjual ${sellerName} belum mencantumkan nomor HP/WhatsApp pada profil tokonya.`
    );
    return;
  }

  const encodedText = encodeURIComponent(message);
  const url = `https://wa.me/${normalizedPhone}?text=${encodedText}`;

  try {
    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      showInfoMessage(
        'Tidak Dapat Membuka WhatsApp',
        `Hubungi ${sellerName} secara manual di nomor ${phone}.`
      );
      return;
    }
    await Linking.openURL(url);
  } catch {
    showInfoMessage(
      'Gagal Membuka WhatsApp',
      `Pastikan aplikasi WhatsApp atau browser tersedia untuk menghubungi ${sellerName}.`
    );
  }
}
