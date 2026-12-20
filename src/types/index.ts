export type Role = 'ADMIN' | 'MEMBER';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';
export type NotificationType =
  | 'TASK_ASSIGNED'
  | 'TASK_UPDATED'
  | 'TASK_COMMENTED'
  | 'MEMBER_ADDED'
  | 'MEMBER_REMOVED'
  | 'PROJECT_UPDATED';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  avatarUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProjectMember {
  id: string;
  userId: string;
  projectId: string;
  role: Role;
  createdAt: string;
  user?: User;
}

export interface ChecklistItem {
  id: string;
  title: string;
  completed: boolean;
  order: number;
  taskId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  dueDate?: string | null;
  order: number;
  labels: string[];
  projectId: string;
  assigneeId?: string | null;
  creatorId?: string | null;
  createdAt: string;
  updatedAt: string;
  assignee?: User | null;
  checklist?: ChecklistItem[];
  commentCount?: number;
  project?: {
    id: string;
    title: string;
    accentColor: string;
  };
}

export interface Comment {
  id: string;
  content: string;
  taskId: string;
  authorId: string;
  createdAt: string;
  updatedAt?: string;
  author?: User;
}

export interface Activity {
  id: string;
  action: string;
  details: string;
  projectId: string;
  userId: string;
  taskId?: string | null;
  createdAt: string;
  user?: User;
  task?: { id: string; title: string } | null;
  project?: { id: string; title: string; accentColor: string };
}

export interface NotificationItem {
  id: string;
  userId: string;
  projectId?: string | null;
  taskId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  project?: { id: string; title: string } | null;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  accentColor: string;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
  memberCount?: number;
  members?: ProjectMember[];
  myRole?: Role;
  taskCount?: number;
  todoCount?: number;
  inProgressCount?: number;
  doneCount?: number;
  tasks?: Task[];
  activities?: Activity[];
}

export interface ProjectAnalytics {
  totalTasks: number;
  completionRate: number;
  overdueCount: number;
  memberCount: number;
  byStatus: {
    TODO: number;
    IN_PROGRESS: number;
    DONE: number;
  };
  byPriority: {
    HIGH: number;
    MEDIUM: number;
    LOW: number;
  };
  workload: Array<{
    userId: string;
    name: string;
    todo: number;
    inProgress: number;
    done: number;
    total: number;
  }>;
}
