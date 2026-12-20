import 'dotenv/config';
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { io as ioClient, Socket } from 'socket.io-client';
import { prisma } from '../server/prisma.ts';
import { createApp } from '../server/app.ts';
import { initSocketIO, resetSocketState } from '../server/socket.ts';
import { resetEnvCache } from '../server/env.ts';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET =
  process.env.JWT_SECRET || 'integration-test-secret-key-minimum-32-chars-ok';
process.env.BCRYPT_ROUNDS = '4';
process.env.CORS_ORIGINS = 'http://localhost:3000,http://localhost:5173';
resetEnvCache();

async function isDatabaseAvailable(): Promise<boolean> {
  if (!process.env.DATABASE_URL) return false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

const dbAvailable = await isDatabaseAvailable();

describe.skipIf(!dbAvailable)('Planify API, RBAC, Persistence & Socket.IO Integration', () => {
  let server: http.Server;
  let baseUrl: string;
  const suffix = Date.now().toString(36);

  const ownerEmail = `owner-${suffix}@planify-test.local`;
  const memberEmail = `member-${suffix}@planify-test.local`;
  const outsiderEmail = `outsider-${suffix}@planify-test.local`;
  const password = 'TestPassword123';

  let ownerToken = '';
  let memberToken = '';
  let outsiderToken = '';
  let ownerId = '';
  let memberId = '';
  let projectId = '';
  let taskId = '';
  let checklistItemId = '';
  let commentId = '';

  const sockets: Socket[] = [];

  beforeAll(async () => {
    const app = createApp();
    server = http.createServer(app);
    initSocketIO(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    if (typeof addr === 'object' && addr) {
      baseUrl = `http://127.0.0.1:${addr.port}`;
    }
  });

  afterAll(async () => {
    for (const s of sockets) s.disconnect();
    if (projectId) {
      await prisma.project.deleteMany({ where: { id: projectId } });
    }
    await prisma.user.deleteMany({
      where: { email: { in: [ownerEmail, memberEmail, outsiderEmail] } },
    });
    await new Promise<void>((resolve) => server.close(() => resolve()));
    resetSocketState();
    await prisma.$disconnect();
  });

  it('returns healthy status and DB connectivity from GET /api/health without leaking secrets', async () => {
    const res = await request(baseUrl).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(typeof res.body.timestamp).toBe('string');
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toMatch(/postgresql:\/\/|password|secret/i);
  });

  it('rejects self-registration with ADMIN role', async () => {
    const res = await request(baseUrl).post('/api/auth/signup').send({
      name: 'Attacker',
      email: `bad-${suffix}@planify-test.local`,
      password,
      role: 'ADMIN',
    });
    expect(res.status).toBe(400);
  });

  it('registers users as MEMBER and never exposes passwordHash', async () => {
    const [r1, r2, r3] = await Promise.all([
      request(baseUrl).post('/api/auth/signup').send({ name: 'Owner User', email: ownerEmail, password }),
      request(baseUrl).post('/api/auth/signup').send({ name: 'Member User', email: memberEmail, password }),
      request(baseUrl).post('/api/auth/signup').send({ name: 'Outsider User', email: outsiderEmail, password }),
    ]);

    expect(r1.status).toBe(201);
    expect(r1.body.user.role).toBe('MEMBER');
    expect(r1.body.user.passwordHash).toBeUndefined();
    expect(r1.body.user.password).toBeUndefined();

    ownerToken = r1.body.token;
    ownerId = r1.body.user.id;
    memberToken = r2.body.token;
    memberId = r2.body.user.id;
    outsiderToken = r3.body.token;
  });

  it('rejects duplicate email signup and invalid login', async () => {
    const dup = await request(baseUrl)
      .post('/api/auth/signup')
      .send({ name: 'Dup', email: ownerEmail, password });
    expect(dup.status).toBe(409);

    const bad = await request(baseUrl)
      .post('/api/auth/login')
      .send({ email: ownerEmail, password: 'WrongPassword1' });
    expect(bad.status).toBe(401);
  });

  it('blocks unauthenticated access to protected endpoints', async () => {
    const res = await request(baseUrl).get('/api/projects');
    expect(res.status).toBe(401);
  });

  it('creates a project with creator as project ADMIN', async () => {
    const res = await request(baseUrl)
      .post('/api/projects')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Integration Workspace', description: 'Testing Postgres + Prisma', accentColor: '#0f766e' });

    expect(res.status).toBe(201);
    expect(res.body.myRole).toBe('ADMIN');
    projectId = res.body.id;
  });

  it('enforces project membership on read, tasks, activity, analytics, update & delete', async () => {
    const checks = [
      request(baseUrl).get(`/api/projects/${projectId}`),
      request(baseUrl).get(`/api/projects/${projectId}/tasks`),
      request(baseUrl).get(`/api/projects/${projectId}/activity`),
      request(baseUrl).get(`/api/projects/${projectId}/analytics`),
      request(baseUrl).patch(`/api/projects/${projectId}`).send({ title: 'Hacked' }),
      request(baseUrl).delete(`/api/projects/${projectId}`),
    ];

    for (const reqPromise of checks) {
      const res = await reqPromise.set('Authorization', `Bearer ${outsiderToken}`);
      expect(res.status).toBe(403);
    }
  });

  it('allows project ADMIN to invite member and prevents MEMBER from managing roles', async () => {
    const add = await request(baseUrl)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: memberEmail, role: 'MEMBER' });
    expect(add.status).toBe(201);

    const forbidden = await request(baseUrl)
      .post(`/api/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ email: outsiderEmail, role: 'MEMBER' });
    expect(forbidden.status).toBe(403);

    const lastAdmin = await request(baseUrl)
      .delete(`/api/projects/${projectId}/members/${ownerId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(lastAdmin.status).toBe(400);
  });

  it('blocks assigning a task to a non-member and blocks mass assignment', async () => {
    const badAssign = await request(baseUrl)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Invalid assignee task', assigneeId: 'non-member-id' });
    expect(badAssign.status).toBe(400);

    const create = await request(baseUrl)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Realtime Task',
        description: 'Verify DB + Socket.IO sync',
        status: 'TODO',
        priority: 'HIGH',
        assigneeId: memberId,
        labels: ['Backend'],
      });
    expect(create.status).toBe(201);
    taskId = create.body.id;

    const hijack = await request(baseUrl)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ projectId: 'other-project' });
    expect(hijack.status).toBe(400);
  });

  it('persists checklist items and comments with authorization', async () => {
    const chk = await request(baseUrl)
      .post(`/api/tasks/${taskId}/checklist`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ title: 'Write integration test' });
    expect(chk.status).toBe(201);
    checklistItemId = chk.body.id;

    const toggle = await request(baseUrl)
      .patch(`/api/checklist/${checklistItemId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ completed: true });
    expect(toggle.status).toBe(200);
    expect(toggle.body.completed).toBe(true);

    const outsiderComment = await request(baseUrl)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ content: 'Intruder comment' });
    expect(outsiderComment.status).toBe(403);

    const comment = await request(baseUrl)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ content: 'Ready for review!' });
    expect(comment.status).toBe(201);
    commentId = comment.body.id;

    const fetchedComments = await request(baseUrl)
      .get(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(fetchedComments.status).toBe(403);
  });

  it('secures Socket.IO connections, blocks unauthorized rooms, and syncs live events', async () => {
    // 1. Reject unauthenticated connection
    const unauthSocket = ioClient(baseUrl, { transports: ['websocket'], reconnection: false });
    sockets.push(unauthSocket);
    const unauthErr = await new Promise<Error>((resolve) => {
      unauthSocket.on('connect_error', resolve);
    });
    expect(unauthErr.message).toMatch(/Authentication/i);

    // 2. Connect member and outsider sockets
    const memberSocket = ioClient(baseUrl, {
      transports: ['websocket'],
      auth: { token: memberToken },
      reconnection: false,
    });
    const outsiderSocket = ioClient(baseUrl, {
      transports: ['websocket'],
      auth: { token: outsiderToken },
      reconnection: false,
    });
    sockets.push(memberSocket, outsiderSocket);

    await Promise.all([
      new Promise<void>((res) => memberSocket.on('connect', res)),
      new Promise<void>((res) => outsiderSocket.on('connect', res)),
    ]);

    // 3. Outsider denied room join
    const outsiderAck = await new Promise<{ ok: boolean }>((res) => {
      outsiderSocket.emit('join_project', { projectId }, res);
    });
    expect(outsiderAck.ok).toBe(false);

    // 4. Member joins room and receives live comment event; outsider does NOT
    const memberAck = await new Promise<{ ok: boolean }>((res) => {
      memberSocket.emit('join_project', { projectId }, res);
    });
    expect(memberAck.ok).toBe(true);

    let outsiderLeaked = false;
    outsiderSocket.on('comment:created', () => {
      outsiderLeaked = true;
    });

    const received = new Promise<{ content: string }>((resolve) => {
      memberSocket.on('comment:created', resolve);
    });

    await request(baseUrl)
      .post(`/api/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ content: 'Live broadcast check' });

    const evt = await received;
    expect(evt.content).toBe('Live broadcast check');
    expect(outsiderLeaked).toBe(false);
  });

  it('delivers user-scoped notifications', async () => {
    const res = await request(baseUrl)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(res.status).toBe(200);
    expect(res.body.notifications.length).toBeGreaterThanOrEqual(1);
    expect(res.body.unreadCount).toBeGreaterThanOrEqual(1);

    const markAll = await request(baseUrl)
      .post('/api/notifications/read-all')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(markAll.status).toBe(200);

    const after = await request(baseUrl)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(after.body.unreadCount).toBe(0);

    // Clean up comment deletion test
    const delComment = await request(baseUrl)
      .delete(`/api/comments/${commentId}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(delComment.status).toBe(200);
  });
});
