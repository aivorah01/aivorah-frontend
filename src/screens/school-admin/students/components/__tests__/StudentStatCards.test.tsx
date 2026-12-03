import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, userEvent } from '@testing-library/react-native';
import { StudentStatCards } from '../StudentStatCards';

jest.mock('../../../../../context/ThemeContext', () => {
  const theme = jest.requireActual('../../../../../theme');
  return { useTheme: () => ({ colors: theme.schoolAdminLightColors, isDark: false }) };
});

const SUMMARY = { total: 23, active: 15, invited: 5, inactive: 3, archived: 0, grades: 5, sections: 11, pendingTransferApprovals: 0 };

afterEach(() => jest.restoreAllMocks());

test('every card, pressable or not, gets the card frame', async () => {
  await render(<StudentStatCards summary={SUMMARY} loading={false} onFilterStatus={jest.fn()} />);
  for (const label of ['Total Students: 23. Show these students', 'Grades: 5', 'Sections: 11', 'Invited: 5. Show these students']) {
    const style = StyleSheet.flatten(screen.getByLabelText(label).props.style);
    expect(style).toEqual(expect.objectContaining({ borderWidth: 1, borderRadius: expect.any(Number) }));
  }
});

test('status cards filter the list; grade and section counts are not buttons', async () => {
  const user = userEvent.setup();
  const onFilterStatus = jest.fn();
  await render(<StudentStatCards summary={SUMMARY} loading={false} onFilterStatus={onFilterStatus} />);
  await user.press(screen.getByLabelText('Active: 15. Show these students'));
  expect(onFilterStatus).toHaveBeenLastCalledWith('active');
  expect(screen.getByLabelText('Grades: 5').props.accessibilityRole).toBeUndefined();
  expect(screen.getByTestId('stat-sections').props.children).toBe(11);
});
