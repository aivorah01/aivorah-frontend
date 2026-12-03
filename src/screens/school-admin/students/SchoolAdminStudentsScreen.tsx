/**
 * School Admin — Students.
 *
 * Roster with live counts, search (name, email, admission number), combined
 * Curriculum / Grade / Section / Status filters, pagination, and the three
 * ways to add a student behind one "Add Student" menu:
 *   - Add Individual Student -> the existing form (SchoolAdminAddStudent)
 *   - Add Existing Student   -> AddExistingStudentModal (lookup, enroll or
 *                               request a transfer)
 *   - Bulk Import Students   -> the existing import (SchoolAdminBulkImport)
 * Rows open Student Details (SchoolAdminStudentDetails). Transfers that need
 * this school's decision, or that it asked for, show above the table.
 * Everything is scoped server-side to the admin's own school
 * (aivorah-school-admin-service /school-admin/students*).
 *
 * Also mounted as SchoolAdminArchivedStudents (school-admin/students/archived)
 * — its own route/URL, told apart via `route.name` (isArchivedRoute below).
 */
import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl, TextInput, Pressable, Modal, TouchableOpacity } from 'react-native';
import ActivityIndicator from '../../../components/common/AivorahLoader';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import Header from '../../../components/common/Header';
import ScreenLayout from '../../../components/common/ScreenLayout';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { spacing, radius, fonts } from '../../../theme';
import type { AppColors } from '../../../theme';
import {
  schoolAdminStudentsService, type StudentRow, type StudentsSummary, type TransferRequests,
} from './services/schoolAdminStudentsService';
import { FilterDropdown } from './components/FilterDropdown';
import { StudentsBulkActionBar } from './components/StudentsBulkActionBar';
import { AddStudentMenu, type AddStudentChoice } from './components/AddStudentMenu';
import { AddExistingStudentModal } from './components/AddExistingStudentModal';
import { StudentStatCards } from './components/StudentStatCards';
import { StudentsTable } from './components/StudentsTable';
import { StudentsPagination } from './components/StudentsPagination';
import { TransferRequestsPanel } from './components/TransferRequestsPanel';
import { SABanner, SAButton, SCOPE, useScopedFocusStyles, useStudentsLayout } from './ui/StudentsUi';
import { promoteGradeChoices, gradeNum, ALL_GRADE_CHIPS } from './utils/promoteGradeChoices';
import { useStudentsListState, getGradesForCurriculum, type StatusFilter } from './hooks/useStudentsListState';

export default function SchoolAdminStudentsScreen({ navigation, route }: any) {
  const { colors } = useTheme();
  const { isMobile, isDesktop, isTV } = useStudentsLayout();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  useScopedFocusStyles();

  const isArchivedRoute = route?.name === 'SchoolAdminArchivedStudents';

  const {
    items, total, loading, setLoading, refreshing, setRefreshing, error, setError,
    query, setQuery,
    statusFilter, setStatusFilter,
    curriculumFilter, setCurriculumFilter,
    gradeFilter, setGradeFilter,
    sectionFilter, setSectionFilter,
    sortKey, sortAsc, toggleSort,
    page, setPage, pageSize, setPageSize,
    facetGrades, facetSections,
    statusOptions, gradeOptions, sectionOptions, curriculumOptions,
    load, loadFacets,
  } = useStudentsListState(
    user?.email,
    isArchivedRoute,
    isArchivedRoute ? 'archived' : ((route?.params?.initialStatus as StatusFilter) || 'all')
  );

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [existingOpen, setExistingOpen] = useState(false);
  const [summary, setSummary] = useState<StudentsSummary | null>(null);
  const [transfers, setTransfers] = useState<TransferRequests | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const adminEmail = user?.email;
  const loadSummary = useCallback(async () => {
    if (!adminEmail) return;
    const [s, t] = await Promise.all([
      schoolAdminStudentsService.getSummary(adminEmail).catch(() => null),
      schoolAdminStudentsService.getTransferRequests(adminEmail).catch(() => null),
    ]);
    setSummary(s);
    setTransfers(t);
  }, [adminEmail]);

  const refreshAll = useCallback(async () => {
    await Promise.all([load(), loadFacets(), loadSummary()]);
  }, [load, loadFacets, loadSummary]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useFocusEffect(useCallback(() => { loadFacets(); loadSummary(); }, [loadFacets, loadSummary]));

  // Opened from elsewhere with ?openExisting (e.g. Add Student menu on another screen).
  React.useEffect(() => {
    if (route?.params?.openExisting) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- route param, external sync
      setExistingOpen(true);
      navigation?.setParams?.({ openExisting: undefined });
    }
  }, [route?.params?.openExisting, navigation]);

  // Outcome message handed back by Student Details (e.g. after Remove Student from School).
  React.useEffect(() => {
    const msg = route?.params?.notice;
    if (msg) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- route param, external sync
      setNotice(msg);
      navigation?.setParams?.({ notice: undefined });
    }
  }, [route?.params?.notice, navigation]);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  function toggleSelectAll() {
    setSelected((prev) => (prev.size === items.length ? new Set() : new Set(items.map((i) => i.id))));
  }

  async function applyBulkStatus(status: 'active' | 'inactive' | 'archived') {
    if (!user?.email || selected.size === 0) return;
    try {
      await schoolAdminStudentsService.bulkUpdateStatus(Array.from(selected), status, user.email);
      setSelected(new Set());
      refreshAll();
    } catch { setError('Failed to update selected students.'); }
  }

  // Promote: only grade/section change server-side (POST /students/bulk-grade);
  // returns an error string so the dialog can stay open with the message.
  async function applyPromote(targetGrade: string, targetSection: string, studentIds?: string[]): Promise<string | null> {
    const ids = studentIds && studentIds.length > 0 ? studentIds : Array.from(selected);
    if (!user?.email || ids.length === 0) return 'Select at least one student.';
    try {
      await schoolAdminStudentsService.bulkPromote(ids, targetGrade, targetSection, user.email);
      setSelected(new Set());
      await refreshAll();
      setPromoteOpen(false);
      return null;
    } catch (err: any) {
      return err.message || 'Failed to promote. Check your connection.';
    }
  }

  const openDetails = (id: string, edit = false) => navigation.navigate('SchoolAdminStudentDetails', { id, ...(edit ? { edit: true } : {}) });

  function onAddChoice(choice: AddStudentChoice) {
    if (choice === 'individual') navigation.navigate('SchoolAdminAddStudent');
    else if (choice === 'bulk') navigation.navigate('SchoolAdminBulkImport');
    else setExistingOpen(true);
  }

  const transferAction = (fn: () => Promise<unknown>, done: string) => async (): Promise<string | null> => {
    try {
      await fn();
      setNotice(done);
      await refreshAll();
      return null;
    } catch (err: any) {
      return err.message || 'Something went wrong.';
    }
  };

  const filtersActive = !!query.trim() || curriculumFilter !== 'all' || gradeFilter !== 'all' || sectionFilter !== 'all' || (!isArchivedRoute && statusFilter !== 'all');
  function clearFilters() {
    setQuery(''); setCurriculumFilter('all'); setGradeFilter('all'); setSectionFilter('all');
    if (!isArchivedRoute) setStatusFilter('all');
  }

  const title = isArchivedRoute ? 'Archived Students' : 'Students';
  const subtitle = isArchivedRoute
    ? `${total} archived student${total === 1 ? '' : 's'}`
    : 'Manage student records, enrollment and school access.';

  return (
    <ScreenLayout>
      <View style={styles.screen} {...SCOPE}>
        <Header title={title} subtitle={subtitle} onMenuPress={() => navigation?.openDrawer?.()} />
        <ScrollView
          contentContainerStyle={[styles.content, isMobile && styles.contentMobile, isTV && styles.contentTV]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); refreshAll(); }} tintColor={colors.primary} />}
        >
          {!isArchivedRoute && (
            <StudentStatCards summary={summary} loading={!summary} onFilterStatus={(s) => setStatusFilter(s)} />
          )}

          {!!notice && (
            <SABanner tone="success" title={notice} style={{ marginBottom: 16 }}>
              <Pressable onPress={() => setNotice(null)} accessibilityRole="button"><Text style={styles.link}>Dismiss</Text></Pressable>
            </SABanner>
          )}

          {!isArchivedRoute && (
            <TransferRequestsPanel
              data={transfers}
              onViewStudent={(id) => openDetails(id)}
              onApprove={(id) => transferAction(() => schoolAdminStudentsService.reviewTransfer(id, 'approve', user!.email), 'Transfer approved. The student has moved to the new school.')()}
              onReject={(id) => transferAction(() => schoolAdminStudentsService.reviewTransfer(id, 'reject', user!.email), 'Transfer request rejected.')()}
              onCancel={(id) => transferAction(() => schoolAdminStudentsService.cancelTransfer(id, user!.email), 'Transfer request cancelled.')()}
            />
          )}

          {/* Search, filters and Add Student */}
          <View style={[styles.toolbar, isMobile && styles.toolbarMobile]}>
            <View style={[styles.search, isMobile && styles.searchMobile]}>
              <Feather name="search" size={18} color={colors.textDim} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search by name, admission no, or email…"
                placeholderTextColor={colors.textDim}
                style={styles.searchInput}
                accessibilityLabel="Search students by name, admission number or email"
                testID="students-search"
              />
              {!!query && (
                <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8}>
                  <Feather name="x" size={16} color={colors.textDim} />
                </Pressable>
              )}
            </View>
            <View style={[styles.filters, isMobile && styles.filtersMobile]}>
              {curriculumOptions.length > 1 && (
                <View style={isMobile ? styles.filterCell : undefined}>
                  <FilterDropdown label="All curricula" value={curriculumFilter} onChange={setCurriculumFilter} options={curriculumOptions} colors={colors} />
                </View>
              )}
              <View style={isMobile ? styles.filterCell : undefined}>
                <FilterDropdown label="All grades" value={gradeFilter} onChange={setGradeFilter} options={gradeOptions} colors={colors} />
              </View>
              <View style={isMobile ? styles.filterCell : undefined}>
                <FilterDropdown label="All sections" value={sectionFilter} onChange={setSectionFilter} options={sectionOptions} colors={colors} />
              </View>
              {!isArchivedRoute && (
                <View style={isMobile ? styles.filterCell : undefined}>
                  <FilterDropdown label="All statuses" value={statusFilter} onChange={(v) => setStatusFilter(v as StatusFilter)} options={statusOptions} colors={colors} />
                </View>
              )}
            </View>
            {!isArchivedRoute && (
              <View style={[styles.addWrap, isMobile && { alignSelf: 'stretch', marginLeft: 0 }]}>
                <AddStudentMenu onChoose={onAddChoice} />
              </View>
            )}
          </View>

          <View style={styles.resultsRow}>
            <Text style={styles.resultsText} accessibilityLiveRegion="polite">{total} result{total === 1 ? '' : 's'}</Text>
            {filtersActive && (
              <Pressable onPress={clearFilters} accessibilityRole="button"><Text style={styles.link}>Clear filters</Text></Pressable>
            )}
          </View>

          {selected.size === 0 && !isArchivedRoute && items.length > 0 && isDesktop && (
            <Text style={styles.hint}>To promote students to the next grade, select them below, then choose Promote Students.</Text>
          )}

          {selected.size > 0 && (
            <StudentsBulkActionBar
              count={selected.size}
              colors={colors}
              onPromote={() => setPromoteOpen(true)}
              onMarkActive={() => applyBulkStatus('active')}
              onMarkInactive={() => applyBulkStatus('inactive')}
              onArchive={() => applyBulkStatus('archived')}
              onClear={() => setSelected(new Set())}
            />
          )}

          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
          ) : error ? (
            <View style={styles.empty}>
              <SABanner tone="error" title="Couldn’t load students">{error}</SABanner>
              <SAButton variant="secondary" label="Retry" icon="refresh-cw" onPress={() => { setLoading(true); refreshAll(); }} />
            </View>
          ) : items.length === 0 ? (
            <View style={styles.empty}>
              <Feather name="users" size={32} color={colors.textDim} />
              <Text style={styles.emptyText}>
                {total === 0 && !filtersActive
                  ? (isArchivedRoute ? 'No archived students.' : 'No students yet. Use Add Student to add your first student.')
                  : 'No students match your search or filters.'}
              </Text>
              {filtersActive && <SAButton variant="secondary" label="Clear filters" onPress={clearFilters} />}
            </View>
          ) : (
            <>
              <StudentsTable
                items={items}
                selected={selected}
                onToggle={toggleSelect}
                onToggleAll={toggleSelectAll}
                sortKey={sortKey}
                sortAsc={sortAsc}
                onSort={toggleSort}
                onView={(id) => openDetails(id)}
                onEdit={(id) => openDetails(id, true)}
                selectable={isDesktop}
              />
              <StudentsPagination page={page} pageSize={pageSize} total={total} onPage={setPage} onPageSize={setPageSize} />
            </>
          )}
        </ScrollView>
      </View>

      {!!user?.email && (
        <AddExistingStudentModal
          visible={existingOpen}
          adminEmail={user.email}
          onClose={() => setExistingOpen(false)}
          onChanged={refreshAll}
          onViewStudent={(id) => openDetails(id)}
          onAddNew={() => navigation.navigate('SchoolAdminAddStudent')}
        />
      )}

      <PromoteDialog
        visible={promoteOpen}
        allStudents={items}
        preselectedIds={Array.from(selected)}
        facetGrades={facetGrades}
        facetSections={facetSections}
        colors={colors}
        onClose={() => setPromoteOpen(false)}
        onConfirm={applyPromote}
      />
    </ScreenLayout>
  );
}

// ── Promote Students (bulk grade/section move) ──────────────────────────────
const IB_PROGRAMS = ['IB PYP', 'IB MYP', 'IB DP'];
function PromoteDialog({ visible, allStudents, preselectedIds, facetGrades, facetSections, colors, onClose, onConfirm }: {
  visible: boolean; allStudents: StudentRow[]; preselectedIds: string[];
  facetGrades: string[]; facetSections: string[]; colors: AppColors;
  onClose: () => void; onConfirm: (targetGrade: string, targetSection: string, studentIds: string[]) => Promise<string | null>;
}) {
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [targetGrade, setTargetGrade] = useState('');
  const [targetSection, setTargetSection] = useState('');
  const [targetProgram, setTargetProgram] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset form each time the modal opens
    if (visible) { setTargetGrade(''); setTargetSection(''); setTargetProgram(''); setErr(''); }
  }, [visible]);

  const selectedStudents = useMemo(() => allStudents.filter((s) => preselectedIds.includes(s.id)), [allStudents, preselectedIds]);
  const selectedCount = selectedStudents.length;

  const currentGrades = useMemo(() => Array.from(new Set(selectedStudents.map((s) => s.grade).filter(Boolean) as string[])), [selectedStudents]);
  const currentSummary = currentGrades.length === 0 ? 'an unset grade'
    : currentGrades.length === 1 ? currentGrades[0]
    : `multiple grades (${currentGrades.join(', ')})`;

  const maxCurrentGradeNum = useMemo(() => {
    const nums = currentGrades.map(gradeNum).filter((n): n is number => n !== null);
    return nums.length ? Math.max(...nums) : null;
  }, [currentGrades]);

  const isIBSelection = useMemo(
    () => selectedStudents.some((s) => (s.curriculum || '').toUpperCase().startsWith('IB')),
    [selectedStudents]
  );

  const gradeChoices = useMemo(() => promoteGradeChoices(
    facetGrades,
    maxCurrentGradeNum,
    isIBSelection ? (targetProgram ? getGradesForCurriculum(targetProgram) || [] : ALL_GRADE_CHIPS) : undefined,
  ), [isIBSelection, targetProgram, facetGrades, maxCurrentGradeNum]);

  async function handleConfirm() {
    if (!targetGrade.trim()) { setErr('Pick a target grade.'); return; }
    setErr('');
    setSubmitting(true);
    const error = await onConfirm(targetGrade.trim(), targetSection, preselectedIds);
    setSubmitting(false);
    if (error) setErr(error);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.drawerCard}>
          <View style={styles.formHeader}>
            <Text style={styles.formTitle}>Promote Students</Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
              <Feather name="x" size={18} color={colors.textDim} />
            </TouchableOpacity>
          </View>

          <Text style={styles.formHint}>
            Currently: {currentGrades.length > 0 ? currentGrades.join(', ') : '—'}
            {' '}({selectedCount} student{selectedCount === 1 ? '' : 's'} selected)
          </Text>

          {isIBSelection && (
            <>
              <Text style={styles.formLabel}>Target programme</Text>
              <View style={styles.chipRow}>
                {IB_PROGRAMS.map((p) => (
                  <Pressable
                    key={p}
                    style={[styles.chip, targetProgram === p && styles.chipActive]}
                    onPress={() => { setTargetProgram(targetProgram === p ? '' : p); setTargetGrade(''); }}
                  >
                    <Text style={[styles.chipText, targetProgram === p && styles.chipTextActive]}>{p}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          <Text style={styles.formLabel}>Target grade *</Text>
          {gradeChoices.length > 0 ? (
            <View style={styles.chipRow}>
              {gradeChoices.map((g) => (
                <Pressable key={g} style={[styles.chip, targetGrade === g && styles.chipActive]} onPress={() => setTargetGrade(g)}>
                  <Text style={[styles.chipText, targetGrade === g && styles.chipTextActive]}>{g}</Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <Text style={styles.formHint}>No higher grade available for this selection.</Text>
          )}

          <Text style={styles.formLabel}>Target section (optional)</Text>
          {facetSections.length > 0 ? (
            <View style={styles.chipRow}>
              {facetSections.map((s) => (
                <Pressable key={s} style={[styles.chip, targetSection === s && styles.chipActive]} onPress={() => setTargetSection(targetSection === s ? '' : s)}>
                  <Text style={[styles.chipText, targetSection === s && styles.chipTextActive]}>{s}</Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <TextInput
              style={styles.formInput}
              value={targetSection}
              onChangeText={setTargetSection}
              placeholder="Leave blank to keep each student's current section"
              placeholderTextColor={colors.textDim}
            />
          )}

          <Text style={styles.formHint}>
            You are promoting {selectedCount} student{selectedCount === 1 ? '' : 's'} from {currentSummary} to{' '}
            {targetGrade.trim() || '—'}{targetSection.trim() ? ` (Section ${targetSection.trim()})` : ''}.
            {'\n'}Only Grade/Section change — student IDs, login, and all learning history/reports are preserved.
          </Text>

          {!!err && <Text style={styles.formError}>{err}</Text>}

          <View style={styles.formFooter}>
            <TouchableOpacity style={styles.formCancelBtn} onPress={onClose} disabled={submitting}>
              <Text style={styles.formCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.formSubmitBtn} onPress={handleConfirm} disabled={submitting || !targetGrade.trim() || selectedCount === 0}>
              {submitting ? <ActivityIndicator color={colors.onPrimary} size="small" /> : <Text style={styles.formSubmitText}>Promote {selectedCount} student{selectedCount === 1 ? '' : 's'}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function makeStyles(colors: AppColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bgDark },
    content: { padding: spacing.xxl, paddingBottom: 60, width: '100%', maxWidth: 1600, alignSelf: 'center' },
    contentMobile: { padding: spacing.lg },
    contentTV: { padding: spacing.xxxl, maxWidth: 2200 },
    link: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '700', color: colors.primary, textDecorationLine: 'underline' },

    toolbar: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12, zIndex: 20, position: 'relative' },
    toolbarMobile: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'stretch' },
    search: {
      flexDirection: 'row', alignItems: 'center', gap: 10, flexGrow: 1, flexBasis: 280, maxWidth: 440, minHeight: 44,
      backgroundColor: colors.cardDark, borderWidth: 1, borderColor: colors.borderColor, borderRadius: radius.sm, paddingHorizontal: 14,
    },
    // In the phone column, flexBasis would set the height, so drop it there.
    searchMobile: { maxWidth: undefined, flexBasis: 'auto', flexGrow: 0 },
    searchInput: { flex: 1, minWidth: 0, fontFamily: fonts.sans, fontSize: 15, color: colors.textMain, paddingVertical: 10 },
    filters: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', alignItems: 'center' },
    filtersMobile: { display: 'flex' as any, flexDirection: 'row', flexWrap: 'wrap' },
    filterCell: { flexBasis: '48%' as any, flexGrow: 1 },
    addWrap: { marginLeft: 'auto' },
    resultsRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 12 },
    resultsText: { fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted },
    hint: { fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted, marginBottom: spacing.sm },
    empty: { alignItems: 'center', paddingTop: 48, gap: 14, paddingHorizontal: 24 },
    emptyText: { fontFamily: fonts.sans, fontSize: 15, color: colors.textMuted, textAlign: 'center', lineHeight: 21 },

    // Promote dialog
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
    chip: { borderWidth: 1, borderColor: colors.borderColor, backgroundColor: colors.bgDark, borderRadius: 999, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
    chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.textMuted },
    chipTextActive: { color: colors.onPrimary, fontWeight: '700' },
    overlay: { flex: 1, backgroundColor: 'rgba(20,12,6,0.55)', justifyContent: 'center', alignItems: 'center', padding: 24 },
    drawerCard: { backgroundColor: colors.cardDark, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderColor, padding: 24, width: '100%', maxWidth: 460 },
    formHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
    formTitle: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '700', color: colors.textHeading, flexShrink: 1 },
    formLabel: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '700', color: colors.textHeading, marginBottom: 5, marginTop: 10 },
    formInput: {
      fontFamily: fonts.sans, fontSize: 15, color: colors.textMain, minHeight: 44,
      borderWidth: 1, borderColor: colors.borderColor, borderRadius: radius.sm, paddingHorizontal: 12, backgroundColor: colors.bgDark,
    },
    formHint: { fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted, marginTop: 8, lineHeight: 20 },
    formError: { fontFamily: fonts.sans, fontSize: 14, color: colors.accentRed, marginTop: 12 },
    formFooter: { flexDirection: 'row', gap: 10, marginTop: 18 },
    formCancelBtn: { minHeight: 44, justifyContent: 'center', flex: 1, borderWidth: 1, borderColor: colors.borderColor, borderRadius: radius.sm, alignItems: 'center' },
    formCancelText: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '700', color: colors.textHeading },
    formSubmitBtn: { minHeight: 44, justifyContent: 'center', flex: 1, backgroundColor: colors.primary, borderRadius: radius.sm, alignItems: 'center' },
    formSubmitText: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '700', color: colors.onPrimary },
  });
}