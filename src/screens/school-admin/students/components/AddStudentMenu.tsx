/**
 * "Add Student" split into its three ways in: a new student (the existing
 * form), a student who already has an Aivorah account, or a bulk import (the
 * existing import). A dropdown on tablet/desktop, a bottom sheet on phones.
 * Keyboard: Enter/Space/ArrowDown opens, Arrow keys/Home/End move, Enter
 * chooses, Escape or Tab closes.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../../../context/ThemeContext';
import { radius, fonts } from '../../../../theme';
import type { AppColors } from '../../../../theme';
import { SAButton, SAModal, useStudentsLayout } from '../ui/StudentsUi';

export type AddStudentChoice = 'individual' | 'existing' | 'bulk';

export const ADD_STUDENT_OPTIONS: { key: AddStudentChoice; title: string; description: string; icon: keyof typeof Feather.glyphMap }[] = [
  { key: 'individual', title: 'Add Individual Student', description: 'Create a new student account and link a parent or guardian.', icon: 'user-plus' },
  { key: 'existing', title: 'Add Existing Student', description: 'Enroll a student who already has an Aivorah account, using their email.', icon: 'link' },
  { key: 'bulk', title: 'Bulk Import Students', description: 'Add many students at once from a CSV or Excel file.', icon: 'file-text' },
];

export function AddStudentMenu({ onChoose }: { onChoose: (choice: AddStudentChoice) => void }) {
  const { colors } = useTheme();
  const { isMobile } = useStudentsLayout();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const itemRefs = useRef<any[]>([]);
  const triggerRef = useRef<any>(null);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus?.();
  }, []);
  const choose = useCallback((key: AddStudentChoice) => { setOpen(false); onChoose(key); }, [onChoose]);

  // Keyboard navigation while the desktop menu is open.
  useEffect(() => {
    if (!open || isMobile || Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const onKey = (e: KeyboardEvent) => {
      const n = ADD_STUDENT_OPTIONS.length;
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % n); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i - 1 + n) % n); }
      else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
      else if (e.key === 'End') { e.preventDefault(); setActive(n - 1); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') { close(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isMobile, close]);

  useEffect(() => { if (open && !isMobile) itemRefs.current[active]?.focus?.(); }, [open, active, isMobile]);

  const openMenu = () => { setActive(0); setOpen(true); };

  const items = ADD_STUDENT_OPTIONS.map((o, i) => (
    <Pressable
      key={o.key}
      ref={(r) => { itemRefs.current[i] = r; }}
      testID={`add-student-option-${o.key}`}
      accessibilityRole="menuitem"
      accessibilityLabel={`${o.title}. ${o.description}`}
      onPress={() => choose(o.key)}
      onFocus={() => setActive(i)}
      onHoverIn={() => setActive(i)}
      style={(s: any) => [styles.item, (active === i || s.hovered || s.focused) && styles.itemActive, s.pressed && styles.itemPressed]}
    >
      <View style={[styles.itemIcon, active === i && { backgroundColor: colors.primary }]}>
        <Feather name={o.icon} size={20} color={active === i ? colors.onPrimary : colors.primary} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.itemTitle}>{o.title}</Text>
        <Text style={styles.itemDesc}>{o.description}</Text>
      </View>
      {isMobile && <Feather name="chevron-right" size={18} color={colors.textDim} />}
    </Pressable>
  ));

  return (
    <View style={{ position: 'relative', zIndex: open ? 50 : 1 }}>
      <View ref={triggerRef} collapsable={false}>
        <SAButton
          testID="add-student-trigger"
          label="Add Student"
          icon="user-plus"
          iconRight={open && !isMobile ? 'chevron-up' : 'chevron-down'}
          onPress={() => (open ? close(false) : openMenu())}
          accessibilityLabel="Add Student, choose how"
          fullWidth={isMobile}
        />
      </View>

      {open && !isMobile && (
        <>
          <Pressable style={styles.backdrop} onPress={() => close(false)} accessible={false} />
          <View style={styles.menu} accessibilityRole="menu" testID="add-student-menu">{items}</View>
        </>
      )}

      {isMobile && (
        <SAModal visible={open} onClose={() => close(false)} title="Add Student" subtitle="Choose how to add a student to your school.">
          <View accessibilityRole="menu" testID="add-student-menu" style={{ gap: 8 }}>{items}</View>
        </SAModal>
      )}
    </View>
  );
}

function makeStyles(colors: AppColors) {
  return StyleSheet.create({
    backdrop: Platform.select({
      web: { position: 'fixed' as any, top: 0, left: 0, right: 0, bottom: 0, zIndex: 49 },
      default: { position: 'absolute', top: -2000, left: -2000, right: -2000, bottom: -2000, zIndex: 49 },
    }) as any,
    menu: {
      position: 'absolute', top: 52, right: 0, width: 360, zIndex: 51, padding: 6, gap: 2,
      backgroundColor: colors.cardDark, borderWidth: 1, borderColor: colors.borderColor, borderRadius: radius.md,
      shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 10,
    },
    item: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: radius.sm, minHeight: 64 },
    itemActive: { backgroundColor: colors.navActiveBg },
    itemPressed: { opacity: 0.85 },
    itemIcon: { width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryGlow },
    itemTitle: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '700', color: colors.textHeading },
    itemDesc: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 19, color: colors.textMuted, marginTop: 2 },
  });
}
