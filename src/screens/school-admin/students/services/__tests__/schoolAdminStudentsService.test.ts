import { schoolAdminStudentsService as api, StudentsApiError } from '../schoolAdminStudentsService';

const ADMIN = 'admin@school.test';
let fetchMock: jest.Mock;

function reply(status: number, body: any) {
  fetchMock.mockResolvedValueOnce({ ok: status < 300, status, json: async () => body });
}
const lastCall = () => {
  const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
  return { url: String(url), init, body: init?.body ? JSON.parse(init.body) : undefined };
};

beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock as any;
});

test('getStudents sends search, combined filters and the page', async () => {
  reply(200, { items: [{ id: 's1' }], total: 31 });
  const r = await api.getStudents({ adminEmail: ADMIN, search: ' riya@x ', curriculum: 'CBSE', grade: 'Grade 3', section: 'A', status: 'active', page: 3, limit: 10 });
  expect(r).toEqual({ items: [{ id: 's1' }], total: 31 });
  const u = new URL(lastCall().url);
  expect(u.pathname).toBe('/school-admin/students');
  expect(Object.fromEntries(u.searchParams)).toMatchObject({
    adminEmail: ADMIN, search: 'riya@x', curriculum: 'CBSE', grade: 'Grade 3', section: 'A', status: 'active', page: '3', limit: '10',
  });
});

test('"all" filters are not sent', async () => {
  reply(200, { items: [], total: 0 });
  await api.getStudents({ adminEmail: ADMIN, curriculum: 'all', grade: 'all', section: 'all' });
  const u = new URL(lastCall().url);
  expect(u.searchParams.has('grade')).toBe(false);
  expect(u.searchParams.has('section')).toBe(false);
  expect(u.searchParams.has('curriculum')).toBe(false);
});

test('lookupExisting POSTs the email (never in the URL)', async () => {
  reply(200, { status: 'not_found' });
  await api.lookupExisting('riya@x.test', ADMIN);
  const c = lastCall();
  expect(c.url).toContain('/school-admin/students/lookup-existing?');
  expect(c.url).not.toContain('riya');
  expect(c.init.method).toBe('POST');
  expect(c.body).toEqual({ email: 'riya@x.test' });
});

test('enrollExisting and requestTransfer send the placement; transfer always confirms consent', async () => {
  reply(200, { ok: true, studentId: 's1', admissionNumber: 'B-1' });
  await api.enrollExisting('dev@x.test', { grade: 'Grade 4', section: 'C', admissionNumber: 'B-1' }, ADMIN);
  expect(lastCall().body).toEqual({ email: 'dev@x.test', grade: 'Grade 4', section: 'C', admissionNumber: 'B-1' });
  reply(201, { ok: true, requestId: 't1' });
  await api.requestTransfer('riya@x.test', { grade: 'Grade 3' }, ADMIN);
  expect(lastCall().url).toContain('/students/transfer-requests?');
  expect(lastCall().body).toEqual({ email: 'riya@x.test', grade: 'Grade 3', guardianConsent: true });
});

test('transfer review and cancel hit the request’s own endpoints', async () => {
  reply(200, { ok: true, status: 'completed' });
  await api.reviewTransfer('t 1', 'approve', ADMIN);
  expect(lastCall().url).toContain('/students/transfer-requests/t%201/approve?');
  reply(200, { ok: true });
  await api.cancelTransfer('t1', ADMIN);
  expect(lastCall().url).toContain('/students/transfer-requests/t1/cancel?');
});

test('removeFromSchool POSTs to remove-from-school; nothing calls DELETE', async () => {
  reply(200, { ok: true, guardiansRevoked: 0 });
  await api.removeFromSchool('s1', ADMIN, 'Moved');
  const c = lastCall();
  expect(c.url).toContain('/students/s1/remove-from-school?');
  expect(c.init.method).toBe('POST');
  expect(c.body).toEqual({ reason: 'Moved' });
  expect((api as any).deleteStudent).toBeUndefined();
});

test('errors carry the server code, status and body', async () => {
  reply(409, { error: 'This student is already enrolled in your school.', code: 'ALREADY_ENROLLED', studentId: 's1' });
  const err = await api.enrollExisting('riya@x.test', { grade: 'Grade 3' }, ADMIN).catch((e) => e);
  expect(err).toBeInstanceOf(StudentsApiError);
  expect([err.status, err.code, err.body.studentId, err.message]).toEqual([409, 'ALREADY_ENROLLED', 's1', 'This student is already enrolled in your school.']);
});

test('a network failure becomes a readable NETWORK error', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  const err = await api.getSummary(ADMIN).catch((e) => e);
  expect([err.code, err.status]).toEqual(['NETWORK', 0]);
  expect(err.message).toMatch(/connection/);
});

test('getGradeOptions drops archived grades and sections', async () => {
  reply(200, { grades: [
    { name: 'Grade 3', sections: [{ name: 'A' }, { name: 'B', archived: true }] },
    { name: 'Grade 9', archived: true, sections: [] },
  ] });
  expect(await api.getGradeOptions(ADMIN)).toEqual([{ name: 'Grade 3', sections: ['A'] }]);
});
