import React from 'react';
import { Project, User } from '../../types/index.ts';
import { PlanifyLogo } from '../common/PlanifyLogo.tsx';
import { Avatar } from '../common/Avatar.tsx';
import {
  Bell,
  CheckSquare,
  LayoutDashboard,
  LogOut,
  Plus,
  X,
} from 'lucide-react';

export type NavSection = 'overview' | 'mytasks' | 'notifications' | 'workspace';

interface SidebarProps {
  user: User;
  projects: Project[];
  activeSection: NavSection;
  activeProjectId: string | null;
  unreadNotifications: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSection: (section: 'overview' | 'mytasks' | 'notifications') => void;
  onSelectProject: (projectId: string) => void;
  onOpenNewProject: () => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  projects,
  activeSection,
  activeProjectId,
  unreadNotifications,
  mobileOpen,
  onCloseMobile,
  onSelectSection,
  onSelectProject,
  onOpenNewProject,
  onLogout,
}) => {
  const navItems: Array<{
    id: 'overview' | 'mytasks' | 'notifications';
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'mytasks', label: 'My Tasks', icon: CheckSquare },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
    },
  ];

  const content = (
    <div className="flex flex-col h-full w-64 bg-sidebar border-r border-line select-none">
      {/* Brand header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-line shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectSection('overview');
            onCloseMobile();
          }}
          className="cursor-pointer text-left"
        >
          <PlanifyLogo size="sm" subtitle="Projects" />
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-track cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-brand-soft text-brand border border-brand-border/80'
                    : 'text-ink-secondary hover:text-ink hover:bg-track border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-brand' : 'text-ink-muted'}`} />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-brand text-white text-[10px] font-semibold font-tabular flex items-center justify-center">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Workspaces list */}
        <div>
          <div className="flex items-center justify-between px-3 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Workspaces
            </span>
            <button
              type="button"
              onClick={() => {
                onOpenNewProject();
                onCloseMobile();
              }}
              aria-label="Create new workspace"
              title="Create new workspace"
              className="w-5 h-5 rounded-md flex items-center justify-center text-ink-muted hover:text-brand hover:bg-brand-soft transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-0.5">
            {projects.length === 0 ? (
              <p className="px-3 py-2 text-xs text-ink-muted">No workspaces yet.</p>
            ) : (
              projects.map((proj) => {
                const isActive =
                  activeSection === 'workspace' && activeProjectId === proj.id;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      onSelectProject(proj.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-[13px] transition-colors cursor-pointer text-left ${
                      isActive
                        ? 'bg-track text-ink font-semibold'
                        : 'text-ink-secondary hover:text-ink hover:bg-track/70'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-[4px] shrink-0"
                        style={{ backgroundColor: proj.accentColor || '#0f766e' }}
                      />
                      <span className="truncate">{proj.title}</span>
                    </span>
                    <span className="text-[10px] font-mono text-ink-muted font-tabular shrink-0">
                      {proj.doneCount ?? 0}/{proj.taskCount ?? 0}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </nav>

      {/* Account footer */}
      <div className="p-3 border-t border-line shrink-0">
        <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white border border-line">
          <Avatar name={user.name} avatarUrl={user.avatarUrl} size="md" />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-xs font-semibold text-ink truncate">{user.name}</div>
            <div className="text-[11px] text-ink-muted truncate">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 rounded-lg text-ink-muted hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">{content}</aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full shadow-2xl">{content}</aside>
        </div>
      )}
    </>
  );
};
