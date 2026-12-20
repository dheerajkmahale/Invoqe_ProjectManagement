import { Prisma } from '@prisma/client';

/**
 * Explicit safe user projection — NEVER includes passwordHash.
 */
export const safeUserSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export const minimalUserSelect = {
  id: true,
  name: true,
  email: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;

export const taskInclude = {
  assignee: { select: safeUserSelect },
  checklist: { orderBy: { order: 'asc' as const } },
  _count: { select: { comments: true } },
} satisfies Prisma.TaskInclude;

export type SafeUser = Prisma.UserGetPayload<{ select: typeof safeUserSelect }>;

export type TaskWithRelations = Prisma.TaskGetPayload<{ include: typeof taskInclude }>;

export function serializeTask(task: TaskWithRelations) {
  const { _count, ...rest } = task;
  return {
    ...rest,
    commentCount: _count.comments,
  };
}
