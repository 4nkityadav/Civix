import * as client from 'openid-client';
import { env } from '../config/env.js';

const GOOGLE_ISSUER = new URL('https://accounts.google.com');

let cachedConfig: client.Configuration | null = null;

export async function getGoogleOidcConfig(): Promise<client.Configuration> {
  if (!env.googleConfigured) {
    throw new Error(
      'Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.',
    );
  }

  if (cachedConfig) {
    return cachedConfig;
  }

  cachedConfig = await client.discovery(
    GOOGLE_ISSUER,
    env.googleClientId,
    env.googleClientSecret,
  );
  return cachedConfig;
}

export interface AuthorizationRequest {
  url: string;
  state: string;
  nonce: string;
  codeVerifier: string;
}

export async function createGoogleAuthRequest(): Promise<AuthorizationRequest> {
  const config = await getGoogleOidcConfig();
  const codeVerifier = client.randomPKCECodeVerifier();
  const codeChallenge = await client.calculatePKCECodeChallenge(codeVerifier);
  const state = client.randomState();
  const nonce = client.randomNonce();

  const url = client.buildAuthorizationUrl(config, {
    redirect_uri: env.googleRedirectUri,
    scope: 'openid email profile',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
    nonce,
    prompt: 'select_account',
  });

  return {
    url: url.href,
    state,
    nonce,
    codeVerifier,
  };
}

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  name: string;
  picture: string | null;
  emailVerified: boolean;
}

export async function verifyGoogleCallback(
  callbackUrl: URL,
  expected: { state: string; nonce: string; codeVerifier: string },
): Promise<VerifiedGoogleIdentity> {
  const config = await getGoogleOidcConfig();

  const tokens = await client.authorizationCodeGrant(config, callbackUrl, {
    pkceCodeVerifier: expected.codeVerifier,
    expectedState: expected.state,
    expectedNonce: expected.nonce,
    idTokenExpected: true,
  });

  const claims = tokens.claims();
  if (!claims) {
    throw new Error('Google did not return an ID token.');
  }

  const sub = typeof claims.sub === 'string' ? claims.sub : '';
  const email = typeof claims.email === 'string' ? claims.email : '';
  const name =
    typeof claims.name === 'string' && claims.name.trim().length > 0
      ? claims.name.trim()
      : email.split('@')[0] || 'Citizen';
  const picture =
    typeof claims.picture === 'string' && claims.picture.startsWith('https://')
      ? claims.picture
      : null;
  const emailVerified = claims.email_verified === true;

  if (!sub || !email) {
    throw new Error('ID token is missing required sub or email claims.');
  }

  if (!emailVerified) {
    throw new Error('Your Google email address is not verified.');
  }

  return { sub, email, name, picture, emailVerified };
}
