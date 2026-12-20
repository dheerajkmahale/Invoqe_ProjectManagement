import 'dotenv/config';
import { PrismaClient, Role, TaskStatus, Priority, NotificationType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const seedPassword = process.env.SEED_DEMO_PASSWORD || 'PlanifyDemo!2026';
  const passwordHash = await bcrypt.hash(seedPassword, 12);

  console.log('Seeding Planify PostgreSQL database...');

  // Seed users idempotently (upsert by email)
  const sarah = await prisma.user.upsert({
    where: { email: 'sarah@planify.io' },
    update: {},
    create: {
      id: 'usr-sarah',
      email: 'sarah@planify.io',
      name: 'Sarah Chen',
      passwordHash,
      role: Role.MEMBER,
    },
  });

  const alex = await prisma.user.upsert({
    where: { email: 'alex@planify.io' },
    update: {},
    create: {
      id: 'usr-alex',
      email: 'alex@planify.io',
      name: 'Alex Rivera',
      passwordHash,
      role: Role.MEMBER,
    },
  });

  const elena = await prisma.user.upsert({
    where: { email: 'elena@planify.io' },
    update: {},
    create: {
      id: 'usr-elena',
      email: 'elena@planify.io',
      name: 'Elena Rostova',
      passwordHash,
      role: Role.MEMBER,
    },
  });

  // Seed projects
  const project1 = await prisma.project.upsert({
    where: { id: 'prj-core-platform' },
    update: {},
    create: {
      id: 'prj-core-platform',
      title: 'Planify Core Cloud Platform',
      description:
        'Real-time collaborative workspace engine with PostgreSQL persistence, project-level RBAC, and instant board synchronization.',
      accentColor: '#0f766e',
    },
  });

  const project2 = await prisma.project.upsert({
    where: { id: 'prj-mobile-v2' },
    update: {},
    create: {
      id: 'prj-mobile-v2',
      title: 'Mobile Client Architecture v2',
      description:
        'Cross-platform client redesign featuring offline queues, push notification pipelines, and accessible gesture controls.',
      accentColor: '#2563eb',
    },
  });

  const project3 = await prisma.project.upsert({
    where: { id: 'prj-q1-launch' },
    update: {},
    create: {
      id: 'prj-q1-launch',
      title: 'Q1 Product Launch Ops',
      description:
        'Cross-functional launch checklist spanning documentation, security audit sign-off, and onboarding flows.',
      accentColor: '#c2410c',
    },
  });

  // Seed project memberships
  const memberships = [
    { userId: sarah.id, projectId: project1.id, role: Role.ADMIN },
    { userId: alex.id, projectId: project1.id, role: Role.MEMBER },
    { userId: elena.id, projectId: project1.id, role: Role.MEMBER },
    { userId: sarah.id, projectId: project2.id, role: Role.ADMIN },
    { userId: alex.id, projectId: project2.id, role: Role.MEMBER },
    { userId: elena.id, projectId: project3.id, role: Role.ADMIN },
    { userId: sarah.id, projectId: project3.id, role: Role.MEMBER },
  ];

  for (const m of memberships) {
    await prisma.projectMember.upsert({
      where: { userId_projectId: { userId: m.userId, projectId: m.projectId } },
      update: {},
      create: m,
    });
  }

  // Seed tasks only if project1 has none yet (keeps seed repeatable)
  const existingTaskCount = await prisma.task.count({ where: { projectId: project1.id } });
  if (existingTaskCount === 0) {
    const task101 = await prisma.task.create({
      data: {
        id: 'tsk-101',
        title: 'Authenticated Socket.IO room authorization',
        description:
          'Verify JWT handshakes on WebSocket connection and check project membership before allowing clients into project rooms.',
        status: TaskStatus.DONE,
        priority: Priority.HIGH,
        dueDate: new Date(Date.now() - 2 * 86400_000),
        order: 0,
        labels: ['Security', 'Backend'],
        projectId: project1.id,
        assigneeId: alex.id,
        creatorId: sarah.id,
        checklist: {
          create: [
            { title: 'Require valid JWT in socket handshake', completed: true, order: 0 },
            { title: 'Check ProjectMember row before join_project', completed: true, order: 1 },
            { title: 'Remove global cross-tenant broadcasts', completed: true, order: 2 },
          ],
        },
        comments: {
          create: [
            {
              content: 'Verified two concurrent browser sessions stay synchronized inside authorized rooms only.',
              authorId: alex.id,
            },
            {
              content: 'Looks solid. Unauthorized room join attempts now receive an explicit error ack.',
              authorId: sarah.id,
            },
          ],
        },
      },
    });

    const task102 = await prisma.task.create({
      data: {
        id: 'tsk-102',
        title: 'Refined drag-and-drop board interactions',
        description:
          'Polish drag feedback, drop zone highlighting, and optimistic rollback handling when status mutations fail.',
        status: TaskStatus.IN_PROGRESS,
        priority: Priority.HIGH,
        dueDate: new Date(Date.now() + 3 * 86400_000),
        order: 0,
        labels: ['Frontend', 'Design'],
        projectId: project1.id,
        assigneeId: elena.id,
        creatorId: sarah.id,
        checklist: {
          create: [
            { title: 'Add keyboard quick-move menu for accessibility', completed: true, order: 0 },
            { title: 'Tune column drop highlight animation', completed: false, order: 1 },
          ],
        },
        comments: {
          create: [
            {
              content: 'Drop zone highlight feels super crisp now. Checking mobile touch fallback next.',
              authorId: elena.id,
            },
          ],
        },
      },
    });

    await prisma.task.create({
      data: {
        id: 'tsk-103',
        title: 'Enforce strict project-level RBAC guards',
        description:
          'Audit every project, task, comment, and activity endpoint to ensure server-side membership checks cannot be bypassed.',
        status: TaskStatus.IN_PROGRESS,
        priority: Priority.MEDIUM,
        dueDate: new Date(Date.now() + 5 * 86400_000),
        order: 1,
        labels: ['Security', 'API'],
        projectId: project1.id,
        assigneeId: sarah.id,
        creatorId: sarah.id,
      },
    });

    await prisma.task.create({
      data: {
        id: 'tsk-104',
        title: 'PostgreSQL composite indexes & query tuning',
        description:
          'Add composite indexes for task board columns, assignee dashboards, and unread notification polling.',
        status: TaskStatus.TODO,
        priority: Priority.MEDIUM,
        dueDate: new Date(Date.now() + 8 * 86400_000),
        order: 0,
        labels: ['Database', 'Backend'],
        projectId: project1.id,
        assigneeId: alex.id,
        creatorId: sarah.id,
      },
    });

    await prisma.task.create({
      data: {
        id: 'tsk-105',
        title: 'Sprint analytics breakdown charts',
        description:
          'Visualize task distribution by status, priority, and assignee workload directly inside each workspace.',
        status: TaskStatus.TODO,
        priority: Priority.LOW,
        dueDate: new Date(Date.now() + 12 * 86400_000),
        order: 1,
        labels: ['Frontend', 'Feature'],
        projectId: project1.id,
        assigneeId: elena.id,
        creatorId: sarah.id,
      },
    });

    await prisma.task.create({
      data: {
        id: 'tsk-201',
        title: 'Offline mutation queue specification',
        description:
          'Document conflict resolution strategy and retry backoff semantics for flaky mobile networks.',
        status: TaskStatus.IN_PROGRESS,
        priority: Priority.HIGH,
        dueDate: new Date(Date.now() + 6 * 86400_000),
        order: 0,
        labels: ['Architecture', 'Mobile'],
        projectId: project2.id,
        assigneeId: alex.id,
        creatorId: sarah.id,
      },
    });

    await prisma.task.create({
      data: {
        id: 'tsk-202',
        title: 'Push notification token lifecycle',
        description:
          'Handle device token registration, rotation, and revocation on sign-out.',
        status: TaskStatus.TODO,
        priority: Priority.MEDIUM,
        dueDate: new Date(Date.now() + 14 * 86400_000),
        order: 0,
        labels: ['Backend', 'Mobile'],
        projectId: project2.id,
        assigneeId: sarah.id,
        creatorId: sarah.id,
      },
    });

    await prisma.task.create({
      data: {
        id: 'tsk-301',
        title: 'Publish API reference & onboarding docs',
        description:
          'Document REST endpoints, environment setup, Docker workflow, and security model.',
        status: TaskStatus.DONE,
        priority: Priority.MEDIUM,
        dueDate: new Date(Date.now() + 1 * 86400_000),
        order: 0,
        labels: ['Docs'],
        projectId: project3.id,
        assigneeId: elena.id,
        creatorId: elena.id,
      },
    });

    await prisma.activity.createMany({
      data: [
        {
          action: 'CREATED_PROJECT',
          details: 'Created workspace "Planify Core Cloud Platform"',
          projectId: project1.id,
          userId: sarah.id,
        },
        {
          action: 'INVITED_MEMBER',
          details: 'Added Alex Rivera as MEMBER',
          projectId: project1.id,
          userId: sarah.id,
        },
        {
          action: 'INVITED_MEMBER',
          details: 'Added Elena Rostova as MEMBER',
          projectId: project1.id,
          userId: sarah.id,
        },
        {
          action: 'CHANGED_STATUS',
          details: 'Moved "Authenticated Socket.IO room authorization" to DONE',
          projectId: project1.id,
          userId: alex.id,
          taskId: task101.id,
        },
        {
          action: 'POSTED_COMMENT',
          details: 'Commented on "Refined drag-and-drop board interactions"',
          projectId: project1.id,
          userId: elena.id,
          taskId: task102.id,
        },
        {
          action: 'CREATED_PROJECT',
          details: 'Created workspace "Mobile Client Architecture v2"',
          projectId: project2.id,
          userId: sarah.id,
        },
        {
          action: 'CREATED_PROJECT',
          details: 'Created workspace "Q1 Product Launch Ops"',
          projectId: project3.id,
          userId: elena.id,
        },
      ],
    });

    await prisma.notification.createMany({
      data: [
        {
          userId: sarah.id,
          projectId: project1.id,
          taskId: task102.id,
          type: NotificationType.TASK_COMMENTED,
          title: 'New comment on board interaction task',
          message: 'Elena Rostova commented on "Refined drag-and-drop board interactions".',
          read: false,
        },
        {
          userId: alex.id,
          projectId: project1.id,
          taskId: task101.id,
          type: NotificationType.TASK_ASSIGNED,
          title: 'Task assigned to you',
          message: 'Sarah Chen assigned "Authenticated Socket.IO room authorization" to you.',
          read: true,
        },
        {
          userId: elena.id,
          projectId: project1.id,
          taskId: task102.id,
          type: NotificationType.TASK_ASSIGNED,
          title: 'Task assigned to you',
          message: 'Sarah Chen assigned "Refined drag-and-drop board interactions" to you.',
          read: false,
        },
      ],
    });
  }

  console.log('Seed complete.');
  console.log(`Demo accounts: sarah@planify.io, alex@planify.io, elena@planify.io`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
