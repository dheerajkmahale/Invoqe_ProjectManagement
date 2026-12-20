import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { getEnv, resetEnvCache } from '../server/env.ts';
import { generateToken, verifyToken } from '../server/auth.ts';
import { AppError, errorHandler } from '../server/errors.ts';
import {
  addMemberSchema,
  createChecklistItemSchema,
  createCommentSchema,
  createProjectSchema,
  createTaskSchema,
  loginSchema,
  signupSchema,
  updateProjectSchema,
  updateTaskSchema,
} from '../server/schemas.ts';

const VALID_SECRET = 'test-secret-key-that-is-well-over-32-characters-long';

describe('Environment Configuration Security', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetEnvCache();
    process.env = { ...originalEnv };
    process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/planify_test';
    process.env.JWT_SECRET = VALID_SECRET;
    process.env.CORS_ORIGINS = 'http://localhost:3000,http://localhost:5173';
  });

  afterEach(() => {
    process.env = originalEnv;
    resetEnvCache();
  });

  it('accepts valid environment configuration', () => {
    const env = getEnv();
    expect(env.JWT_SECRET).toBe(VALID_SECRET);
    expect(env.corsOrigins).toEqual(['http://localhost:3000', 'http://localhost:5173']);
  });

  it('fails fast when JWT_SECRET is missing', () => {
    delete process.env.JWT_SECRET;
    expect(() => getEnv()).toThrow(/JWT_SECRET/);
  });

  it('fails fast when JWT_SECRET is shorter than 32 characters', () => {
    process.env.JWT_SECRET = 'too-short';
    expect(() => getEnv()).toThrow(/at least 32 characters/);
  });

  it('rejects wildcard CORS origins in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.CORS_ORIGINS = '*';
    expect(() => getEnv()).toThrow(/must not contain "\*"/);
  });
});

describe('JWT Token Signing & Verification', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetEnvCache();
    process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/planify_test';
    process.env.JWT_SECRET = VALID_SECRET;
  });

  afterEach(() => {
    process.env = originalEnv;
    resetEnvCache();
  });

  it('generates and verifies a valid HS256 JWT', () => {
    const token = generateToken({
      id: 'usr-123',
      email: 'dev@planify.io',
      role: 'MEMBER',
    });
    const decoded = verifyToken(token);
    expect(decoded).toEqual({
      sub: 'usr-123',
      email: 'dev@planify.io',
      role: 'MEMBER',
    });
  });

  it('rejects tampered tokens', () => {
    const token = generateToken({ id: 'usr-123', email: 'dev@planify.io', role: 'MEMBER' });
    const [h, p, s] = token.split('.');
    const tampered = `${h}.${p}.${s.slice(0, -2)}xx`;
    expect(verifyToken(tampered)).toBeNull();
  });

  it('rejects tokens signed with a different secret', () => {
    const forged = jwt.sign({ sub: 'usr-admin', email: 'x@y.com', role: 'ADMIN' }, 'other-secret-key-01234567890123456789');
    expect(verifyToken(forged)).toBeNull();
  });

  it('rejects expired tokens', () => {
    const expired = jwt.sign({ sub: 'usr-123', email: 'a@b.com', role: 'MEMBER' }, VALID_SECRET, {
      expiresIn: -10,
      algorithm: 'HS256',
    });
    expect(verifyToken(expired)).toBeNull();
  });
});

describe('Zod Request Validation & Mass-Assignment Protection', () => {
  it('blocks role escalation attempt during signup (strict schema)', () => {
    const result = signupSchema.safeParse({
      name: 'Mallory',
      email: 'mallory@example.com',
      password: 'StrongPassword1',
      role: 'ADMIN',
    });
    expect(result.success).toBe(false);
  });

  it('enforces strong password rules and normalizes email', () => {
    expect(
      signupSchema.safeParse({ name: 'Ab', email: 'a@b.com', password: 'short' }).success
    ).toBe(false);
    expect(
      signupSchema.safeParse({ name: 'Ab', email: 'a@b.com', password: 'onlyletters' }).success
    ).toBe(false);

    const valid = signupSchema.parse({
      name: '  Dheeraj  ',
      email: '  Dheeraj@Example.COM  ',
      password: 'SecurePassword9',
    });
    expect(valid.name).toBe('Dheeraj');
    expect(valid.email).toBe('dheeraj@example.com');
  });

  it('rejects unexpected fields on login', () => {
    expect(
      loginSchema.safeParse({ email: 'a@b.com', password: 'x', isAdmin: true }).success
    ).toBe(false);
  });

  it('validates project hex accent colors and blocks unknown fields', () => {
    expect(createProjectSchema.safeParse({ title: 'Core API', accentColor: 'red' }).success).toBe(
      false
    );
    expect(
      createProjectSchema.safeParse({ title: 'Core API', accentColor: '#0f766e' }).success
    ).toBe(true);
    expect(updateProjectSchema.safeParse({ title: 'Core API', id: 'hijack' }).success).toBe(false);
  });

  it('requires userId or email when adding project members', () => {
    expect(addMemberSchema.safeParse({ role: 'MEMBER' }).success).toBe(false);
    expect(addMemberSchema.safeParse({ email: 'alex@planify.io', role: 'MEMBER' }).success).toBe(
      true
    );
  });

  it('blocks mass assignment of projectId / id / creatorId on task update', () => {
    const attempt = updateTaskSchema.safeParse({
      title: 'Legit title',
      projectId: 'other-project-id',
    });
    expect(attempt.success).toBe(false);

    const valid = createTaskSchema.parse({
      title: 'Build schema',
      priority: 'HIGH',
      status: 'TODO',
      dueDate: '2026-12-31',
    });
    expect(valid.dueDate).toBeInstanceOf(Date);
  });

  it('validates checklist items and comments', () => {
    expect(createChecklistItemSchema.safeParse({ title: '   ' }).success).toBe(false);
    expect(createChecklistItemSchema.safeParse({ title: 'Add tests' }).success).toBe(true);
    expect(createCommentSchema.safeParse({ content: '' }).success).toBe(false);
    expect(createCommentSchema.safeParse({ content: 'Ship it!' }).success).toBe(true);
  });
});

describe('Centralized Error Handler', () => {
  function mockRes() {
    const res: { statusCode: number; body: unknown; status: (c: number) => typeof res; json: (b: unknown) => typeof res } = {
      statusCode: 200,
      body: null,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(body: unknown) {
        this.body = body;
        return this;
      },
    };
    return res;
  }

  it('formats AppError cleanly', () => {
    const res = mockRes();
    errorHandler(new AppError(403, 'Forbidden'), {} as never, res as never, () => {});
    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ error: 'Forbidden' });
  });

  it('formats ZodError as 400 with field details', () => {
    const parsed = loginSchema.safeParse({ email: 'bad', password: '' });
    const res = mockRes();
    errorHandler(parsed.error as ZodError, {} as never, res as never, () => {});
    expect(res.statusCode).toBe(400);
    expect((res.body as { error: string }).error).toBe('Validation failed');
  });

  it('maps Prisma P2002 unique violation to 409', () => {
    const err = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
      code: 'P2002',
      clientVersion: '6.19.3',
    });
    const res = mockRes();
    errorHandler(err, {} as never, res as never, () => {});
    expect(res.statusCode).toBe(409);
  });

  it('masks internal errors when NODE_ENV is production', () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const res = mockRes();
    errorHandler(new Error('SQL secret leak'), {} as never, res as never, () => {});
    process.env.NODE_ENV = prev;
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: 'An unexpected server error occurred.' });
  });
});
