import React from 'react';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { RemoveStudentDialog, REMOVE_STUDENT_COPY } from '../RemoveStudentDialog';

jest.mock('../../../../../context/ThemeContext', () => {
  const theme = jest.requireActual('../../../../../theme');
  return { useTheme: () => ({ colors: theme.schoolAdminLightColors, isDark: false }) };
});

test('explains exactly what removal does, with Cancel and Remove Student from School', async () => {
  await render(<RemoveStudentDialog visible studentName="Riya Sen" onCancel={jest.fn()} onConfirm={jest.fn()} />);
  expect(screen.getAllByText('Remove Student from School').length).toBeGreaterThan(0);
  expect(screen.getByText(REMOVE_STUDENT_COPY)).toBeTruthy();
  expect(REMOVE_STUDENT_COPY).toBe(
    'Removing this student will end their enrollment at your school and revoke access to this school’s resources. ' +
    'Their Aivorah account and records belonging to other schools will remain unaffected.');
  expect(screen.getByTestId('remove-student-cancel')).toBeTruthy();
  expect(screen.queryByText(/permanently/i)).toBeNull();
});

test('confirm passes the optional reason; Cancel does nothing else', async () => {
  const user = userEvent.setup();
  const onConfirm = jest.fn().mockResolvedValue(null);
  const onCancel = jest.fn();
  await render(<RemoveStudentDialog visible studentName="Riya Sen" onCancel={onCancel} onConfirm={onConfirm} />);
  await user.press(screen.getByTestId('remove-student-cancel'));
  expect(onCancel).toHaveBeenCalled();
  expect(onConfirm).not.toHaveBeenCalled();
  await user.type(screen.getByLabelText('Reason (optional)'), ' Moved city ');
  await user.press(screen.getByTestId('remove-student-confirm'));
  await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('Moved city'));
});

test('a failure keeps the dialog open with the reason it failed', async () => {
  const user = userEvent.setup();
  const onConfirm = jest.fn().mockResolvedValue('Could not remove this student. Nothing was changed — try again.');
  await render(<RemoveStudentDialog visible studentName="Riya Sen" onCancel={jest.fn()} onConfirm={onConfirm} />);
  await user.press(screen.getByTestId('remove-student-confirm'));
  expect(await screen.findByText('The student was not removed.')).toBeTruthy();
  expect(screen.getByText(/Nothing was changed/)).toBeTruthy();
});
