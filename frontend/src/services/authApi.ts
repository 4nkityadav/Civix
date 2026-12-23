import type { AuthConfigStatus, User } from '../types/auth';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export function getGoogleLoginUrl(): string {
  return `${API_BASE}/api/auth/google`;
}

export async function fetchCurrentUser(): Promise<User | null> {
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

  const data = (await response.json()) as { user: User };
  return data.user;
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

export async function fetchProtectedSummary(): Promise<{
  message: string;
  role: string;
  lastLoginAt: string;
}> {
  const response = await fetch(`${API_BASE}/api/protected/summary`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error('Could not load your account summary.');
  }

  return (await response.json()) as {
    message: string;
    role: string;
    lastLoginAt: string;
  };
}

export function getAuthErrorMessage(code: string | null): string | null {
  switch (code) {
    case 'cancelled':
      return 'Sign-in was cancelled. Click the button whenever you are ready to try again.';
    case 'not_configured':
      return 'Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to backend/.env.';
    case 'db_not_configured':
      return 'Database is not configured yet. Add DATABASE_URL to backend/.env.';
    case 'db_unavailable':
      return 'Could not connect to PostgreSQL right now. Make sure the server is running and DATABASE_URL is correct.';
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
