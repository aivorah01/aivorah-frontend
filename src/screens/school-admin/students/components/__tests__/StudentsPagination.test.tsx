import React from 'react';
import { render, screen, userEvent } from '@testing-library/react-native';
import { StudentsPagination, pageItems } from '../StudentsPagination';

afterEach(() => jest.restoreAllMocks());

jest.mock('../../../../../context/ThemeContext', () => {
  const theme = jest.requireActual('../../../../../theme');
  return { useTheme: () => ({ colors: theme.schoolAdminLightColors, isDark: false }) };
});

describe('pageItems', () => {
  test.each([
    [1, 1, [1]],
    [3, 7, [1, 2, 3, 4, 5, 6, 7]],
    [1, 9, [1, 2, null, 9]],
    [5, 9, [1, null, 4, 5, 6, null, 9]],
    [9, 9, [1, null, 8, 9]],
  ])('page %i of %i', (page, pages, out) => expect(pageItems(page, pages)).toEqual(out));
});

test('desktop: shows the range, page numbers and page sizes', async () => {
  jest.spyOn(jest.requireActual('react-native'), 'useWindowDimensions').mockReturnValue({ width: 1280, height: 800, scale: 1, fontScale: 1 });
  const user = userEvent.setup();
  const onPage = jest.fn();
  const onPageSize = jest.fn();
  await render(<StudentsPagination page={2} pageSize={10} total={71} onPage={onPage} onPageSize={onPageSize} />);
  expect(screen.getByText('Showing 11–20 of 71 students')).toBeTruthy();
  await user.press(screen.getByLabelText('Next page'));
  expect(onPage).toHaveBeenLastCalledWith(3);
  await user.press(screen.getByLabelText('Page 8'));
  expect(onPage).toHaveBeenLastCalledWith(8);
  await user.press(screen.getByText('25'));
  expect(onPageSize).toHaveBeenCalledWith(25);
});

test('phone: page numbers collapse to "Page x of y"', async () => {
  jest.spyOn(jest.requireActual('react-native'), 'useWindowDimensions').mockReturnValue({ width: 390, height: 800, scale: 1, fontScale: 1 });
  await render(<StudentsPagination page={2} pageSize={10} total={71} onPage={jest.fn()} onPageSize={jest.fn()} />);
  expect(screen.getByText('Page 2 of 8')).toBeTruthy();
  expect(screen.queryByLabelText('Page 8')).toBeNull();
});

test('no students: 0–0 and no next page', async () => {
  const onPage = jest.fn();
  await render(<StudentsPagination page={1} pageSize={10} total={0} onPage={onPage} onPageSize={jest.fn()} />);
  expect(screen.getByText('Showing 0–0 of 0 students')).toBeTruthy();
  expect(screen.getByLabelText('Next page').props.accessibilityState).toMatchObject({ disabled: true });
});
