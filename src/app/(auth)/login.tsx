// Layar Login (A01_Login) untuk masuk ke aplikasi PakeLagi menggunakan Supabase Auth.
// Menampilkan logo brand 96x96dp rata tengah, form email & kata sandi, info peran, dan tautan ke Daftar.

import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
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
import { useAuth } from '@/context/AuthContext';
import { colors, fontFamilies, layout, radius, spacing, typography } from '@/theme/tokens';

// Muat logo brand PakeLagi secara lokal agar langsung tampil tanpa jeda
const brandLogoSource = require('../../../assets/images/brand-logo.png');

// Validasi sederhana format email sebelum mengirim permintaan ke server
function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();

  // Ref untuk gulir otomatis ke pesan error dan pindah fokus dari Email ke Kata Sandi
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  // State input formulir login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // State pesan error per field dan error umum dari Supabase Auth
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);

  // Validasi dan proses masuk ke akun Supabase
  const handleLogin = async () => {
    // Cegah pengiriman ganda ketika proses masuk masih berjalan
    if (submitting) {
      return;
    }

    Keyboard.dismiss();
    setFormError(null);

    let hasValidationError = false;
    const trimmedEmail = email.trim();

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
    } else {
      setPasswordError(undefined);
    }

    if (hasValidationError) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    setSubmitting(true);
    try {
      const result = await signIn(trimmedEmail, password);

      if (result.error) {
        setFormError(result.error);
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      }
      // Jika login berhasil, navigation guard di _layout.tsx otomatis mengarahkan sesuai role
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + spacing.xxl,
            paddingBottom: insets.bottom + spacing.xl,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mainContent}>
          {/* Header rata tengah: Logo Brand 96x96dp tanpa kotak latar + judul & subjudul */}
          <View style={styles.header}>
            <Image
              source={brandLogoSource}
              style={styles.logo}
              contentFit="contain"
              accessibilityLabel="Logo PakeLagi"
            />
            <Text style={styles.title}>Masuk ke PakeLagi</Text>
            <Text style={styles.subtitle}>
              Temukan pakaian, sepatu, dan aksesoris preloved dengan foto asli
              langsung dari kamera penjual.
            </Text>
          </View>

          {/* Banner peringatan apabila proses masuk gagal */}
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

          {/* Formulir Email & Kata Sandi */}
          <View style={styles.form}>
            <InputField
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
              placeholder="Masukkan kata sandi"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (passwordError) setPasswordError(undefined);
                if (formError) setFormError(null);
              }}
              error={passwordError}
              secureTextToggle
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={handleLogin}
              editable={!submitting}
            />

            <Button
              label="Masuk"
              leftIcon="log-in-outline"
              onPress={handleLogin}
              loading={submitting}
              fullWidth
              style={styles.submitButton}
            />
          </View>

          {/* Kotak informasi ringkas 2 peran akun sesuai rancangan A01_Login */}
          <View style={styles.roleInfoCard}>
            <Text style={styles.roleInfoTitle}>Satu aplikasi, dua peran</Text>
            <View style={styles.roleInfoRow}>
              <View style={styles.roleInfoIcon}>
                <Ionicons
                  name="storefront-outline"
                  size={15}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.roleInfoText}>
                Penjual: potret barang langsung dan kelola stok toko dengan
                mudah.
              </Text>
            </View>
            <View style={styles.roleInfoRow}>
              <View style={styles.roleInfoIcon}>
                <Ionicons
                  name="bag-handle-outline"
                  size={15}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.roleInfoText}>
                Pembeli: pilih barang kurasi sesuai kondisi dan anggaran Anda.
              </Text>
            </View>
          </View>
        </View>

        {/* Tautan menuju layar pendaftaran akun baru */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Belum punya akun?</Text>
          <Pressable
            onPress={() => router.push('/(auth)/register')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Daftar sekarang"
            style={({ pressed }) => [
              styles.footerLinkButton,
              pressed && styles.linkPressed,
            ]}
          >
            <Text style={styles.footerLink}>Daftar sekarang</Text>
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
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: layout.screenMargin,
    justifyContent: 'space-between',
    gap: spacing.xl,
  },
  mainContent: {
    gap: spacing.lg,
  },
  header: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  logo: {
    width: 96,
    height: 96,
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.screenTitle,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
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
  form: {
    gap: spacing.md,
  },
  submitButton: {
    marginTop: spacing.xxs,
  },
  roleInfoCard: {
    backgroundColor: colors.bgSubtle,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  roleInfoTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    marginBottom: spacing.xxs,
  },
  roleInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  roleInfoIcon: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  roleInfoText: {
    ...typography.body,
    color: colors.textSecondary,
    flex: 1,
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
    fontFamily: fontFamilies.sansSemiBold,
    color: colors.primary,
  },
  linkPressed: {
    opacity: 0.7,
  },
});
