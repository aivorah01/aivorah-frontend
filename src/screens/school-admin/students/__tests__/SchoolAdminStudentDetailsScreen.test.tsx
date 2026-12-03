import React from 'react';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import SchoolAdminStudentDetailsScreen from '../SchoolAdminStudentDetailsScreen';
import { schoolAdminStudentsService as api, StudentsApiError } from '../services/schoolAdminStudentsService';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb: any) => { jest.requireActual('react').useEffect(() => cb(), [cb]); },
}));
jest.mock('../../../../components/common/Header', () => () => null);
jest.mock('../../../../components/common/ScreenLayout', () => ({ children }: any) => children);
jest.mock('../../../../context/AuthContext', () => ({ useAuth: () => ({ user: { email: 'admin@alpha.test', role: 'school_admin' } }) }));
jest.mock('../../../../context/ThemeContext', () => {
  const theme = jest.requireActual('../../../../theme');
  return { useTheme: () => ({ colors: theme.schoolAdminLightColors, isDark: false }) };
});
jest.mock('../services/schoolAdminStudentsService', () => {
  const actual = jest.requireActual('../services/schoolAdminStudentsService');
  return {
    ...actual,
    schoolAdminStudentsService: {
      getStudentDetail: jest.fn(), getActivity: jest.fn(), updateStudent: jest.fn(), updateStudentStatus: jest.fn(), removeFromSchool: jest.fn(),
    },
  };
});

const m = api as jest.Mocked<typeof api>;
const DETAIL = {
  id: 's1', name: 'Riya Sen', email: 'riya@x.test', admissionNumber: 'A-1', grade: 'Grade 3', section: 'A', curriculum: 'CBSE',
  status: 'active', joinedAt: '2026-10-30T00:00:00Z', lastActiveAt: null,
  parent: { name: 'Riya Mum', email: 'riya.mum@x.test', phone: '+91 90000 10001' },
} as any;
const nav = () => ({ navigate: jest.fn(), setParams: jest.fn(), openDrawer: jest.fn() });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(jest.requireActual('react-native'), 'useWindowDimensions').mockReturnValue({ width: 1440, height: 900, scale: 1, fontScale: 1 });
  m.getStudentDetail.mockResolvedValue(DETAIL);
  m.getActivity.mockResolvedValue({ enrolledOn: '2026-11-02T00:00:00Z', items: [] });
});
afterEach(() => jest.restoreAllMocks());

test('structured sections: academic, guardian, enrollment; destructive action kept apart', async () => {
  await render(<SchoolAdminStudentDetailsScreen navigation={nav()} route={{ params: { id: 's1' } }} />);
  expect(await screen.findByTestId('academic-card')).toBeTruthy();
  expect(screen.getByTestId('detail-admission').props.children).toBe('A-1');
  expect(screen.getByTestId('guardian-card')).toBeTruthy();
  expect(screen.getByText('riya.mum@x.test')).toBeTruthy();
  expect(screen.getByTestId('enrollment-card')).toBeTruthy();
  expect(screen.getByText('Full access to this school')).toBeTruthy();
  expect(screen.getAllByText('2 Nov 2026').length).toBeGreaterThan(0); // joined via enrollment event
  expect(screen.getByTestId('danger-zone')).toBeTruthy();
  expect(screen.queryByText(/permanently/i)).toBeNull();
});

test('Remove Student from School: confirm, call the API, go back to the list', async () => {
  const user = userEvent.setup();
  const n = nav();
  m.removeFromSchool.mockResolvedValue({ ok: true, guardiansRevoked: 1 });
  await render(<SchoolAdminStudentDetailsScreen navigation={n} route={{ params: { id: 's1' } }} />);
  await user.press(await screen.findByTestId('remove-student'));
  expect(await screen.findByTestId('remove-student-dialog')).toBeTruthy();
  await user.press(screen.getByTestId('remove-student-confirm'));
  await waitFor(() => expect(m.removeFromSchool).toHaveBeenCalledWith('s1', 'admin@alpha.test', undefined));
  expect(n.navigate).toHaveBeenCalledWith('SchoolAdminStudents', { notice: expect.stringMatching(/was removed from your school/) });
});

test('a failed removal keeps the student and explains it', async () => {
  const user = userEvent.setup();
  const n = nav();
  m.removeFromSchool.mockRejectedValue(new StudentsApiError('Could not remove this student. Nothing was changed — try again.', 500, null, {}));
  await render(<SchoolAdminStudentDetailsScreen navigation={n} route={{ params: { id: 's1' } }} />);
  await user.press(await screen.findByTestId('remove-student'));
  await user.press(await screen.findByTestId('remove-student-confirm'));
  expect(await screen.findByText('The student was not removed.')).toBeTruthy();
  expect(n.navigate).not.toHaveBeenCalled();
});

test('status actions from Manage Enrollment still work', async () => {
  const user = userEvent.setup();
  m.updateStudentStatus.mockResolvedValue(undefined);
  await render(<SchoolAdminStudentDetailsScreen navigation={nav()} route={{ params: { id: 's1' } }} />);
  await user.press(await screen.findByTestId('manage-enrollment'));
  await user.press(screen.getByText('Mark Inactive'));
  await waitFor(() => expect(m.updateStudentStatus).toHaveBeenCalledWith('s1', 'inactive', 'admin@alpha.test'));
});

test('Edit Details saves through the existing PATCH', async () => {
  const user = userEvent.setup();
  m.updateStudent.mockResolvedValue(undefined);
  await render(<SchoolAdminStudentDetailsScreen navigation={nav()} route={{ params: { id: 's1' } }} />);
  await user.press(await screen.findByTestId('edit-details'));
  await user.press(await screen.findByTestId('edit-student-save'));
  await waitFor(() => expect(m.updateStudent).toHaveBeenCalledWith('s1', expect.objectContaining({ name: 'Riya Sen', admissionNumber: 'A-1', parentName: 'Riya Mum' }), 'admin@alpha.test'));
});

test('a student who is no longer in this school shows a clear message', async () => {
  m.getStudentDetail.mockRejectedValue(new StudentsApiError('Student not found', 404, null, {}));
  await render(<SchoolAdminStudentDetailsScreen navigation={nav()} route={{ params: { id: 's9' } }} />);
  expect(await screen.findByText('This student isn’t enrolled in your school.')).toBeTruthy();
  expect(screen.queryByTestId('danger-zone')).toBeNull();
});
