import React, { useEffect, useState } from 'react';
import { Task } from '../../types/index.ts';
import { api } from '../../services/api.ts';
import { useToast } from '../../context/ToastContext.tsx';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Circle,
} from 'lucide-react';

interface MyTasksViewProps {
  onOpenProject: (projectId: string) => void;
}

export const MyTasksView: React.FC<MyTasksViewProps> = ({ onOpenProject }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'OPEN' | 'DONE'>('OPEN');
  const { showToast } = useToast();

  const loadTasks = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getMyTasks();
      setTasks(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load assigned tasks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTasks();
  }, []);

  const handleToggleDone = async (task: Task) => {
    const nextStatus = task.status === 'DONE' ? 'TODO' : 'DONE';
    const prev = tasks;
    setTasks((list) => list.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    try {
      await api.updateTask(task.id, { status: nextStatus });
      showToast(nextStatus === 'DONE' ? 'Task completed' : 'Task reopened', 'success');
    } catch {
      setTasks(prev);
      showToast('Unable to update task status', 'error');
    }
  };

  const visible = tasks.filter((t) => {
    if (filterStatus === 'OPEN') return t.status !== 'DONE';
    if (filterStatus === 'DONE') return t.status === 'DONE';
    return true;
  });

  return (
    <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            My Assigned Tasks
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Everything currently assigned to you across every workspace.
          </p>
        </div>

        <div className="inline-flex p-1 bg-track border border-line rounded-xl self-start">
          {(['OPEN', 'DONE', 'ALL'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterStatus(tab)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                filterStatus === tab
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {tab === 'OPEN' ? 'Open' : tab === 'DONE' ? 'Completed' : 'All'}
            </button>
          ))}
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-track animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-rose-700">{error}</p>
            <button
              type="button"
              onClick={() => void loadTasks()}
              className="px-3.5 py-1.5 text-xs font-semibold bg-white border border-line rounded-lg hover:bg-track cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <CheckSquare className="w-8 h-8 text-ink-muted/60 mx-auto" />
            <h2 className="text-sm font-semibold text-ink">No tasks in this view</h2>
            <p className="text-xs text-ink-secondary">
              {filterStatus === 'OPEN'
                ? 'You have completed all of your assigned work.'
                : 'No tasks match this filter right now.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-sidebar text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="py-3 pl-4 pr-2 w-10"></th>
                  <th className="py-3 px-3">Task</th>
                  <th className="py-3 px-3 w-44">Workspace</th>
                  <th className="py-3 px-3 w-28">Status</th>
                  <th className="py-3 px-3 w-24">Priority</th>
                  <th className="py-3 px-3 w-32">Due</th>
                  <th className="py-3 pr-4 pl-2 w-20 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-xs">
                {visible.map((task) => {
                  const isDone = task.status === 'DONE';
                  const isOverdue = task.dueDate
                    ? new Date(task.dueDate) < new Date() && !isDone
                    : false;

                  return (
                    <tr
                      key={task.id}
                      onClick={() => onOpenProject(task.projectId)}
                      className="hover:bg-canvas/70 transition-colors cursor-pointer group"
                    >
                      <td className="py-3 pl-4 pr-2">
                        <button
                          type="button"
                          aria-label={isDone ? 'Mark task incomplete' : 'Mark task complete'}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleToggleDone(task);
                          }}
                          className="text-ink-muted hover:text-emerald-600 cursor-pointer"
                        >
                          {isDone ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-3">
                        <div
                          className={`font-semibold ${
                            isDone
                              ? 'line-through text-ink-muted'
                              : 'text-ink group-hover:text-brand'
                          }`}
                        >
                          {task.title}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        {task.project && (
                          <span className="inline-flex items-center gap-1.5 text-ink-secondary truncate max-w-[160px]">
                            <span
                              className="w-2 h-2 rounded-[3px] shrink-0"
                              style={{ backgroundColor: task.project.accentColor }}
                            />
                            <span className="truncate">{task.project.title}</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-track text-ink-secondary">
                          {task.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[10px] uppercase tracking-wider">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              task.priority === 'HIGH'
                                ? 'bg-rose-500'
                                : task.priority === 'MEDIUM'
                                ? 'bg-amber-500'
                                : 'bg-zinc-400'
                            }`}
                          />
                          {task.priority}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono font-tabular text-[11px]">
                        {task.dueDate ? (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isOverdue ? 'text-rose-600 font-semibold' : 'text-ink-muted'
                            }`}
                          >
                            {isOverdue && <AlertTriangle className="w-3 h-3" />}
                            {new Date(task.dueDate).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        ) : (
                          <span className="text-ink-muted/60">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 pl-2 text-right">
                        <ArrowRight className="w-3.5 h-3.5 text-ink-muted group-hover:text-brand inline" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
