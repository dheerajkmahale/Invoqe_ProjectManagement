import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { getEnv } from './env.ts';
import { apiRouter } from './routes.ts';
import { AppError, errorHandler } from './errors.ts';

export function createApp(): Express {
  const env = getEnv();
  const app = express();

  // Trust Render / reverse-proxy X-Forwarded-For header in production for rate limiting
  if (env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  // Disable X-Powered-By and apply security headers
  app.disable('x-powered-by');
  app.use(
    helmet({
      // Allow Vite dev inline scripts in development; tighten CSP in production
      contentSecurityPolicy: env.NODE_ENV === 'production'
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
              imgSrc: ["'self'", 'data:', 'blob:'],
              connectSrc: ["'self'", 'ws:', 'wss:', ...env.corsOrigins],
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
    })
  );

  // Strict CORS allowlist
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow same-origin / server-to-server requests with no Origin header
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new AppError(403, 'Origin not allowed by CORS policy.'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // Safe JSON payload limit
  app.use(express.json({ limit: '1mb' }));

  // Rate limiting (relaxed in test environment)
  if (env.NODE_ENV !== 'test') {
    const apiLimiter = rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests. Please try again later.' },
    });

    const authLimiter = rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.AUTH_RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many authentication attempts. Please try again shortly.' },
    });

    app.use('/api/auth/login', authLimiter);
    app.use('/api/auth/signup', authLimiter);
    app.use('/api', apiLimiter);
  }

  // Primary API mount
  app.use('/api', apiRouter);

  // Explicit 404 for unknown API routes
  app.use('/api/*', (_req, _res, next) => {
    next(new AppError(404, 'API endpoint not found.'));
  });

  // Centralized error handler (must be registered after routes)
  app.use(errorHandler);

  return app;
}
