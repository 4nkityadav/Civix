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
}

export interface AuthConfigStatus {
  googleConfigured: boolean;
  databaseConfigured: boolean;
  redirectUri: string;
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
}

export interface AuthorityOverview {
  section: 'authority';
  message: string;
  complaintsModuleReady: boolean;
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
