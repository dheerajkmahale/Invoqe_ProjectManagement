import { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { prisma } from './prisma.ts';
import { verifyToken, getProjectMembership } from './auth.ts';
import { getEnv } from './env.ts';

interface AuthenticatedSocket extends Socket {
  data: {
    userId: string;
    userEmail: string;
  };
}

let io: SocketIOServer | null = null;

// Track socketIds per user per project: projectId -> Map<userId, Set<socketId>>
const projectPresence = new Map<string, Map<string, Set<string>>>();

function addPresence(projectId: string, userId: string, socketId: string) {
  let users = projectPresence.get(projectId);
  if (!users) {
    users = new Map();
    projectPresence.set(projectId, users);
  }
  let sockets = users.get(userId);
  if (!sockets) {
    sockets = new Set();
    users.set(userId, sockets);
  }
  sockets.add(socketId);
}

function removePresence(projectId: string, userId: string, socketId: string) {
  const users = projectPresence.get(projectId);
  if (!users) return;
  const sockets = users.get(userId);
  if (!sockets) return;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    users.delete(userId);
  }
  if (users.size === 0) {
    projectPresence.delete(projectId);
  }
}

function emitPresence(projectId: string) {
  if (!io) return;
  const users = projectPresence.get(projectId);
  const activeUserIds = users ? Array.from(users.keys()) : [];
  io.to(`project:${projectId}`).emit('presence:updated', { projectId, activeUserIds });
}

export function initSocketIO(httpServer: HttpServer): SocketIOServer {
  const env = getEnv();

  io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS policy.'));
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Mandatory JWT authentication middleware — rejects unauthenticated connections
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const bearerToken =
        typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
          ? authHeader.slice(7).trim()
          : undefined;
      const token =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token.trim()
          : bearerToken;

      if (!token) {
        return next(new Error('Authentication token required.'));
      }

      const decoded = verifyToken(token);
      if (!decoded) {
        return next(new Error('Invalid or expired authentication token.'));
      }

      const user = await prisma.user.findUnique({
        where: { id: decoded.sub },
        select: { id: true, email: true },
      });
      if (!user) {
        return next(new Error('User account not found.'));
      }

      socket.data.userId = user.id;
      socket.data.userEmail = user.email;
      next();
    } catch {
      next(new Error('Authentication failed.'));
    }
  });

  io.on('connection', (rawSocket) => {
    const socket = rawSocket as AuthenticatedSocket;
    const userId = socket.data.userId;
    const joinedProjects = new Set<string>();

    // Personal room strictly scoped to the authenticated user (for notifications)
    socket.join(`user:${userId}`);

    socket.on(
      'join_project',
      async (
        payload: { projectId?: unknown },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        try {
          const projectId =
            typeof payload?.projectId === 'string' ? payload.projectId.trim() : '';
          if (!projectId) {
            ack?.({ ok: false, error: 'Project ID is required.' });
            return;
          }

          // Strict server-side membership check — NEVER trust client userId
          const membership = await getProjectMembership(projectId, userId);
          if (!membership) {
            ack?.({ ok: false, error: 'Forbidden: not a member of this project.' });
            return;
          }

          socket.join(`project:${projectId}`);
          joinedProjects.add(projectId);
          addPresence(projectId, userId, socket.id);
          emitPresence(projectId);
          ack?.({ ok: true });
        } catch {
          ack?.({ ok: false, error: 'Failed to join project room.' });
        }
      }
    );

    socket.on('leave_project', (payload: { projectId?: unknown }) => {
      const projectId =
        typeof payload?.projectId === 'string' ? payload.projectId.trim() : '';
      if (!projectId || !joinedProjects.has(projectId)) return;

      socket.leave(`project:${projectId}`);
      joinedProjects.delete(projectId);
      removePresence(projectId, userId, socket.id);
      emitPresence(projectId);
    });

    socket.on('disconnect', () => {
      for (const projectId of joinedProjects) {
        removePresence(projectId, userId, socket.id);
        emitPresence(projectId);
      }
      joinedProjects.clear();
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function resetSocketState() {
  projectPresence.clear();
  io = null;
}

// Scoped room broadcasts ONLY — zero global broadcasts!
export function emitTaskCreated(projectId: string, task: unknown) {
  io?.to(`project:${projectId}`).emit('task:created', task);
}

export function emitTaskUpdated(projectId: string, task: unknown) {
  io?.to(`project:${projectId}`).emit('task:updated', task);
}

export function emitTaskMoved(
  projectId: string,
  payload: { taskId: string; status: string; task: unknown }
) {
  io?.to(`project:${projectId}`).emit('task:moved', payload);
  io?.to(`project:${projectId}`).emit('task:updated', payload.task);
}

export function emitTaskDeleted(projectId: string, taskId: string) {
  io?.to(`project:${projectId}`).emit('task:deleted', { taskId, projectId });
}

export function emitCommentCreated(projectId: string, comment: unknown) {
  io?.to(`project:${projectId}`).emit('comment:created', comment);
}

export function emitCommentDeleted(projectId: string, taskId: string, commentId: string) {
  io?.to(`project:${projectId}`).emit('comment:deleted', { taskId, commentId, projectId });
}

export function emitActivityCreated(projectId: string, activity: unknown) {
  io?.to(`project:${projectId}`).emit('activity:created', activity);
}

export function emitProjectUpdated(projectId: string, project: unknown) {
  io?.to(`project:${projectId}`).emit('project:updated', project);
}

export function emitProjectDeleted(projectId: string) {
  io?.to(`project:${projectId}`).emit('project:deleted', { projectId });
}

export function emitMembersUpdated(projectId: string) {
  io?.to(`project:${projectId}`).emit('members:updated', { projectId });
}

export function emitNotificationCreated(userId: string, notification: unknown) {
  io?.to(`user:${userId}`).emit('notification:created', notification);
}

/**
 * Evict a removed user's sockets from a project room immediately.
 */
export async function evictUserFromProjectRoom(projectId: string, userId: string) {
  if (!io) return;
  const users = projectPresence.get(projectId);
  const socketIds = users?.get(userId);
  if (!socketIds) return;
  for (const sid of Array.from(socketIds)) {
    const socket = io.sockets.sockets.get(sid);
    if (socket) {
      socket.leave(`project:${projectId}`);
    }
    removePresence(projectId, userId, sid);
  }
  emitPresence(projectId);
}
