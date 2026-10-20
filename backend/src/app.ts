import dotenv from 'dotenv';
dotenv.config();

import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { RedisStore } from 'connect-redis';
import Redis from 'ioredis';
import cors from 'cors';
import helmet from 'helmet';
import passport from './config/passport';
import pool from './config/db';
import { FRONTEND_URL, checkDeploymentUrls } from './config/urls';

const { generalLimiter, inquiryLimiter } = require('../middleware/security');
const authRoutes = require('./routes/auth');
const pagesRoutes = require('./routes/pages');
const scholarshipsRoutes = require('./routes/scholarships');
const careersRoutes = require('./routes/careers');
const majorsRoutes = require('./routes/majors');
const universitiesRoutes = require('./routes/universities');
const savedRoutes = require('./routes/saved');
const verificationRoutes = require('./routes/verificationRequests');
const inquiriesRoutes = require('./routes/inquiries');
import campaignRoutes from './routes/campaigns';
import quizRoutes from './routes/quiz';
const linkCheckRoutes = require('./routes/linkChecks');
import { initializeChatbot } from './services/chatbot';
import settingsRoutes from './routes/settings';

const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

// Says what the deployment is configured to do, before the first request.
checkDeploymentUrls();

const PgSession = connectPgSimple(session);

const app = express();

// Trust reverse proxy chain (UpCloud Load Balancer + VPS Nginx + Docker) for secure cookies
app.set('trust proxy', 1);

// Never advertise the framework. (helmet also does this; belt and braces.)
app.disable('x-powered-by');

app.use(
  helmet({
    // The API is read cross-origin by the Next.js frontend, so the default
    // same-origin resource policy would block every response in the browser.
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
// Strict CORS allowlist. Without this, any site could make authenticated requests
// to our backend using the user's session cookie (CSRF account-takeover vector).
// Never add wildcards or permissive fallbacks here — add specific origins only.
//
// An origin that is not on this list is refused, and the browser then blocks the
// whole response — the client sees a network failure, not an error message. That
// is exactly how "email + password" sign-in broke on the production domain while
// "Continue with Google" kept working: Google is a top-level navigation, which
// CORS does not govern, but the sign-in POST is a fetch.
//
// ALLOWED_ORIGINS (comma-separated) exists so extra origins can be added without
// a code change, e.g. when the custom domain differs from FRONTEND_URL.
const extraOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(new Set([
  'http://localhost:3000',
  FRONTEND_URL,
  FRONTEND_URL.includes('://www.')
    ? FRONTEND_URL.replace('://www.', '://')
    : FRONTEND_URL.replace('://', '://www.'),
  ...extraOrigins,
].filter(Boolean)));

const corsOptions = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    // Allow requests with no origin (mobile apps, Postman, curl)
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin) || (isProduction && origin.endsWith('.vercel.app'))) {
      return callback(null, true);
    }

    // Log it: a missing origin in the allowlist is invisible otherwise, because
    // the browser reports it as a generic network failure.
    console.warn(
      `⚠️  [CORS] Blocked origin "${origin}". Allowed: ${allowedOrigins.join(', ')}` +
      `${isProduction ? ' (+ any *.vercel.app in production)' : ''}. ` +
      'Add it to FRONTEND_URL or ALLOWED_ORIGINS.'
    );

    return callback(null, false);
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.use(generalLimiter);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Session store: Redis (preferred for multi-instance load balancing) -> PostgreSQL -> MemoryStore fallback
let sessionStore: session.Store | undefined;
if (process.env.REDIS_URL) {
  const redisClient = new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });
  redisClient.on('error', (err) => console.error('Redis session error:', err));
  redisClient.on('connect', () => console.log('Connected to Redis session store'));
  sessionStore = new RedisStore({
    client: redisClient,
    prefix: 'mypath:sess:',
  });
} else if (pool) {
  sessionStore = new PgSession({
    pool: pool,
    tableName: 'session',
    createTableIfMissing: true,
    errorLog: (err: any) => {
      console.warn('⚠️ [Session Store Warning]:', err?.message || err);
    },
  });
}

// Where the session cookie is allowed to live.
//
//   1. API on *.vercel.app (old setup): the cookie must stay host-only — a
//      .vercel.app host is not permitted to set Domain=.domner.app. The frontend
//      is then cross-site, so the cookie needs SameSite=None; Secure, which
//      means the browser may treat it as a third-party cookie and drop it.
//   2. API on api.domner.app (current setup): the API is same-site with the
//      frontend, so the cookie is Domain=.domner.app + SameSite=Lax — a normal
//      first-party cookie that browsers keep.
//
// COOKIE_DOMAIN states the intent explicitly. Otherwise it is derived from the
// API's own public URL (API_URL), which is only meaningful when the API is not
// on a *.vercel.app host.
const apiUrl = (process.env.API_URL || '').replace(/\/+$/, '');
const apiIsCustomDomain = Boolean(apiUrl) && !apiUrl.includes('vercel.app');

const cookieDomain = process.env.COOKIE_DOMAIN
  || (apiIsCustomDomain && FRONTEND_URL.includes('domner.app') ? '.domner.app' : undefined);

const sameSite = isProduction ? (cookieDomain ? 'lax' : 'none') : 'lax';

console.log(
  `🔒 [Session] cookie domain=${cookieDomain ?? '(host-only)'} sameSite=${sameSite} ` +
  `secure=${isProduction} frontend=${FRONTEND_URL} api=${apiUrl || '(from request host)'}`
);

app.use(session({
  store: sessionStore,
  secret: process.env.SESSION_SECRET || 'mypath-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    domain: cookieDomain,
    sameSite,
    httpOnly: true,
    secure: isProduction,
    maxAge: 24 * 60 * 60 * 1000,
  },
}));

app.use(passport.initialize());
app.use(passport.session());

// Lightweight health check endpoint for UpCloud Load Balancer / monitoring
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/', pagesRoutes);
// The brute-force limiter is applied inside the router, on POST /login and
// POST /register only. Mounting it here would also cover GET /auth/me, which
// the frontend calls on every page load — that logged real users out after a
// handful of navigations.
app.use('/auth', authRoutes);
app.use('/scholarships', scholarshipsRoutes);
app.use('/careers', careersRoutes);
app.use('/majors', majorsRoutes);
app.use('/universities', universitiesRoutes);
app.use('/saved', savedRoutes);
app.use('/verification-requests', verificationRoutes);
app.use('/inquiries', inquiryLimiter, inquiriesRoutes);
app.use('/payments', require('./routes/payments').default);
app.use('/admin/promo-codes', require('./routes/promoCodes').default);
// Public uploads directory (campaign banners, media assets)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/campaigns', campaignRoutes);
app.use('/link-checks', linkCheckRoutes);
app.use('/quiz', quizRoutes);
app.use('/mentors', require('./routes/mentors'));
app.use('/settings', settingsRoutes);

// Initialize the Telegram Workshop Chatbot (Webhook route if in production, Polling if local)
initializeChatbot(app);

/** Unknown route — JSON, so clients never have to parse an HTML error page. */
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: `Cannot ${req.method} ${req.path}` });
});

/**
 * Last line of defence. Express 5 forwards rejected promises from async
 * handlers here, so an unexpected database failure becomes a generic JSON 500
 * instead of an HTML page carrying the query, constraint names and file paths.
 * The detail goes to the server log, never to the client.
 */
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled error:', err);
  if (res.headersSent) return;
  res.status(500).json({ error: 'Internal server error' });
});

export default app;
