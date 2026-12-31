import type {
  AdminComplaintItem,
  AdminDepartmentItem,
  AdminOverview,
  AdminUserItem,
  AuthConfigStatus,
  RoleInviteItem,
  AuthorityComplaintDetail,
  AuthorityInsights,
  AuthorityListResponse,
  AuthorityMapPin,
  AuthorityOverview,
  AuthorityPhoto,
  AuthorityQueueItem,
  CategorySuggestion,
  CitizenOverview,
  ComplaintCategory,
  ComplaintSummary,
  CreateComplaintPayload,
  DepartmentInfo,
  GeocodePlace,
  ListComplaintsResponse,
  NearbyComplaint,
  SectionName,
  SessionResponse,
  UserRole,
} from '../types/auth';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export function roleToSection(role: UserRole): SectionName {
  if (role === 'admin') return 'admin';
  if (role === 'staff') return 'authority';
  return 'citizen';
}

export function sectionToRole(section: SectionName): UserRole {
  if (section === 'admin') return 'admin';
  if (section === 'authority') return 'staff';
  return 'citizen';
}

export function sectionLabel(section: SectionName): string {
  if (section === 'admin') return 'Admin';
  if (section === 'authority') return 'Authority';
  return 'Citizen';
}

export function getGoogleLoginUrl(role: UserRole): string {
  return `${API_BASE}/api/auth/google?as=${encodeURIComponent(role)}`;
}

interface ApiErrorShape {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string>;
  };
}

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, string>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function readJsonOrThrow<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => ({}))) as ApiErrorShape & {
    data?: T;
  };
  if (!response.ok) {
    throw new ApiRequestError(
      response.status,
      payload.error?.code ?? 'REQUEST_FAILED',
      payload.error?.message ?? 'Request failed. Please try again.',
      payload.error?.details,
    );
  }
  return (payload.data !== undefined ? payload.data : payload) as T;
}

export async function fetchCurrentUser(): Promise<SessionResponse | null> {
  const response = await fetch(`${API_BASE}/api/auth/me`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error('Could not check your login session.');
  }

  return (await response.json()) as SessionResponse;
}

export async function fetchAuthConfig(): Promise<AuthConfigStatus> {
  const response = await fetch(`${API_BASE}/api/auth/config-check`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error('Backend server is unreachable.');
  }

  return (await response.json()) as AuthConfigStatus;
}

export async function logoutUser(): Promise<void> {
  const response = await fetch(`${API_BASE}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error('Could not log you out. Please try again.');
  }
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const response = await fetch(`${API_BASE}/api/admin/overview`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  return readJsonOrThrow<AdminOverview>(response);
}

export async function fetchAdminUsers(params?: {
  role?: string;
  search?: string;
}): Promise<{
  users: AdminUserItem[];
  invites: RoleInviteItem[];
  departments: DepartmentInfo[];
  officerProfilesReady: boolean;
}> {
  const qs = new URLSearchParams();
  if (params?.role && params.role !== 'all') qs.set('role', params.role);
  if (params?.search?.trim()) qs.set('search', params.search.trim());
  const response = await fetch(
    `${API_BASE}/api/admin/users${qs.toString() ? `?${qs}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  return readJsonOrThrow(response);
}

export async function assignAdminAccountByEmail(payload: {
  email: string;
  name: string;
  role: UserRole;
  departmentId?: string | null;
}): Promise<
  | { status: 'updated_existing'; user: AdminUserItem }
  | { status: 'pending_invite'; invite: RoleInviteItem }
> {
  const response = await fetch(`${API_BASE}/api/admin/users/assign`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  return readJsonOrThrow(response);
}

export async function deleteAdminRoleInvite(email: string): Promise<void> {
  const response = await fetch(
    `${API_BASE}/api/admin/invites/${encodeURIComponent(email)}`,
    {
      method: 'DELETE',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  await readJsonOrThrow(response);
}

export async function updateAdminUserRole(
  userId: string,
  payload: { role: UserRole; departmentId?: string | null },
): Promise<AdminUserItem> {
  const response = await fetch(
    `${API_BASE}/api/admin/users/${encodeURIComponent(userId)}/role`,
    {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );
  const data = await readJsonOrThrow<{ user: AdminUserItem }>(response);
  return data.user;
}

export async function fetchAdminDepartments(): Promise<{
  schemaReady: boolean;
  officerProfilesReady: boolean;
  departments: AdminDepartmentItem[];
}> {
  const response = await fetch(`${API_BASE}/api/admin/departments`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  return readJsonOrThrow(response);
}

export async function fetchAdminComplaints(params?: {
  department?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{
  schemaReady: boolean;
  items: AdminComplaintItem[];
  departments: DepartmentInfo[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const qs = new URLSearchParams();
  if (params?.department && params.department !== 'all') {
    qs.set('department', params.department);
  }
  if (params?.status && params.status !== 'all') qs.set('status', params.status);
  if (params?.search?.trim()) qs.set('search', params.search.trim());
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const response = await fetch(
    `${API_BASE}/api/admin/complaints${qs.toString() ? `?${qs}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  return readJsonOrThrow(response);
}

export async function fetchAuthorityDepartments(): Promise<
  DepartmentInfo[]
> {
  const response = await fetch(`${API_BASE}/api/authority/departments`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const data = await readJsonOrThrow<{ departments: DepartmentInfo[] }>(
    response,
  );
  return data.departments;
}

export async function fetchAuthorityOverview(
  department?: string,
): Promise<AuthorityOverview> {
  const qs = new URLSearchParams();
  if (department && department !== 'all') qs.set('department', department);
  const response = await fetch(
    `${API_BASE}/api/authority/overview${qs.toString() ? `?${qs}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  return readJsonOrThrow<AuthorityOverview>(response);
}

export async function fetchAuthorityComplaints(params: {
  status?: string;
  category?: string;
  priority?: string;
  department?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}): Promise<AuthorityListResponse> {
  const qs = new URLSearchParams();
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.category && params.category !== 'all') {
    qs.set('category', params.category);
  }
  if (params.priority && params.priority !== 'all') {
    qs.set('priority', params.priority);
  }
  if (params.department && params.department !== 'all') {
    qs.set('department', params.department);
  }
  if (params.search && params.search.trim()) {
    qs.set('search', params.search.trim());
  }
  if (params.fromDate) qs.set('fromDate', params.fromDate);
  if (params.toDate) qs.set('toDate', params.toDate);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const response = await fetch(
    `${API_BASE}/api/authority/complaints${qs.toString() ? `?${qs}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  return readJsonOrThrow<AuthorityListResponse>(response);
}

export async function fetchAuthorityMapPins(department?: string): Promise<{
  schemaReady: boolean;
  assignedDepartment: DepartmentInfo | null;
  pins: AuthorityMapPin[];
}> {
  const qs = new URLSearchParams();
  if (department && department !== 'all') qs.set('department', department);
  const response = await fetch(
    `${API_BASE}/api/authority/complaints/map${qs.toString() ? `?${qs}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  return readJsonOrThrow<{
    schemaReady: boolean;
    assignedDepartment: DepartmentInfo | null;
    pins: AuthorityMapPin[];
  }>(response);
}

export async function fetchAuthorityComplaintDetail(
  id: string,
): Promise<AuthorityComplaintDetail> {
  const response = await fetch(
    `${API_BASE}/api/authority/complaints/${encodeURIComponent(id)}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  return readJsonOrThrow<AuthorityComplaintDetail>(response);
}

export async function updateAuthorityComplaintStatus(
  id: string,
  payload: { status: string; note?: string },
): Promise<AuthorityQueueItem> {
  const response = await fetch(
    `${API_BASE}/api/authority/complaints/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );
  const data = await readJsonOrThrow<{ complaint: AuthorityQueueItem }>(
    response,
  );
  return data.complaint;
}

export async function assignAuthorityComplaint(
  id: string,
  payload: {
    priority?: string;
    departmentId?: string;
    assignedTo?: string;
    note?: string;
  },
): Promise<AuthorityQueueItem> {
  const response = await fetch(
    `${API_BASE}/api/authority/complaints/${encodeURIComponent(id)}/assign`,
    {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );
  const data = await readJsonOrThrow<{ complaint: AuthorityQueueItem }>(
    response,
  );
  return data.complaint;
}

export async function fetchAuthorityInsights(department?: string): Promise<{
  schemaReady: boolean;
  assignedDepartment: DepartmentInfo | null;
  insights: AuthorityInsights | null;
}> {
  const qs = new URLSearchParams();
  if (department && department !== 'all') qs.set('department', department);
  const response = await fetch(
    `${API_BASE}/api/authority/insights${qs.toString() ? `?${qs}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  return readJsonOrThrow<{
    schemaReady: boolean;
    assignedDepartment: DepartmentInfo | null;
    insights: AuthorityInsights | null;
  }>(response);
}

export async function uploadAuthorityProofPhoto(
  id: string,
  payload: { fileName: string; dataUrl: string; note?: string },
): Promise<AuthorityPhoto> {
  const response = await fetch(
    `${API_BASE}/api/authority/complaints/${encodeURIComponent(id)}/proof`,
    {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );
  const data = await readJsonOrThrow<{ photo: AuthorityPhoto }>(response);
  return data.photo;
}

export async function downloadAuthorityWorkOrderPdf(
  id: string,
): Promise<void> {
  const response = await fetch(
    `${API_BASE}/api/authority/complaints/${encodeURIComponent(id)}/work-order.pdf`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/pdf' },
    },
  );

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as ApiErrorShape;
    throw new ApiRequestError(
      response.status,
      payload.error?.code ?? 'DOWNLOAD_FAILED',
      payload.error?.message ?? 'Could not download the complaint PDF copy.',
    );
  }

  const blob = await response.blob();
  const safeRef = id.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 24) || 'complaint';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `betterblock-work-order-${safeRef}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function fetchCitizenComplaintUpdates(id: string): Promise<{
  updates: Array<{
    id: string;
    status: string;
    note: string | null;
    updatedByName: string | null;
    createdAt: string;
  }>;
  photos: AuthorityPhoto[];
}> {
  const response = await fetch(
    `${API_BASE}/api/citizen/complaints/${encodeURIComponent(id)}/updates`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  return readJsonOrThrow(response);
}

export async function fetchCitizenOverview(): Promise<CitizenOverview> {
  const response = await fetch(`${API_BASE}/api/citizen/overview`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  return readJsonOrThrow<CitizenOverview>(response);
}

export async function fetchCitizenCategories(): Promise<ComplaintCategory[]> {
  const response = await fetch(`${API_BASE}/api/citizen/categories`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const data = await readJsonOrThrow<{ categories: ComplaintCategory[] }>(
    response,
  );
  return data.categories;
}

export async function fetchCitizenComplaints(params: {
  status?: string;
  category?: string;
  page?: number;
  limit?: number;
}): Promise<ListComplaintsResponse> {
  const qs = new URLSearchParams();
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.category && params.category !== 'all')
    qs.set('category', params.category);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const response = await fetch(
    `${API_BASE}/api/citizen/complaints${qs.toString() ? `?${qs}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  return readJsonOrThrow<ListComplaintsResponse>(response);
}

export async function submitCitizenComplaint(
  payload: CreateComplaintPayload,
): Promise<ComplaintSummary> {
  const response = await fetch(`${API_BASE}/api/citizen/complaints`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await readJsonOrThrow<{ complaint: ComplaintSummary }>(response);
  return data.complaint;
}

export async function fetchNearbyComplaints(params: {
  lat: number;
  lng: number;
  radius?: number;
}): Promise<{ schemaReady: boolean; items: NearbyComplaint[] }> {
  const qs = new URLSearchParams({
    lat: String(params.lat),
    lng: String(params.lng),
    radius: String(params.radius ?? 2000),
  });
  const response = await fetch(
    `${API_BASE}/api/citizen/complaints/nearby?${qs}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  return readJsonOrThrow<{ schemaReady: boolean; items: NearbyComplaint[] }>(
    response,
  );
}

export async function suggestCitizenCategory(params: {
  title: string;
  description: string;
}): Promise<CategorySuggestion> {
  const response = await fetch(`${API_BASE}/api/citizen/suggest-category`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(params),
  });
  const data = await readJsonOrThrow<{ suggestion: CategorySuggestion }>(
    response,
  );
  return data.suggestion;
}

export async function searchAddressPlaces(
  query: string,
): Promise<GeocodePlace[]> {
  const qs = new URLSearchParams({ q: query });
  const response = await fetch(`${API_BASE}/api/citizen/geocode/search?${qs}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const data = await readJsonOrThrow<{ places: GeocodePlace[] }>(response);
  return data.places;
}

export async function reverseGeocodePoint(
  lat: number,
  lng: number,
): Promise<{ formattedAddress: string | null; placeId: string | null }> {
  const qs = new URLSearchParams({ lat: String(lat), lng: String(lng) });
  const response = await fetch(
    `${API_BASE}/api/citizen/geocode/reverse?${qs}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    },
  );
  return readJsonOrThrow<{
    formattedAddress: string | null;
    placeId: string | null;
  }>(response);
}

export function getAuthErrorMessage(
  code: string | null,
  attempted?: string | null,
  actual?: string | null,
): string | null {
  switch (code) {
    case 'role_unauthorized': {
      const target =
        attempted === 'admin'
          ? 'Admin'
          : attempted === 'authority' || attempted === 'officer'
            ? 'Authority'
            : 'Citizen';
      const allowed =
        actual === 'admin'
          ? 'Admin'
          : actual === 'authority' || actual === 'officer'
            ? 'Authority'
            : 'Citizen';
      return `This Google account does not have ${target} access. Select "${allowed}" to sign in to your assigned portal.`;
    }
    case 'invalid_role':
      return 'Invalid portal selected. Please pick Citizen, Authority, or Admin and try again.';
    case 'cancelled':
      return 'Sign-in was cancelled. Click the button whenever you are ready to try again.';
    case 'not_configured':
      return 'Google sign-in is not ready yet. Please try again after setup is complete.';
    case 'db_not_configured':
      return 'The site is not connected to its records yet. Please try again shortly.';
    case 'db_unavailable':
      return 'We could not connect right now. Please try again in a moment.';
    case 'state_expired':
      return 'Your sign-in attempt timed out. Please try again.';
    case 'account_conflict':
      return 'This email is already linked to a different Google account ID.';
    case 'email_unverified':
      return 'Your Google email address needs to be verified before signing in.';
    case 'oauth_start_failed':
      return 'Could not reach Google to start sign-in. Please check your connection and try again.';
    case 'session_error':
      return 'We could not start your session. Please try signing in again.';
    case 'failed':
      return 'Sign-in could not be completed. Please try again.';
    default:
      return null;
  }
}
