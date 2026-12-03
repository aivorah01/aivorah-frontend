/**
 * Add Existing Student — enroll a student who already has an Aivorah account.
 *
 * 1. Ask only for the email; Find Student looks it up (exact match, rate
 *    limited and audited server-side).
 * 2. The result decides what is possible (utils/existingStudentFlow.ts):
 *    eligible -> placement + Add Student to School; already here -> View
 *    Student Details; at another school -> Request Transfer (Add disabled);
 *    previously withdrawn -> enroll, account and parent links kept.
 * Never creates an account. Centred dialog on desktop, bottom sheet on phones.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, TextInput, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../../../context/ThemeContext';
import { radius, fonts } from '../../../../theme';
import type { AppColors } from '../../../../theme';
import {
  schoolAdminStudentsService as api, StudentsApiError,
  type ExistingStudentLookup, type GradeOption,
} from '../services/schoolAdminStudentsService';
import { existingStudentView, enrollErrorMessage } from '../utils/existingStudentFlow';
import { SAModal, SAButton, SATextField, SABanner, SABadge, SAChips, Avatar, useStudentsLayout, useTones } from '../ui/StudentsUi';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IB_LEVELS = ['IB PYP', 'IB MYP', 'IB DP'];

type Done = { kind: 'enrolled'; studentId: string; name: string; admissionNumber: string } | { kind: 'transfer'; name: string };

export function AddExistingStudentModal({ visible, adminEmail, onClose, onChanged, onViewStudent, onAddNew }: {
  visible: boolean;
  adminEmail: string;
  onClose: () => void;
  /** A student was enrolled or a transfer was requested: refresh lists and counts. */
  onChanged: () => void;
  onViewStudent: (id: string) => void;
  onAddNew: () => void;
}) {
  const { colors } = useTheme();
  const tones = useTones();
  const { isMobile } = useStudentsLayout();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const emailRef = useRef<TextInput>(null);

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const [result, setResult] = useState<ExistingStudentLookup | null>(null);
  const [lookedUpEmail, setLookedUpEmail] = useState('');

  const [grades, setGrades] = useState<GradeOption[]>([]);
  const [schoolCurriculum, setSchoolCurriculum] = useState<string | null>(null);
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [curriculum, setCurriculum] = useState('');
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ grade?: string; admission?: string; consent?: string }>({});
  const [done, setDone] = useState<Done | null>(null);

  // Fresh start every time it opens.
  useEffect(() => {
    if (!visible) return;
    /* eslint-disable react-hooks/set-state-in-effect -- reset the form when the dialog opens */
    setEmail(''); setEmailError(null); setResult(null); setLookedUpEmail(''); setGrade(''); setSection('');
    setCurriculum(''); setAdmissionNumber(''); setConsent(false); setSubmitError(null); setFieldErrors({}); setDone(null);
    /* eslint-enable react-hooks/set-state-in-effect */
    const t = setTimeout(() => emailRef.current?.focus(), 50);
    let cancelled = false;
    Promise.all([
      api.getGradeOptions(adminEmail).catch(() => [] as GradeOption[]),
      api.getSchoolCurriculum(adminEmail).catch(() => null),
    ]).then(([g, c]) => { if (!cancelled) { setGrades(g); setSchoolCurriculum(c); } });
    return () => { cancelled = true; clearTimeout(t); };
  }, [visible, adminEmail]);

  const view = existingStudentView(result);
  const sectionsForGrade = grades.find((g) => g.name === grade)?.sections || [];
  const isIB = String(schoolCurriculum || '').toUpperCase() === 'IB';

  async function find() {
    const e = email.trim().toLowerCase();
    if (!EMAIL_RE.test(e)) { setEmailError('Enter the student’s full email address, like name@example.com.'); return; }
    setEmailError(null); setSubmitError(null); setLooking(true); setResult(null);
    try {
      const r = await api.lookupExisting(e, adminEmail);
      setResult(r);
      setLookedUpEmail(e);
      if (r.status === 'eligible' && r.student.grade && !grade) setGrade(r.student.grade);
    } catch (err) {
      const apiErr = err as StudentsApiError;
      setEmailError(enrollErrorMessage(apiErr.code ?? null, apiErr.message || 'Could not look up this student.'));
    } finally {
      setLooking(false);
    }
  }

  function validatePlacement(needConsent: boolean) {
    const errs: typeof fieldErrors = {};
    if (!grade.trim()) errs.grade = 'Choose a grade.';
    if (needConsent && !consent) errs.consent = 'Confirm that the parent or guardian asked for this transfer.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  const placement = () => ({
    grade: grade.trim(), section: section.trim() || undefined,
    curriculum: curriculum || undefined, admissionNumber: admissionNumber.trim() || undefined,
  });

  function applyServerError(err: unknown) {
    const e = err as StudentsApiError;
    if (e.code === 'ADMISSION_TAKEN') { setFieldErrors({ admission: enrollErrorMessage(e.code, e.message) }); return; }
    if (e.code === 'ALREADY_ENROLLED' && e.body?.studentId) {
      setResult({ status: 'already_enrolled', archived: false, student: { id: e.body.studentId, name: studentName, email: lookedUpEmail } });
      return;
    }
    if (e.code === 'ENROLLED_ELSEWHERE' || e.code === 'TRANSFER_OPEN' || e.code === 'NOT_FOUND' || e.code === 'ELIGIBLE') {
      setSubmitError(`${e.message} Find the student again to see what’s possible now.`);
      return;
    }
    setSubmitError(enrollErrorMessage(e.code ?? null, e.message || 'Something went wrong. Nothing was changed.'));
  }

  async function enroll() {
    if (!validatePlacement(false)) return;
    setSubmitting(true); setSubmitError(null);
    try {
      const r = await api.enrollExisting(lookedUpEmail, placement(), adminEmail);
      setDone({ kind: 'enrolled', studentId: r.studentId, name: studentName, admissionNumber: r.admissionNumber });
      onChanged();
    } catch (err) { applyServerError(err); } finally { setSubmitting(false); }
  }

  async function requestTransfer() {
    if (!validatePlacement(true)) return;
    setSubmitting(true); setSubmitError(null);
    try {
      await api.requestTransfer(lookedUpEmail, placement(), adminEmail);
      setDone({ kind: 'transfer', name: studentName });
      onChanged();
    } catch (err) { applyServerError(err); } finally { setSubmitting(false); }
  }

  const studentName = result && result.status !== 'not_found' ? result.student.name : '';
  const emailChanged = !!result && email.trim().toLowerCase() !== lookedUpEmail;

  // ── footer buttons per state ─────────────────────────────────────────
  let footer: React.ReactNode;
  if (done) {
    footer = (
      <>
        {done.kind === 'enrolled' && <SAButton variant="secondary" label="View Student Details" icon="eye" onPress={() => { onClose(); onViewStudent(done.studentId); }} />}
        <SAButton label="Done" onPress={onClose} testID="add-existing-done" />
      </>
    );
  } else if (view.canEnroll && !emailChanged) {
    footer = (
      <>
        <SAButton variant="secondary" label="Cancel" onPress={onClose} disabled={submitting} />
        <SAButton label="Add Student to School" icon="user-check" onPress={enroll} loading={submitting} testID="enroll-existing-submit" />
      </>
    );
  } else if (result?.status === 'enrolled_elsewhere' && !emailChanged) {
    footer = (
      <>
        <SAButton variant="secondary" label="Cancel" onPress={onClose} disabled={submitting} />
        <SAButton variant="secondary" label="Add Student" icon="user-plus" disabled accessibilityLabel="Add Student is unavailable while the student is enrolled at another school" />
        {view.canRequestTransfer && <SAButton label="Request Transfer" icon="repeat" onPress={requestTransfer} loading={submitting} testID="request-transfer-submit" />}
      </>
    );
  } else if (view.viewStudentId && !emailChanged) {
    footer = (
      <>
        <SAButton variant="secondary" label="Cancel" onPress={onClose} />
        <SAButton label="View Student Details" icon="eye" onPress={() => { onClose(); onViewStudent(view.viewStudentId!); }} testID="view-existing-student" />
      </>
    );
  } else if (result?.status === 'not_found' && !emailChanged) {
    footer = (
      <>
        <SAButton variant="secondary" label="Cancel" onPress={onClose} />
        <SAButton variant="secondary" label="Add Individual Student" icon="user-plus" onPress={() => { onClose(); onAddNew(); }} />
      </>
    );
  } else {
    footer = <SAButton variant="secondary" label="Cancel" onPress={onClose} />;
  }

  return (
    <SAModal
      visible={visible}
      onClose={onClose}
      title="Add Existing Student"
      subtitle="Enroll a student who already has an Aivorah account."
      icon="user-plus"
      iconTone="info"
      footer={footer}
      maxWidth={620}
      testID="add-existing-modal"
    >
      {done ? (
        <SABanner tone="success" title={done.kind === 'enrolled' ? `${done.name} was added to your school.` : `Transfer requested for ${done.name}.`}>
          {done.kind === 'enrolled'
            ? `Admission number ${done.admissionNumber}. They keep their Aivorah login, learning history and parent connection.`
            : 'Their current school has been asked to approve it. The student joins your school once it’s approved; you can follow it under Transfer requests.'}
        </SABanner>
      ) : (
        <>
          <View style={[styles.findRow, isMobile && styles.findRowMobile]}>
            <SATextField
              inputRef={emailRef}
              label="Student Email"
              required
              icon="mail"
              value={email}
              onChangeText={(t) => { setEmail(t); if (emailError) setEmailError(null); }}
              onSubmitEditing={find}
              placeholder="student@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              returnKeyType="search"
              error={emailError}
              hint="Use the exact email the student signs in with."
              style={{ flex: 1 }}
              testID="existing-email-input"
            />
            <SAButton label={looking ? 'Finding…' : 'Find Student'} icon="search" onPress={find} loading={looking} size="lg"
              style={!isMobile ? { marginTop: 27 } : undefined} testID="find-student" />
          </View>

          {emailChanged && <Text style={styles.muted}>The email changed. Press Find Student to look it up.</Text>}

          {result && !emailChanged && result.status !== 'not_found' && (
            <View style={styles.studentCard} testID="existing-student-card">
              <View style={styles.studentRow}>
                <Avatar name={result.student.name} size={56} />
                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <Text style={styles.studentName} numberOfLines={2}>{result.student.name}</Text>
                  <Text style={styles.studentEmail} numberOfLines={1}>{result.student.email}</Text>
                  <View style={styles.badges}>
                    <SABadge tone="success" icon="user" label="Existing Aivorah account" />
                    {result.status === 'eligible' && <SABadge tone="success" icon="check" label="Ready to enroll" />}
                    {result.status === 'already_enrolled' && <SABadge tone="warning" label={result.archived ? 'Archived here' : 'Already enrolled'} />}
                    {result.status === 'enrolled_elsewhere' && <SABadge tone="warning" label="Enrolled at another school" />}
                  </View>
                </View>
              </View>
              {result.status === 'eligible' && (
                <View style={styles.guardianRow}>
                  <Feather name="users" size={18} color={colors.primary} />
                  <Text style={styles.guardianLabel}>Parent / Guardian</Text>
                  <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}>
                    {result.guardian ? (
                      <>
                        <Text style={styles.guardianName} numberOfLines={1}>{result.guardian.name}</Text>
                        <Text style={styles.muted} numberOfLines={1}>{result.guardian.emailMasked}</Text>
                      </>
                    ) : <Text style={styles.muted}>No parent linked yet</Text>}
                  </View>
                </View>
              )}
              {result.status === 'enrolled_elsewhere' && (
                <Text style={styles.muted}>Guardian details are shared with your school once the transfer is approved.</Text>
              )}
            </View>
          )}

          {view.banner && !emailChanged && (
            <SABanner tone={view.banner.tone} title={view.banner.title}>{view.banner.body}</SABanner>
          )}

          {result?.status === 'enrolled_elsewhere' && !emailChanged && (
            <View style={[styles.note, { backgroundColor: colors.surfaceSubtle }]}>
              <Feather name="info" size={16} color={colors.textDim} />
              <Text style={[styles.muted, { flex: 1 }]}>The student’s Aivorah account, learning history and parent connection will remain the same.</Text>
            </View>
          )}

          {view.showPlacement && !emailChanged && (
            <View style={styles.placement} testID="placement-form">
              <Text style={styles.sectionTitle}>{view.canRequestTransfer ? 'Placement at your school after the transfer' : 'Placement at your school'}</Text>
              {isIB && <SAChips label="Curriculum" options={IB_LEVELS} value={curriculum} onChange={setCurriculum} />}
              {grades.length > 0 ? (
                <SAChips label="Grade" required options={grades.map((g) => g.name)} value={grade}
                  onChange={(g) => { setGrade(g); setSection(''); setFieldErrors((f) => ({ ...f, grade: undefined })); }} error={fieldErrors.grade} />
              ) : (
                <SATextField label="Grade" required value={grade} onChangeText={setGrade} placeholder="Grade 3" error={fieldErrors.grade} />
              )}
              {grade && sectionsForGrade.length > 0 ? (
                <SAChips label="Section" options={sectionsForGrade} value={section} onChange={setSection} />
              ) : grade ? (
                <SATextField label="Section" value={section} onChangeText={setSection} placeholder="A" hint="Optional" />
              ) : null}
              <SATextField label="Admission Number" value={admissionNumber} onChangeText={(t) => { setAdmissionNumber(t); setFieldErrors((f) => ({ ...f, admission: undefined })); }}
                placeholder="Leave blank to generate one" autoCapitalize="characters" error={fieldErrors.admission} testID="existing-admission-input" />
              {view.canRequestTransfer && (
                <View>
                  <Pressable
                    onPress={() => { setConsent((c) => !c); setFieldErrors((f) => ({ ...f, consent: undefined })); }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: consent }}
                    testID="transfer-consent"
                    style={(s: any) => [styles.consent, s.hovered && { backgroundColor: colors.cardHover }]}
                  >
                    <Feather name={consent ? 'check-square' : 'square'} size={22} color={consent ? colors.primary : colors.textDim} />
                    <Text style={[styles.consentText, { flex: 1 }]}>The student’s parent or guardian has asked for this transfer.</Text>
                  </Pressable>
                  {!!fieldErrors.consent && <Text style={[styles.muted, { color: tones.error.fg }]}>{fieldErrors.consent}</Text>}
                </View>
              )}
            </View>
          )}

          {!!submitError && <SABanner tone="error" title="Nothing was changed.">{submitError}</SABanner>}
        </>
      )}
    </SAModal>
  );
}

function makeStyles(colors: AppColors) {
  return StyleSheet.create({
    findRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
    findRowMobile: { flexDirection: 'column', alignItems: 'stretch' },
    studentCard: { borderWidth: 1, borderColor: colors.borderColor, borderRadius: radius.md, padding: 18, gap: 14, backgroundColor: colors.bgDark },
    studentRow: { flexDirection: 'row', gap: 16, alignItems: 'center' },
    studentName: { fontFamily: fonts.serif, fontSize: 20, fontWeight: '700', color: colors.textHeading },
    studentEmail: { fontFamily: fonts.sans, fontSize: 15, color: colors.textMuted },
    badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
    guardianRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: colors.borderColor, paddingTop: 14 },
    guardianLabel: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '600', color: colors.textHeading },
    guardianName: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '700', color: colors.textHeading },
    muted: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.textMuted },
    note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: radius.sm },
    placement: { gap: 16, borderTopWidth: 1, borderTopColor: colors.borderColor, paddingTop: 16 },
    sectionTitle: { fontFamily: fonts.serif, fontSize: 17, fontWeight: '700', color: colors.textHeading },
    consent: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderColor, minHeight: 48 },
    consentText: { fontFamily: fonts.sans, fontSize: 15, color: colors.textHeading },
  });
}
