import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../../../context/ThemeContext';
import { radius, fonts } from '../../../../theme';
import type { AppColors } from '../../../../theme';
import { useStudentsLayout } from '../ui/StudentsUi';

export const PAGE_SIZES = [10, 25, 50];

/** Page numbers to show: first, last, current ±1, with gaps as null. */
export function pageItems(page: number, pages: number): (number | null)[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const out: (number | null)[] = [];
  let prev = 0;
  for (const p of [...keep].sort((a, b) => a - b)) {
    if (p - prev > 1) out.push(null);
    out.push(p);
    prev = p;
  }
  return out;
}

export function StudentsPagination({ page, pageSize, total, onPage, onPageSize }: {
  page: number; pageSize: number; total: number; onPage: (p: number) => void; onPageSize: (n: number) => void;
}) {
  const { colors } = useTheme();
  const { isMobile } = useStudentsLayout();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  const btn = (key: string, content: React.ReactNode, target: number, opts: { active?: boolean; disabled?: boolean; label: string }) => (
    <Pressable
      key={key}
      onPress={() => !opts.disabled && onPage(target)}
      disabled={opts.disabled}
      accessibilityRole="button"
      accessibilityLabel={opts.label}
      accessibilityState={{ selected: !!opts.active, disabled: !!opts.disabled }}
      style={(s: any) => [styles.btn, opts.active && styles.btnActive, !opts.active && !opts.disabled && s.hovered && styles.btnHover, opts.disabled && { opacity: 0.4 }]}
    >
      {content}
    </Pressable>
  );

  return (
    <View style={[styles.bar, isMobile && styles.barMobile]} testID="students-pagination">
      <Text style={styles.summary}>Showing {from}–{to} of {total} student{total === 1 ? '' : 's'}</Text>
      <View style={styles.pages}>
        {btn('prev', <Feather name="chevron-left" size={18} color={colors.textHeading} />, page - 1, { disabled: page <= 1, label: 'Previous page' })}
        {!isMobile && pageItems(page, pages).map((p, i) => p === null
          ? <Text key={`gap${i}`} style={styles.gap}>…</Text>
          : btn(`p${p}`, <Text style={[styles.btnText, p === page && styles.btnTextActive]}>{p}</Text>, p, { active: p === page, label: `Page ${p}` }))}
        {isMobile && <Text style={styles.summary}>Page {page} of {pages}</Text>}
        {btn('next', <Feather name="chevron-right" size={18} color={colors.textHeading} />, page + 1, { disabled: page >= pages, label: 'Next page' })}
      </View>
      <View style={styles.sizes} accessibilityRole="radiogroup" accessibilityLabel="Students per page">
        {PAGE_SIZES.map((n) => (
          <Pressable key={n} onPress={() => onPageSize(n)} accessibilityRole="radio" accessibilityState={{ checked: n === pageSize }}
            style={(s: any) => [styles.size, n === pageSize && styles.sizeActive, n !== pageSize && s.hovered && styles.btnHover]}>
            <Text style={[styles.btnText, n === pageSize && styles.btnTextActive]}>{n}</Text>
          </Pressable>
        ))}
        <Text style={styles.summary}>per page</Text>
      </View>
    </View>
  );
}

function makeStyles(colors: AppColors) {
  return StyleSheet.create({
    bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, paddingVertical: 16 },
    barMobile: { flexDirection: 'column', alignItems: 'stretch' },
    summary: { fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted },
    pages: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
    btn: { minWidth: 40, height: 40, paddingHorizontal: 8, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderColor, backgroundColor: colors.cardDark, alignItems: 'center', justifyContent: 'center' },
    btnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    btnHover: { backgroundColor: colors.cardHover },
    btnText: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '700', color: colors.textHeading },
    btnTextActive: { color: colors.onPrimary },
    gap: { fontFamily: fonts.sans, fontSize: 14, color: colors.textDim, paddingHorizontal: 4 },
    sizes: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
    size: { minWidth: 40, height: 36, paddingHorizontal: 8, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderColor, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardDark },
    sizeActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  });
}
