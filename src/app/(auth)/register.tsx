// Layar Daftar & Pilih Role (A02_Daftar_Pilih_Role) untuk membuat akun Penjual atau Pembeli.
// Mengirim metadata nama, role, dan no_hp opsional ke supabase.auth.signUp agar trigger public.profiles terisi otomatis.

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useRef, useState, type ComponentRef } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, InputField } from '@/components';
import { useAuth, type UserRole } from '@/context/AuthContext';
import { colors, layout, radius, spacing, typography } from '@/theme/tokens';

// Validasi format email dasar sebelum dikirim ke Supabase Auth
function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

// Validasi nomor HP: hanya karakter nomor wajar dengan jumlah digit asli 8–15 angka
function isValidPhoneNumber(value: string): boolean {
  const trimmed = value.trim();
  if (!/^[0-9+\-\s]+$/.test(trimmed)) {
    return false;
  }
  const digitCount = trimmed.replace(/\D/g, '').length;
  return digitCount >= 8 && digitCount <= 15;
}

// Konfigurasi dua kartu peran akun sesuai spesifikasi DESIGN.md
interface RoleOption {
  value: UserRole;
  title: string;
  description: string;
  icon: 'storefront-outline' | 'bag-handle-outline';
}

const ROLE_OPTIONS: readonly RoleOption[] = [
  {
    value: 'penjual',
    title: 'Penjual',
    description: 'Jual barang preloved dengan foto kamera asli',
    icon: 'storefront-outline',
  },
  {
    value: 'pembeli',
    title: 'Pembeli',
    description: 'Cari barang pilihan sesuai kondisi & harga',
    icon: 'bag-handle-outline',
  },
];

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signUp } = useAuth();

  // Ref untuk gulir otomatis ke banner error/sukses dan perpindahan fokus antar input
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const emailInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const noHpInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  // State pilihan peran dan input formulir pendaftaran
  const [selectedRole, setSelectedRole] = useState<UserRole>('penjual');
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [noHp, setNoHp] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // State pesan validasi per field, error server, dan info verifikasi email
  const [namaError, setNamaError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [noHpError, setNoHpError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(
    null
  );

  // Kembali ke layar sebelumnya atau arahkan ke Login jika riwayat kosong
  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/login');
    }
  };

  // Validasi form dan daftarkan akun baru ke Supabase Auth
  const handleRegister = async () => {
    // Cegah pengiriman ganda ketika permintaan sebelumnya masih berjalan
    if (submitting) {
      return;
    }

    Keyboard.dismiss();
    setFormError(null);
    setVerificationNotice(null);

    let hasValidationError = false;
    const trimmedNama = nama.trim();
    const trimmedEmail = email.trim();
    const trimmedNoHp = noHp.trim();

    if (!trimmedNama) {
      setNamaError(
        selectedRole === 'penjual'
          ? 'Nama toko atau penjual wajib diisi.'
          : 'Nama lengkap wajib diisi.'
      );
      hasValidationError = true;
    } else {
      setNamaError(undefined);
    }

    if (!trimmedEmail) {
      setEmailError('Email wajib diisi.');
      hasValidationError = true;
    } else if (!isValidEmail(trimmedEmail)) {
      setEmailError('Masukkan alamat email yang valid.');
      hasValidationError = true;
    } else {
      setEmailError(undefined);
    }

    if (!password) {
      setPasswordError('Kata sandi wajib diisi.');
      hasValidationError = true;
    } else if (password.length < 6) {
      setPasswordError('Kata sandi minimal 6 karakter.');
      hasValidationError = true;
    } else {
      setPasswordError(undefined);
    }

    // Nomor HP bersifat opsional, namun jika diisi pastikan jumlah digit asli 8–15 angka
    if (trimmedNoHp && !isValidPhoneNumber(trimmedNoHp)) {
      setNoHpError('Masukkan nomor HP yang valid (8–15 angka).');
      hasValidationError = true;
    } else {
      setNoHpError(undefined);
    }

    if (hasValidationError) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUp({
        nama: trimmedNama,
        email: trimmedEmail,
        password,
        role: selectedRole,
        noHp: trimmedNoHp || undefined,
      });

      if (result.error) {
        setFormError(result.error);
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }

      // Jika proyek Supabase mewajibkan konfirmasi email, tampilkan pesan sukses dan kosongkan sandi
      if (result.needsEmailVerification) {
        setPassword('');
        setVerificationNotice(
          'Akun berhasil dibuat. Cek kotak masuk email Anda untuk konfirmasi, lalu masuk kembali.'
        );
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      }
      // Jika sesi langsung aktif, navigation guard di _layout.tsx otomatis mengarahkan sesuai role
    } finally {
      setSubmitting(false);
    }
  };

  const isSeller = selectedRole === 'penjual';

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header atas dengan tombol kembali arrow-back dan judul Daftar Akun */}
      <View style={[styles.headerBar, { paddingTop: insets.top + spacing.xs }]}>
        <Pressable
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke halaman masuk"
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Buat Akun</Text>
      </View>

      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + spacing.xl },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mainContent}>
          {/* Bagian pilihan kartu peran akun: Penjual vs Pembeli */}
          <View style={styles.roleSection}>
            <View style={styles.sectionLabelRow}>
              <Ionicons
                name="people-outline"
                size={16}
                color={colors.textSecondary}
              />
              <Text style={styles.sectionLabel}>Anda mendaftar sebagai?</Text>
            </View>
            <View style={styles.roleRow}>
              {ROLE_OPTIONS.map((option) => {
                const isSelected = selectedRole === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => {
                      setSelectedRole(option.value);
                      if (namaError) setNamaError(undefined);
                      if (formError) setFormError(null);
                      if (verificationNotice) setVerificationNotice(null);
                    }}
                    disabled={submitting}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Pilih peran ${option.title}`}
                    style={({ pressed }) => [
                      styles.roleCard,
                      isSelected
                        ? styles.roleCardSelected
                        : styles.roleCardDefault,
                      pressed && !submitting && styles.pressed,
                    ]}
                  >
                    <View style={styles.roleCardTop}>
                      <View
                        style={[
                          styles.roleIconBox,
                          isSelected
                            ? styles.roleIconBoxSelected
                            : styles.roleIconBoxDefault,
                        ]}
                      >
                        <Ionicons
                          name={option.icon}
                          size={20}
                          color={
                            isSelected ? colors.onPrimary : colors.textSecondary
                          }
                        />
                      </View>

                      {isSelected ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={22}
                          color={colors.primary}
                        />
                      ) : (
                        <View style={styles.radioUnselected} />
                      )}
                    </View>

                    <Text
                      style={[
                        styles.roleTitle,
                        isSelected && styles.roleTitleSelected,
                      ]}
                    >
                      {option.title}
                    </Text>
                    <Text
                      style={[
                        styles.roleDescription,
                        isSelected && styles.roleDescriptionSelected,
                      ]}
                    >
                      {option.description}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Banner error apabila pendaftaran ditolak oleh server */}
          {formError ? (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Ionicons
                name="alert-circle-outline"
                size={18}
                color={colors.error}
              />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          ) : null}

          {/* Banner sukses bila Supabase meminta verifikasi email terlebih dahulu */}
          {verificationNotice ? (
            <View style={styles.successBanner} accessibilityRole="alert">
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color={colors.success}
              />
              <View style={styles.successBannerBody}>
                <Text style={styles.successBannerText}>
                  {verificationNotice}
                </Text>
                <Pressable
                  onPress={() => router.replace('/(auth)/login')}
                  style={styles.successBannerAction}
                >
                  <Text style={styles.successBannerLink}>
                    Ke Halaman Masuk
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Formulir data akun baru */}
          <View style={styles.form}>
            <InputField
              label={isSeller ? 'Nama Toko / Penjual' : 'Nama Lengkap'}
              leftIcon={isSeller ? 'storefront-outline' : 'person-outline'}
              placeholder={
                isSeller
                  ? 'Contoh: Toko Preloved Rina'
                  : 'Contoh: Budi Santoso'
              }
              value={nama}
              onChangeText={(text) => {
                setNama(text);
                if (namaError) setNamaError(undefined);
                if (formError) setFormError(null);
              }}
              error={namaError}
              autoCapitalize="words"
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => emailInputRef.current?.focus()}
              editable={!submitting}
            />

            <InputField
              ref={emailInputRef}
              label="Email"
              leftIcon="mail-outline"
              placeholder="nama@email.com"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (emailError) setEmailError(undefined);
                if (formError) setFormError(null);
              }}
              error={emailError}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => passwordInputRef.current?.focus()}
              editable={!submitting}
            />

            <InputField
              ref={passwordInputRef}
              label="Kata Sandi"
              leftIcon="lock-closed-outline"
              placeholder="Minimal 6 karakter"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (passwordError) setPasswordError(undefined);
                if (formError) setFormError(null);
              }}
              error={passwordError}
              helperText="Gunakan minimal 6 karakter agar akun tetap aman."
              secureTextToggle
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              // Hindari overlay Strong Password iOS yang sering mengunci ketikan manual saat daftar
              textContentType={
                Platform.OS === 'ios' ? 'oneTimeCode' : 'newPassword'
              }
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => noHpInputRef.current?.focus()}
              editable={!submitting}
            />

            <InputField
              ref={noHpInputRef}
              label="Nomor HP / WhatsApp (Opsional)"
              leftIcon="call-outline"
              placeholder="Contoh: 081234567890"
              value={noHp}
              onChangeText={(text) => {
                setNoHp(text);
                if (noHpError) setNoHpError(undefined);
                if (formError) setFormError(null);
              }}
              error={noHpError}
              helperText={
                isSeller
                  ? 'Dipakai pembeli untuk menghubungi toko Anda lewat WhatsApp.'
                  : 'Memudahkan penjual berkoordinasi saat pengantaran atau COD.'
              }
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              returnKeyType="done"
              onSubmitEditing={handleRegister}
              editable={!submitting}
            />

            <Button
              label={
                isSeller
                  ? 'Daftar sebagai Penjual'
                  : 'Daftar sebagai Pembeli'
              }
              leftIcon={isSeller ? 'storefront-outline' : 'bag-handle-outline'}
              onPress={handleRegister}
              loading={submitting}
              fullWidth
              style={styles.submitButton}
            />
          </View>
        </View>

        {/* Tautan kembali ke halaman masuk bagi pengguna yang sudah memiliki akun */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Sudah punya akun?</Text>
          <Pressable
            onPress={() => router.replace('/(auth)/login')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Masuk"
            style={({ pressed }) => [
              styles.footerLinkButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.footerLink}>Masuk</Text>
            <Ionicons
              name="arrow-forward"
              size={15}
              color={colors.primary}
            />
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.sm,
    gap: spacing.xxs,
    backgroundColor: colors.bgBase,
  },
  backButton: {
    width: layout.iconButtonSize,
    height: layout.iconButtonSize,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing.xs,
    justifyContent: 'space-between',
    gap: spacing.xl,
  },
  mainContent: {
    gap: spacing.lg,
  },
  roleSection: {
    gap: spacing.xs,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionLabel: {
    ...typography.label,
    color: colors.textPrimary,
  },
  roleRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  roleCard: {
    flex: 1,
    borderRadius: radius.lg,
    padding: 14,
    gap: spacing.xs,
  },
  roleCardDefault: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.borderControl,
  },
  roleCardSelected: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  roleCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  roleIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleIconBoxDefault: {
    backgroundColor: colors.bgSubtle,
  },
  roleIconBoxSelected: {
    backgroundColor: colors.primary,
  },
  radioUnselected: {
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderControl,
  },
  roleTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  roleTitleSelected: {
    color: colors.onPrimarySoft,
  },
  roleDescription: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  roleDescriptionSelected: {
    color: colors.onPrimarySoft,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.errorSoft,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
  },
  errorBannerText: {
    ...typography.caption,
    color: colors.onErrorSoft,
    flex: 1,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.successSoft,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
  },
  successBannerBody: {
    flex: 1,
    gap: spacing.xs,
  },
  successBannerText: {
    ...typography.caption,
    color: colors.onPrimarySoft,
  },
  successBannerAction: {
    alignSelf: 'flex-start',
  },
  successBannerLink: {
    ...typography.label,
    color: colors.primary,
  },
  form: {
    gap: spacing.md,
  },
  submitButton: {
    marginTop: spacing.xxs,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.xs,
  },
  footerText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  footerLinkButton: {
    minHeight: layout.iconButtonSize,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  footerLink: {
    ...typography.cardTitle,
    color: colors.primary,
  },
  pressed: {
    opacity: 0.72,
  },
});
