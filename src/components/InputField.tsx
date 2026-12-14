// Komponen kotak input teks PakeLagi (tinggi 52dp, radius 12px).
// Mendukung state default, focused (border hijau), error (border merah + ikon peringatan),
// awalan teks (misal "Rp"), ikon kiri, serta tombol tampil/sembunyikan kata sandi.

import { Ionicons } from '@expo/vector-icons';
import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
} from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import {
  colors,
  fontFamilies,
  layout,
  radius,
  spacing,
  typography,
} from '@/theme/tokens';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface InputFieldProps extends Omit<TextInputProps, 'style'> {
  // Label judul kecil di atas kotak input
  label?: string;
  // Pesan kesalahan validasi (jika terisi, border berubah menjadi merah)
  error?: string;
  // Teks petunjuk tambahan di bawah input saat tidak ada error
  helperText?: string;
  // Teks awalan tetap di sebelah kiri nilai input (contoh: "Rp")
  prefixText?: string;
  // Ikon Ionicons opsional di sisi kiri kotak input
  leftIcon?: IoniconName;
  // Ikon Ionicons opsional di sisi kanan kotak input
  rightIcon?: IoniconName;
  // Aksi ketika ikon kanan ditekan
  onRightIconPress?: () => void;
  // Aktifkan tombol mata untuk menampilkan/menyembunyikan kata sandi
  secureTextToggle?: boolean;
  // Varian latar: 'default' putih (form) atau 'subtle' krem hangat (search bar)
  variant?: 'default' | 'subtle';
  // Gaya tambahan untuk wadah luar
  containerStyle?: StyleProp<ViewStyle>;
}

// Tipe instance TextInput untuk React Native 0.88+ agar ref mendukung focus() & blur()
export type InputFieldRef = ComponentRef<typeof TextInput>;

// Mendukung forwardRef agar layar form bisa memindahkan fokus antar input (Next -> input berikutnya)
export const InputField = forwardRef<InputFieldRef, InputFieldProps>(
  function InputField(
    {
      label,
      error,
      helperText,
      prefixText,
      leftIcon,
      rightIcon,
      onRightIconPress,
      secureTextToggle = false,
      secureTextEntry,
      variant = 'default',
      containerStyle,
      editable = true,
      onFocus,
      onBlur,
      ...textInputProps
    },
    ref
  ) {
    // Ref internal ke TextInput agar ketukan pada kotak input langsung memfokuskan kursor
    const innerInputRef = useRef<InputFieldRef>(null);
    useImperativeHandle(ref, () => innerInputRef.current as InputFieldRef);

    // Simpan status fokus agar border otomatis berubah warna menjadi hijau primer
    const [isFocused, setIsFocused] = useState(false);
    // Simpan status visibilitas kata sandi jika secureTextToggle diaktifkan
    const [isPasswordHidden, setIsPasswordHidden] = useState(
      Boolean(secureTextEntry || secureTextToggle)
    );

    const hasError = Boolean(error);

    // Tentukan warna dan ketebalan border sesuai kondisi input
    const borderColor = hasError
      ? colors.error
      : isFocused
        ? colors.primary
        : variant === 'subtle'
          ? colors.borderDivider
          : colors.borderControl;

    const borderWidth = hasError || isFocused ? 1.5 : 1;

    // Warna teks & ikon berubah merah saat validasi gagal agar langsung terlihat
    const iconColor = hasError
      ? colors.error
      : isFocused
        ? colors.primary
        : colors.textSecondary;

    return (
      <View style={[styles.wrapper, containerStyle]}>
        {label ? (
          <Text style={[styles.label, hasError && styles.labelError]}>
            {label}
          </Text>
        ) : null}

        <Pressable
          onPress={() => {
            if (editable) {
              innerInputRef.current?.focus();
            }
          }}
          style={[
            styles.inputContainer,
            variant === 'subtle' ? styles.subtleSurface : styles.defaultSurface,
            { borderColor, borderWidth },
            !editable && styles.disabledContainer,
          ]}
        >
          {leftIcon ? (
            <Ionicons
              name={leftIcon}
              size={18}
              color={iconColor}
              style={styles.leftIcon}
            />
          ) : null}

          {prefixText ? (
            <Text style={[styles.prefixText, hasError && styles.textError]}>
              {prefixText}
            </Text>
          ) : null}

          <TextInput
            ref={innerInputRef}
            {...textInputProps}
            editable={editable}
            secureTextEntry={
              secureTextToggle ? isPasswordHidden : secureTextEntry
            }
            placeholderTextColor={colors.textSecondary}
            onFocus={(event) => {
              setIsFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setIsFocused(false);
              onBlur?.(event);
            }}
            style={[styles.input, hasError && styles.textError]}
          />

          {/* Ikon peringatan merah muncul otomatis saat input memiliki pesan error */}
          {hasError ? (
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={colors.error}
              style={styles.rightIndicator}
            />
          ) : null}

          {/* Tombol tampil/sembunyikan kata sandi dengan area sentuh minimal 44x44dp */}
          {secureTextToggle ? (
            <Pressable
              onPress={() => setIsPasswordHidden((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={
                isPasswordHidden
                  ? 'Tampilkan kata sandi'
                  : 'Sembunyikan kata sandi'
              }
              hitSlop={6}
              style={styles.rightActionButton}
            >
              <Ionicons
                name={isPasswordHidden ? 'eye-outline' : 'eye-off-outline'}
                size={18}
                color={colors.textSecondary}
              />
            </Pressable>
          ) : rightIcon && !hasError ? (
            <Pressable
              onPress={onRightIconPress}
              disabled={!onRightIconPress}
              hitSlop={6}
              style={styles.rightActionButton}
            >
              <Ionicons name={rightIcon} size={18} color={iconColor} />
            </Pressable>
          ) : null}
        </Pressable>

        {/* Tampilkan pesan error di bawah field; jika tidak ada error, tampilkan helperText */}
        {hasError ? (
          <Text style={styles.errorMessage}>{error}</Text>
        ) : helperText ? (
          <Text style={styles.helperMessage}>{helperText}</Text>
        ) : null}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    gap: 6,
  },
  label: {
    ...typography.label,
    color: colors.textPrimary,
  },
  labelError: {
    color: colors.error,
  },
  inputContainer: {
    height: 52,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  defaultSurface: {
    backgroundColor: colors.bgCard,
  },
  subtleSurface: {
    backgroundColor: colors.bgSubtle,
  },
  disabledContainer: {
    opacity: 0.6,
  },
  leftIcon: {
    marginRight: spacing.xs,
  },
  prefixText: {
    ...typography.body,
    fontFamily: fontFamilies.sansSemiBold,
    color: colors.textSecondary,
    marginRight: 6,
  },
  input: {
    ...typography.body,
    flex: 1,
    height: '100%',
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  textError: {
    color: colors.error,
  },
  rightIndicator: {
    marginLeft: spacing.xs,
  },
  rightActionButton: {
    minWidth: layout.iconButtonSize - 8,
    minHeight: layout.iconButtonSize - 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xxs,
    marginRight: -6,
  },
  errorMessage: {
    ...typography.caption,
    color: colors.error,
  },
  helperMessage: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
