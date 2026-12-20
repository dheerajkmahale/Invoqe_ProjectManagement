import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required (e.g. postgresql://postgres:postgres@localhost:5432/planify?schema=public)'),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET is required and must be at least 32 characters long.'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGINS: z.string().optional(),
  RENDER_EXTERNAL_URL: z.string().optional(),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  ENABLE_DEMO_ACCOUNTS: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
});

export type AppEnv = Omit<z.infer<typeof envSchema>, 'CORS_ORIGINS'> & {
  corsOrigins: string[];
};

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  const rawOrigins =
    parsed.data.CORS_ORIGINS && parsed.data.CORS_ORIGINS.trim().length > 0
      ? parsed.data.CORS_ORIGINS
      : parsed.data.RENDER_EXTERNAL_URL && parsed.data.RENDER_EXTERNAL_URL.trim().length > 0
      ? parsed.data.RENDER_EXTERNAL_URL
      : 'http://localhost:3000,http://localhost:5173';

  const corsOrigins = rawOrigins
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (parsed.data.NODE_ENV === 'production' && corsOrigins.includes('*')) {
    throw new Error('CORS_ORIGINS must not contain "*" in production.');
  }

  cachedEnv = {
    ...parsed.data,
    corsOrigins,
  };
  return cachedEnv;
}

export function resetEnvCache() {
  cachedEnv = null;
}
