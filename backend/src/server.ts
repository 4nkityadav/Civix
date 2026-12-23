import cors from 'cors';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import { env } from './config/env.js';
import {
  requireAuth,
  type AuthenticatedRequest,
} from './middleware/requireAuth.js';
import { authRouter, SESSION_COOKIE_NAME } from './routes/auth.js';
import { checkDatabaseConnection } from './services/db.js';

const app = express();

if (env.isProduction) {
  app.set('trust proxy', 1);
}

app.use(helmet());
app.use(
  cors({
    origin: env.frontendOrigin,
    credentials: true,
  }),
);
app.use(express.json());

app.use(
  session({
    name: SESSION_COOKIE_NAME,
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      // Uses Secure cookies in production (HTTPS) and allows http://localhost in dev.
      secure: env.isProduction,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    },
  }),
);

app.get('/api/health', async (_req, res) => {
  const databaseConnected = env.databaseConfigured
    ? await checkDatabaseConnection()
    : false;
  res.json({
    ok: true,
    service: 'civicpulse-backend',
    googleConfigured: env.googleConfigured,
    databaseConfigured: env.databaseConfigured,
    databaseConnected,
  });
});

app.use('/api/auth', authRouter);

// Example protected route proving backend authorization works.
app.get('/api/protected/summary', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({
    message: `Welcome back, ${req.user?.name ?? 'citizen'}.`,
    role: req.user?.role,
    lastLoginAt: req.user?.lastLoginAt,
  });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.listen(env.port, () => {
  console.log(`[civicpulse-backend] Listening on http://localhost:${env.port}`);
  if (!env.googleConfigured) {
    console.warn(
      '[civicpulse-backend] GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET not set in backend/.env yet.',
    );
  }
  if (!env.databaseConfigured) {
    console.warn(
      '[civicpulse-backend] DATABASE_URL not set in backend/.env yet.',
    );
  }
  if (!env.sessionSecretConfigured) {
    console.warn(
      '[civicpulse-backend] Using ephemeral dev SESSION_SECRET. Set SESSION_SECRET in backend/.env for persistent logins.',
    );
  }
  console.log(
    `[civicpulse-backend] Google redirect URI: ${env.googleRedirectUri}`,
  );
});
