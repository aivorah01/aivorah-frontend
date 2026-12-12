import React from 'react';
import { render, screen, userEvent } from '@testing-library/react-native';
import { AddStudentMenu, ADD_STUDENT_OPTIONS } from '../AddStudentMenu';

jest.mock('../../../../../context/ThemeContext', () => {
  const theme = jest.requireActual('../../../../../theme');
  return { useTheme: () => ({ colors: theme.schoolAdminLightColors, isDark: false }) };
});

test('one primary Add Student button; the menu offers the three ways in', async () => {
  const user = userEvent.setup();
  const onChoose = jest.fn();
  await render(<AddStudentMenu onChoose={onChoose} />);
  expect(screen.queryByTestId('add-student-menu')).toBeNull();
  await user.press(screen.getByTestId('add-student-trigger'));
  expect(screen.getByTestId('add-student-menu')).toBeTruthy();
  for (const o of ADD_STUDENT_OPTIONS) {
    expect(screen.getByText(o.title)).toBeTruthy();
    expect(screen.getByText(o.description)).toBeTruthy();
  }
  expect(ADD_STUDENT_OPTIONS.map((o) => o.key)).toEqual(['individual', 'existing', 'bulk']);
});

test.each([['individual'], ['existing'], ['bulk']])('choosing %s reports it and closes the menu', async (key) => {
  const user = userEvent.setup();
  const onChoose = jest.fn();
  await render(<AddStudentMenu onChoose={onChoose} />);
  await user.press(screen.getByTestId('add-student-trigger'));
  await user.press(screen.getByTestId(`add-student-option-${key}`));
  expect(onChoose).toHaveBeenCalledWith(key);
  expect(screen.queryByTestId('add-student-menu')).toBeNull();
});

test('pressing the trigger again closes it without choosing', async () => {
  const user = userEvent.setup();
  const onChoose = jest.fn();
  await render(<AddStudentMenu onChoose={onChoose} />);
  await user.press(screen.getByTestId('add-student-trigger'));
  await user.press(screen.getByTestId('add-student-trigger'));
  expect(screen.queryByTestId('add-student-menu')).toBeNull();
  expect(onChoose).not.toHaveBeenCalled();
});
