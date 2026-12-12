import SCHOOL_ADMIN_SERVER_URL from '../../../../config/schoolAdminServerUrl';

export interface StudentRow {
  id: string;
  name: string;
  email: string;
  admissionNumber: string | null;
  grade: string | null;
  section: string | null;
  curriculum?: string | null;
  status: 'invited' | 'active' | 'inactive' | 'archived';
  joinedAt: string;
  lastActiveAt: string | null;
}

export interface StudentDetail extends StudentRow {
  parent: { name: string; email: string; phone?: string } | null;
}

export interface StudentEditPatch {
  name?: string;
  grade?: string;
  section?: string;
  admissionNumber?: string;
  parentName?: string;
  parentPhone?: string;
}

export interface StudentsFacets {
  grades: string[];
  sections: string[];
  curriculums: string[];
}

export interface StudentsSummary {
  total: number;
  active: number;
  invited: number;
  inactive: number;
  archived: number;
  grades: number;
  sections: number;
  pendingTransferApprovals: number;
}

export interface GetStudentsOptions {
  adminEmail: string;
  status?: string;
  sort?: string;
  dir?: 'asc' | 'desc';
  search?: string;
  curriculum?: string;
  grade?: string;
  section?: string;
  page?: number;
  limit?: number;
}

export interface GetStudentsResponse {
  items: StudentRow[];
  total: number;
}

/** What a lookup may reveal about an exact email (see aivorah-school-admin-service routes/studentEnrollment.js). */
export type ExistingStudentLookup =
  | { status: 'not_found' }
  | { status: 'already_enrolled'; archived: boolean; student: { id: string; name: string; email: string } }
  | { status: 'enrolled_elsewhere'; student: { name: string; email: string };
      transfer: { id: string | null; status: string; requestedByYou: boolean } | null }
  | { status: 'eligible'; student: { name: string; email: string; grade: string | null };
      guardian: { name: string; emailMasked: string } | null; previouslyWithdrawn: boolean };

export interface Placement {
  grade: string;
  section?: string;
  curriculum?: string;
  admissionNumber?: string;
}

export interface TransferRequests {
  incoming: {
    id: string; status: string; requestedAt: string; requestingSchool: string;
    student: { id: string; name: string; email: string; grade: string | null; section: string | null; admissionNumber: string | null };
  }[];
  outgoing: {
    id: string; status: string; requestedAt: string; reviewedAt: string | null; completedAt: string | null;
    student: { id: string | null; name: string; email: string };
    placement: { grade: string; section: string | null; admissionNumber: string | null };
  }[];
}

export interface StudentActivity {
  enrolledOn: string | null;
  items: { event: string; label: string; at: string; by: string | null; details: { grade: string | null; section: string | null; reason: string | null } }[];
}

export interface GradeOption { name: string; sections: string[] }

/** A failed call, with the server's error code (e.g. ALREADY_ENROLLED) when it sent one. */
export class StudentsApiError extends Error {
  status: number;
  code: string | null;
  body: any;
  constructor(message: string, status: number, code: string | null, body: any) {
    super(message);
    this.name = 'StudentsApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

const base = (path: string, adminEmail: string, extra?: URLSearchParams) => {
  const params = extra || new URLSearchParams();
  params.set('adminEmail', adminEmail);
  return `${SCHOOL_ADMIN_SERVER_URL}/school-admin${path}?${params.toString()}`;
};

async function call<T>(url: string, init: RequestInit | undefined, fallback: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new StudentsApiError('Could not reach the server. Check your connection and try again.', 0, 'NETWORK', null);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new StudentsApiError(data?.error || fallback, res.status, data?.code || null, data);
  return data as T;
}

const post = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body ?? {}),
});

export class SchoolAdminStudentsService {
  /** Grade/Section/Curriculum values that exist anywhere in the school. */
  async getFacets(adminEmail: string): Promise<StudentsFacets> {
    const data = await call<any>(base('/students/facets', adminEmail), undefined, 'Failed to fetch facets');
    return {
      grades: Array.isArray(data.grades) ? data.grades : [],
      sections: Array.isArray(data.sections) ? data.sections : [],
      curriculums: Array.isArray(data.curriculums) ? data.curriculums : [],
    };
  }

  /** One page of the filtered, sorted roster. */
  async getStudents(options: GetStudentsOptions): Promise<GetStudentsResponse> {
    const params = new URLSearchParams({
      sort: options.sort || 'admissionNumber',
      dir: options.dir || 'asc',
      status: options.status || 'all',
      page: String(options.page || 1),
      limit: String(options.limit || 25),
    });
    if (options.search?.trim()) params.set('search', options.search.trim());
    if (options.curriculum && options.curriculum !== 'all') params.set('curriculum', options.curriculum);
    if (options.grade && options.grade !== 'all') params.set('grade', options.grade);
    if (options.section && options.section !== 'all') params.set('section', options.section);
    const data = await call<any>(base('/students', options.adminEmail, params), undefined, 'Failed to load students');
    return { items: Array.isArray(data.items) ? data.items : [], total: data.total || 0 };
  }

  /** Stat cards: roster counts by status, grades, sections, transfers awaiting approval. */
  getSummary(adminEmail: string): Promise<StudentsSummary> {
    return call(base('/students/summary', adminEmail), undefined, 'Failed to load student counts');
  }

  getStudentDetail(id: string, adminEmail: string): Promise<StudentDetail> {
    return call(base(`/students/${encodeURIComponent(id)}`, adminEmail), undefined, 'Failed to load student details');
  }

  getActivity(id: string, adminEmail: string): Promise<StudentActivity> {
    return call(base(`/students/${encodeURIComponent(id)}/activity`, adminEmail), undefined, 'Failed to load activity');
  }

  async updateStudentStatus(id: string, status: 'active' | 'inactive' | 'archived', adminEmail: string): Promise<void> {
    await call(base(`/students/${encodeURIComponent(id)}/status`, adminEmail), {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
    }, 'Failed to update status');
  }

  async updateStudent(id: string, patch: StudentEditPatch, adminEmail: string): Promise<void> {
    await call(base(`/students/${encodeURIComponent(id)}`, adminEmail), {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch),
    }, 'Failed to save changes.');
  }

  /** Ends the enrollment at this school. The Aivorah account is never deleted. */
  removeFromSchool(id: string, adminEmail: string, reason?: string): Promise<{ ok: true; guardiansRevoked: number }> {
    return call(base(`/students/${encodeURIComponent(id)}/remove-from-school`, adminEmail), post({ reason }), 'Could not remove this student.');
  }

  async bulkUpdateStatus(studentIds: string[], status: 'active' | 'inactive' | 'archived', adminEmail: string): Promise<void> {
    await call(base('/students/bulk-status', adminEmail), post({ studentIds, status }), 'Failed to update selected students.');
  }

  async bulkPromote(studentIds: string[], grade: string, section: string, adminEmail: string): Promise<void> {
    const body: any = { studentIds, grade };
    if (section.trim()) body.section = section.trim();
    await call(base('/students/bulk-grade', adminEmail), post(body), 'Failed to promote selected students.');
  }

  // ── Add Existing Student / transfers ───────────────────────────────
  lookupExisting(email: string, adminEmail: string): Promise<ExistingStudentLookup> {
    return call(base('/students/lookup-existing', adminEmail), post({ email }), 'Could not look up this student.');
  }

  enrollExisting(email: string, placement: Placement, adminEmail: string): Promise<{ ok: true; studentId: string; admissionNumber: string }> {
    return call(base('/students/enroll-existing', adminEmail), post({ email, ...placement }), 'Could not add this student.');
  }

  requestTransfer(email: string, placement: Placement, adminEmail: string): Promise<{ ok: true; requestId: string }> {
    return call(base('/students/transfer-requests', adminEmail), post({ email, ...placement, guardianConsent: true }), 'Could not send the transfer request.');
  }

  getTransferRequests(adminEmail: string): Promise<TransferRequests> {
    return call(base('/students/transfer-requests', adminEmail), undefined, 'Failed to load transfer requests');
  }

  reviewTransfer(id: string, decision: 'approve' | 'reject', adminEmail: string): Promise<{ ok: true; status: string }> {
    return call(base(`/students/transfer-requests/${encodeURIComponent(id)}/${decision}`, adminEmail), post({}), 'Nothing was changed — try again.');
  }

  cancelTransfer(id: string, adminEmail: string): Promise<{ ok: true }> {
    return call(base(`/students/transfer-requests/${encodeURIComponent(id)}/cancel`, adminEmail), post({}), 'Nothing was changed — try again.');
  }

  /** The school's configured grades and their live sections (Grades & Sections). */
  async getGradeOptions(adminEmail: string): Promise<GradeOption[]> {
    const data = await call<any>(base('/grades-sections', adminEmail), undefined, 'Failed to load grades');
    const grades: any[] = Array.isArray(data.grades) ? data.grades : [];
    return grades.filter((g) => !g.archived).map((g) => ({
      name: String(g.name),
      sections: (g.sections || []).filter((s: any) => !s.archived).map((s: any) => String(s.name)),
    }));
  }

  /** The school's base curriculum (IB, CBSE, ...) or null. */
  async getSchoolCurriculum(adminEmail: string): Promise<string | null> {
    const data = await call<any>(base('/overview', adminEmail), undefined, 'Failed to load school');
    return data?.school?.curriculum || null;
  }
}

export const schoolAdminStudentsService = new SchoolAdminStudentsService();
