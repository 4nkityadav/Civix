export interface User {
  id: string;
  googleId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerified: boolean;
  role: 'citizen' | 'staff' | 'admin';
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface AuthConfigStatus {
  googleConfigured: boolean;
  databaseConfigured: boolean;
  redirectUri: string;
}
