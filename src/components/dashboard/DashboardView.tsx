import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Activity, Project, User } from '../../types/index.ts';
import { ProjectCard } from './ProjectCard.tsx';
import { api } from '../../services/api.ts';
import { Avatar } from '../common/Avatar.tsx';
import {
  Activity as ActivityIcon,
  CheckCircle2,
  Circle,
  Clock,
  FolderKanban,
  Plus,
  Search,
} from 'lucide-react';

interface DashboardViewProps {
  user: User;
  projects: Project[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenProject: (projectId: string) => void;
  onOpenNewProjectModal: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  projects,
  loading,
  error,
  onRetry,
  onOpenProject,
  onOpenNewProjectModal,
}) => {
  const [search, setSearch] = useState('');
  const [recentActivity, setRecentActivity] = useState<Activity[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(true);

  useEffect(() => {
    setLoadingActivity(true);
    api
      .getRecentActivity(10)
      .then(setRecentActivity)
      .catch(() => setRecentActivity([]))
      .finally(() => setLoadingActivity(false));
  }, [projects.length]);

  const totalTodo = projects.reduce((sum, p) => sum + (p.todoCount ?? 0), 0);
  const totalInProgress = projects.reduce((sum, p) => sum + (p.inProgressCount ?? 0), 0);
  const totalDone = projects.reduce((sum, p) => sum + (p.doneCount ?? 0), 0);
  const totalTasks = totalTodo + totalInProgress + totalDone;
  const completionRate = totalTasks > 0 ? Math.round((totalDone / totalTasks) * 100) : 0;

  const filteredProjects = projects.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.title.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)
    );
  });

  const kpis = [
    {
      label: 'Active Workspaces',
      value: projects.length,
      sub: 'Projects you belong to',
      icon: FolderKanban,
      iconColor: 'text-brand',
    },
    {
      label: 'To Do',
      value: totalTodo,
      sub: 'Queued tasks',
      icon: Circle,
      iconColor: 'text-zinc-500',
    },
    {
      label: 'In Progress',
      value: totalInProgress,
      sub: 'Currently active',
      icon: Clock,
      iconColor: 'text-amber-600',
    },
    {
      label: 'Completed',
      value: totalDone,
      sub: `${completionRate}% overall completion`,
      icon: CheckCircle2,
      iconColor: 'text-emerald-600',
    },
  ];

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  return (
    <div className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div>
          <p className="text-xs font-medium text-brand uppercase tracking-wider mb-1">
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            {greeting}, {user.name.split(' ')[0]}
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Track deliverables, monitor progress, and jump directly into any active board.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewProjectModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-brand hover:bg-brand-hover text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create Workspace</span>
        </button>
      </motion.div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="surface-card p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-ink-secondary">{kpi.label}</span>
                <Icon className={`w-4 h-4 ${kpi.iconColor}`} />
              </div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-ink font-tabular">
                {loading ? '–' : kpi.value}
              </div>
              <div className="text-[11px] text-ink-muted mt-1">{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Main Split Grid: Workspaces + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <section className="xl:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-ink tracking-tight">
              Your Workspaces{' '}
              <span className="text-ink-muted font-mono font-normal text-xs ml-1">
                ({filteredProjects.length})
              </span>
            </h2>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search workspaces..."
                aria-label="Search workspaces"
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-line rounded-lg text-ink placeholder:text-ink-muted focus:border-brand transition-colors"
              />
            </div>
          </div>

          {error ? (
            <div className="surface-card p-8 text-center space-y-3 border-rose-200 bg-rose-50/50">
              <p className="text-sm font-semibold text-rose-800">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="px-4 py-2 rounded-lg bg-white border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-48 surface-card animate-pulse bg-track/70" />
              ))}
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="surface-card p-12 text-center space-y-3">
              <div className="w-11 h-11 rounded-xl bg-brand-soft text-brand flex items-center justify-center mx-auto">
                <FolderKanban className="w-5 h-5" />
              </div>
              <h3 className="font-display text-sm font-bold text-ink">
                {search ? 'No matching workspaces' : 'Create your first workspace'}
              </h3>
              <p className="text-xs text-ink-secondary max-w-xs mx-auto">
                {search
                  ? 'Try adjusting your search keywords or clear the filter.'
                  : 'Spin up a project board to organize tasks, invite teammates, and track velocity.'}
              </p>
              {!search && (
                <button
                  type="button"
                  onClick={onOpenNewProjectModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand hover:bg-brand-hover text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Workspace</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProjects.map((proj) => (
                <ProjectCard key={proj.id} project={proj} onOpen={onOpenProject} />
              ))}

              <button
                type="button"
                onClick={onOpenNewProjectModal}
                className="border border-dashed border-line-strong hover:border-brand hover:bg-brand-soft/40 rounded-[14px] p-6 flex flex-col items-center justify-center text-center min-h-[184px] transition-colors cursor-pointer group"
              >
                <div className="w-10 h-10 rounded-xl bg-track group-hover:bg-brand-soft text-ink-muted group-hover:text-brand flex items-center justify-center transition-colors mb-2.5">
                  <Plus className="w-5 h-5" />
                </div>
                <div className="text-xs font-bold text-ink group-hover:text-brand">
                  New Workspace
                </div>
                <p className="text-[11px] text-ink-muted mt-1 max-w-[190px]">
                  Kanban board, checklists, comments, and analytics.
                </p>
              </button>
            </div>
          )}
        </section>

        {/* Recent Activity Feed */}
        <aside className="surface-card p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <h2 className="font-display text-sm font-bold text-ink flex items-center gap-2">
              <ActivityIcon className="w-4 h-4 text-brand" />
              Recent Activity
            </h2>
            <span className="text-[10px] font-mono uppercase text-ink-muted">All projects</span>
          </div>

          {loadingActivity ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 rounded-lg bg-track animate-pulse" />
              ))}
            </div>
          ) : recentActivity.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">
              No recent activity across your workspaces yet.
            </p>
          ) : (
            <ul className="space-y-3.5 max-h-[440px] overflow-y-auto pr-1">
              {recentActivity.map((act) => (
                <li key={act.id} className="flex items-start gap-2.5 text-xs">
                  <Avatar
                    name={act.user?.name}
                    avatarUrl={act.user?.avatarUrl}
                    size="sm"
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1 leading-snug">
                    <p className="text-ink-secondary">
                      <span className="font-semibold text-ink">
                        {act.user?.name || 'Member'}
                      </span>{' '}
                      {act.details}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-[10px] text-ink-muted">
                      {act.project && (
                        <button
                          type="button"
                          onClick={() => onOpenProject(act.project!.id)}
                          className="font-medium text-brand hover:underline truncate max-w-[140px] cursor-pointer"
                        >
                          {act.project.title}
                        </button>
                      )}
                      <span className="font-mono">
                        {new Date(act.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
};
