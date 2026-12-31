import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProduction = nodeEnv === 'production';

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return (
    trimmed.length === 0 ||
    trimmed.includes('YOUR_') ||
    trimmed.includes('REPLACE_WITH_')
  );
}

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? '';
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? '';
const googleRedirectUri =
  process.env.GOOGLE_REDIRECT_URI?.trim() ||
  'http://localhost:5000/api/auth/google/callback';
const databaseUrl = process.env.DATABASE_URL?.trim() ?? '';
const frontendOrigin =
  process.env.FRONTEND_ORIGIN?.trim() || 'http://localhost:5173';
const port = Number(process.env.PORT ?? 5000);

const rawSessionSecret = process.env.SESSION_SECRET?.trim() ?? '';
const sessionSecretConfigured = !isPlaceholder(rawSessionSecret);
const sessionSecret = sessionSecretConfigured
  ? rawSessionSecret
  : crypto.randomBytes(48).toString('hex');

const googleConfigured =
  !isPlaceholder(googleClientId) && !isPlaceholder(googleClientSecret);
const databaseConfigured = !isPlaceholder(databaseUrl);

if (isProduction) {
  const missing: string[] = [];
  if (!googleConfigured)
    missing.push('GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET');
  if (!databaseConfigured) missing.push('DATABASE_URL');
  if (!sessionSecretConfigured) missing.push('SESSION_SECRET');
  if (missing.length > 0) {
    throw new Error(
      `Missing required production environment variables: ${missing.join(', ')}`,
    );
  }
}

export const env = {
  nodeEnv,
  isProduction,
  port: Number.isFinite(port) ? port : 5000,
  frontendOrigin: frontendOrigin.replace(/\/+$/, ''),
  databaseUrl,
  databaseConfigured,
  sessionSecret,
  sessionSecretConfigured,
  googleClientId,
  googleClientSecret,
  googleRedirectUri,
  googleConfigured,
};
