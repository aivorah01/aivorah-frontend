import { existingStudentView, enrollErrorMessage } from '../existingStudentFlow';

describe('existingStudentView', () => {
  test('nothing looked up yet: no actions', () => {
    expect(existingStudentView(null)).toEqual({ showPlacement: false, canEnroll: false, canRequestTransfer: false, banner: null, viewStudentId: null });
  });

  test('eligible: placement and Add Student to School, no transfer', () => {
    const v = existingStudentView({ status: 'eligible', student: { name: 'Dev', email: 'd@x.test', grade: null }, guardian: null, previouslyWithdrawn: false });
    expect([v.showPlacement, v.canEnroll, v.canRequestTransfer, v.banner]).toEqual([true, true, false, null]);
  });

  test('previously withdrawn: still enrollable, with a note that account and parent links stay', () => {
    const v = existingStudentView({ status: 'eligible', student: { name: 'Dev', email: 'd@x.test', grade: null }, guardian: null, previouslyWithdrawn: true });
    expect(v.canEnroll).toBe(true);
    expect(v.banner).toMatchObject({ tone: 'info', title: 'Previously withdrawn from a school.' });
    expect(v.banner!.body).toMatch(/account and parent connection stay/);
  });

  test('already enrolled here: no enroll, View Student Details instead', () => {
    const v = existingStudentView({ status: 'already_enrolled', archived: false, student: { id: 's1', name: 'Riya', email: 'r@x.test' } });
    expect([v.canEnroll, v.canRequestTransfer, v.viewStudentId]).toEqual([false, false, 's1']);
    expect(v.banner!.title).toBe('This student is already enrolled in your school.');
  });

  test('archived here: points to restoring', () => {
    const v = existingStudentView({ status: 'already_enrolled', archived: true, student: { id: 's1', name: 'Riya', email: 'r@x.test' } });
    expect(v.banner!.title).toMatch(/archived/);
  });

  test('enrolled elsewhere: transfer only, never direct enroll', () => {
    const v = existingStudentView({ status: 'enrolled_elsewhere', student: { name: 'Riya', email: 'r@x.test' }, transfer: null });
    expect([v.showPlacement, v.canEnroll, v.canRequestTransfer]).toEqual([true, false, true]);
    expect(v.banner!.title).toBe('This student is currently enrolled in another school.');
  });

  test('enrolled elsewhere with our request open: nothing more to send', () => {
    const v = existingStudentView({ status: 'enrolled_elsewhere', student: { name: 'Riya', email: 'r@x.test' }, transfer: { id: 't1', status: 'pending', requestedByYou: true } });
    expect([v.canEnroll, v.canRequestTransfer]).toEqual([false, false]);
    expect(v.banner!.title).toBe('Transfer request sent.');
  });

  test('enrolled elsewhere with someone else’s request open: blocked', () => {
    const v = existingStudentView({ status: 'enrolled_elsewhere', student: { name: 'Riya', email: 'r@x.test' }, transfer: { id: null, status: 'pending', requestedByYou: false } });
    expect(v.canRequestTransfer).toBe(false);
    expect(v.banner!.body).toMatch(/already open/);
  });

  test('not found: error with a pointer to Add Individual Student', () => {
    const v = existingStudentView({ status: 'not_found' });
    expect(v.banner).toMatchObject({ tone: 'error' });
    expect(v.banner!.body).toMatch(/Add Individual Student/);
  });
});

describe('enrollErrorMessage', () => {
  test.each([
    ['ADMISSION_TAKEN', /admission number is already used/],
    ['RATE_LIMITED', /Too many lookups/],
    ['NETWORK', /connection/],
  ])('%s', (code, re) => expect(enrollErrorMessage(code, 'x')).toMatch(re));
  test('unknown codes use the server message', () => expect(enrollErrorMessage('WHATEVER', 'Server says no')).toBe('Server says no'));
});
