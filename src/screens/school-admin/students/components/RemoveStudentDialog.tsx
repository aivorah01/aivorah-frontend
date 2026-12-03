import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { useTheme } from '../../../../context/ThemeContext';
import { fonts } from '../../../../theme';
import { SAModal, SAButton, SABanner, SATextField } from '../ui/StudentsUi';

export const REMOVE_STUDENT_COPY =
  'Removing this student will end their enrollment at your school and revoke access to this school’s resources. ' +
  'Their Aivorah account and records belonging to other schools will remain unaffected.';

/** Confirmation for Remove Student from School. `onConfirm` returns an error message or null. */
export function RemoveStudentDialog({ visible, studentName, onCancel, onConfirm }: {
  visible: boolean; studentName: string; onCancel: () => void; onConfirm: (reason: string) => Promise<string | null>;
}) {
  const { colors } = useTheme();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset each time it opens
    if (visible) { setReason(''); setError(null); setBusy(false); }
  }, [visible]);

  async function confirm() {
    setBusy(true); setError(null);
    const err = await onConfirm(reason.trim());
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <SAModal
      visible={visible}
      onClose={busy ? () => {} : onCancel}
      dismissable={!busy}
      title="Remove Student from School"
      subtitle={studentName}
      icon="user-x"
      iconTone="error"
      maxWidth={560}
      testID="remove-student-dialog"
      footer={(
        <>
          <SAButton variant="secondary" label="Cancel" onPress={onCancel} disabled={busy} testID="remove-student-cancel" />
          <SAButton variant="destructive" label="Remove Student from School" icon="user-x" onPress={confirm} loading={busy} testID="remove-student-confirm" />
        </>
      )}
    >
      <Text style={{ fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.textMuted }}>{REMOVE_STUDENT_COPY}</Text>
      <SATextField label="Reason (optional)" value={reason} onChangeText={setReason} placeholder="For example: moved to another city" maxLength={500}
        hint="Kept in your school’s records of this student." editable={!busy} />
      {!!error && <SABanner tone="error" title="The student was not removed.">{error}</SABanner>}
    </SAModal>
  );
}
