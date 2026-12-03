import type { ExistingStudentLookup } from '../services/schoolAdminStudentsService';
import type { Tone } from '../ui/StudentsUi';

export interface ExistingStudentView {
  /** Show the grade/section/admission form. */
  showPlacement: boolean;
  /** "Add Student to School" is allowed. */
  canEnroll: boolean;
  /** "Request Transfer" is allowed. */
  canRequestTransfer: boolean;
  banner: { tone: Tone; title: string; body: string } | null;
  /** Show a "View Student Details" link to this id. */
  viewStudentId: string | null;
}

/** How the Add Existing Student modal presents one lookup result. */
export function existingStudentView(r: ExistingStudentLookup | null): ExistingStudentView {
  const none: ExistingStudentView = { showPlacement: false, canEnroll: false, canRequestTransfer: false, banner: null, viewStudentId: null };
  if (!r) return none;
  switch (r.status) {
    case 'not_found':
      return {
        ...none,
        banner: {
          tone: 'error',
          title: 'No student account found for this email.',
          body: 'Check the spelling. If the student is new to Aivorah, use Add Individual Student to create their account.',
        },
      };
    case 'already_enrolled':
      return {
        ...none,
        viewStudentId: r.student.id,
        banner: r.archived
          ? { tone: 'warning', title: 'This student is already in your school, but archived.', body: 'Open their details to restore them instead of adding them again.' }
          : { tone: 'warning', title: 'This student is already enrolled in your school.', body: 'They can’t be added twice. Open their details to change their class or status.' },
      };
    case 'enrolled_elsewhere': {
      const t = r.transfer;
      if (t?.requestedByYou) {
        return {
          ...none,
          banner: { tone: 'info', title: 'Transfer request sent.', body: 'The student’s current school needs to approve it. They’ll join your school as soon as it’s approved.' },
        };
      }
      if (t) {
        return {
          ...none,
          banner: { tone: 'warning', title: 'This student is currently enrolled in another school.', body: 'Another transfer request for this student is already open, so a new one can’t be sent yet.' },
        };
      }
      return {
        ...none,
        showPlacement: true,
        canRequestTransfer: true,
        banner: {
          tone: 'warning',
          title: 'This student is currently enrolled in another school.',
          body: 'You can request a transfer to move the student to your school. Once their current school approves the request, the student will be enrolled here.',
        },
      };
    }
    case 'eligible':
      return {
        ...none,
        showPlacement: true,
        canEnroll: true,
        banner: r.previouslyWithdrawn
          ? { tone: 'info', title: 'Previously withdrawn from a school.', body: 'They can be enrolled here. Their Aivorah account and parent connection stay as they are.' }
          : null,
      };
    default:
      return none;
  }
}

/** Friendly text for an error code from enroll / transfer calls. */
export function enrollErrorMessage(code: string | null, fallback: string): string {
  switch (code) {
    case 'ADMISSION_TAKEN': return 'This admission number is already used by another student. Choose another, or leave it blank to generate one.';
    case 'GRADE_REQUIRED': return 'Choose a grade.';
    case 'CONSENT_REQUIRED': return 'Confirm that the parent or guardian asked for this transfer.';
    case 'RATE_LIMITED': return 'Too many lookups. Please wait a few minutes and try again.';
    case 'NETWORK': return 'Could not reach the server. Check your connection and try again.';
    default: return fallback;
  }
}
