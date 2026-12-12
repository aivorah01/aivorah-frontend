import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../../../context/ThemeContext';
import { radius, fonts } from '../../../../theme';
import type { AppColors } from '../../../../theme';
import type { StudentsSummary } from '../services/schoolAdminStudentsService';
import { useStudentsLayout } from '../ui/StudentsUi';

type CardKey = 'total' | 'grades' | 'sections' | 'active' | 'invited';
const CARDS: { key: CardKey; label: string; icon: keyof typeof Feather.glyphMap; status?: 'all' | 'active' | 'invited' }[] = [
  { key: 'total', label: 'Total Students', icon: 'users', status: 'all' },
  { key: 'grades', label: 'Grades', icon: 'layers' },
  { key: 'sections', label: 'Sections', icon: 'grid' },
  { key: 'active', label: 'Active', icon: 'check-circle', status: 'active' },
  { key: 'invited', label: 'Invited', icon: 'clock', status: 'invited' },
];

/** Live roster counts. Status cards filter the table when pressed. */
export function StudentStatCards({ summary, loading, onFilterStatus }: {
  summary: StudentsSummary | null; loading: boolean; onFilterStatus: (s: 'all' | 'active' | 'invited') => void;
}) {
  const { colors } = useTheme();
  const { isMobile, isTV } = useStudentsLayout();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={[styles.row, isMobile && styles.rowMobile]} testID="student-stat-cards">
      {CARDS.map((c) => {
        const value = summary ? summary[c.key] : null;
        const base = [styles.card, isMobile && styles.cardMobile, isTV && styles.cardTV];
        const body = (
          <>
            <View style={styles.icon}><Feather name={c.icon} size={isTV ? 26 : 20} color={colors.primary} /></View>
            <View style={{ minWidth: 0, flexShrink: 1 }}>
              <Text style={[styles.value, isTV && { fontSize: 34 }]} testID={`stat-${c.key}`}>{loading && value == null ? '—' : value ?? '—'}</Text>
              <Text style={[styles.label, isTV && { fontSize: 17 }]} numberOfLines={1}>{c.label}</Text>
            </View>
          </>
        );
        // A plain View can't take a style function, so only the pressable cards get hover.
        return c.status ? (
          <Pressable
            key={c.key}
            onPress={() => onFilterStatus(c.status!)}
            accessibilityRole="button"
            accessibilityLabel={`${c.label}: ${value ?? 'loading'}. Show these students`}
            style={(s: any) => [...base, s?.hovered && styles.cardHover]}
          >
            {body}
          </Pressable>
        ) : (
          <View key={c.key} accessibilityLabel={`${c.label}: ${value ?? 'loading'}`} style={base}>{body}</View>
        );
      })}
    </View>
  );
}

function makeStyles(colors: AppColors) {
  return StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginBottom: 20 },
    rowMobile: { gap: 10 },
    card: {
      flexGrow: 1, flexBasis: 170, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18,
      backgroundColor: colors.cardDark, borderWidth: 1, borderColor: colors.borderColor, borderRadius: radius.md,
      shadowColor: '#5C3A1E', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
    },
    cardMobile: { flexBasis: '45%' as any, padding: 14 },
    cardTV: { padding: 26, flexBasis: 240 },
    cardHover: { backgroundColor: colors.cardHover },
    icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryGlow },
    value: { fontFamily: fonts.serif, fontSize: 26, fontWeight: '700', color: colors.textHeading },
    label: { fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted, marginTop: 2 },
  });
}
