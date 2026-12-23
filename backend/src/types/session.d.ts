import 'express-session';

export interface PublicUser {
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

export interface OAuthTransaction {
  state: string;
  nonce: string;
  codeVerifier: string;
  createdAt: number;
}

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    oauth?: OAuthTransaction;
  }
}
