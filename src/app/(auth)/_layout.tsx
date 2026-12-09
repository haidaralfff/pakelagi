// Layout grup rute autentikasi (Login dan Daftar) tanpa header bawaan dan tanpa Bottom Tab Bar.
// Sesuai DESIGN.md Bagian 6, tab bar disembunyikan pada layar auth agar fokus pada formulir akun.

import { Stack } from 'expo-router';
import React from 'react';

import { colors } from '@/theme/tokens';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bgBase },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}
