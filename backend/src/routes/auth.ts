import { Router, type Request, type Response } from 'express';
import { env } from '../config/env.js';
import {
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';
import { checkDatabaseConnection, upsertGoogleUser } from '../services/db.js';
import {
  createGoogleAuthRequest,
  verifyGoogleCallback,
} from '../services/googleOidc.js';

const router = Router();
const OAUTH_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes
const SESSION_COOKIE_NAME = 'civicpulse.sid';

function redirectWithError(res: Response, code: string): void {
  const target = new URL('/', env.frontendOrigin);
  target.searchParams.set('auth_error', code);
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
 * state, and nonce.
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

  try {
    const authReq = await createGoogleAuthRequest();

    req.session.oauth = {
      state: authReq.state,
      nonce: authReq.nonce,
      codeVerifier: authReq.codeVerifier,
      createdAt: Date.now(),
    };

    req.session.save((err) => {
      if (err) {
        console.error('[auth] Failed to save OAuth session state:', err.message);
        redirectWithError(res, 'session_error');
        return;
      }
      res.redirect(authReq.url);
    });
  } catch (err) {
    console.error('[auth] Failed to start Google OAuth:', (err as Error).message);
    redirectWithError(res, 'oauth_start_failed');
  }
});

/**
 * Handles Google's OAuth redirect, verifies state/nonce/PKCE + ID token,
 * upserts the user by Google `sub`, and establishes a fresh session.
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

    const user = await upsertGoogleUser({
      googleId: identity.sub,
      email: identity.email,
      name: identity.name,
      avatarUrl: identity.picture,
      emailVerified: identity.emailVerified,
    });

    // Regenerate session ID to prevent session fixation attacks.
    req.session.regenerate((regenErr) => {
      if (regenErr) {
        console.error('[auth] Session regenerate failed:', regenErr.message);
        redirectWithError(res, 'session_error');
        return;
      }

      req.session.userId = user.id;
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error('[auth] Session save failed:', saveErr.message);
          redirectWithError(res, 'session_error');
          return;
        }
        res.redirect(`${env.frontendOrigin}/`);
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
 * Protected route: returns the currently authenticated user's profile.
 */
router.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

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
