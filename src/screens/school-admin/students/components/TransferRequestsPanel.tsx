/**
 * Transfers on the Students page.
 *  - Incoming: another school asked to move one of OUR students. We approve
 *    (the move happens at once, in one transaction) or reject.
 *  - Sent: requests WE made, with their status; pending ones can be cancelled.
 * Hidden when there is nothing to show.
 */
import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../../../context/ThemeContext';
import { radius, fonts } from '../../../../theme';
import type { AppColors } from '../../../../theme';
import type { TransferRequests } from '../services/schoolAdminStudentsService';
import { SAButton, SABadge, SABanner, SAModal, Avatar, useStudentsLayout, type Tone } from '../ui/StudentsUi';

const STATUS: Record<string, { label: string; tone: Tone }> = {
  requested: { label: 'Requested', tone: 'warning' },
  pending: { label: 'Awaiting approval', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  completed: { label: 'Completed', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'error' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

const day = (iso: string | null) => {
  if (!iso) return '';
  try { return new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; }
};

export function TransferRequestsPanel({ data, onApprove, onReject, onCancel, onViewStudent }: {
  data: TransferRequests | null;
  onApprove: (id: string) => Promise<string | null>;
  onReject: (id: string) => Promise<string | null>;
  onCancel: (id: string) => Promise<string | null>;
  onViewStudent: (id: string) => void;
}) {
  const { colors } = useTheme();
  const { isMobile } = useStudentsLayout();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; name: string; school: string } | null>(null);

  if (!data || (data.incoming.length === 0 && data.outgoing.length === 0)) return null;

  async function run(key: string, fn: () => Promise<string | null>) {
    setBusy(key); setError(null);
    const err = await fn();
    setBusy(null);
    if (err) setError(err);
    return !err;
  }

  return (
    <View style={styles.panel} testID="transfer-requests-panel">
      <Text style={styles.title} accessibilityRole="header">Transfer requests</Text>
      {!!error && <SABanner tone="error" title="Nothing was changed.">{error}</SABanner>}

      {data.incoming.map((r) => (
        <View key={r.id} style={[styles.row, isMobile && styles.rowMobile]} testID={`incoming-transfer-${r.id}`}>
          <Avatar name={r.student.name} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.name}>{r.student.name}</Text>
            <Text style={styles.meta}>
              {r.requestingSchool} asked to transfer this student · {[r.student.grade, r.student.section].filter(Boolean).join(' · ') || 'No class'} · {day(r.requestedAt)}
            </Text>
          </View>
          <View style={[styles.actions, isMobile && styles.actionsMobile]}>
            <SAButton variant="ghost" label="View" icon="eye" onPress={() => onViewStudent(r.student.id)} />
            <SAButton variant="secondary" label="Reject" loading={busy === `reject:${r.id}`} disabled={!!busy && busy !== `reject:${r.id}`}
              onPress={() => run(`reject:${r.id}`, () => onReject(r.id))} />
            <SAButton label="Approve" icon="check" disabled={!!busy}
              onPress={() => setConfirm({ id: r.id, name: r.student.name, school: r.requestingSchool })} testID={`approve-transfer-${r.id}`} />
          </View>
        </View>
      ))}

      {data.outgoing.map((r) => {
        const st = STATUS[r.status] || { label: r.status, tone: 'neutral' as Tone };
        return (
          <View key={r.id} style={[styles.row, isMobile && styles.rowMobile]} testID={`outgoing-transfer-${r.id}`}>
            <Avatar name={r.student.name} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.name}>{r.student.name}</Text>
              <Text style={styles.meta}>
                You requested a transfer into {[r.placement.grade, r.placement.section].filter(Boolean).join(' · ')} · {day(r.requestedAt)}
              </Text>
            </View>
            <View style={[styles.actions, isMobile && styles.actionsMobile]}>
              <SABadge tone={st.tone} label={st.label} dot />
              {r.status === 'pending' && (
                <SAButton variant="ghost" label="Cancel request" loading={busy === `cancel:${r.id}`} disabled={!!busy && busy !== `cancel:${r.id}`}
                  onPress={() => run(`cancel:${r.id}`, () => onCancel(r.id))} />
              )}
              {r.status === 'completed' && r.student.id && (
                <SAButton variant="ghost" label="View" icon="eye" onPress={() => onViewStudent(r.student.id!)} />
              )}
            </View>
          </View>
        );
      })}

      <SAModal
        visible={!!confirm}
        onClose={() => setConfirm(null)}
        title="Approve transfer?"
        icon="repeat"
        iconTone="warning"
        maxWidth={520}
        footer={(
          <>
            <SAButton variant="secondary" label="Cancel" onPress={() => setConfirm(null)} disabled={!!busy} />
            <SAButton label="Approve transfer" icon="check" loading={!!confirm && busy === `approve:${confirm.id}`} testID="confirm-approve-transfer"
              onPress={async () => {
                if (!confirm) return;
                const ok = await run(`approve:${confirm.id}`, () => onApprove(confirm.id));
                if (ok) setConfirm(null);
              }} />
          </>
        )}
      >
        <Text style={styles.body}>
          {confirm?.name} will leave your school and join {confirm?.school} straight away. Their enrollment here ends and your school loses access
          to them. Their Aivorah account, learning history and parent connection stay the same.
        </Text>
      </SAModal>
    </View>
  );
}

function makeStyles(colors: AppColors) {
  return StyleSheet.create({
    panel: { backgroundColor: colors.cardDark, borderWidth: 1, borderColor: colors.borderColor, borderRadius: radius.md, padding: 18, gap: 12, marginBottom: 20 },
    title: { fontFamily: fonts.serif, fontSize: 18, fontWeight: '700', color: colors.textHeading },
    row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.borderColor },
    rowMobile: { flexWrap: 'wrap' },
    name: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '700', color: colors.textHeading },
    meta: { fontFamily: fonts.sans, fontSize: 14, color: colors.textMuted, marginTop: 2, lineHeight: 19 },
    actions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' },
    actionsMobile: { width: '100%', justifyContent: 'flex-start' },
    body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.textMuted },
  });
}
