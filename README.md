# Planify — Collaborative Project Management Platform

**Planify** is a full-stack, real-time collaborative project management platform built for the **Invoqe Full-Stack Development Internship** (November 2026 Batch). It provides multi-workspace Kanban boards, task lists, persistent checklists, comment threads, live notifications, activity audit logs, project analytics, and strict project-level role-based access control (RBAC) backed by **PostgreSQL** and **Prisma ORM**.

---

## Screenshots

All screenshots were captured directly from the running Planify application backed by PostgreSQL 16 (`1440×900` viewport, seeded demo account `sarah@planify.io`).

| Authentication | Overview Dashboard |
| :---: | :---: |
| ![Planify Login](./screenshots/01-login.png) | ![Planify Dashboard](./screenshots/02-dashboard.png) |

| Workspace Kanban Board | Task Details Modal |
| :---: | :---: |
| ![Planify Kanban Board](./screenshots/03-kanban-board.png) | ![Planify Task Details](./screenshots/04-task-details.png) |

| Persistent Subtasks Checklist | Project Analytics (Recharts) |
| :---: | :---: |
| ![Planify Task Subtasks](./screenshots/05-task-subtasks.png) | ![Planify Analytics](./screenshots/06-analytics.png) |

| Notifications Center |
| :---: |
| ![Planify Notifications](./screenshots/07-notifications.png) |

---

## Key Features

- **Secure Authentication & Session Management** — Email/password registration and login with `bcryptjs` password hashing, strong password policies, HS256 JWT tokens, and startup-validated secrets. Public signups always receive the lowest-privilege `MEMBER` role.
- **Multi-Workspace Management** — Create, edit, customize accent colors, and delete project workspaces. The creator becomes the workspace `ADMIN`.
- **Project-Level RBAC** — Every project, task, checklist, comment, activity, and analytics endpoint verifies `ProjectMember` membership on the server (no client-side-only guards and no silent global role bypass). Prevents removing or demoting the last project `ADMIN`.
- **Kanban Board & Table View** — Three columns (`To Do`, `In Progress`, `Done`) with drag-and-drop status updates, optimistic UI rollback on error, keyboard-accessible quick-move menus, priority/assignee/keyword filtering, and formula-safe CSV export.
- **Persistent Task Details, Checklists & Comments** — Full task drawer/modal with labels, due dates, assignee selection (validated to project members), relational `ChecklistItem` subtasks, and live comment threads with author/admin delete permissions.
- **Authenticated Real-Time Synchronization** — Socket.IO requires a valid JWT on handshake and verifies project room membership before allowing subscriptions. Zero global cross-tenant broadcasts. Live user presence tracks active sockets per project.
- **Notifications & Activity Feed** — Real-time, user-scoped notifications (`TASK_ASSIGNED`, `TASK_COMMENTED`, `MEMBER_ADDED`) and per-workspace / cross-workspace activity audit logs.
- **Project Analytics** — Interactive Recharts dashboards displaying status distribution, priority breakdown, overdue counts, completion rate, and stacked team workload.
- **Responsive SaaS UI** — Warm neutral palette (`#F6F5F1` canvas, `#0F766E` pine teal accent), persistent desktop sidebar / mobile drawer, subtle Motion transitions, skeleton loaders, empty/error states, `Escape`-dismissible accessible modals, and in-app confirmation flows.

---

## Technology Stack

### Frontend
- **React 19** + **TypeScript 5.9** (`strict: true`)
- **Vite 7** (code-split production bundles)
- **Tailwind CSS 4** (`@tailwindcss/vite`)
- **Recharts 3** (project analytics charts)
- **Motion 12** (subtle transitions and modal animations)
- **Lucide React** (icons)
- **Socket.IO Client 4** (authenticated real-time updates)

### Backend
- **Node.js** + **Express 4** + **TypeScript 5.9** (`strict: true`)
- **Socket.IO 4** (JWT-authenticated WebSocket rooms + presence)
- **Zod** (strict request & environment validation, mass-assignment prevention)
- **Helmet** (security headers & production CSP)
- **express-rate-limit** (API & auth route rate limiting)
- **bcryptjs** + **jsonwebtoken** (password hashing & HS256 JWTs)
- **CORS** (strict origin allowlist)

### Database & ORM
- **PostgreSQL 16** (local dev via `docker-compose.yml`)
- **Prisma ORM 6** (relational schema, SQL migrations, idempotent seed script)

### Testing
- **Vitest 3** (security unit tests & integration test runner)
- **Supertest 7** (HTTP API & RBAC integration testing)

---

## Architecture Overview

```text
planify/
├── prisma/
│   ├── schema.prisma                     # PostgreSQL relational schema (8 models)
│   ├── migrations/
│   │   ├── migration_lock.toml
│   │   └── 20261220000000_init/
│   │       └── migration.sql             # Initial PostgreSQL DDL migration
│   └── seed.ts                           # Idempotent development seed script
├── server/
│   ├── env.ts                            # Zod startup environment validation
│   ├── prisma.ts                         # Singleton PrismaClient + shutdown helper
│   ├── errors.ts                         # AppError + centralized error middleware
│   ├── schemas.ts                        # Strict Zod DTO schemas
│   ├── serializers.ts                    # Safe Prisma projections (no passwordHash)
│   ├── auth.ts                           # JWT sign/verify + RBAC middleware
│   ├── socket.ts                         # Authenticated Socket.IO rooms & presence
│   ├── routes.ts                         # REST API routes (/api/*)
│   └── app.ts                            # Express app factory (Helmet, CORS, rate limits)
├── server.ts                             # HTTP server + Vite dev middleware / static dist
├── src/
│   ├── components/
│   │   ├── activity/ActivityFeed.tsx
│   │   ├── analytics/ProjectAnalyticsView.tsx
│   │   ├── auth/AuthModal.tsx
│   │   ├── common/{Avatar,Modal,PlanifyLogo}.tsx
│   │   ├── dashboard/{DashboardView,MyTasksView,NewProjectModal,ProjectCard}.tsx
│   │   ├── kanban/{KanbanBoard,KanbanColumn,TaskCard}.tsx
│   │   ├── layout/{Sidebar,TopBar}.tsx
│   │   ├── modals/{NewTaskModal,ProjectMembersModal,TaskModal}.tsx
│   │   ├── notifications/NotificationsView.tsx
│   │   └── workspace/WorkspaceView.tsx
│   ├── context/{AuthContext,SocketContext,ToastContext}.tsx
│   ├── services/api.ts
│   ├── types/index.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── tests/
│   ├── unit.security.test.ts             # Env, JWT, Zod & error-handler tests
│   └── api.integration.test.ts           # REST API, RBAC, DB & Socket.IO tests
├── docker-compose.yml                    # Local PostgreSQL 16 service
├── tsconfig.json                         # Frontend strict TypeScript config
├── tsconfig.server.json                  # Backend strict TypeScript build config
├── vite.config.ts
└── vitest.config.ts
```

---

## Database Schema (Prisma + PostgreSQL)

8 relational models with foreign-key cascades and targeted indexes:

1. **`User`** — `id`, `email` (unique), `passwordHash`, `name`, `role` (`MEMBER` | `ADMIN`), `avatarUrl`, timestamps.
2. **`Project`** — `id`, `title`, `description`, `accentColor`, `archived`, timestamps.
3. **`ProjectMember`** — Junction table (`@@unique([userId, projectId])`) enforcing per-project `ADMIN` / `MEMBER` roles.
4. **`Task`** — `title`, `description`, `status` (`TODO` | `IN_PROGRESS` | `DONE`), `priority` (`LOW` | `MEDIUM` | `HIGH`), `dueDate`, `order`, `labels` (`String[]`), `projectId`, `assigneeId`, `creatorId`.
5. **`ChecklistItem`** — Relational subtasks (`title`, `completed`, `order`, `taskId`) cascading on task deletion.
6. **`Comment`** — Task discussion comments (`content`, `taskId`, `authorId`).
7. **`Activity`** — Immutable workspace audit log (`action`, `details`, `projectId`, `userId`, `taskId`).
8. **`Notification`** — User-scoped notifications (`type`, `title`, `message`, `read`, `userId`, `projectId`, `taskId`).

---

## Security Controls

| Control | Implementation |
| --- | --- |
| No self-assigned admin | `signupSchema` is `.strict()` (rejects `role` field); server forces `role: 'MEMBER'`. |
| No hardcoded JWT secrets | `server/env.ts` fails startup if `JWT_SECRET` is missing or `< 32` chars. |
| Server-side RBAC | `requireProjectRole()` checks `ProjectMember` row on every project/task/comment/activity/analytics route. |
| Mass-assignment defense | All update endpoints use Zod `.strict()` schemas and explicit field allowlists. |
| Authenticated Socket.IO | Mandatory JWT handshake middleware; `join_project` checks DB membership; zero global broadcasts. |
| Safe user projections | Prisma `select` projections omit `passwordHash` everywhere; `/api/users/search` requires query length ≥ 2. |
| CORS, Headers, Limits | Origin allowlist from `CORS_ORIGINS`, `helmet()`, `express.json({ limit: '1mb' })`, rate limits on `/api` & auth routes. |
| CSV formula escaping | Export prefixes cells starting with `= + - @` before quoting and revokes object URLs. |

---

## Local Setup & Installation

### Prerequisites
- Node.js **20+** (tested on v24)
- Docker Desktop (recommended for PostgreSQL 16) **or** a local PostgreSQL 15+ instance

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and set a real `JWT_SECRET` (at least 32 characters):

```bash
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | No | `development` \| `production` \| `test` (default: `development`) |
| `PORT` | No | HTTP server port (default: `3000`) |
| `DATABASE_URL` | **Yes** | PostgreSQL connection URL |
| `JWT_SECRET` | **Yes** | Secret key for HS256 JWTs (**min 32 chars**) |
| `JWT_EXPIRES_IN` | No | Token lifetime (default: `7d`) |
| `CORS_ORIGINS` | No | Comma-separated origin allowlist (no `*` in production) |
| `RATE_LIMIT_WINDOW_MS` | No | Rate-limit window in ms (default: `900000`) |
| `RATE_LIMIT_MAX` | No | Max API requests per window (default: `300`) |
| `AUTH_RATE_LIMIT_MAX` | No | Max login/signup requests per window (default: `20`) |
| `ENABLE_DEMO_ACCOUNTS` | No | Shows seeded account email chips on login screen when `true` (keep `false` in production) |
| `SEED_DEMO_PASSWORD` | Seed only | Password applied to seeded dev accounts when running `npm run db:seed` |

### 3. Start PostgreSQL & Run Migrations
```bash
docker compose up -d
npx prisma generate
npm run db:migrate
npm run db:seed
```

### 4. Run the Application
```bash
npm run dev
```
Open `http://localhost:3000`. The Express server serves both `/api`, Socket.IO, and the Vite React SPA middleware in development.

### 5. Production Build & Start
```bash
npm run build
NODE_ENV=production npm start
```

---

## REST API Reference

All endpoints are prefixed with `/api`. Protected routes require `Authorization: Bearer <token>`.

### Health & Auth
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Server & database connectivity check |
| `GET` | `/auth/config` | Public | Returns `{ demoAccountsEnabled }` |
| `POST` | `/auth/signup` | Public | Register a new `MEMBER` account |
| `POST` | `/auth/login` | Public | Authenticate and receive JWT |
| `GET` | `/auth/me` | Required | Fetch current authenticated user |
| `GET` | `/users/search?q=` | Required | Search users by name/email (min 2 chars, max 10) |

### Projects & Members
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/projects` | Auth | List projects the user belongs to |
| `POST` | `/projects` | Auth | Create workspace (creator becomes `ADMIN`) |
| `GET` | `/projects/:id` | Member | Get workspace details, members, tasks, recent activity |
| `PATCH` | `/projects/:id` | Admin | Update title, description, accent color, archive flag |
| `DELETE` | `/projects/:id` | Admin | Delete workspace and cascade all related records |
| `GET` | `/projects/:id/analytics` | Member | Status, priority, overdue & workload breakdown |
| `POST` | `/projects/:id/members` | Admin | Add member by email or userId |
| `PATCH` | `/projects/:id/members/:userId` | Admin | Change member role (`ADMIN` \| `MEMBER`) |
| `DELETE` | `/projects/:id/members/:userId` | Admin | Remove member (cannot remove last admin) |

### Tasks, Checklists & Comments
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/tasks/my` | Auth | List tasks assigned to current user |
| `GET` | `/projects/:id/tasks` | Member | List tasks in a workspace |
| `POST` | `/projects/:id/tasks` | Member | Create task (validates assignee membership) |
| `PATCH` | `/tasks/:id` | Member | Update whitelisted task fields |
| `DELETE` | `/tasks/:id` | Member | Delete task |
| `POST` | `/tasks/:id/checklist` | Member | Add subtask checklist item |
| `PATCH` | `/checklist/:itemId` | Member | Toggle/update subtask item |
| `DELETE` | `/checklist/:itemId` | Member | Delete subtask item |
| `GET` | `/tasks/:id/comments` | Member | List task comments |
| `POST` | `/tasks/:id/comments` | Member | Post comment & notify assignee |
| `DELETE` | `/comments/:id` | Author / Admin | Delete comment |

### Activity & Notifications
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/activity/recent` | Auth | Recent activity across user's workspaces |
| `GET` | `/projects/:id/activity` | Member | Paginated workspace activity log |
| `GET` | `/notifications` | Auth | Current user's notifications & unread count |
| `PATCH` | `/notifications/:id/read` | Owner | Mark notification read |
| `POST` | `/notifications/read-all` | Owner | Mark all notifications read |

---

## Testing & Verification

```bash
npm run typecheck   # Strict TypeScript checks (frontend + backend)
npm test            # Vitest suite (unit security tests + Postgres integration tests)
npm run build       # Production Vite client build + tsc server build
```

- `tests/unit.security.test.ts` runs completely offline and verifies environment validation, JWT signing/tampering/expiration, Zod strict schemas, mass-assignment prevention, and centralized error handling.
- `tests/api.integration.test.ts` runs against the PostgreSQL database configured in `DATABASE_URL` (start with `docker compose up -d && npm run db:migrate`). It tests signup/login, role escalation blocking, project-level RBAC, task assignment validation, checklists, comments, notifications, and live Socket.IO room authorization and broadcasts.

**Verified Test Run (PostgreSQL 16 via Docker):**
- `tests/unit.security.test.ts`: **19 passed**
- `tests/api.integration.test.ts`: **11 passed**
- **Total:** **30 / 30 passed** (`0` failed, `0` skipped)
- `npm run typecheck`: **Passed** (strict TypeScript, frontend + backend)
- `NODE_ENV=production npm run build`: **Passed** (`dist/` + `dist-server/`)

---

## Deployment Checklist

1. Provision a managed PostgreSQL 15+ database (e.g. Neon, Supabase, Render PostgreSQL, Railway).
2. Set environment variables: `NODE_ENV=production`, `DATABASE_URL`, strong 48-byte `JWT_SECRET`, exact `CORS_ORIGINS`, and `ENABLE_DEMO_ACCOUNTS=false`.
3. Run `npx prisma generate && npm run db:migrate`.
4. Build with `npm run build` and start with `npm start`.
5. Confirm `GET /api/health` returns `{ "status": "ok", "database": "connected" }`.

---

## Author, Contributions & Attribution

### Internship Submission Author
- **K Dheerajkumar Tulasidas Mahale**
- GitHub: [https://github.com/dheerajkmahale](https://github.com/dheerajkmahale)
- Repository: `Invoqe_ProjectManagement`
- Program: Invoqe Full-Stack Development Internship — November 2026 Batch

### Key Development Contributions
- **Database & Backend Architecture:** Replaced JSON file storage (`data/db.json`) with a real **PostgreSQL 16 + Prisma ORM 6** relational layer (8 models, foreign-key cascades, composite indexes, initial SQL migration, idempotent seed script, and `docker-compose.yml`).
- **Security Hardening:** Eliminated hardcoded JWT secrets, blocked `ADMIN` self-registration, enforced strict server-side `ProjectMember` RBAC on every route (no global role bypass), eliminated mass assignment via `.strict()` Zod schemas, secured Socket.IO with mandatory JWT handshakes and room authorization (removing all global broadcasts), added Helmet, strict CORS allowlisting, rate limiting, and safe user projections omitting `passwordHash`.
- **UI/UX Redesign & Features:** Designed and built the warm-neutral + pine-teal SaaS interface with a persistent sidebar/topbar shell, split-panel auth screen, workspace editing and color customization, member role management with last-admin protection, persistent checklists, comment deletion, live notifications center, Recharts analytics view, CSV formula-injection escaping, accessible `Escape`-dismissible modals, and custom in-app confirmation dialogs.
- **Automated Testing & Verification:** Built a 30-test **Vitest + Supertest + Socket.IO** suite (19 security unit tests + 11 live PostgreSQL integration tests), fixed `dotenv/config` initialization ordering, resolved Vite/PostCSS parent-directory config leakage, and verified all 30/30 tests, strict TypeScript checks, production builds, and `1440×900` live screenshots with zero console or HTTP errors.

### Third-Party & Starter Code Attribution
- This repository builds upon and substantially refactors an existing starter archive (`Invoqe_ProjectManagement-main`), originally attributed in its README to **Naman Kalpesh Yawalkar** (`https://github.com/namanyawalkar2006/Invoqe_ProjectManagement`).
- The original archive displayed an MIT License badge without including a `LICENSE` file. Permission and licensing details should be preserved as appropriate.
