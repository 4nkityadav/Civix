import cors from 'cors';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import { env } from './config/env.js';
import {
  errorHandler,
  notFoundHandler,
} from './middleware/errorHandler.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { requestContext } from './middleware/requestContext.js';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from './middleware/requireAuth.js';
import { authRouter, SESSION_COOKIE_NAME } from './routes/auth.js';
import { citizenRouter } from './routes/citizen.routes.js';
import { checkDatabaseConnection, getRoleCounts } from './services/db.js';

const app = express();

if (env.isProduction) {
  app.set('trust proxy', 1);
}

app.use(requestContext);
app.use(helmet());
app.use(
  cors({
    origin: env.frontendOrigin,
    credentials: true,
  }),
);
app.use(express.json({ limit: '1mb' }));

// Global API rate limit (swappable for Redis store in multi-instance deployments).
app.use(
  '/api',
  createRateLimiter({ windowMs: 60_000, max: 120, keyPrefix: 'global' }),
);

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

// Citizen portal layered API (Router -> Middleware -> Controller -> Service -> Repository)
app.use('/api/citizen', citizenRouter);

// Authority portal section (strictly role === 'staff')
app.get(
  '/api/authority/overview',
  requireAuth,
  requireRole('staff'),
  (req: AuthenticatedRequest, res) => {
    res.json({
      section: 'authority',
      message: `Authority portal access verified for ${req.user?.name}.`,
      complaintsModuleReady: false,
    });
  },
);

// Admin maintenance section (strictly role === 'admin')
app.get(
  '/api/admin/overview',
  requireAuth,
  requireRole('admin'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const [databaseConnected, userCounts] = await Promise.all([
        checkDatabaseConnection(),
        getRoleCounts(),
      ]);
      res.json({
        section: 'admin',
        message: `Admin maintenance access verified for ${req.user?.name}.`,
        databaseConnected,
        userCounts,
        uptimeSeconds: Math.floor(process.uptime()),
      });
    } catch (err) {
      next(err);
    }
  },
);

app.use('/api', notFoundHandler);
app.use(errorHandler);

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
