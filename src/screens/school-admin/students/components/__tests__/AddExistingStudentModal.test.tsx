import React from 'react';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { AddExistingStudentModal } from '../AddExistingStudentModal';
import { schoolAdminStudentsService as api, StudentsApiError } from '../../services/schoolAdminStudentsService';

jest.mock('../../../../../context/ThemeContext', () => {
  const theme = jest.requireActual('../../../../../theme');
  return { useTheme: () => ({ colors: theme.schoolAdminLightColors, isDark: false }) };
});

jest.mock('../../services/schoolAdminStudentsService', () => {
  const actual = jest.requireActual('../../services/schoolAdminStudentsService');
  return {
    ...actual,
    schoolAdminStudentsService: {
      getGradeOptions: jest.fn(),
      getSchoolCurriculum: jest.fn(),
      lookupExisting: jest.fn(),
      enrollExisting: jest.fn(),
      requestTransfer: jest.fn(),
    },
  };
});

const m = api as jest.Mocked<typeof api>;
const ADMIN = 'admin@beta.test';

function setup() {
  const props = {
    visible: true, adminEmail: ADMIN, onClose: jest.fn(), onChanged: jest.fn(), onViewStudent: jest.fn(), onAddNew: jest.fn(),
  };
  return { props, user: userEvent.setup() };
}

async function find(user: ReturnType<typeof userEvent.setup>, email: string) {
  await user.type(screen.getByTestId('existing-email-input'), email);
  await user.press(screen.getByTestId('find-student'));
}

beforeEach(() => {
  jest.clearAllMocks();
  m.getGradeOptions.mockResolvedValue([{ name: 'Grade 3', sections: ['A', 'D'] }, { name: 'Grade 4', sections: ['C'] }]);
  m.getSchoolCurriculum.mockResolvedValue('CBSE');
});

test('asks only for the email first and checks it before looking up', async () => {
  const { props, user } = setup();
  await render(<AddExistingStudentModal {...props} />);
  expect(screen.getByText('Add Existing Student')).toBeTruthy();
  expect(screen.queryByTestId('placement-form')).toBeNull();
  await find(user, 'riya');
  expect(await screen.findByText(/full email address/)).toBeTruthy();
  expect(m.lookupExisting).not.toHaveBeenCalled();
});

test('eligible student: card with masked guardian, placement, then Add Student to School', async () => {
  m.lookupExisting.mockResolvedValue({
    status: 'eligible', student: { name: 'Dev Rao', email: 'dev@x.test', grade: 'Grade 4' },
    guardian: { name: 'Rao Parent', emailMasked: 'r******@x.test' }, previouslyWithdrawn: false,
  });
  m.enrollExisting.mockResolvedValue({ ok: true, studentId: 's3', admissionNumber: 'BETA-1001' });
  const { props, user } = setup();
  await render(<AddExistingStudentModal {...props} />);
  await find(user, ' Dev@X.test ');

  expect(m.lookupExisting).toHaveBeenCalledWith('dev@x.test', ADMIN);
  expect(await screen.findByText('Dev Rao')).toBeTruthy();
  expect(screen.getByText('Existing Aivorah account')).toBeTruthy();
  expect(screen.getByText('Ready to enroll')).toBeTruthy();
  expect(screen.getByText('r******@x.test')).toBeTruthy();
  expect(screen.getByTestId('placement-form')).toBeTruthy();
  expect(screen.queryByTestId('request-transfer-submit')).toBeNull();

  await user.press(screen.getByText('C'));
  await user.type(screen.getByTestId('existing-admission-input'), 'B-100');
  await user.press(screen.getByTestId('enroll-existing-submit'));

  await waitFor(() => expect(m.enrollExisting).toHaveBeenCalledWith('dev@x.test', { grade: 'Grade 4', section: 'C', curriculum: undefined, admissionNumber: 'B-100' }, ADMIN));
  expect(await screen.findByText('Dev Rao was added to your school.')).toBeTruthy();
  expect(props.onChanged).toHaveBeenCalled();
});

test('grade is required before enrolling', async () => {
  m.lookupExisting.mockResolvedValue({ status: 'eligible', student: { name: 'Dev Rao', email: 'dev@x.test', grade: null }, guardian: null, previouslyWithdrawn: false });
  const { props, user } = setup();
  await render(<AddExistingStudentModal {...props} />);
  await find(user, 'dev@x.test');
  await user.press(await screen.findByTestId('enroll-existing-submit'));
  expect(await screen.findByText('Choose a grade.')).toBeTruthy();
  expect(m.enrollExisting).not.toHaveBeenCalled();
});

test('already in this school: no enroll, View Student Details opens them', async () => {
  m.lookupExisting.mockResolvedValue({ status: 'already_enrolled', archived: false, student: { id: 's1', name: 'Riya Sen', email: 'riya@x.test' } });
  const { props, user } = setup();
  await render(<AddExistingStudentModal {...props} />);
  await find(user, 'riya@x.test');
  expect(await screen.findByText('This student is already enrolled in your school.')).toBeTruthy();
  expect(screen.queryByTestId('enroll-existing-submit')).toBeNull();
  await user.press(screen.getByTestId('view-existing-student'));
  expect(props.onViewStudent).toHaveBeenCalledWith('s1');
});

test('at another school: Add Student disabled, Request Transfer needs guardian consent', async () => {
  m.lookupExisting.mockResolvedValue({ status: 'enrolled_elsewhere', student: { name: 'Riya Sen', email: 'riya@x.test' }, transfer: null });
  m.requestTransfer.mockResolvedValue({ ok: true, requestId: 't1' });
  const { props, user } = setup();
  await render(<AddExistingStudentModal {...props} />);
  await find(user, 'riya@x.test');

  expect(await screen.findByText('This student is currently enrolled in another school.')).toBeTruthy();
  expect(screen.getByText(/account, learning history and parent connection will remain the same/)).toBeTruthy();
  const addBtn = screen.getByLabelText('Add Student is unavailable while the student is enrolled at another school');
  expect(addBtn.props.accessibilityState).toMatchObject({ disabled: true });
  expect(screen.queryByTestId('enroll-existing-submit')).toBeNull();

  await user.press(screen.getByText('Grade 3'));
  await user.press(screen.getByTestId('request-transfer-submit'));
  expect(await screen.findByText('Confirm that the parent or guardian asked for this transfer.')).toBeTruthy();
  expect(m.requestTransfer).not.toHaveBeenCalled();

  await user.press(screen.getByTestId('transfer-consent'));
  await user.press(screen.getByTestId('request-transfer-submit'));
  await waitFor(() => expect(m.requestTransfer).toHaveBeenCalledWith('riya@x.test', expect.objectContaining({ grade: 'Grade 3' }), ADMIN));
  expect(await screen.findByText('Transfer requested for Riya Sen.')).toBeTruthy();
});

test('not found: suggests Add Individual Student', async () => {
  m.lookupExisting.mockResolvedValue({ status: 'not_found' });
  const { props, user } = setup();
  await render(<AddExistingStudentModal {...props} />);
  await find(user, 'nobody@x.test');
  expect(await screen.findByText('No student account found for this email.')).toBeTruthy();
  await user.press(screen.getByText('Add Individual Student'));
  expect(props.onAddNew).toHaveBeenCalled();
});

test('server says the admission number is taken: shown on the field, nothing else changes', async () => {
  m.lookupExisting.mockResolvedValue({ status: 'eligible', student: { name: 'Dev Rao', email: 'dev@x.test', grade: 'Grade 4' }, guardian: null, previouslyWithdrawn: false });
  m.enrollExisting.mockRejectedValue(new StudentsApiError('taken', 409, 'ADMISSION_TAKEN', {}));
  const { props, user } = setup();
  await render(<AddExistingStudentModal {...props} />);
  await find(user, 'dev@x.test');
  await user.press(await screen.findByTestId('enroll-existing-submit'));
  expect(await screen.findByText(/admission number is already used/)).toBeTruthy();
  expect(props.onChanged).not.toHaveBeenCalled();
});

test('rate limited lookups show a clear message', async () => {
  m.lookupExisting.mockRejectedValue(new StudentsApiError('Too many', 429, 'RATE_LIMITED', {}));
  const { props, user } = setup();
  await render(<AddExistingStudentModal {...props} />);
  await find(user, 'dev@x.test');
  expect(await screen.findByText(/Too many lookups/)).toBeTruthy();
});
