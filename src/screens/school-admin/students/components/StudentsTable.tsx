/**
 * The roster: a full table on desktop (select, sort, view, edit), cards on
 * tablet and phone. Rows open Student Details; the pencil opens it in edit.
 */
import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../../../context/ThemeContext';
import { radius, fonts } from '../../../../theme';
import type { AppColors } from '../../../../theme';
import type { StudentRow } from '../services/schoolAdminStudentsService';
import type { SortKey } from '../hooks/useStudentsListState';
import { STATUS_LABEL } from '../constants';
import { formatLastActive } from '../utils/studentFormatters';
import { Avatar, SABadge, STATUS_TONE, useStudentsLayout } from '../ui/StudentsUi';

export function StudentsTable({ items, selected, onToggle, onToggleAll, sortKey, sortAsc, onSort, onView, onEdit, selectable }: {
  items: StudentRow[]; selected: Set<string>; onToggle: (id: string) => void; onToggleAll: () => void;
  sortKey: SortKey; sortAsc: boolean; onSort: (k: SortKey) => void;
  onView: (id: string) => void; onEdit: (id: string) => void; selectable: boolean;
}) {
  const { colors } = useTheme();
  const { isDesktop, isTablet, isTV } = useStudentsLayout();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  if (!isDesktop) {
    return (
      <View style={[styles.cards, isTablet && styles.cardsTablet]} testID="students-cards">
        {items.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => onView(s.id)}
            accessibilityRole="button"
            accessibilityLabel={`${s.name}, ${[s.grade, s.section].filter(Boolean).join(' ')}, ${STATUS_LABEL[s.status]}. Open details`}
            style={(st: any) => [styles.card, isTablet && styles.cardTablet, st.hovered && { backgroundColor: colors.cardHover }, st.pressed && { opacity: 0.9 }]}
          >
            <Avatar name={s.name} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={styles.name} numberOfLines={1}>{s.name || '—'}</Text>
              <Text style={styles.sub} numberOfLines={1}>{s.email}</Text>
              <Text style={styles.sub} numberOfLines={1}>
                {[[s.grade, s.section].filter(Boolean).join(' · '), s.admissionNumber].filter(Boolean).join('  ·  ') || '—'}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 8 }}>
              <SABadge tone={STATUS_TONE[s.status] || 'neutral'} label={STATUS_LABEL[s.status]} dot />
              <Feather name="chevron-right" size={18} color={colors.textDim} />
            </View>
          </Pressable>
        ))}
      </View>
    );
  }

  const allOn = items.length > 0 && selected.size === items.length;
  const header = (label: string, key: SortKey | null, colStyle: any) => (
    <View style={colStyle}>
      {key ? (
        <Pressable onPress={() => onSort(key)} accessibilityRole="button" accessibilityLabel={`Sort by ${label}`}
          style={(s: any) => [styles.th, s.hovered && { backgroundColor: colors.cardDark }]}>
          <Text style={[styles.thText, sortKey === key && { color: colors.textHeading }]}>{label}</Text>
          <Feather name={sortKey === key ? (sortAsc ? 'chevron-up' : 'chevron-down') : 'chevron-down'} size={14}
            color={sortKey === key ? colors.primary : colors.textDim} style={sortKey === key ? undefined : { opacity: 0.4 }} />
        </Pressable>
      ) : <Text style={[styles.thText, styles.thStatic]}>{label}</Text>}
    </View>
  );

  return (
    <View style={styles.table} testID="students-table" accessibilityRole={'table' as any}>
      <View style={styles.thead}>
        {selectable && (
          <View style={styles.cCheck}>
            <Pressable onPress={onToggleAll} accessibilityRole="checkbox" accessibilityState={{ checked: allOn }} accessibilityLabel="Select all students on this page" style={styles.check}>
              <Feather name={allOn ? 'check-square' : 'square'} size={18} color={allOn ? colors.primary : colors.textDim} />
            </Pressable>
          </View>
        )}
        {header('Student', 'name', styles.cName)}
        {header('Admission No.', 'admissionNumber', styles.cAdm)}
        {header('Grade · Section', 'grade', styles.cGrade)}
        {header('Status', null, styles.cStatus)}
        {header('Last Active', null, styles.cLast)}
        <View style={styles.cActions}><Text style={[styles.thText, styles.thStatic, { textAlign: 'right' }]}>Actions</Text></View>
      </View>
      {items.map((s, i) => {
        const on = selected.has(s.id);
        return (
          <Pressable
            key={s.id}
            onPress={() => onView(s.id)}
            accessibilityLabel={`Open ${s.name}`}
            style={(st: any) => [styles.tr, isTV && { minHeight: 84 }, i === items.length - 1 && { borderBottomWidth: 0 },
              Platform.OS === 'web' && st.hovered && { backgroundColor: colors.cardHover }, on && { backgroundColor: colors.primaryGlow }]}
          >
            {selectable && (
              <View style={styles.cCheck}>
                <Pressable onPress={(e: any) => { e.stopPropagation?.(); onToggle(s.id); }} accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }} accessibilityLabel={`Select ${s.name}`} style={styles.check}>
                  <Feather name={on ? 'check-square' : 'square'} size={18} color={on ? colors.primary : colors.textDim} />
                </Pressable>
              </View>
            )}
            <View style={[styles.cName, styles.nameCell]}>
              <Avatar name={s.name} />
              <View style={{ minWidth: 0, flexShrink: 1 }}>
                <Text style={styles.name} numberOfLines={1} {...({ title: s.name } as any)}>{s.name || '—'}</Text>
                <Text style={styles.sub} numberOfLines={1} {...({ title: s.email } as any)}>{s.email}</Text>
              </View>
            </View>
            <View style={styles.cAdm}><Text style={styles.td} numberOfLines={1}>{s.admissionNumber || '—'}</Text></View>
            <View style={styles.cGrade}><Text style={styles.td} numberOfLines={1}>{[s.grade, s.section].filter(Boolean).join(' · ') || '—'}</Text></View>
            <View style={[styles.cStatus, { paddingHorizontal: 12 }]}><SABadge tone={STATUS_TONE[s.status] || 'neutral'} label={STATUS_LABEL[s.status]} dot /></View>
            <View style={styles.cLast}><Text style={styles.td} numberOfLines={1}>{formatLastActive(s.lastActiveAt)}</Text></View>
            <View style={[styles.cActions, styles.actions]}>
              <Pressable onPress={(e: any) => { e.stopPropagation?.(); onView(s.id); }} accessibilityRole="button" accessibilityLabel={`View ${s.name}`}
                style={(st: any) => [styles.iconBtn, st.hovered && { backgroundColor: colors.cardDark }]}>
                <Feather name="eye" size={18} color={colors.textHeading} />
              </Pressable>
              <Pressable onPress={(e: any) => { e.stopPropagation?.(); onEdit(s.id); }} accessibilityRole="button" accessibilityLabel={`Edit ${s.name}`}
                style={(st: any) => [styles.iconBtn, st.hovered && { backgroundColor: colors.cardDark }]}>
                <Feather name="edit-2" size={17} color={colors.textHeading} />
              </Pressable>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function makeStyles(colors: AppColors) {
  return StyleSheet.create({
    table: { backgroundColor: colors.cardDark, borderWidth: 1, borderColor: colors.borderColor, borderRadius: radius.md, overflow: 'hidden' },
    thead: { flexDirection: 'row', alignItems: 'center', minHeight: 52, borderBottomWidth: 1, borderBottomColor: colors.borderColor, backgroundColor: colors.surfaceSubtle },
    th: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.sm, alignSelf: 'flex-start' },
    thText: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase', color: colors.textMuted },
    thStatic: { paddingVertical: 10, paddingHorizontal: 12 },
    tr: { flexDirection: 'row', alignItems: 'center', minHeight: 68, borderBottomWidth: 1, borderBottomColor: colors.borderColor },
    cCheck: { width: 52, alignItems: 'center' },
    cName: { flex: 3, minWidth: 220 },
    cAdm: { flex: 1.3, minWidth: 110 },
    cGrade: { flex: 1.3, minWidth: 120 },
    cStatus: { flex: 1.1, minWidth: 110 },
    cLast: { flex: 1.5, minWidth: 130 },
    cActions: { width: 108, paddingRight: 12 },
    check: { padding: 8 },
    nameCell: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
    name: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '700', color: colors.textHeading },
    sub: { fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted },
    td: { fontFamily: fonts.sans, fontSize: 15, color: colors.textMain, paddingHorizontal: 12 },
    actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4 },
    iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    cards: { gap: 10 },
    cardsTablet: { flexDirection: 'row', flexWrap: 'wrap' },
    card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderColor, backgroundColor: colors.cardDark, minHeight: 72 },
    cardTablet: { flexBasis: '48%' as any, flexGrow: 1 },
  });
}
