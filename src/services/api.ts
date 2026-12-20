import {
  Activity,
  ChecklistItem,
  Comment,
  NotificationItem,
  Priority,
  Project,
  ProjectAnalytics,
  ProjectMember,
  Role,
  Task,
  TaskStatus,
  User,
} from '../types/index.ts';

const API_BASE = '/api';

export class ApiError extends Error {
  status: number;
  details?: Array<{ field: string; message: string }>;

  constructor(status: number, message: string, details?: Array<{ field: string; message: string }>) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('planify_token');
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let errorMessage = `Request failed (${res.status})`;
    let details: Array<{ field: string; message: string }> | undefined;
    try {
      const data = await res.json();
      if (data?.error) errorMessage = data.error;
      if (Array.isArray(data?.details)) details = data.details;
    } catch {
      // ignore non-JSON errors
    }
    throw new ApiError(res.status, errorMessage, details);
  }
  return res.json();
}

export const api = {
  // Auth
  async getAuthConfig() {
    const res = await fetch(`${API_BASE}/auth/config`);
    return handleResponse<{ demoAccountsEnabled: boolean }>(res);
  },

  async signup(data: { name: string; email: string; password: string }) {
    const res = await fetch(`${API_BASE}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<{ user: User; token: string }>(res);
  },

  async login(data: { email: string; password: string }) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<{ user: User; token: string }>(res);
  },

  async getMe() {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeaders(),
    });
    return handleResponse<{ user: User }>(res);
  },

  async searchUsers(query: string) {
    const res = await fetch(`${API_BASE}/users/search?q=${encodeURIComponent(query)}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse<Array<Pick<User, 'id' | 'name' | 'email' | 'avatarUrl'>>>(res);
  },

  // Projects
  async getProjects() {
    const res = await fetch(`${API_BASE}/projects`, { headers: getAuthHeaders() });
    return handleResponse<Project[]>(res);
  },

  async getProject(id: string) {
    const res = await fetch(`${API_BASE}/projects/${id}`, { headers: getAuthHeaders() });
    return handleResponse<Project>(res);
  },

  async createProject(data: { title: string; description: string; accentColor?: string }) {
    const res = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse<Project>(res);
  },

  async updateProject(
    id: string,
    data: { title?: string; description?: string; accentColor?: string; archived?: boolean }
  ) {
    const res = await fetch(`${API_BASE}/projects/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse<Project>(res);
  },

  async deleteProject(id: string) {
    const res = await fetch(`${API_BASE}/projects/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse<{ message: string }>(res);
  },

  async getProjectAnalytics(id: string) {
    const res = await fetch(`${API_BASE}/projects/${id}/analytics`, {
      headers: getAuthHeaders(),
    });
    return handleResponse<ProjectAnalytics>(res);
  },

  // Members
  async addProjectMember(
    projectId: string,
    data: { userId?: string; email?: string; role?: Role }
  ) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/members`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse<ProjectMember>(res);
  },

  async updateProjectMemberRole(projectId: string, userId: string, role: Role) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/members/${userId}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ role }),
    });
    return handleResponse<ProjectMember>(res);
  },

  async removeProjectMember(projectId: string, userId: string) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/members/${userId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse<{ message: string }>(res);
  },

  // Tasks
  async getMyTasks() {
    const res = await fetch(`${API_BASE}/tasks/my`, { headers: getAuthHeaders() });
    return handleResponse<Task[]>(res);
  },

  async getTasks(projectId: string) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/tasks`, {
      headers: getAuthHeaders(),
    });
    return handleResponse<Task[]>(res);
  },

  async createTask(
    projectId: string,
    data: {
      title: string;
      description?: string;
      status?: TaskStatus;
      priority?: Priority;
      dueDate?: string | null;
      assigneeId?: string | null;
      labels?: string[];
      checklist?: Array<{ title: string; completed?: boolean }>;
    }
  ) {
    const res = await fetch(`${API_BASE}/projects/${projectId}/tasks`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse<Task>(res);
  },

  async updateTask(
    id: string,
    updates: {
      title?: string;
      description?: string;
      status?: TaskStatus;
      priority?: Priority;
      dueDate?: string | null;
      order?: number;
      assigneeId?: string | null;
      labels?: string[];
    }
  ) {
    const res = await fetch(`${API_BASE}/tasks/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(updates),
    });
    return handleResponse<Task>(res);
  },

  async deleteTask(id: string) {
    const res = await fetch(`${API_BASE}/tasks/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse<{ message: string }>(res);
  },

  // Checklists
  async addChecklistItem(taskId: string, title: string) {
    const res = await fetch(`${API_BASE}/tasks/${taskId}/checklist`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ title }),
    });
    return handleResponse<ChecklistItem>(res);
  },

  async updateChecklistItem(
    itemId: string,
    updates: { title?: string; completed?: boolean; order?: number }
  ) {
    const res = await fetch(`${API_BASE}/checklist/${itemId}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(updates),
    });
    return handleResponse<ChecklistItem>(res);
  },

  async deleteChecklistItem(itemId: string) {
    const res = await fetch(`${API_BASE}/checklist/${itemId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse<{ message: string }>(res);
  },

  // Comments
  async getComments(taskId: string) {
    const res = await fetch(`${API_BASE}/tasks/${taskId}/comments`, {
      headers: getAuthHeaders(),
    });
    return handleResponse<Comment[]>(res);
  },

  async createComment(taskId: string, content: string) {
    const res = await fetch(`${API_BASE}/tasks/${taskId}/comments`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ content }),
    });
    return handleResponse<Comment>(res);
  },

  async deleteComment(commentId: string) {
    const res = await fetch(`${API_BASE}/comments/${commentId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    return handleResponse<{ message: string }>(res);
  },

  // Activity
  async getActivities(projectId: string, limit = 40, offset = 0) {
    const res = await fetch(
      `${API_BASE}/projects/${projectId}/activity?limit=${limit}&offset=${offset}`,
      { headers: getAuthHeaders() }
    );
    return handleResponse<Activity[]>(res);
  },

  async getRecentActivity(limit = 15) {
    const res = await fetch(`${API_BASE}/activity/recent?limit=${limit}`, {
      headers: getAuthHeaders(),
    });
    return handleResponse<Activity[]>(res);
  },

  // Notifications
  async getNotifications() {
    const res = await fetch(`${API_BASE}/notifications`, {
      headers: getAuthHeaders(),
    });
    return handleResponse<{ notifications: NotificationItem[]; unreadCount: number }>(res);
  },

  async markNotificationRead(id: string) {
    const res = await fetch(`${API_BASE}/notifications/${id}/read`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
    });
    return handleResponse<NotificationItem>(res);
  },

  async markAllNotificationsRead() {
    const res = await fetch(`${API_BASE}/notifications/read-all`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    return handleResponse<{ message: string }>(res);
  },
};
