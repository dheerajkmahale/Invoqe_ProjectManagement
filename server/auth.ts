import { NextFunction, Request, Response } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { prisma } from './prisma.ts';
import { getEnv } from './env.ts';
import { AppError } from './errors.ts';
import { SafeUser, safeUserSelect } from './serializers.ts';

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

export interface AuthenticatedRequest extends Request {
  user?: SafeUser;
  projectRole?: Role;
}

export function generateToken(user: Pick<SafeUser, 'id' | 'email' | 'role'>): string {
  const env = getEnv();
  const payload: JwtPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
  };
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    algorithm: 'HS256',
  });
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    const env = getEnv();
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof decoded !== 'object' || !decoded || typeof decoded.sub !== 'string') {
      return null;
    }
    return {
      sub: decoded.sub,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      role: decoded.role === 'ADMIN' ? 'ADMIN' : 'MEMBER',
    };
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Authentication required.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Authentication required.');
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      throw new AppError(401, 'Invalid or expired authentication token.');
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: safeUserSelect,
    });

    if (!user) {
      throw new AppError(401, 'User account not found.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Checks strict project-level membership (NO global role bypass).
 */
export async function getProjectMembership(projectId: string, userId: string) {
  return prisma.projectMember.findUnique({
    where: {
      userId_projectId: { userId, projectId },
    },
  });
}

export function requireProjectRole(requiredRole?: Role) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        throw new AppError(401, 'Authentication required.');
      }

      const projectId = req.params.projectId || req.params.id;
      if (!projectId) {
        throw new AppError(400, 'Project identifier is required.');
      }

      const projectExists = await prisma.project.findUnique({
        where: { id: projectId },
        select: { id: true },
      });
      if (!projectExists) {
        throw new AppError(404, 'Project not found.');
      }

      const membership = await getProjectMembership(projectId, req.user.id);
      if (!membership) {
        throw new AppError(403, 'Access denied. You are not a member of this project.');
      }

      if (requiredRole === 'ADMIN' && membership.role !== 'ADMIN') {
        throw new AppError(403, 'Forbidden. This action requires Project ADMIN privileges.');
      }

      req.projectRole = membership.role;
      next();
    } catch (err) {
      next(err);
    }
  };
}
