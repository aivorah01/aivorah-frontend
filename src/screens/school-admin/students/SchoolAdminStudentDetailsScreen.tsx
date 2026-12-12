/**
 * School Admin — Student Details (route SchoolAdminStudentDetails { id, edit? }).
 *
 * Profile card with side tabs (Student Details, Activity), then Academic,
 * Guardian and School Enrollment cards. Edit Details and the status actions
 * (Manage Enrollment) are the ones the old detail drawer had. The destructive
 * action sits apart in a Danger Zone: Remove Student from School ends the
 * enrollment and never deletes the Aivorah account.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Platform } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import ActivityIndicator from '../../../components/common/AivorahLoader';
import Header from '../../../components/common/Header';
import ScreenLayout from '../../../components/common/ScreenLayout';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { spacing, radius, fonts } from '../../../theme';
import type { AppColors } from '../../../theme';
import {
  schoolAdminStudentsService as api, type StudentDetail, type StudentActivity, type StudentEditPatch,
} from './services/schoolAdminStudentsService';
import { STATUS_LABEL } from './constants';
import { formatLastActive } from './utils/studentFormatters';
import { EditStudentDialog } from './components/EditStudentDialog';
import { RemoveStudentDialog } from './components/RemoveStudentDialog';
import { Avatar, SABadge, SABanner, SAButton, SCOPE, STATUS_TONE, useScopedFocusStyles, useStudentsLayout, useTones } from './ui/StudentsUi';

type Tab = 'details' | 'activity';

const date = (iso: string | null | undefined) => {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return '—'; }
};

const ACCESS: Record<string, string> = {
  active: 'Full access to this school',
  invited: 'Full access once they sign in',
  inactive: 'Marked inactive by your school',
  archived: 'Archived — hidden from your roster',
};

export default function SchoolAdminStudentDetailsScreen({ navigation, route }: any) {
  const { colors } = useTheme();
  const tones = useTones();
  const { isMobile, isDesktop, isTV } = useStudentsLayout();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  useScopedFocusStyles();
  const id: string | undefined = route?.params?.id;

  const [detail, setDetail] = useState<StudentDetail | null>(null);
  const [activity, setActivity] = useState<StudentActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [tab, setTab] = useState<Tab>('details');
  const [editOpen, setEditOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const editHandled = useRef<string | null>(null);

  const adminEmail = user?.email;
  const load = useCallback(async () => {
    if (!adminEmail || !id) return;
    setError(null); setNotFound(false);
    try {
      const [d, a] = await Promise.all([api.getStudentDetail(id, adminEmail), api.getActivity(id, adminEmail).catch(() => null)]);
      setDetail(d);
      setActivity(a);
    } catch (err: any) {
      setDetail(null);
      if (err?.status === 404) setNotFound(true); else setError(err?.message || 'Failed to load this student.');
    } finally {
      setLoading(false);
    }
  }, [adminEmail, id]);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  // Opened with { edit: true } from the list's pencil.
  useEffect(() => {
    if (route?.params?.edit && detail && editHandled.current !== detail.id) {
      editHandled.current = detail.id;
      setEditOpen(true);
      navigation?.setParams?.({ edit: undefined });
    }
  }, [route?.params?.edit, detail, navigation]);

  const back = () => navigation.navigate('SchoolAdminStudents');

  async function save(patch: StudentEditPatch): Promise<string | null> {
    if (!detail || !user?.email) return 'Not ready';
    try {
      await api.updateStudent(detail.id, patch, user.email);
      await load();
      setEditOpen(false);
      setNotice({ tone: 'success', text: 'Changes saved.' });
      return null;
    } catch (err: any) {
      return err.message || 'Failed to save. Check your connection.';
    }
  }

  async function changeStatus(status: 'active' | 'inactive' | 'archived') {
    if (!detail || !user?.email) return;
    setMenuOpen(false); setStatusBusy(true);
    try {
      await api.updateStudentStatus(detail.id, status, user.email);
      await load();
      setNotice({ tone: 'success', text: `Marked ${STATUS_LABEL[status].toLowerCase()}.` });
    } catch (err: any) {
      setNotice({ tone: 'error', text: err.message || 'Failed to update status.' });
    } finally {
      setStatusBusy(false);
    }
  }

  async function remove(reason: string): Promise<string | null> {
    if (!detail || !user?.email) return 'Not ready';
    try {
      await api.removeFromSchool(detail.id, user.email, reason || undefined);
      setRemoveOpen(false);
      navigation.navigate('SchoolAdminStudents', {
        notice: `${detail.name || 'The student'} was removed from your school. Their Aivorah account is unchanged.`,
      });
      return null;
    } catch (err: any) {
      return err.message || 'Could not remove this student. Nothing was changed.';
    }
  }

  const classLabel = detail ? ([detail.grade, detail.section ? `Section ${detail.section}` : null].filter(Boolean).join(' – ') || '—') : '';
  const statusActions = detail ? ([
    detail.status !== 'active' && detail.status !== 'invited' && { key: 'active' as const, label: detail.status === 'archived' ? 'Restore (mark active)' : 'Mark Active', icon: 'check-circle' as const },
    detail.status !== 'inactive' && { key: 'inactive' as const, label: 'Mark Inactive', icon: 'pause-circle' as const },
    detail.status !== 'archived' && { key: 'archived' as const, label: 'Archive', icon: 'archive' as const },
  ].filter(Boolean) as { key: 'active' | 'inactive' | 'archived'; label: string; icon: keyof typeof Feather.glyphMap }[]) : [];

  return (
    <ScreenLayout>
      <View style={styles.screen} {...SCOPE}>
        <Header title="Student Details" showBack onBack={back} onMenuPress={() => navigation?.openDrawer?.()} />
        <ScrollView contentContainerStyle={[styles.content, isMobile && styles.contentMobile, isTV && styles.contentTV]} showsVerticalScrollIndicator={false}>
          <Pressable onPress={back} accessibilityRole="link" style={styles.crumb}>
            <Feather name="arrow-left" size={16} color={colors.textMuted} />
            <Text style={styles.crumbText}>Students</Text>
            <Feather name="chevron-right" size={14} color={colors.textDim} />
            <Text style={[styles.crumbText, { color: colors.textHeading, fontWeight: '700' }]} numberOfLines={1}>{detail?.name || 'Student Details'}</Text>
          </Pressable>

          {loading && !detail ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 48 }} />
          ) : notFound ? (
            <View style={styles.empty}>
              <SABanner tone="warning" title="This student isn’t enrolled in your school.">
                They may have been removed or transferred to another school.
              </SABanner>
              <SAButton variant="secondary" label="Back to Students" icon="arrow-left" onPress={back} />
            </View>
          ) : error || !detail ? (
            <View style={styles.empty}>
              <SABanner tone="error" title="Couldn’t load this student">{error || 'Something went wrong.'}</SABanner>
              <SAButton variant="secondary" label="Retry" icon="refresh-cw" onPress={() => { setLoading(true); load(); }} />
            </View>
          ) : (
            <>
              {/* Title row */}
              <View style={[styles.hero, isMobile && styles.heroMobile]}>
                <View style={styles.heroLeft}>
                  <Avatar name={detail.name} size={isMobile ? 56 : 68} />
                  <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <Text style={[styles.heroName, isTV && { fontSize: 40 }]} accessibilityRole="header">{detail.name}</Text>
                      <SABadge tone={STATUS_TONE[detail.status] || 'neutral'} label={detail.status === 'archived' ? 'Archived' : 'Enrolled'} dot />
                    </View>
                    <Text style={styles.heroMeta}>{[detail.admissionNumber, classLabel].filter((x) => x && x !== '—').join('  •  ') || '—'}</Text>
                  </View>
                </View>
                <View style={[styles.heroActions, isMobile && styles.heroActionsMobile]}>
                  <SAButton variant="secondary" label="Edit Details" icon="edit-2" onPress={() => setEditOpen(true)} testID="edit-details" fullWidth={isMobile} />
                  <View style={{ position: 'relative', zIndex: menuOpen ? 30 : 1 }}>
                    <SAButton label="Manage Enrollment" icon="users" iconRight={menuOpen ? 'chevron-up' : 'chevron-down'} loading={statusBusy}
                      onPress={() => setMenuOpen((o) => !o)} testID="manage-enrollment" fullWidth={isMobile} />
                    {menuOpen && (
                      <>
                        <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)} accessible={false} />
                        <View style={[styles.menu, isMobile && { left: 0, right: undefined }]} accessibilityRole="menu">
                          {statusActions.map((a) => (
                            <Pressable key={a.key} onPress={() => changeStatus(a.key)} accessibilityRole="menuitem"
                              style={(s: any) => [styles.menuItem, (s.hovered || s.focused) && { backgroundColor: colors.navActiveBg }]}>
                              <Feather name={a.icon} size={18} color={a.key === 'archived' ? tones.error.fg : colors.textHeading} />
                              <Text style={[styles.menuText, a.key === 'archived' && { color: tones.error.fg }]}>{a.label}</Text>
                            </Pressable>
                          ))}
                        </View>
                      </>
                    )}
                  </View>
                </View>
              </View>

              {!!notice && (
                <SABanner tone={notice.tone} title={notice.text} style={{ marginBottom: 16 }}>
                  <Pressable onPress={() => setNotice(null)} accessibilityRole="button"><Text style={styles.link}>Dismiss</Text></Pressable>
                </SABanner>
              )}

              <View style={[styles.columns, !isDesktop && styles.columnsStacked]}>
                {/* Profile + tabs */}
                <View style={[styles.profile, !isDesktop && styles.profileStacked]}>
                  {isDesktop && (
                    <View style={styles.profileTop}>
                      <Avatar name={detail.name} size={88} />
                      <Text style={styles.profileName}>{detail.name}</Text>
                      <Text style={styles.profileEmail} selectable>{detail.email}</Text>
                      <SABadge tone="info" icon="book-open" label={classLabel} />
                    </View>
                  )}
                  <View style={[styles.tabs, !isDesktop && styles.tabsRow]} accessibilityRole="tablist">
                    {([['details', 'Student Details', 'user'], ['activity', 'Activity', 'clock']] as const).map(([key, label, icon]) => {
                      const on = tab === key;
                      return (
                        <Pressable key={key} onPress={() => setTab(key)} accessibilityRole="tab" accessibilityState={{ selected: on }} testID={`tab-${key}`}
                          style={(s: any) => [styles.tab, !isDesktop && { flex: 1, justifyContent: 'center' }, on && styles.tabOn, !on && s.hovered && { backgroundColor: colors.cardHover }]}>
                          <Feather name={icon} size={18} color={on ? colors.navActiveText : colors.textMuted} />
                          <Text style={[styles.tabText, on && { color: colors.navActiveText }]}>{label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Content */}
                <View style={{ flex: 1, minWidth: 0, gap: 16 }}>
                  {tab === 'details' ? (
                    <>
                      <Card styles={styles} colors={colors} icon="book-open" title="Academic Details" testID="academic-card">
                        <Field styles={styles} isMobile={isMobile} label="Curriculum" value={detail.curriculum || '—'} />
                        <Field styles={styles} isMobile={isMobile} label="Grade" value={detail.grade || '—'} />
                        <Field styles={styles} isMobile={isMobile} label="Section" value={detail.section || '—'} />
                        <Field styles={styles} isMobile={isMobile} label="Admission Number" value={detail.admissionNumber || '—'} testID="detail-admission" />
                        <Field styles={styles} isMobile={isMobile} label="Date of Joining" value={date(activity?.enrolledOn || detail.joinedAt)} />
                        <Field styles={styles} isMobile={isMobile} label="Last Active" value={formatLastActive(detail.lastActiveAt)} />
                      </Card>
                      <Card styles={styles} colors={colors} icon="users" title="Guardian Details" testID="guardian-card">
                        {detail.parent ? (
                          <>
                            <Field styles={styles} isMobile={isMobile} label="Parent / Guardian Name" value={detail.parent.name || '—'} />
                            <Field styles={styles} isMobile={isMobile} label="Email" value={detail.parent.email || '—'} />
                            <Field styles={styles} isMobile={isMobile} label="Phone" value={detail.parent.phone || '—'} />
                          </>
                        ) : (
                          <Text style={styles.muted}>No parent or guardian is linked to this student yet.</Text>
                        )}
                      </Card>
                      <Card styles={styles} colors={colors} icon="home" title="School Enrollment" testID="enrollment-card">
                        <Field styles={styles} isMobile={isMobile} label="Enrollment Status" value={<SABadge tone={STATUS_TONE[detail.status] || 'neutral'} label={STATUS_LABEL[detail.status]} dot />} />
                        <Field styles={styles} isMobile={isMobile} label="Enrolled On" value={date(activity?.enrolledOn || detail.joinedAt)} />
                        <Field styles={styles} isMobile={isMobile} label="Class" value={classLabel} />
                        <Field styles={styles} isMobile={isMobile} label="Access" value={ACCESS[detail.status] || '—'} />
                      </Card>
                    </>
                  ) : (
                    <View style={styles.card} testID="activity-card">
                      <View style={styles.cardHead}>
                        <View style={styles.cardIcon}><Feather name="clock" size={18} color={colors.primary} /></View>
                        <Text style={styles.cardTitle}>Enrollment activity</Text>
                      </View>
                      {activity?.items.length ? activity.items.map((a, i) => (
                        <View key={`${a.event}-${a.at}-${i}`} style={styles.activityRow}>
                          <View style={styles.activityDot} />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.fieldValue}>{a.label}</Text>
                            <Text style={styles.muted}>
                              {[date(a.at), [a.details.grade, a.details.section].filter(Boolean).join(' · '), a.details.reason, a.by ? `by ${a.by}` : null].filter(Boolean).join('  ·  ')}
                            </Text>
                          </View>
                        </View>
                      )) : (
                        <Text style={styles.muted}>
                          Enrollment changes made from now on (added, transferred, removed) appear here. Joined {date(detail.joinedAt)}.
                        </Text>
                      )}
                    </View>
                  )}
                </View>
              </View>

              {/* Danger zone, kept apart from everything else */}
              <View style={[styles.danger, { borderColor: tones.error.border, backgroundColor: tones.error.bg }, isMobile && styles.dangerMobile]} testID="danger-zone">
                <Feather name="alert-triangle" size={22} color={tones.error.fg} />
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <Text style={[styles.dangerTitle, { color: tones.error.fg }]}>Danger Zone</Text>
                  <Text style={styles.muted}>
                    Remove this student from your school. Their Aivorah account and records with other schools will remain unaffected.
                  </Text>
                </View>
                <SAButton variant="destructiveOutline" label="Remove Student from School" icon="user-x" onPress={() => setRemoveOpen(true)}
                  testID="remove-student" fullWidth={isMobile} />
              </View>
            </>
          )}
        </ScrollView>
      </View>

      <EditStudentDialog visible={editOpen} detail={detail} onClose={() => setEditOpen(false)} onSave={save} />
      <RemoveStudentDialog visible={removeOpen} studentName={detail?.name || ''} onCancel={() => setRemoveOpen(false)} onConfirm={remove} />
    </ScreenLayout>
  );
}

type Styles = ReturnType<typeof makeStyles>;

function Field({ label, value, testID, styles, isMobile }: { label: string; value: React.ReactNode; testID?: string; styles: Styles; isMobile: boolean }) {
  return (
    <View style={[styles.field, isMobile && styles.fieldMobile]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {typeof value === 'string' ? <Text style={styles.fieldValue} testID={testID} selectable>{value}</Text> : value}
    </View>
  );
}

function Card({ icon, title, children, testID, styles, colors }: {
  icon: keyof typeof Feather.glyphMap; title: string; children: React.ReactNode; testID?: string; styles: Styles; colors: AppColors;
}) {
  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.cardHead}>
        <View style={styles.cardIcon}><Feather name={icon} size={18} color={colors.primary} /></View>
        <Text style={styles.cardTitle} accessibilityRole="header">{title}</Text>
      </View>
      <View style={styles.fields}>{children}</View>
    </View>
  );
}

function makeStyles(colors: AppColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bgDark },
    content: { padding: spacing.xxl, paddingBottom: 60, width: '100%', maxWidth: 1400, alignSelf: 'center' },
    contentMobile: { padding: spacing.lg },
    contentTV: { padding: spacing.xxxl, maxWidth: 2000 },
    crumb: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18, alignSelf: 'flex-start', minHeight: 32 },
    crumbText: { fontFamily: fonts.sans, fontSize: 15, color: colors.textMuted },
    link: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '700', color: colors.primary, textDecorationLine: 'underline' },
    empty: { gap: 14, alignItems: 'flex-start', marginTop: 24 },
    hero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: 20, flexWrap: 'wrap', zIndex: 10 },
    heroMobile: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'stretch' },
    heroLeft: { flexDirection: 'row', alignItems: 'center', gap: 16, flexShrink: 1, minWidth: 0 },
    heroName: { fontFamily: fonts.serif, fontSize: 30, fontWeight: '700', color: colors.textHeading },
    heroMeta: { fontFamily: fonts.sans, fontSize: 15, color: colors.textMuted },
    heroActions: { flexDirection: 'row', gap: 10, alignItems: 'center' },
    heroActionsMobile: { flexDirection: 'column', alignItems: 'stretch' },
    backdrop: Platform.select({
      web: { position: 'fixed' as any, top: 0, left: 0, right: 0, bottom: 0, zIndex: 29 },
      default: { position: 'absolute', top: -2000, left: -2000, right: -2000, bottom: -2000, zIndex: 29 },
    }) as any,
    menu: {
      position: 'absolute', top: 52, right: 0, minWidth: 240, zIndex: 31, padding: 6, backgroundColor: colors.cardDark,
      borderWidth: 1, borderColor: colors.borderColor, borderRadius: radius.md,
      shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 10,
    },
    menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 12, borderRadius: radius.sm },
    menuText: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '600', color: colors.textHeading },
    columns: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
    columnsStacked: { flexDirection: 'column', alignItems: 'stretch' },
    profile: { width: 290, backgroundColor: colors.cardDark, borderWidth: 1, borderColor: colors.borderColor, borderRadius: radius.md, padding: 18, gap: 16 },
    profileStacked: { width: '100%', padding: 8 },
    profileTop: { alignItems: 'center', gap: 8, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.borderColor },
    profileName: { fontFamily: fonts.serif, fontSize: 22, fontWeight: '700', color: colors.textHeading, textAlign: 'center' },
    profileEmail: { fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted, textAlign: 'center' },
    tabs: { gap: 4 },
    tabsRow: { flexDirection: 'row' },
    tab: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 14, borderRadius: radius.sm },
    tabOn: { backgroundColor: colors.navActiveBg },
    tabText: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '700', color: colors.textMuted },
    card: { backgroundColor: colors.cardDark, borderWidth: 1, borderColor: colors.borderColor, borderRadius: radius.md, padding: 20, gap: 14,
      shadowColor: '#5C3A1E', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    cardIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryGlow },
    cardTitle: { fontFamily: fonts.serif, fontSize: 19, fontWeight: '700', color: colors.textHeading },
    fields: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
    field: { flexBasis: '25%' as any, flexGrow: 1, minWidth: 170, paddingRight: 16, gap: 4 },
    fieldMobile: { flexBasis: '50%' as any, minWidth: 140 },
    fieldLabel: { fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted },
    fieldValue: { fontFamily: fonts.sans, fontSize: 16, fontWeight: '600', color: colors.textHeading },
    muted: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.textMuted },
    activityRow: { flexDirection: 'row', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.borderColor },
    activityDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, marginTop: 6 },
    danger: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 28, padding: 20, borderRadius: radius.md, borderWidth: 1 },
    dangerMobile: { flexDirection: 'column', alignItems: 'stretch' },
    dangerTitle: { fontFamily: fonts.serif, fontSize: 19, fontWeight: '700' },
  });
}
