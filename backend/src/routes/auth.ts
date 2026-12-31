import { Router, type Request, type Response } from 'express';
import { env } from '../config/env.js';
import {
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import { claimPendingRoleInvite } from '../services/admin.service.js';
import { getAssignedDepartmentForOfficer } from '../services/authority.service.js';
import { checkDatabaseConnection, upsertGoogleUser } from '../services/db.js';
import {
  createGoogleAuthRequest,
  verifyGoogleCallback,
} from '../services/googleOidc.js';
import type { SectionName, UserRole } from '../types/session.js';

const router = Router();
const OAUTH_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes
const SESSION_COOKIE_NAME = 'betterblock.sid';

const VALID_ROLES = new Set<UserRole>(['citizen', 'staff', 'admin']);

export function roleToSectionName(role: UserRole): SectionName {
  if (role === 'admin') return 'admin';
  if (role === 'staff') return 'authority';
  return 'citizen';
}

export function sectionToPath(section: SectionName): string {
  return `/${section}`;
}

function parseIntendedRole(raw: unknown): UserRole | null {
  if (raw === undefined) return 'citizen';
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  // Accept friendly aliases matching portal labels.
  if (normalized === 'user') return 'citizen';
  if (normalized === 'officer' || normalized === 'authority') return 'staff';
  if (VALID_ROLES.has(normalized as UserRole)) {
    return normalized as UserRole;
  }
  return null;
}

function redirectWithError(
  res: Response,
  code: string,
  extra?: Record<string, string>,
): void {
  const target = new URL('/login', env.frontendOrigin);
  target.searchParams.set('auth_error', code);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      target.searchParams.set(k, v);
    }
  }
  res.redirect(target.toString());
}

/**
 * Lightweight pre-flight check so the frontend button can reset cleanly
 * with an understandable message if env vars are not yet configured.
 * Exposes NO secrets.
 */
router.get('/config-check', (_req: Request, res: Response) => {
  res.json({
    googleConfigured: env.googleConfigured,
    databaseConfigured: env.databaseConfigured,
    redirectUri: env.googleRedirectUri,
  });
});

/**
 * Starts the Google OAuth 2.0 Authorization Code flow with OIDC, PKCE,
 * state, and nonce. Remembers which section (`?as=citizen|staff|admin`)
 * the user selected so the callback verifies their database role matches.
 */
router.get('/google', async (req: Request, res: Response) => {
  if (!env.googleConfigured) {
    redirectWithError(res, 'not_configured');
    return;
  }

  if (!env.databaseConfigured) {
    redirectWithError(res, 'db_not_configured');
    return;
  }

  const intendedRole = parseIntendedRole(req.query.as);
  if (!intendedRole) {
    redirectWithError(res, 'invalid_role');
    return;
  }

  try {
    const authReq = await createGoogleAuthRequest();

    req.session.oauth = {
      state: authReq.state,
      nonce: authReq.nonce,
      codeVerifier: authReq.codeVerifier,
      intendedRole,
      createdAt: Date.now(),
    };

    req.session.save((err) => {
      if (err) {
        console.error(
          '[auth] Failed to save OAuth session state:',
          err.message,
        );
        redirectWithError(res, 'session_error');
        return;
      }
      res.redirect(authReq.url);
    });
  } catch (err) {
    console.error(
      '[auth] Failed to start Google OAuth:',
      (err as Error).message,
    );
    redirectWithError(res, 'oauth_start_failed');
  }
});

/**
 * Handles Google's OAuth redirect, verifies state/nonce/PKCE + ID token,
 * upserts the user by Google `sub` (ALWAYS defaulting brand-new accounts
 * to `citizen`), checks their database role matches the selected section,
 * and establishes a fresh session.
 */
router.get('/google/callback', async (req: Request, res: Response) => {
  const oauthError =
    typeof req.query.error === 'string' ? req.query.error : null;

  if (oauthError) {
    delete req.session.oauth;
    if (oauthError === 'access_denied') {
      redirectWithError(res, 'cancelled');
      return;
    }
    redirectWithError(res, 'failed');
    return;
  }

  const saved = req.session.oauth;
  delete req.session.oauth;

  if (!saved || Date.now() - saved.createdAt > OAUTH_MAX_AGE_MS) {
    redirectWithError(res, 'state_expired');
    return;
  }

  try {
    const callbackUrl = new URL(req.originalUrl, env.googleRedirectUri);
    const identity = await verifyGoogleCallback(callbackUrl, {
      state: saved.state,
      nonce: saved.nonce,
      codeVerifier: saved.codeVerifier,
    });

    // Security: NEVER pass saved.intendedRole into INSERT/UPDATE.
    // New accounts are always created as 'citizen'. Elevated roles ('staff', 'admin')
    // are only applied if an admin previously assigned them in PostgreSQL (`role_invites` / `users`).
    let user = await upsertGoogleUser({
      googleId: identity.sub,
      email: identity.email,
      name: identity.name,
      avatarUrl: identity.picture,
      emailVerified: identity.emailVerified,
    });

    if (identity.emailVerified) {
      const claimedRole = await claimPendingRoleInvite(user.id, user.email);
      if (claimedRole) {
        user = { ...user, role: claimedRole };
      }
    }

    if (user.role !== saved.intendedRole) {
      const attemptedSection = roleToSectionName(saved.intendedRole);
      const actualSection = roleToSectionName(user.role);
      req.session.destroy(() => {
        res.clearCookie(SESSION_COOKIE_NAME, {
          httpOnly: true,
          sameSite: 'lax',
          secure: env.isProduction,
          path: '/',
        });
        redirectWithError(res, 'role_unauthorized', {
          attempted: attemptedSection,
          actual: actualSection,
        });
      });
      return;
    }

    const section = roleToSectionName(user.role);
    const assignedDept =
      user.role === 'staff'
        ? await getAssignedDepartmentForOfficer(user.id)
        : null;
    const redirectPath =
      section === 'authority' && assignedDept
        ? `/authority/${assignedDept.slug}/overview`
        : section === 'citizen'
          ? '/citizen/overview'
          : sectionToPath(section);

    // Regenerate session ID to prevent session fixation attacks.
    req.session.regenerate((regenErr) => {
      if (regenErr) {
        console.error('[auth] Session regenerate failed:', regenErr.message);
        redirectWithError(res, 'session_error');
        return;
      }

      req.session.userId = user.id;
      req.session.activeSection = section;
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error('[auth] Session save failed:', saveErr.message);
          redirectWithError(res, 'session_error');
          return;
        }
        res.redirect(`${env.frontendOrigin}${redirectPath}`);
      });
    });
  } catch (err) {
    const pgErr = err as { code?: string; message?: string };
    console.error('[auth] Google callback failed:', pgErr.message);

    if (pgErr.code === '23505') {
      redirectWithError(res, 'account_conflict');
      return;
    }

    if (pgErr.message?.toLowerCase().includes('not verified')) {
      redirectWithError(res, 'email_unverified');
      return;
    }

    const dbOk = await checkDatabaseConnection();
    if (!dbOk) {
      redirectWithError(res, 'db_unavailable');
      return;
    }

    redirectWithError(res, 'failed');
  }
});

/**
 * Protected route: returns the currently authenticated user's profile and section.
 */
router.get(
  '/me',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const section = roleToSectionName(user.role);
    const department =
      user.role === 'staff'
        ? await getAssignedDepartmentForOfficer(user.id).catch(() => null)
        : null;
    res.json({
      user,
      section,
      department,
    });
  },
);

/**
 * Logs the user out, destroys the server session, and clears the cookie.
 */
router.post('/logout', (req: Request, res: Response) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('[auth] Logout failed:', err.message);
      res.status(500).json({ error: 'Unable to log out right now.' });
      return;
    }
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProduction,
      path: '/',
    });
    res.json({ ok: true });
  });
});

export { router as authRouter, SESSION_COOKIE_NAME };
