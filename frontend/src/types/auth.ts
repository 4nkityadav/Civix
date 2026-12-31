export type UserRole = 'citizen' | 'staff' | 'admin';
export type SectionName = 'citizen' | 'authority' | 'admin';

export interface User {
  id: string;
  googleId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerified: boolean;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface SessionResponse {
  user: User;
  section: SectionName;
  department?: DepartmentInfo | null;
}

export interface AuthConfigStatus {
  googleConfigured: boolean;
  databaseConfigured: boolean;
  redirectUri: string;
}

export interface AdminReadiness {
  usersReady: boolean;
  officerProfilesReady: boolean;
  complaintsReady: boolean;
  photosReady: boolean;
  updatesReady: boolean;
}

export interface AdminOverview {
  section: 'admin';
  message: string;
  databaseConnected: boolean;
  userCounts: {
    citizen: number;
    staff: number;
    admin: number;
    total: number;
  };
  uptimeSeconds: number;
  readiness: AdminReadiness;
  departmentCount: number;
}

export interface AdminUserItem {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: UserRole;
  departmentId: string | null;
  departmentName: string | null;
  createdAt: string;
  lastLoginAt: string;
}

export interface RoleInviteItem {
  email: string;
  name: string;
  role: UserRole;
  departmentId: string | null;
  departmentName: string | null;
  updatedAt: string;
}

export interface AdminDepartmentItem {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  authorityGroup: string;
  description: string;
  examples: string[];
  officers: Array<{ id: string; name: string; email: string }>;
  openComplaints: number | null;
  resolvedComplaints: number | null;
}

export interface AdminComplaintItem {
  id: string;
  title: string;
  category: string;
  status: string;
  priority: string | null;
  formattedAddress: string | null;
  createdAt: string;
}

export interface DepartmentInfo {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  authorityGroup: string;
  description: string;
  examples: string[];
  categories: string[];
  primaryCategory: string;
}

export interface AuthorityStatusCounts {
  total: number;
  submitted: number;
  under_review: number;
  assigned: number;
  in_progress: number;
  resolved: number;
  needs_more_info: number;
  high_priority: number;
}

export interface AuthorityOverview {
  section: 'authority';
  schemaReady: boolean;
  complaintsModuleReady: boolean;
  assignedDepartment: DepartmentInfo | null;
  activeDepartment: DepartmentInfo | null;
  departments: DepartmentInfo[];
  counts: AuthorityStatusCounts | null;
  message: string;
}

export interface AuthorityQueueItem {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  priority: string | null;
  latitude: number | null;
  longitude: number | null;
  formattedAddress: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthorityMapPin {
  id: string;
  title: string;
  category: string;
  status: string;
  priority: string | null;
  latitude: number;
  longitude: number;
  formattedAddress: string | null;
  createdAt: string;
}

export interface AuthorityComplaintUpdate {
  id: string;
  status: string;
  note: string | null;
  updatedByName: string | null;
  createdAt: string;
}

export interface AuthorityPhoto {
  id: string;
  imageUrl: string;
  kind: 'citizen' | 'resolution_proof' | string;
  uploadedAt: string;
}

export interface CaseAdvice {
  suggestedPriority: 'low' | 'normal' | 'high';
  reasons: string[];
  brief: {
    issue: string;
    locationText: string;
    ageDays: number;
    recommendedStep: string;
  };
}

export interface DuplicateHint {
  id: string;
  title: string;
  status: string;
  category: string;
  distanceMeters: number;
  similarityPercent: number;
  reasons: string[];
  createdAt: string;
}

export interface AuthorityInsights {
  total: number;
  openCount: number;
  resolvedCount: number;
  resolutionRatePercent: number;
  avgResolutionHours: number | null;
  byCategory: Array<{ category: string; count: number }>;
  oldestPending: Array<{
    id: string;
    title: string;
    category: string;
    status: string;
    priority: string | null;
    formattedAddress: string | null;
    createdAt: string;
  }>;
  topHotspots: Array<{ area: string; count: number }>;
}

export interface AuthorityComplaintDetail {
  complaint: AuthorityQueueItem;
  updates: AuthorityComplaintUpdate[];
  photos: AuthorityPhoto[];
  advice: CaseAdvice;
  duplicates: DuplicateHint[];
}

export interface AuthorityListResponse {
  schemaReady: boolean;
  assignedDepartment: DepartmentInfo | null;
  items: AuthorityQueueItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CitizenStatusCounts {
  total: number;
  submitted: number;
  under_review: number;
  assigned: number;
  in_progress: number;
  resolved: number;
}

export interface CitizenOverview {
  section: 'citizen';
  schemaReady: boolean;
  counts: CitizenStatusCounts | null;
  message: string;
}

export interface ComplaintCategory {
  id: string;
  label: string;
}

export interface CategorySuggestion {
  category: string;
  label: string;
  confidence: 'high' | 'medium' | 'low';
  score: number;
  matchedTerms: string[];
}

export interface GeocodePlace {
  displayName: string;
  latitude: number;
  longitude: number;
  placeId: string | null;
}

export interface ComplaintSummary {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  priority: string | null;
  latitude: number | null;
  longitude: number | null;
  formattedAddress: string | null;
  locationSource: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NearbyComplaint {
  id: string;
  title: string;
  category: string;
  status: string;
  latitude: number;
  longitude: number;
  formattedAddress: string | null;
  distanceMeters: number;
  createdAt: string;
}

export interface CreateComplaintPayload {
  title: string;
  description: string;
  category: string;
  location: {
    latitude: number;
    longitude: number;
    formattedAddress: string | null;
    placeId: string | null;
    source: 'current_location' | 'search' | 'map_pin';
    accuracyMeters: number | null;
    confirmed: boolean;
  };
}

export interface ListComplaintsResponse {
  schemaReady: boolean;
  items: ComplaintSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
