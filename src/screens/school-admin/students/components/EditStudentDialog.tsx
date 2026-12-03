/**
 * Edit Details — the same fields and PATCH /students/:id call the old
 * detail drawer used (name, grade, section, admission number, and the linked
 * parent's name and phone). Login email can't be changed here.
 */
import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '../../../../context/ThemeContext';
import { fonts } from '../../../../theme';
import type { StudentDetail, StudentEditPatch } from '../services/schoolAdminStudentsService';
import { SAModal, SAButton, SABanner, SATextField, useStudentsLayout } from '../ui/StudentsUi';

export function EditStudentDialog({ visible, detail, onClose, onSave }: {
  visible: boolean; detail: StudentDetail | null; onClose: () => void; onSave: (patch: StudentEditPatch) => Promise<string | null>;
}) {
  const { colors } = useTheme();
  const { isMobile } = useStudentsLayout();
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [adm, setAdm] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !detail) return;
    /* eslint-disable react-hooks/set-state-in-effect -- seed the form from the student when it opens */
    setName(detail.name || ''); setGrade(detail.grade || ''); setSection(detail.section || ''); setAdm(detail.admissionNumber || '');
    setParentName(detail.parent?.name || ''); setParentPhone(detail.parent?.phone || ''); setError(null); setNameError(null); setSaving(false);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [visible, detail]);

  async function save() {
    if (!name.trim()) { setNameError('Enter the student’s name.'); return; }
    setSaving(true); setError(null);
    const patch: StudentEditPatch = { name: name.trim(), grade: grade.trim(), section: section.trim(), admissionNumber: adm.trim() };
    if (detail?.parent) { patch.parentName = parentName.trim(); patch.parentPhone = parentPhone.trim(); }
    const err = await onSave(patch);
    setSaving(false);
    if (err) setError(err);
  }

  const row = { flexDirection: isMobile ? 'column' : 'row', gap: 14 } as const;
  return (
    <SAModal
      visible={visible}
      onClose={onClose}
      title="Edit Details"
      subtitle={detail?.email ? `Login email ${detail.email} can’t be changed here.` : undefined}
      icon="edit-2"
      iconTone="info"
      maxWidth={600}
      testID="edit-student-dialog"
      footer={(
        <>
          <SAButton variant="secondary" label="Cancel" onPress={onClose} disabled={saving} />
          <SAButton label="Save changes" icon="check" onPress={save} loading={saving} testID="edit-student-save" />
        </>
      )}
    >
      <SATextField label="Student name" required value={name} onChangeText={(t) => { setName(t); setNameError(null); }} error={nameError} />
      <View style={row}>
        <SATextField label="Grade" value={grade} onChangeText={setGrade} placeholder="Grade 3" style={{ flex: 1 }} />
        <SATextField label="Section" value={section} onChangeText={setSection} placeholder="A" style={{ flex: 1 }} />
      </View>
      <SATextField label="Admission number" value={adm} onChangeText={setAdm} autoCapitalize="characters" />
      <Text style={{ fontFamily: fonts.serif, fontSize: 17, fontWeight: '700', color: colors.textHeading, marginTop: 4 }}>Parent / Guardian</Text>
      {detail?.parent ? (
        <View style={row}>
          <SATextField label="Parent name" value={parentName} onChangeText={setParentName} style={{ flex: 1 }} />
          <SATextField label="Parent phone" value={parentPhone} onChangeText={setParentPhone} keyboardType="phone-pad" placeholder="+91 90000 00000" style={{ flex: 1 }} />
        </View>
      ) : (
        <Text style={{ fontFamily: fonts.sans, fontSize: 15, color: colors.textMuted }}>No parent account is linked to this student yet.</Text>
      )}
      {!!error && <SABanner tone="error" title="Changes were not saved.">{error}</SABanner>}
    </SAModal>
  );
}
