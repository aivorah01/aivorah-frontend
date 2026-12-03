import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import SchoolAdminStudentsScreen from '../SchoolAdminStudentsScreen';
import { schoolAdminStudentsService as api } from '../services/schoolAdminStudentsService';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
  useRoute: () => ({ name: 'SchoolAdminStudents' }),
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
      getStudents: jest.fn(), getFacets: jest.fn(), getSummary: jest.fn(), getTransferRequests: jest.fn(),
      reviewTransfer: jest.fn(), cancelTransfer: jest.fn(), getGradeOptions: jest.fn(), getSchoolCurriculum: jest.fn(),
      bulkUpdateStatus: jest.fn(), bulkPromote: jest.fn(),
    },
  };
});

const m = api as jest.Mocked<typeof api>;
const ROWS = [
  { id: 's1', name: 'Riya Sen', email: 'riya@x.test', admissionNumber: 'A-1', grade: 'Grade 3', section: 'A', status: 'active', joinedAt: '2026-01-01', lastActiveAt: null },
  { id: 's2', name: 'Kabir Sen', email: 'kabir@x.test', admissionNumber: 'A-2', grade: 'Grade 5', section: 'B', status: 'invited', joinedAt: '2026-01-01', lastActiveAt: null },
] as any;

function nav() { return { navigate: jest.fn(), openDrawer: jest.fn(), setParams: jest.fn() }; }

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(jest.requireActual('react-native'), 'useWindowDimensions').mockReturnValue({ width: 1440, height: 900, scale: 1, fontScale: 1 });
  m.getStudents.mockResolvedValue({ items: ROWS, total: 2 });
  m.getFacets.mockResolvedValue({ grades: ['Grade 3', 'Grade 5'], sections: ['A', 'B'], curriculums: ['CBSE'] });
  m.getSummary.mockResolvedValue({ total: 2, active: 1, invited: 1, inactive: 0, archived: 0, grades: 12, sections: 14, pendingTransferApprovals: 1 });
  m.getTransferRequests.mockResolvedValue({
    incoming: [{ id: 't1', status: 'pending', requestedAt: '2026-12-01', requestingSchool: 'Beta School',
      student: { id: 's1', name: 'Riya Sen', email: 'riya@x.test', grade: 'Grade 3', section: 'A', admissionNumber: 'A-1' } }],
    outgoing: [],
  });
  m.reviewTransfer.mockResolvedValue({ ok: true, status: 'completed' });
});
afterEach(() => jest.restoreAllMocks());

test('real counts in the stat cards and the roster in the table', async () => {
  await render(<SchoolAdminStudentsScreen navigation={nav()} route={{ name: 'SchoolAdminStudents' }} />);
  await waitFor(() => expect(screen.getByTestId('stat-total').props.children).toBe(2));
  expect(screen.getByTestId('stat-grades').props.children).toBe(12);
  expect(screen.getByTestId('stat-sections').props.children).toBe(14);
  expect(screen.getByTestId('stat-active').props.children).toBe(1);
  expect(screen.getByTestId('stat-invited').props.children).toBe(1);
  expect(await screen.findByTestId('students-table')).toBeTruthy();
  expect(screen.getByText('riya@x.test')).toBeTruthy();
  expect(screen.getByText('Showing 1–2 of 2 students')).toBeTruthy();
});

test('Add Student menu routes to the existing form, the existing import, or the new flow', async () => {
  const user = userEvent.setup();
  const n = nav();
  await render(<SchoolAdminStudentsScreen navigation={n} route={{ name: 'SchoolAdminStudents' }} />);
  await screen.findByTestId('students-table');
  expect(screen.queryByText('Import Students')).toBeNull(); // the menu covers it; one primary button

  await user.press(screen.getByTestId('add-student-trigger'));
  await user.press(screen.getByTestId('add-student-option-individual'));
  expect(n.navigate).toHaveBeenLastCalledWith('SchoolAdminAddStudent');

  await user.press(screen.getByTestId('add-student-trigger'));
  await user.press(screen.getByTestId('add-student-option-bulk'));
  expect(n.navigate).toHaveBeenLastCalledWith('SchoolAdminBulkImport');

  m.getGradeOptions.mockResolvedValue([]);
  m.getSchoolCurriculum.mockResolvedValue(null);
  await user.press(screen.getByTestId('add-student-trigger'));
  await user.press(screen.getByTestId('add-student-option-existing'));
  expect(await screen.findByTestId('add-existing-modal')).toBeTruthy();
});

test('rows open Student Details; the pencil opens it in edit', async () => {
  const user = userEvent.setup();
  const n = nav();
  await render(<SchoolAdminStudentsScreen navigation={n} route={{ name: 'SchoolAdminStudents' }} />);
  await screen.findByTestId('students-table');
  await user.press(screen.getByLabelText('View Riya Sen'));
  expect(n.navigate).toHaveBeenLastCalledWith('SchoolAdminStudentDetails', { id: 's1' });
  await user.press(screen.getByLabelText('Edit Kabir Sen'));
  expect(n.navigate).toHaveBeenLastCalledWith('SchoolAdminStudentDetails', { id: 's2', edit: true });
});

test('search and filters go to the server together', async () => {
  const user = userEvent.setup();
  await render(<SchoolAdminStudentsScreen navigation={nav()} route={{ name: 'SchoolAdminStudents' }} />);
  await screen.findByTestId('students-table');
  await user.type(screen.getByTestId('students-search'), 'kabir@');
  await user.press(screen.getByTestId('stat-invited'));
  await waitFor(() => expect(m.getStudents).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'kabir@', status: 'invited', page: 1 })), { timeout: 3000 });
});

test('an incoming transfer can be approved after confirming; lists and counts refresh', async () => {
  const user = userEvent.setup();
  await render(<SchoolAdminStudentsScreen navigation={nav()} route={{ name: 'SchoolAdminStudents' }} />);
  expect(await screen.findByTestId('incoming-transfer-t1')).toBeTruthy();
  expect(screen.getByText(/Beta School asked to transfer this student/)).toBeTruthy();
  const before = m.getSummary.mock.calls.length;
  await user.press(screen.getByTestId('approve-transfer-t1'));
  await user.press(await screen.findByTestId('confirm-approve-transfer'));
  await waitFor(() => expect(m.reviewTransfer).toHaveBeenCalledWith('t1', 'approve', 'admin@alpha.test'));
  await waitFor(() => expect(m.getSummary.mock.calls.length).toBeGreaterThan(before));
  expect(await screen.findByText('Transfer approved. The student has moved to the new school.')).toBeTruthy();
});

test('phone width: cards instead of the table, no bulk selection', async () => {
  jest.spyOn(jest.requireActual('react-native'), 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 1, fontScale: 1 });
  await render(<SchoolAdminStudentsScreen navigation={nav()} route={{ name: 'SchoolAdminStudents' }} />);
  expect(await screen.findByTestId('students-cards')).toBeTruthy();
  expect(screen.queryByTestId('students-table')).toBeNull();
  expect(screen.queryByLabelText('Select all students on this page')).toBeNull();
  // Full-width Add Student; flexBasis must not turn into the search box height in the column.
  expect(StyleSheet.flatten(screen.getByTestId('add-student-trigger').props.style)).toEqual(expect.objectContaining({ alignSelf: 'stretch' }));
});

test('shows the outcome Student Details hands back, then clears the param', async () => {
  const n = nav();
  await render(<SchoolAdminStudentsScreen navigation={n} route={{ name: 'SchoolAdminStudents', params: { notice: 'Riya Sen was removed from your school.' } }} />);
  expect(await screen.findByText('Riya Sen was removed from your school.')).toBeTruthy();
  expect(n.setParams).toHaveBeenCalledWith({ notice: undefined });
});
