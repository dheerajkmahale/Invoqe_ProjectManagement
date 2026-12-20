import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { NotificationType, Role } from '@prisma/client';
import { prisma } from './prisma.ts';
import { getEnv } from './env.ts';
import { AppError, asyncHandler } from './errors.ts';
import {
  AuthenticatedRequest,
  generateToken,
  getProjectMembership,
  requireAuth,
  requireProjectRole,
} from './auth.ts';
import {
  addMemberSchema,
  createChecklistItemSchema,
  createCommentSchema,
  createProjectSchema,
  createTaskSchema,
  loginSchema,
  signupSchema,
  updateChecklistItemSchema,
  updateMemberRoleSchema,
  updateProjectSchema,
  updateTaskSchema,
} from './schemas.ts';
import {
  minimalUserSelect,
  safeUserSelect,
  serializeTask,
  taskInclude,
} from './serializers.ts';
import {
  emitActivityCreated,
  emitCommentCreated,
  emitCommentDeleted,
  emitMembersUpdated,
  emitNotificationCreated,
  emitProjectDeleted,
  emitProjectUpdated,
  emitTaskCreated,
  emitTaskDeleted,
  emitTaskMoved,
  emitTaskUpdated,
  evictUserFromProjectRoom,
} from './socket.ts';

export const apiRouter = Router();

async function createAndEmitActivity(input: {
  action: string;
  details: string;
  projectId: string;
  userId: string;
  taskId?: string | null;
}) {
  const activity = await prisma.activity.create({
    data: {
      action: input.action,
      details: input.details,
      projectId: input.projectId,
      userId: input.userId,
      taskId: input.taskId ?? null,
    },
    include: {
      user: { select: safeUserSelect },
      task: { select: { id: true, title: true } },
    },
  });
  emitActivityCreated(input.projectId, activity);
  return activity;
}

async function createAndEmitNotification(input: {
  userId: string;
  projectId?: string | null;
  taskId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
}) {
  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      projectId: input.projectId ?? null,
      taskId: input.taskId ?? null,
      type: input.type,
      title: input.title,
      message: input.message,
    },
  });
  emitNotificationCreated(input.userId, notification);
  return notification;
}

// ==========================================
// HEALTH CHECK
// ==========================================
apiRouter.get(
  '/health',
  asyncHandler(async (_req, res: Response) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
  })
);

// ==========================================
// 1. AUTH MODULE
// ==========================================
apiRouter.get('/auth/config', (_req, res: Response) => {
  const env = getEnv();
  res.json({ demoAccountsEnabled: env.ENABLE_DEMO_ACCOUNTS });
});

apiRouter.post(
  '/auth/signup',
  asyncHandler(async (req, res: Response) => {
    const data = signupSchema.parse(req.body);
    const existing = await prisma.user.findUnique({
      where: { email: data.email },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(409, 'An account with this email address already exists.');
    }

    const env = getEnv();
    const passwordHash = await bcrypt.hash(data.password, env.BCRYPT_ROUNDS);

    // SECURITY: Always assign lowest privilege role (MEMBER) on public signup.
    // Project ADMIN privileges are granted only per-project upon creation or invite.
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
        role: Role.MEMBER,
      },
      select: safeUserSelect,
    });

    const token = generateToken(user);
    return res.status(201).json({ user, token });
  })
);

apiRouter.post(
  '/auth/login',
  asyncHandler(async (req, res: Response) => {
    const data = loginSchema.parse(req.body);
    const userRecord = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (!userRecord) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const isValid = await bcrypt.compare(data.password, userRecord.passwordHash);
    if (!isValid) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const user = {
      id: userRecord.id,
      email: userRecord.email,
      name: userRecord.name,
      role: userRecord.role,
      avatarUrl: userRecord.avatarUrl,
      createdAt: userRecord.createdAt,
      updatedAt: userRecord.updatedAt,
    };

    const token = generateToken(user);
    return res.json({ user, token });
  })
);

apiRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  return res.json({ user: req.user });
});

// Scoped user search for inviting teammates (prevents bulk email scraping)
apiRouter.get(
  '/users/search',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (query.length < 2) {
      return res.json([]);
    }
    const users = await prisma.user.findMany({
      where: {
        OR: [
          { email: { contains: query, mode: 'insensitive' } },
          { name: { contains: query, mode: 'insensitive' } },
        ],
      },
      select: minimalUserSelect,
      take: 10,
      orderBy: { name: 'asc' },
    });
    return res.json(users);
  })
);

// ==========================================
// 2. PROJECTS MODULE
// ==========================================
apiRouter.get(
  '/projects',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.id;
    const memberships = await prisma.projectMember.findMany({
      where: { userId },
      include: {
        project: {
          include: {
            members: {
              include: { user: { select: safeUserSelect } },
              take: 5,
              orderBy: { createdAt: 'asc' },
            },
            _count: { select: { members: true, tasks: true } },
            tasks: { select: { status: true } },
          },
        },
      },
      orderBy: { project: { updatedAt: 'desc' } },
    });

    const projects = memberships.map((m) => {
      const { _count, tasks, ...proj } = m.project;
      const doneCount = tasks.filter((t) => t.status === 'DONE').length;
      const inProgressCount = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
      const todoCount = tasks.filter((t) => t.status === 'TODO').length;
      return {
        ...proj,
        myRole: m.role,
        memberCount: _count.members,
        taskCount: _count.tasks,
        todoCount,
        inProgressCount,
        doneCount,
      };
    });

    return res.json(projects);
  })
);

apiRouter.post(
  '/projects',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const data = createProjectSchema.parse(req.body);
    const userId = req.user!.id;

    const project = await prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          title: data.title,
          description: data.description,
          accentColor: data.accentColor,
          members: {
            create: {
              userId,
              role: Role.ADMIN,
            },
          },
        },
        include: {
          members: { include: { user: { select: safeUserSelect } } },
        },
      });

      await tx.activity.create({
        data: {
          action: 'CREATED_PROJECT',
          details: `Created workspace "${created.title}"`,
          projectId: created.id,
          userId,
        },
      });

      return created;
    });

    return res.status(201).json({
      ...project,
      myRole: Role.ADMIN,
      memberCount: 1,
      taskCount: 0,
      todoCount: 0,
      inProgressCount: 0,
      doneCount: 0,
    });
  })
);

apiRouter.get(
  '/projects/:id',
  requireAuth,
  requireProjectRole(),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const projectId = req.params.id;
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        members: {
          include: { user: { select: safeUserSelect } },
          orderBy: { createdAt: 'asc' },
        },
        tasks: {
          include: taskInclude,
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        },
        activities: {
          include: {
            user: { select: safeUserSelect },
            task: { select: { id: true, title: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 30,
        },
      },
    });

    if (!project) {
      throw new AppError(404, 'Project not found.');
    }

    return res.json({
      ...project,
      myRole: req.projectRole,
      tasks: project.tasks.map(serializeTask),
    });
  })
);

apiRouter.patch(
  '/projects/:id',
  requireAuth,
  requireProjectRole(Role.ADMIN),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const projectId = req.params.id;
    const data = updateProjectSchema.parse(req.body);

    const updated = await prisma.project.update({
      where: { id: projectId },
      data,
    });

    await createAndEmitActivity({
      action: 'UPDATED_PROJECT',
      details: `Updated workspace details for "${updated.title}"`,
      projectId,
      userId: req.user!.id,
    });

    emitProjectUpdated(projectId, updated);
    return res.json({ ...updated, myRole: req.projectRole });
  })
);

apiRouter.delete(
  '/projects/:id',
  requireAuth,
  requireProjectRole(Role.ADMIN),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const projectId = req.params.id;
    await prisma.project.delete({ where: { id: projectId } });
    emitProjectDeleted(projectId);
    return res.json({ message: 'Project deleted successfully.' });
  })
);

apiRouter.get(
  '/projects/:id/analytics',
  requireAuth,
  requireProjectRole(),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const projectId = req.params.id;
    const [tasks, members] = await Promise.all([
      prisma.task.findMany({
        where: { projectId },
        include: { assignee: { select: minimalUserSelect } },
      }),
      prisma.projectMember.findMany({
        where: { projectId },
        include: { user: { select: minimalUserSelect } },
      }),
    ]);

    const now = new Date();
    const byStatus = {
      TODO: tasks.filter((t) => t.status === 'TODO').length,
      IN_PROGRESS: tasks.filter((t) => t.status === 'IN_PROGRESS').length,
      DONE: tasks.filter((t) => t.status === 'DONE').length,
    };
    const byPriority = {
      HIGH: tasks.filter((t) => t.priority === 'HIGH').length,
      MEDIUM: tasks.filter((t) => t.priority === 'MEDIUM').length,
      LOW: tasks.filter((t) => t.priority === 'LOW').length,
    };
    const overdueCount = tasks.filter(
      (t) => t.dueDate && t.dueDate < now && t.status !== 'DONE'
    ).length;

    const workload = members.map((m) => {
      const assigned = tasks.filter((t) => t.assigneeId === m.userId);
      return {
        userId: m.userId,
        name: m.user.name,
        todo: assigned.filter((t) => t.status === 'TODO').length,
        inProgress: assigned.filter((t) => t.status === 'IN_PROGRESS').length,
        done: assigned.filter((t) => t.status === 'DONE').length,
        total: assigned.length,
      };
    });

    const unassignedCount = tasks.filter((t) => !t.assigneeId).length;
    if (unassignedCount > 0) {
      workload.push({
        userId: 'unassigned',
        name: 'Unassigned',
        todo: tasks.filter((t) => !t.assigneeId && t.status === 'TODO').length,
        inProgress: tasks.filter((t) => !t.assigneeId && t.status === 'IN_PROGRESS').length,
        done: tasks.filter((t) => !t.assigneeId && t.status === 'DONE').length,
        total: unassignedCount,
      });
    }

    const total = tasks.length;
    const completionRate = total > 0 ? Math.round((byStatus.DONE / total) * 100) : 0;

    return res.json({
      totalTasks: total,
      completionRate,
      overdueCount,
      memberCount: members.length,
      byStatus,
      byPriority,
      workload,
    });
  })
);

// ==========================================
// 3. PROJECT MEMBERS MODULE
// ==========================================
apiRouter.post(
  '/projects/:id/members',
  requireAuth,
  requireProjectRole(Role.ADMIN),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const projectId = req.params.id;
    const data = addMemberSchema.parse(req.body);

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, title: true },
    });
    if (!project) {
      throw new AppError(404, 'Project not found.');
    }

    const targetUser = data.userId
      ? await prisma.user.findUnique({ where: { id: data.userId }, select: safeUserSelect })
      : await prisma.user.findUnique({ where: { email: data.email! }, select: safeUserSelect });

    if (!targetUser) {
      throw new AppError(404, 'User not found.');
    }

    const membership = await prisma.projectMember.upsert({
      where: { userId_projectId: { userId: targetUser.id, projectId } },
      update: { role: data.role },
      create: {
        userId: targetUser.id,
        projectId,
        role: data.role,
      },
      include: { user: { select: safeUserSelect } },
    });

    await createAndEmitActivity({
      action: 'INVITED_MEMBER',
      details: `Added ${targetUser.name} as ${membership.role}`,
      projectId,
      userId: req.user!.id,
    });

    if (targetUser.id !== req.user!.id) {
      await createAndEmitNotification({
        userId: targetUser.id,
        projectId,
        type: NotificationType.MEMBER_ADDED,
        title: `Added to "${project.title}"`,
        message: `${req.user!.name} added you as ${membership.role}.`,
      });
    }

    emitMembersUpdated(projectId);
    return res.status(201).json(membership);
  })
);

apiRouter.patch(
  '/projects/:id/members/:userId',
  requireAuth,
  requireProjectRole(Role.ADMIN),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { id: projectId, userId } = req.params;
    const { role } = updateMemberRoleSchema.parse(req.body);

    const target = await getProjectMembership(projectId, userId);
    if (!target) {
      throw new AppError(404, 'Member not found in project.');
    }

    // Prevent demoting the last project admin
    if (target.role === Role.ADMIN && role === Role.MEMBER) {
      const adminCount = await prisma.projectMember.count({
        where: { projectId, role: Role.ADMIN },
      });
      if (adminCount <= 1) {
        throw new AppError(400, 'Cannot demote the last project administrator.');
      }
    }

    const updated = await prisma.projectMember.update({
      where: { userId_projectId: { userId, projectId } },
      data: { role },
      include: { user: { select: safeUserSelect } },
    });

    await createAndEmitActivity({
      action: 'UPDATED_MEMBER_ROLE',
      details: `Changed ${updated.user.name}'s role to ${role}`,
      projectId,
      userId: req.user!.id,
    });

    emitMembersUpdated(projectId);
    return res.json(updated);
  })
);

apiRouter.delete(
  '/projects/:id/members/:userId',
  requireAuth,
  requireProjectRole(Role.ADMIN),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { id: projectId, userId } = req.params;

    const target = await prisma.projectMember.findUnique({
      where: { userId_projectId: { userId, projectId } },
      include: { user: { select: { name: true } } },
    });
    if (!target) {
      throw new AppError(404, 'Member not found in project.');
    }

    if (target.role === Role.ADMIN) {
      const adminCount = await prisma.projectMember.count({
        where: { projectId, role: Role.ADMIN },
      });
      if (adminCount <= 1) {
        throw new AppError(400, 'Cannot remove the last project administrator.');
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.task.updateMany({
        where: { projectId, assigneeId: userId },
        data: { assigneeId: null },
      });
      await tx.projectMember.delete({
        where: { userId_projectId: { userId, projectId } },
      });
    });

    await createAndEmitActivity({
      action: 'REMOVED_MEMBER',
      details: `Removed ${target.user.name} from workspace`,
      projectId,
      userId: req.user!.id,
    });

    await evictUserFromProjectRoom(projectId, userId);
    emitMembersUpdated(projectId);

    return res.json({ message: 'Member removed from project.' });
  })
);

// ==========================================
// 4. TASKS MODULE
// ==========================================
apiRouter.get(
  '/tasks/my',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const tasks = await prisma.task.findMany({
      where: {
        assigneeId: req.user!.id,
        project: {
          members: { some: { userId: req.user!.id } },
        },
      },
      include: {
        ...taskInclude,
        project: { select: { id: true, title: true, accentColor: true } },
      },
      orderBy: [{ dueDate: 'asc' }, { updatedAt: 'desc' }],
    });

    return res.json(tasks.map(serializeTask));
  })
);

apiRouter.get(
  '/projects/:id/tasks',
  requireAuth,
  requireProjectRole(),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const tasks = await prisma.task.findMany({
      where: { projectId: req.params.id },
      include: taskInclude,
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });

    return res.json(tasks.map(serializeTask));
  })
);

apiRouter.post(
  '/projects/:id/tasks',
  requireAuth,
  requireProjectRole(),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const projectId = req.params.id;
    const data = createTaskSchema.parse(req.body);

    if (data.assigneeId) {
      const assigneeMembership = await getProjectMembership(projectId, data.assigneeId);
      if (!assigneeMembership) {
        throw new AppError(400, 'Assignee must be a member of this project.');
      }
    }

    const colCount = await prisma.task.count({
      where: { projectId, status: data.status },
    });

    const created = await prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        status: data.status,
        priority: data.priority,
        dueDate: data.dueDate ?? null,
        order: colCount,
        labels: data.labels,
        projectId,
        assigneeId: data.assigneeId ?? null,
        creatorId: req.user!.id,
        checklist: data.checklist.length
          ? {
              create: data.checklist.map((item, index) => ({
                title: item.title,
                completed: item.completed,
                order: index,
              })),
            }
          : undefined,
      },
      include: taskInclude,
    });

    const serialized = serializeTask(created);

    await createAndEmitActivity({
      action: 'CREATED_TASK',
      details: `Created task "${created.title}" in ${created.status.replace('_', ' ')}`,
      projectId,
      userId: req.user!.id,
      taskId: created.id,
    });

    if (created.assigneeId && created.assigneeId !== req.user!.id) {
      await createAndEmitNotification({
        userId: created.assigneeId,
        projectId,
        taskId: created.id,
        type: NotificationType.TASK_ASSIGNED,
        title: 'New task assigned',
        message: `${req.user!.name} assigned "${created.title}" to you.`,
      });
    }

    emitTaskCreated(projectId, serialized);
    return res.status(201).json(serialized);
  })
);

apiRouter.patch(
  '/tasks/:id',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const taskId = req.params.id;
    const data = updateTaskSchema.parse(req.body);

    const existing = await prisma.task.findUnique({ where: { id: taskId } });
    if (!existing) {
      throw new AppError(404, 'Task not found.');
    }

    const membership = await getProjectMembership(existing.projectId, req.user!.id);
    if (!membership) {
      throw new AppError(403, 'Access denied. You are not a member of this project.');
    }

    if (data.assigneeId) {
      const assigneeMembership = await getProjectMembership(existing.projectId, data.assigneeId);
      if (!assigneeMembership) {
        throw new AppError(400, 'Assignee must be a member of this project.');
      }
    }

    // Explicitly pick whitelisted fields — prevents mass assignment
    const updated = await prisma.task.update({
      where: { id: taskId },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
        ...(data.order !== undefined ? { order: data.order } : {}),
        ...(data.assigneeId !== undefined ? { assigneeId: data.assigneeId } : {}),
        ...(data.labels !== undefined ? { labels: data.labels } : {}),
      },
      include: taskInclude,
    });

    const serialized = serializeTask(updated);

    if (data.status && data.status !== existing.status) {
      await createAndEmitActivity({
        action: 'CHANGED_STATUS',
        details: `Moved "${updated.title}" to ${data.status.replace('_', ' ')}`,
        projectId: existing.projectId,
        userId: req.user!.id,
        taskId: updated.id,
      });
      emitTaskMoved(existing.projectId, {
        taskId: updated.id,
        status: updated.status,
        task: serialized,
      });
    } else {
      emitTaskUpdated(existing.projectId, serialized);
    }

    if (data.assigneeId !== undefined && data.assigneeId !== existing.assigneeId) {
      const newAssigneeName = updated.assignee?.name;
      await createAndEmitActivity({
        action: 'ASSIGNED_TASK',
        details: newAssigneeName
          ? `Assigned "${updated.title}" to ${newAssigneeName}`
          : `Unassigned "${updated.title}"`,
        projectId: existing.projectId,
        userId: req.user!.id,
        taskId: updated.id,
      });

      if (data.assigneeId && data.assigneeId !== req.user!.id) {
        await createAndEmitNotification({
          userId: data.assigneeId,
          projectId: existing.projectId,
          taskId: updated.id,
          type: NotificationType.TASK_ASSIGNED,
          title: 'Task assigned to you',
          message: `${req.user!.name} assigned "${updated.title}" to you.`,
        });
      }
    }

    return res.json(serialized);
  })
);

apiRouter.delete(
  '/tasks/:id',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const taskId = req.params.id;
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task) {
      throw new AppError(404, 'Task not found.');
    }

    const membership = await getProjectMembership(task.projectId, req.user!.id);
    if (!membership) {
      throw new AppError(403, 'Access denied. You are not a member of this project.');
    }

    await prisma.task.delete({ where: { id: taskId } });

    await createAndEmitActivity({
      action: 'DELETED_TASK',
      details: `Deleted task "${task.title}"`,
      projectId: task.projectId,
      userId: req.user!.id,
      taskId: null,
    });

    emitTaskDeleted(task.projectId, taskId);
    return res.json({ message: 'Task deleted successfully.' });
  })
);

// ==========================================
// 5. CHECKLIST MODULE (Persistent Subtasks)
// ==========================================
apiRouter.post(
  '/tasks/:id/checklist',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const taskId = req.params.id;
    const data = createChecklistItemSchema.parse(req.body);

    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task) {
      throw new AppError(404, 'Task not found.');
    }

    const membership = await getProjectMembership(task.projectId, req.user!.id);
    if (!membership) {
      throw new AppError(403, 'Access denied. You are not a member of this project.');
    }

    const count = await prisma.checklistItem.count({ where: { taskId } });
    const item = await prisma.checklistItem.create({
      data: {
        title: data.title,
        order: count,
        taskId,
      },
    });

    const refreshedTask = await prisma.task.findUnique({
      where: { id: taskId },
      include: taskInclude,
    });
    if (refreshedTask) {
      emitTaskUpdated(task.projectId, serializeTask(refreshedTask));
    }

    return res.status(201).json(item);
  })
);

apiRouter.patch(
  '/checklist/:itemId',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const itemId = req.params.itemId;
    const data = updateChecklistItemSchema.parse(req.body);

    const existing = await prisma.checklistItem.findUnique({
      where: { id: itemId },
      include: { task: { select: { id: true, projectId: true } } },
    });
    if (!existing) {
      throw new AppError(404, 'Checklist item not found.');
    }

    const membership = await getProjectMembership(existing.task.projectId, req.user!.id);
    if (!membership) {
      throw new AppError(403, 'Access denied.');
    }

    const updated = await prisma.checklistItem.update({
      where: { id: itemId },
      data,
    });

    const refreshedTask = await prisma.task.findUnique({
      where: { id: existing.task.id },
      include: taskInclude,
    });
    if (refreshedTask) {
      emitTaskUpdated(existing.task.projectId, serializeTask(refreshedTask));
    }

    return res.json(updated);
  })
);

apiRouter.delete(
  '/checklist/:itemId',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const itemId = req.params.itemId;
    const existing = await prisma.checklistItem.findUnique({
      where: { id: itemId },
      include: { task: { select: { id: true, projectId: true } } },
    });
    if (!existing) {
      throw new AppError(404, 'Checklist item not found.');
    }

    const membership = await getProjectMembership(existing.task.projectId, req.user!.id);
    if (!membership) {
      throw new AppError(403, 'Access denied.');
    }

    await prisma.checklistItem.delete({ where: { id: itemId } });

    const refreshedTask = await prisma.task.findUnique({
      where: { id: existing.task.id },
      include: taskInclude,
    });
    if (refreshedTask) {
      emitTaskUpdated(existing.task.projectId, serializeTask(refreshedTask));
    }

    return res.json({ message: 'Checklist item deleted.' });
  })
);

// ==========================================
// 6. COMMENTS MODULE
// ==========================================
apiRouter.get(
  '/tasks/:id/comments',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const taskId = req.params.id;
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task) {
      throw new AppError(404, 'Task not found.');
    }

    const membership = await getProjectMembership(task.projectId, req.user!.id);
    if (!membership) {
      throw new AppError(403, 'Access denied. You are not a member of this project.');
    }

    const comments = await prisma.comment.findMany({
      where: { taskId },
      include: { author: { select: safeUserSelect } },
      orderBy: { createdAt: 'asc' },
    });

    return res.json(comments);
  })
);

apiRouter.post(
  '/tasks/:id/comments',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const taskId = req.params.id;
    const data = createCommentSchema.parse(req.body);

    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task) {
      throw new AppError(404, 'Task not found.');
    }

    const membership = await getProjectMembership(task.projectId, req.user!.id);
    if (!membership) {
      throw new AppError(403, 'Access denied. You are not a member of this project.');
    }

    const comment = await prisma.comment.create({
      data: {
        content: data.content,
        taskId,
        authorId: req.user!.id,
      },
      include: { author: { select: safeUserSelect } },
    });

    emitCommentCreated(task.projectId, comment);

    const refreshedTask = await prisma.task.findUnique({
      where: { id: taskId },
      include: taskInclude,
    });
    if (refreshedTask) {
      emitTaskUpdated(task.projectId, serializeTask(refreshedTask));
    }

    await createAndEmitActivity({
      action: 'POSTED_COMMENT',
      details: `Commented on "${task.title}"`,
      projectId: task.projectId,
      userId: req.user!.id,
      taskId: task.id,
    });

    // Notify task assignee if someone else commented
    if (task.assigneeId && task.assigneeId !== req.user!.id) {
      await createAndEmitNotification({
        userId: task.assigneeId,
        projectId: task.projectId,
        taskId: task.id,
        type: NotificationType.TASK_COMMENTED,
        title: 'New comment on your task',
        message: `${req.user!.name} commented on "${task.title}".`,
      });
    }

    return res.status(201).json(comment);
  })
);

apiRouter.delete(
  '/comments/:id',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const commentId = req.params.id;
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      include: { task: { select: { id: true, projectId: true } } },
    });
    if (!comment) {
      throw new AppError(404, 'Comment not found.');
    }

    const membership = await getProjectMembership(comment.task.projectId, req.user!.id);
    if (!membership) {
      throw new AppError(403, 'Access denied.');
    }

    if (comment.authorId !== req.user!.id && membership.role !== Role.ADMIN) {
      throw new AppError(403, 'Only the comment author or a project admin can delete this comment.');
    }

    await prisma.comment.delete({ where: { id: commentId } });
    emitCommentDeleted(comment.task.projectId, comment.task.id, commentId);

    const refreshedTask = await prisma.task.findUnique({
      where: { id: comment.task.id },
      include: taskInclude,
    });
    if (refreshedTask) {
      emitTaskUpdated(comment.task.projectId, serializeTask(refreshedTask));
    }

    return res.json({ message: 'Comment deleted.' });
  })
);

// ==========================================
// 7. ACTIVITY MODULE
// ==========================================
apiRouter.get(
  '/activity/recent',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
    const activities = await prisma.activity.findMany({
      where: {
        project: {
          members: { some: { userId: req.user!.id } },
        },
      },
      include: {
        user: { select: safeUserSelect },
        task: { select: { id: true, title: true } },
        project: { select: { id: true, title: true, accentColor: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return res.json(activities);
  })
);

apiRouter.get(
  '/projects/:id/activity',
  requireAuth,
  requireProjectRole(),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 40, 1), 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const activities = await prisma.activity.findMany({
      where: { projectId: req.params.id },
      include: {
        user: { select: safeUserSelect },
        task: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });

    return res.json(activities);
  })
);

// ==========================================
// 8. NOTIFICATIONS MODULE
// ==========================================
apiRouter.get(
  '/notifications',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      include: {
        project: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
    const unreadCount = await prisma.notification.count({
      where: { userId: req.user!.id, read: false },
    });
    return res.json({ notifications, unreadCount });
  })
);

apiRouter.patch(
  '/notifications/:id/read',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const notif = await prisma.notification.findUnique({ where: { id: req.params.id } });
    if (!notif || notif.userId !== req.user!.id) {
      throw new AppError(404, 'Notification not found.');
    }

    const updated = await prisma.notification.update({
      where: { id: notif.id },
      data: { read: true },
    });
    return res.json(updated);
  })
);

apiRouter.post(
  '/notifications/read-all',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, read: false },
      data: { read: true },
    });
    return res.json({ message: 'All notifications marked as read.' });
  })
);
