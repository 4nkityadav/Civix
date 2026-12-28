import 'express-session';

export type UserRole = 'citizen' | 'staff' | 'admin';
export type SectionName = 'citizen' | 'authority' | 'admin';

export interface PublicUser {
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

export interface OAuthTransaction {
  state: string;
  nonce: string;
  codeVerifier: string;
  intendedRole: UserRole;
  createdAt: number;
}

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    activeSection?: SectionName;
    oauth?: OAuthTransaction;
  }
}
