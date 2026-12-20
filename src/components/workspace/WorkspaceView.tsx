import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Project, Role, Task, TaskStatus } from '../../types/index.ts';
import { api } from '../../services/api.ts';
import { useSocket } from '../../context/SocketContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { KanbanBoard } from '../kanban/KanbanBoard.tsx';
import { ActivityFeed } from '../activity/ActivityFeed.tsx';
import { ProjectAnalyticsView } from '../analytics/ProjectAnalyticsView.tsx';
import { TaskModal } from '../modals/TaskModal.tsx';
import { NewTaskModal } from '../modals/NewTaskModal.tsx';
import { ProjectMembersModal } from '../modals/ProjectMembersModal.tsx';
import { Avatar } from '../common/Avatar.tsx';
import {
  Activity as ActivityIcon,
  ArrowLeft,
  BarChart3,
  Kanban,
  Shield,
  Users,
} from 'lucide-react';

interface WorkspaceViewProps {
  projectId: string;
  onBackToDashboard: () => void;
  onProjectListChanged: () => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  projectId,
  onBackToDashboard,
  onProjectListChanged,
}) => {
  const {
    joinProject,
    leaveProject,
    onTaskCreated,
    onTaskUpdated,
    onTaskMoved,
    onTaskDeleted,
    onMembersUpdated,
    onProjectUpdated,
    onProjectDeleted,
    activeUserIds,
  } = useSocket();
  const { showToast } = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'board' | 'analytics' | 'activity'>('board');
  const [analyticsRefreshKey, setAnalyticsRefreshKey] = useState(0);

  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const selectedTaskIdRef = useRef<string | null>(null);
  selectedTaskIdRef.current = selectedTask?.id ?? null;

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState(false);
  const [newTaskInitialStatus, setNewTaskInitialStatus] = useState<TaskStatus>('TODO');
  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false);

  const loadProject = useCallback(async () => {
    try {
      const data = await api.getProject(projectId);
      setProject(data);
      setTasks(data.tasks || []);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    setLoading(true);
    setActiveTab('board');
    void loadProject();
    joinProject(projectId);
    return () => {
      leaveProject(projectId);
    };
  }, [projectId, loadProject, joinProject, leaveProject]);

  // Real-time listeners (use ref to avoid re-subscribing when modal state changes)
  useEffect(() => {
    const unsubCreated = onTaskCreated((newTask) => {
      if (newTask.projectId !== projectId) return;
      setTasks((prev) => (prev.some((t) => t.id === newTask.id) ? prev : [...prev, newTask]));
      setAnalyticsRefreshKey((k) => k + 1);
    });

    const unsubUpdated = onTaskUpdated((updatedTask) => {
      if (updatedTask.projectId !== projectId) return;
      setTasks((prev) =>
        prev.map((t) => (t.id === updatedTask.id ? { ...t, ...updatedTask } : t))
      );
      if (selectedTaskIdRef.current === updatedTask.id) {
        setSelectedTask((curr) => (curr ? { ...curr, ...updatedTask } : curr));
      }
      setAnalyticsRefreshKey((k) => k + 1);
    });

    const unsubMoved = onTaskMoved(({ taskId, status, task }) => {
      if (task.projectId !== projectId) return;
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, ...task, status: status as TaskStatus } : t))
      );
      if (selectedTaskIdRef.current === taskId) {
        setSelectedTask((curr) => (curr ? { ...curr, ...task, status: status as TaskStatus } : curr));
      }
      setAnalyticsRefreshKey((k) => k + 1);
    });

    const unsubDeleted = onTaskDeleted(({ taskId, projectId: deletedProjectId }) => {
      if (deletedProjectId !== projectId) return;
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      if (selectedTaskIdRef.current === taskId) {
        setIsTaskModalOpen(false);
        setSelectedTask(null);
      }
      setAnalyticsRefreshKey((k) => k + 1);
    });

    const unsubMembers = onMembersUpdated(({ projectId: updatedProjId }) => {
      if (updatedProjId === projectId) {
        void loadProject();
        onProjectListChanged();
      }
    });

    const unsubProjectUpdated = onProjectUpdated((updatedProj) => {
      if (updatedProj.id === projectId) {
        setProject((prev) => (prev ? { ...prev, ...updatedProj } : prev));
        onProjectListChanged();
      }
    });

    const unsubProjectDeleted = onProjectDeleted(({ projectId: deletedId }) => {
      if (deletedId === projectId) {
        showToast('This workspace was deleted.', 'info');
        onProjectListChanged();
        onBackToDashboard();
      }
    });

    return () => {
      unsubCreated();
      unsubUpdated();
      unsubMoved();
      unsubDeleted();
      unsubMembers();
      unsubProjectUpdated();
      unsubProjectDeleted();
    };
  }, [
    projectId,
    onTaskCreated,
    onTaskUpdated,
    onTaskMoved,
    onTaskDeleted,
    onMembersUpdated,
    onProjectUpdated,
    onProjectDeleted,
    loadProject,
    onProjectListChanged,
    onBackToDashboard,
    showToast,
  ]);

  const handleMoveTask = async (taskId: string, targetStatus: TaskStatus) => {
    const current = tasks.find((t) => t.id === taskId);
    if (!current || current.status === targetStatus) return;

    const prev = tasks;
    setTasks((list) =>
      list.map((t) => (t.id === taskId ? { ...t, status: targetStatus } : t))
    );
    try {
      await api.updateTask(taskId, { status: targetStatus });
      setAnalyticsRefreshKey((k) => k + 1);
    } catch {
      setTasks(prev);
      showToast('Failed to move task. Reverted change.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-7 h-7 rounded-full border-2 border-brand border-t-transparent animate-spin" />
          <p className="text-xs text-ink-muted font-medium">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="flex-1 max-w-lg mx-auto p-8 text-center space-y-4">
        <div className="surface-card p-6 border-rose-200 bg-rose-50/60 text-rose-800 text-sm font-medium">
          {error || 'Workspace not found.'}
        </div>
        <button
          type="button"
          onClick={onBackToDashboard}
          className="inline-flex items-center gap-2 px-4 py-2 bg-brand hover:bg-brand-hover text-white text-xs font-semibold rounded-lg cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Overview
        </button>
      </div>
    );
  }

  const myRole: Role = project.myRole || 'MEMBER';
  const members = project.members || [];

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Workspace Header */}
      <div className="px-4 sm:px-6 lg:px-8 py-4 bg-white border-b border-line">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] text-ink-muted mb-1">
              <button
                type="button"
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Overview
              </button>
              <span className="text-line-strong">/</span>
              <span className="inline-flex items-center gap-1 font-semibold text-brand">
                <Shield className="w-3 h-3" />
                {myRole}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <span
                className="w-3 h-3 rounded-[4px] shrink-0"
                style={{ backgroundColor: project.accentColor || '#0f766e' }}
              />
              <h1 className="font-display text-lg sm:text-xl font-bold text-ink tracking-tight truncate">
                {project.title}
              </h1>
            </div>
            {project.description && (
              <p className="text-xs text-ink-secondary mt-1 line-clamp-1 max-w-2xl">
                {project.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Presence + Team Modal button */}
            <button
              type="button"
              onClick={() => setIsMembersModalOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-canvas hover:bg-track border border-line transition-colors cursor-pointer"
              title="Manage team members and workspace settings"
            >
              <div className="flex items-center -space-x-1.5">
                {members.slice(0, 4).map((m) => (
                  <Avatar
                    key={m.id}
                    name={m.user?.name}
                    avatarUrl={m.user?.avatarUrl}
                    size="sm"
                    online={activeUserIds.includes(m.userId)}
                    className="ring-2 ring-white"
                  />
                ))}
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink font-tabular">
                <Users className="w-3.5 h-3.5 text-ink-muted" />
                {members.length}
              </span>
            </button>

            {/* View Tabs */}
            <div className="flex p-0.5 bg-track border border-line rounded-lg" role="tablist">
              {(
                [
                  { id: 'board', label: 'Board', icon: Kanban },
                  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
                  { id: 'activity', label: 'Activity', icon: ActivityIcon },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      active ? 'bg-white text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 p-4 sm:p-6 lg:px-8 min-h-0 overflow-hidden flex flex-col">
        {activeTab === 'board' ? (
          <KanbanBoard
            tasks={tasks}
            members={members}
            onOpenTask={(task) => {
              setSelectedTask(task);
              setIsTaskModalOpen(true);
            }}
            onAddTask={(initial = 'TODO') => {
              setNewTaskInitialStatus(initial);
              setIsNewTaskModalOpen(true);
            }}
            onMoveTask={(taskId, target) => void handleMoveTask(taskId, target)}
          />
        ) : activeTab === 'analytics' ? (
          <ProjectAnalyticsView projectId={projectId} refreshKey={analyticsRefreshKey} />
        ) : (
          <div className="flex-1 max-w-4xl mx-auto w-full min-h-0">
            <ActivityFeed projectId={projectId} />
          </div>
        )}
      </div>

      {/* Modals */}
      <TaskModal
        task={selectedTask}
        members={members}
        myRole={myRole}
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setSelectedTask(null);
        }}
        onTaskUpdated={(updated) => {
          setTasks((prev) =>
            prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t))
          );
          setSelectedTask(updated);
          setAnalyticsRefreshKey((k) => k + 1);
          onProjectListChanged();
        }}
        onTaskDeleted={(deletedId) => {
          setTasks((prev) => prev.filter((t) => t.id !== deletedId));
          setIsTaskModalOpen(false);
          setSelectedTask(null);
          setAnalyticsRefreshKey((k) => k + 1);
          onProjectListChanged();
        }}
      />

      <NewTaskModal
        projectId={projectId}
        initialStatus={newTaskInitialStatus}
        members={members}
        isOpen={isNewTaskModalOpen}
        onClose={() => setIsNewTaskModalOpen(false)}
        onTaskCreated={(newTask) => {
          setTasks((prev) =>
            prev.some((t) => t.id === newTask.id) ? prev : [...prev, newTask]
          );
          setAnalyticsRefreshKey((k) => k + 1);
          onProjectListChanged();
        }}
      />

      <ProjectMembersModal
        project={project}
        members={members}
        myRole={myRole}
        isOpen={isMembersModalOpen}
        onClose={() => setIsMembersModalOpen(false)}
        onProjectUpdated={() => {
          void loadProject();
          onProjectListChanged();
        }}
        onProjectDeleted={() => {
          onProjectListChanged();
          onBackToDashboard();
        }}
      />
    </div>
  );
};
