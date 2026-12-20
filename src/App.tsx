import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { SocketProvider, useSocket } from './context/SocketContext.tsx';
import { ToastProvider, useToast } from './context/ToastContext.tsx';
import { Sidebar, NavSection } from './components/layout/Sidebar.tsx';
import { TopBar } from './components/layout/TopBar.tsx';
import { DashboardView } from './components/dashboard/DashboardView.tsx';
import { MyTasksView } from './components/dashboard/MyTasksView.tsx';
import { NotificationsView } from './components/notifications/NotificationsView.tsx';
import { WorkspaceView } from './components/workspace/WorkspaceView.tsx';
import { AuthModal } from './components/auth/AuthModal.tsx';
import { NewProjectModal } from './components/dashboard/NewProjectModal.tsx';
import { NotificationItem, Project } from './types/index.ts';
import { api } from './services/api.ts';

function parseLocation(): { section: NavSection; projectId: string | null } {
  const path = window.location.pathname;
  const match = path.match(/^\/projects\/([^/]+)/);
  if (match) return { section: 'workspace', projectId: decodeURIComponent(match[1]) };
  if (path === '/my-tasks') return { section: 'mytasks', projectId: null };
  if (path === '/notifications') return { section: 'notifications', projectId: null };
  return { section: 'overview', projectId: null };
}

function MainApp() {
  const { user, isLoading, logout } = useAuth();
  const { onNotificationCreated } = useSocket();
  const { showToast } = useToast();

  const initialRoute = parseLocation();
  const [section, setSection] = useState<NavSection>(initialRoute.section);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(initialRoute.projectId);

  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [projectsError, setProjectsError] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(false);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);

  const navigate = useCallback((nextSection: NavSection, projectId: string | null = null) => {
    setSection(nextSection);
    setActiveProjectId(projectId);
    const url =
      nextSection === 'workspace' && projectId
        ? `/projects/${encodeURIComponent(projectId)}`
        : nextSection === 'mytasks'
        ? '/my-tasks'
        : nextSection === 'notifications'
        ? '/notifications'
        : '/dashboard';
    if (window.location.pathname !== url) {
      window.history.pushState({ section: nextSection, projectId }, '', url);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const next = parseLocation();
      setSection(next.section);
      setActiveProjectId(next.projectId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const fetchProjects = useCallback(async () => {
    if (!user) return;
    setLoadingProjects(true);
    setProjectsError(null);
    try {
      const data = await api.getProjects();
      setProjects(data);
    } catch (err: unknown) {
      setProjectsError(err instanceof Error ? err.message : 'Unable to load workspaces.');
    } finally {
      setLoadingProjects(false);
    }
  }, [user]);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    setLoadingNotifications(true);
    try {
      const data = await api.getNotifications();
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // ignore transient errors
    } finally {
      setLoadingNotifications(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void fetchProjects();
      void fetchNotifications();
    } else {
      setProjects([]);
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [user, fetchProjects, fetchNotifications]);

  // Real-time user-scoped notification stream
  useEffect(() => {
    const unsub = onNotificationCreated((notif) => {
      setNotifications((prev) =>
        prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev]
      );
      setUnreadCount((c) => c + 1);
      showToast(notif.title, 'info');
    });
    return unsub;
  }, [onNotificationCreated, showToast]);

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      showToast('Failed to update notification', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {
      showToast('Failed to mark notifications read', 'error');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-brand border-t-transparent animate-spin" />
          <span className="text-xs font-medium text-ink-secondary">Loading Planify...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthModal />;
  }

  const activeProject = projects.find((p) => p.id === activeProjectId);

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      <Sidebar
        user={user}
        projects={projects}
        activeSection={section}
        activeProjectId={activeProjectId}
        unreadNotifications={unreadCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectSection={(sec) => navigate(sec, null)}
        onSelectProject={(id) => navigate('workspace', id)}
        onOpenNewProject={() => setIsNewProjectModalOpen(true)}
        onLogout={logout}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <TopBar
          activeSection={section}
          projectTitle={activeProject?.title}
          unreadNotifications={unreadCount}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenNotifications={() => navigate('notifications', null)}
          onOpenNewProject={() => setIsNewProjectModalOpen(true)}
        />

        <main className="flex-1 flex flex-col min-h-0">
          {section === 'workspace' && activeProjectId ? (
            <WorkspaceView
              projectId={activeProjectId}
              onBackToDashboard={() => {
                navigate('overview', null);
                void fetchProjects();
              }}
              onProjectListChanged={() => void fetchProjects()}
            />
          ) : section === 'mytasks' ? (
            <MyTasksView onOpenProject={(id) => navigate('workspace', id)} />
          ) : section === 'notifications' ? (
            <NotificationsView
              notifications={notifications}
              loading={loadingNotifications}
              onMarkRead={(id) => void handleMarkNotificationRead(id)}
              onMarkAllRead={() => void handleMarkAllRead()}
              onOpenProject={(id) => navigate('workspace', id)}
            />
          ) : (
            <DashboardView
              user={user}
              projects={projects}
              loading={loadingProjects}
              error={projectsError}
              onRetry={() => void fetchProjects()}
              onOpenProject={(id) => navigate('workspace', id)}
              onOpenNewProjectModal={() => setIsNewProjectModalOpen(true)}
            />
          )}
        </main>
      </div>

      <NewProjectModal
        isOpen={isNewProjectModalOpen}
        onClose={() => setIsNewProjectModalOpen(false)}
        onProjectCreated={(newProj) => {
          setProjects((prev) =>
            prev.some((p) => p.id === newProj.id) ? prev : [newProj, ...prev]
          );
          navigate('workspace', newProj.id);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <ToastProvider>
          <MainApp />
        </ToastProvider>
      </SocketProvider>
    </AuthProvider>
  );
}
