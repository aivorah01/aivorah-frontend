/**
 * Shared building blocks for School Admin -> Students (list, Add Existing
 * Student, Student Details): buttons, text field, modal / bottom sheet,
 * banners, chips and status colours. Built on the portal theme tokens
 * (colors.primary is the Aivorah orange in light mode), the portal fonts and
 * spacing scale, so light and dark both work without new palettes.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, Pressable, TextInput, Modal, ScrollView, StyleSheet, Platform, useWindowDimensions,
  type TextInputProps, type ViewStyle, type StyleProp,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import ActivityIndicator from '../../../../components/common/AivorahLoader';
import { useTheme } from '../../../../context/ThemeContext';
import { radius, fonts, spacing } from '../../../../theme';
import type { AppColors } from '../../../../theme';

// ── layout ──────────────────────────────────────────────────────────────
export function useStudentsLayout() {
  const { width } = useWindowDimensions();
  return {
    width,
    isMobile: width < 768,
    isTablet: width >= 768 && width < 1100,
    isDesktop: width >= 1100,
    isTV: width >= 1800, // 10-foot screens: larger targets and type
  };
}

// ── semantic colours ────────────────────────────────────────────────────
export type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export function toneColors(colors: AppColors, isDark: boolean): Record<Tone, { fg: string; bg: string; border: string }> {
  return isDark
    ? {
        success: { fg: '#7BD389', bg: '#1E3A30', border: '#2F5A45' },
        warning: { fg: '#FFD08A', bg: '#3A2C1A', border: '#6B4E22' },
        error: { fg: '#FF9C8A', bg: '#3A2222', border: '#6B3A33' },
        info: { fg: '#8DD1FF', bg: '#1E3550', border: '#2E4E70' },
        neutral: { fg: colors.textMuted, bg: colors.cardHover, border: colors.borderColor },
      }
    : {
        success: { fg: '#1E6B31', bg: '#E5F1DA', border: '#BFDDB0' },
        warning: { fg: '#8A4B00', bg: '#FDF0D5', border: '#F0D49A' },
        error: { fg: '#A32119', bg: '#FBE3E0', border: '#F1BDB6' },
        info: { fg: '#1D5DB5', bg: '#E1EDF7', border: '#BCD4EC' },
        neutral: { fg: colors.textMuted, bg: colors.surfaceSubtle, border: colors.borderColor },
      };
}

export function useTones() {
  const { colors, isDark } = useTheme();
  return useMemo(() => toneColors(colors, isDark), [colors, isDark]);
}

export const STATUS_TONE: Record<string, Tone> = { active: 'success', invited: 'warning', inactive: 'neutral', archived: 'error' };

// ── web focus ring ──────────────────────────────────────────────────────
// The portal draws a blue :focus-visible outline everywhere. Inside these
// screens (marked with SCOPE) the ring is the accent colour, and text fields
// show their own accent border + glow instead of a box outline. Keyboard
// focus stays visible either way.
export const SCOPE = { dataSet: { saStudents: 'true' } } as any;
let focusCssInjected = false;
export function useScopedFocusStyles() {
  useEffect(() => {
    if (Platform.OS !== 'web' || focusCssInjected || typeof document === 'undefined') return;
    focusCssInjected = true;
    const el = document.createElement('style');
    el.setAttribute('data-sa-students-focus', '');
    el.textContent = [
      'body [data-sa-students]{--av-focus:#B84312}',
      'body[data-av-theme="dark"] [data-sa-students]{--av-focus:#A9D5FF}',
      'body[data-av-portal] [data-sa-students] input:focus-visible,body[data-av-portal] [data-sa-students] textarea:focus-visible{outline:none!important}',
    ].join('\n');
    document.head.appendChild(el);
  }, []);
}

// ── button ──────────────────────────────────────────────────────────────
type Variant = 'primary' | 'secondary' | 'destructive' | 'destructiveOutline' | 'ghost';

export function SAButton({
  label, onPress, variant = 'primary', icon, iconRight, loading = false, disabled = false, size = 'md',
  style, testID, accessibilityLabel, fullWidth,
}: {
  label: string; onPress?: () => void; variant?: Variant; icon?: keyof typeof Feather.glyphMap; iconRight?: keyof typeof Feather.glyphMap;
  loading?: boolean; disabled?: boolean; size?: 'md' | 'lg'; style?: StyleProp<ViewStyle>; testID?: string;
  accessibilityLabel?: string; fullWidth?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const { isTV } = useStudentsLayout();
  const tones = useMemo(() => toneColors(colors, isDark), [colors, isDark]);
  const inactive = disabled || loading;

  const palette = {
    primary: { bg: colors.primary, hover: colors.primaryHover, fg: colors.onPrimary, border: colors.primary },
    secondary: { bg: colors.cardDark, hover: colors.cardHover, fg: colors.textHeading, border: colors.borderColor },
    destructive: { bg: tones.error.fg, hover: isDark ? '#FFB4A6' : '#8C1C15', fg: isDark ? '#1A1010' : '#FFFFFF', border: tones.error.fg },
    destructiveOutline: { bg: colors.cardDark, hover: tones.error.bg, fg: tones.error.fg, border: tones.error.border },
    ghost: { bg: 'transparent', hover: colors.cardHover, fg: colors.textMuted, border: 'transparent' },
  }[variant];

  const height = isTV ? 56 : size === 'lg' ? 48 : 44;
  return (
    <Pressable
      testID={testID}
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={(state: any) => [
        {
          minHeight: height, paddingHorizontal: isTV ? 24 : 16, borderRadius: radius.sm, borderWidth: 1,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
          backgroundColor: palette.bg, borderColor: palette.border,
        },
        fullWidth && { alignSelf: 'stretch' },
        !inactive && state.hovered && { backgroundColor: palette.hover },
        !inactive && state.pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 },
        disabled && !loading && { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderColor },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : icon ? (
        <Feather name={icon} size={isTV ? 20 : 16} color={disabled ? colors.textDim : palette.fg} />
      ) : null}
      <Text style={{ fontFamily: fonts.sans, fontSize: isTV ? 18 : 15, fontWeight: '700', color: disabled && !loading ? colors.textDim : palette.fg }} numberOfLines={1}>
        {label}
      </Text>
      {iconRight && !loading && <Feather name={iconRight} size={isTV ? 20 : 16} color={disabled ? colors.textDim : palette.fg} />}
    </Pressable>
  );
}

// ── text field ──────────────────────────────────────────────────────────
export function SATextField({
  label, required, error, hint, icon, style, inputRef, ...input
}: TextInputProps & {
  label: string; required?: boolean; error?: string | null; hint?: string; icon?: keyof typeof Feather.glyphMap;
  style?: StyleProp<ViewStyle>; inputRef?: React.Ref<TextInput>;
}) {
  const { colors, isDark } = useTheme();
  const { isTV } = useStudentsLayout();
  const tones = useMemo(() => toneColors(colors, isDark), [colors, isDark]);
  const [focused, setFocused] = useState(false);
  const borderColor = error ? tones.error.fg : focused ? colors.primary : colors.borderColor;
  const id = useMemo(() => `sa-field-${label.replace(/\W+/g, '-').toLowerCase()}`, [label]);
  return (
    <View style={style}>
      <Text nativeID={`${id}-label`} style={{ fontFamily: fonts.sans, fontSize: isTV ? 17 : 14, fontWeight: '700', color: colors.textHeading, marginBottom: 6 }}>
        {label}{required ? <Text style={{ color: colors.primary }}> *</Text> : null}
      </Text>
      <View
        style={[
          {
            flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: isTV ? 56 : 48, paddingHorizontal: 14,
            borderRadius: radius.sm, borderWidth: focused || error ? 2 : 1, borderColor, backgroundColor: colors.cardDark,
          },
          focused && !error && { shadowColor: colors.primary, shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
          input.editable === false && { backgroundColor: colors.surfaceSubtle },
        ]}
      >
        {icon && <Feather name={icon} size={18} color={focused ? colors.primary : colors.textDim} />}
        <TextInput
          ref={inputRef}
          placeholderTextColor={colors.textDim}
          accessibilityLabel={label}
          aria-labelledby={`${id}-label`}
          aria-invalid={!!error}
          {...input}
          onFocus={(e) => { setFocused(true); input.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); input.onBlur?.(e); }}
          style={[
            { flex: 1, minWidth: 0, fontFamily: fonts.sans, fontSize: isTV ? 18 : 15, color: colors.textMain, paddingVertical: 10 },
            Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
          ]}
        />
      </View>
      {error ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }} accessibilityLiveRegion="polite">
          <Feather name="alert-circle" size={14} color={tones.error.fg} />
          <Text style={{ fontFamily: fonts.sans, fontSize: 14, color: tones.error.fg, flexShrink: 1 }}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={{ fontFamily: fonts.sans, fontSize: 14, color: colors.textDim, marginTop: 6 }}>{hint}</Text>
      ) : null}
    </View>
  );
}

// ── banner ──────────────────────────────────────────────────────────────
export function SABanner({ tone, title, children, icon, style }: {
  tone: Tone; title: string; children?: React.ReactNode; icon?: keyof typeof Feather.glyphMap; style?: StyleProp<ViewStyle>;
}) {
  const t = useTones()[tone];
  const { colors } = useTheme();
  const glyph = icon || ({ success: 'check-circle', warning: 'alert-triangle', error: 'alert-octagon', info: 'info', neutral: 'info' } as const)[tone];
  return (
    <View
      accessibilityRole={tone === 'error' || tone === 'warning' ? 'alert' : undefined}
      style={[{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: radius.sm, borderWidth: 1, borderColor: t.border, backgroundColor: t.bg }, style]}
    >
      <Feather name={glyph} size={20} color={t.fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text style={{ fontFamily: fonts.sans, fontSize: 15, fontWeight: '700', color: t.fg }}>{title}</Text>
        {typeof children === 'string'
          ? <Text style={{ fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.textMuted }}>{children}</Text>
          : children}
      </View>
    </View>
  );
}

// ── badge / pill ────────────────────────────────────────────────────────
export function SABadge({ tone, label, icon, dot }: { tone: Tone; label: string; icon?: keyof typeof Feather.glyphMap; dot?: boolean }) {
  const t = useTones()[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, backgroundColor: t.bg, borderWidth: 1, borderColor: t.border }}>
      {dot && <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: t.fg }} />}
      {icon && <Feather name={icon} size={13} color={t.fg} />}
      <Text style={{ fontFamily: fonts.sans, fontSize: 13, fontWeight: '700', color: t.fg }}>{label}</Text>
    </View>
  );
}

// ── choice chips (grade, section, curriculum) ───────────────────────────
export function SAChips({ label, options, value, onChange, required, error }: {
  label: string; options: string[]; value: string; onChange: (v: string) => void; required?: boolean; error?: string | null;
}) {
  const { colors, isDark } = useTheme();
  const tones = useMemo(() => toneColors(colors, isDark), [colors, isDark]);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={{ fontFamily: fonts.sans, fontSize: 14, fontWeight: '700', color: colors.textHeading, marginBottom: 8 }}>
        {label}{required ? <Text style={{ color: colors.primary }}> *</Text> : null}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => {
          const on = o === value;
          return (
            <Pressable
              key={o}
              onPress={() => onChange(on && !required ? '' : o)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={(s: any) => [
                { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.full, borderWidth: 1,
                  borderColor: on ? colors.primary : colors.borderColor, backgroundColor: on ? colors.primary : colors.cardDark },
                !on && s.hovered && { backgroundColor: colors.cardHover },
              ]}
            >
              <Text style={{ fontFamily: fonts.sans, fontSize: 14, fontWeight: '700', color: on ? colors.onPrimary : colors.textMuted }}>{o}</Text>
            </Pressable>
          );
        })}
      </View>
      {!!error && <Text style={{ fontFamily: fonts.sans, fontSize: 14, color: tones.error.fg, marginTop: 6 }}>{error}</Text>}
    </View>
  );
}

// ── modal / bottom sheet ────────────────────────────────────────────────
// Centred card (max width) on tablet/desktop, bottom sheet on phones. The
// body scrolls; the footer stays visible so buttons are never clipped.
// Escape closes it on web; React Native Web's Modal keeps focus inside.
export function SAModal({
  visible, onClose, title, subtitle, icon, iconTone = 'info', children, footer, maxWidth = 560, testID, dismissable = true,
}: {
  visible: boolean; onClose: () => void; title: string; subtitle?: string; icon?: keyof typeof Feather.glyphMap; iconTone?: Tone;
  children: React.ReactNode; footer?: React.ReactNode; maxWidth?: number; testID?: string; dismissable?: boolean;
}) {
  const { colors, isDark } = useTheme();
  const { isMobile, isTV } = useStudentsLayout();
  const tones = useMemo(() => toneColors(colors, isDark), [colors, isDark]);
  const styles = useMemo(() => modalStyles(colors), [colors]);
  useScopedFocusStyles();

  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined' || !dismissable) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, onClose, dismissable]);

  const titleId = `sa-modal-${title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    // One animation for both layouts: switching animationType while open (a phone
    // rotating past the breakpoint) left React Native Web's sheet stranded off-screen.
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismissable ? onClose : () => {}}>
      <View style={[styles.overlay, isMobile && styles.overlayMobile]} {...SCOPE}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismissable ? onClose : undefined} accessibilityLabel="Close dialog" accessible={false} />
        <View
          testID={testID}
          role="dialog"
          aria-modal
          aria-labelledby={titleId}
          style={[styles.card, { maxWidth: isTV ? maxWidth * 1.25 : maxWidth }, isMobile && styles.sheet]}
        >
          {isMobile && <View style={styles.grabber} />}
          <View style={styles.header}>
            {icon && (
              <View style={[styles.iconWrap, { backgroundColor: tones[iconTone].bg }]}>
                <Feather name={icon} size={22} color={tones[iconTone].fg} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text nativeID={titleId} style={[styles.title, isTV && { fontSize: 28 }]} accessibilityRole="header">{title}</Text>
              {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
            </View>
            {dismissable && (
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}
                style={(s: any) => [styles.close, s.hovered && { backgroundColor: colors.cardHover }]}>
                <Feather name="x" size={20} color={colors.textDim} />
              </Pressable>
            )}
          </View>
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer && <View style={[styles.footer, isMobile && styles.footerMobile]}>{footer}</View>}
        </View>
      </View>
    </Modal>
  );
}

function modalStyles(colors: AppColors) {
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(20,12,6,0.55)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
    overlayMobile: { justifyContent: 'flex-end', padding: 0 },
    card: {
      width: '100%', maxHeight: '90%', backgroundColor: colors.cardDark, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderColor,
      shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12, overflow: 'hidden',
    },
    sheet: { maxWidth: '100%' as any, maxHeight: '92%', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
    grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.borderColor, marginTop: 10 },
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingHorizontal: spacing.xxl, paddingTop: spacing.xxl, paddingBottom: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.borderColor },
    iconWrap: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '700', color: colors.textHeading },
    subtitle: { fontFamily: fonts.sans, fontSize: 15, color: colors.textMuted, marginTop: 4, lineHeight: 21 },
    close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    body: { flexGrow: 0 },
    bodyContent: { padding: spacing.xxl, gap: spacing.lg },
    footer: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10, paddingHorizontal: spacing.xxl, paddingVertical: spacing.lg, borderTopWidth: 1, borderTopColor: colors.borderColor, backgroundColor: colors.cardDark },
    // nowrap: a wrapping column sizes each line to its content, so buttons would not stretch.
    footerMobile: { flexDirection: 'column-reverse', flexWrap: 'nowrap', alignItems: 'stretch', paddingBottom: spacing.xxl },
  });
}

// ── avatar initials ─────────────────────────────────────────────────────
export function initials(name: string | null | undefined): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts.length === 1 ? parts[0].slice(0, 2) : `${parts[0][0]}${parts[parts.length - 1][0]}`).toUpperCase();
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navActiveBg, flexShrink: 0 }}>
      <Text style={{ fontFamily: fonts.serif, fontSize: Math.round(size * 0.38), fontWeight: '700', color: colors.navActiveText }}>{initials(name)}</Text>
    </View>
  );
}
