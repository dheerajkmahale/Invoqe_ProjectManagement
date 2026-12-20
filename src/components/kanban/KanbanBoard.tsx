import React, { useMemo, useState } from 'react';
import { ProjectMember, Task, TaskStatus } from '../../types/index.ts';
import { KanbanColumn } from './KanbanColumn.tsx';
import { Avatar } from '../common/Avatar.tsx';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Download,
  Filter,
  LayoutGrid,
  List,
  MessageSquare,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext.tsx';

function escapeCsvCell(value: string): string {
  // Mitigate CSV formula injection in spreadsheet tools
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

interface KanbanBoardProps {
  tasks: Task[];
  members: ProjectMember[];
  onOpenTask: (task: Task) => void;
  onAddTask: (initialStatus?: TaskStatus) => void;
  onMoveTask: (taskId: string, targetStatus: TaskStatus) => void;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  tasks,
  members,
  onOpenTask,
  onAddTask,
  onMoveTask,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPriority, setSelectedPriority] = useState<string>('ALL');
  const [selectedAssignee, setSelectedAssignee] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const { showToast } = useToast();

  const handleToggleComplete = (task: Task) => {
    const nextStatus: TaskStatus = task.status === 'DONE' ? 'TODO' : 'DONE';
    onMoveTask(task.id, nextStatus);
  };

  const filteredTasks = useMemo(() => {
    const seen = new Set<string>();
    return tasks.filter((task) => {
      if (!task?.id || seen.has(task.id)) return false;
      seen.add(task.id);

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesTitle = task.title.toLowerCase().includes(q);
        const matchesDesc = task.description?.toLowerCase().includes(q);
        const matchesLabel = task.labels?.some((l) => l.toLowerCase().includes(q));
        if (!matchesTitle && !matchesDesc && !matchesLabel) return false;
      }

      if (selectedPriority !== 'ALL' && task.priority !== selectedPriority) return false;

      if (selectedAssignee !== 'ALL') {
        if (selectedAssignee === 'UNASSIGNED') {
          if (task.assigneeId) return false;
        } else if (task.assigneeId !== selectedAssignee) {
          return false;
        }
      }

      return true;
    });
  }, [tasks, searchTerm, selectedPriority, selectedAssignee]);

  const todoTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === 'TODO'),
    [filteredTasks]
  );
  const inProgressTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === 'IN_PROGRESS'),
    [filteredTasks]
  );
  const doneTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === 'DONE'),
    [filteredTasks]
  );

  const hasFilters =
    searchTerm.trim() !== '' || selectedPriority !== 'ALL' || selectedAssignee !== 'ALL';

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedPriority('ALL');
    setSelectedAssignee('ALL');
  };

  const handleExportCSV = () => {
    if (tasks.length === 0) {
      showToast('No tasks to export.', 'info');
      return;
    }
    const headers = ['ID', 'Title', 'Status', 'Priority', 'Assignee', 'Due Date', 'Labels'];
    const rows = tasks.map((t) => [
      escapeCsvCell(t.id),
      escapeCsvCell(t.title),
      escapeCsvCell(t.status),
      escapeCsvCell(t.priority),
      escapeCsvCell(t.assignee?.name || 'Unassigned'),
      escapeCsvCell(t.dueDate ? t.dueDate.split('T')[0] : ''),
      escapeCsvCell((t.labels || []).join('; ')),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `planify-tasks-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Exported tasks to CSV', 'success');
  };

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Control Bar */}
      <div className="surface-card p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter tasks or labels..."
              aria-label="Filter tasks"
              className="w-full pl-9 pr-8 py-1.5 text-xs bg-canvas border border-line rounded-lg text-ink placeholder:text-ink-muted focus:bg-white focus:border-brand transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by priority"
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-canvas border border-line rounded-lg text-ink-secondary focus:border-brand cursor-pointer"
          >
            <option value="ALL">All priorities</option>
            <option value="HIGH">High priority</option>
            <option value="MEDIUM">Medium priority</option>
            <option value="LOW">Low priority</option>
          </select>

          <select
            aria-label="Filter by assignee"
            value={selectedAssignee}
            onChange={(e) => setSelectedAssignee(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-canvas border border-line rounded-lg text-ink-secondary focus:border-brand cursor-pointer max-w-[160px]"
          >
            <option value="ALL">All assignees</option>
            <option value="UNASSIGNED">Unassigned</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.user?.name || m.userId}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand hover:underline cursor-pointer"
            >
              <Filter className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex p-0.5 bg-track border border-line rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              aria-label="Board view"
              title="Board view"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Table view"
              title="Table view"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            title="Export tasks as CSV"
            aria-label="Export tasks as CSV"
            className="p-2 bg-canvas hover:bg-track border border-line text-ink-secondary hover:text-ink rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onAddTask('TODO')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand hover:bg-brand-hover text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {/* Board or Table */}
      {viewMode === 'board' ? (
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 overflow-x-auto pb-4 min-h-0">
          <KanbanColumn
            status="TODO"
            title="To Do"
            tasks={todoTasks}
            onOpenTask={onOpenTask}
            onAddTaskToColumn={onAddTask}
            onMoveTask={onMoveTask}
            onToggleComplete={handleToggleComplete}
            onQuickMove={onMoveTask}
          />
          <KanbanColumn
            status="IN_PROGRESS"
            title="In Progress"
            tasks={inProgressTasks}
            onOpenTask={onOpenTask}
            onAddTaskToColumn={onAddTask}
            onMoveTask={onMoveTask}
            onToggleComplete={handleToggleComplete}
            onQuickMove={onMoveTask}
          />
          <KanbanColumn
            status="DONE"
            title="Done"
            tasks={doneTasks}
            onOpenTask={onOpenTask}
            onAddTaskToColumn={onAddTask}
            onMoveTask={onMoveTask}
            onToggleComplete={handleToggleComplete}
            onQuickMove={onMoveTask}
          />
        </div>
      ) : (
        <div className="flex-1 surface-card overflow-hidden flex flex-col">
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-sidebar text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="py-3 pl-4 pr-2 w-10"></th>
                  <th className="py-3 px-3">Task</th>
                  <th className="py-3 px-3 w-36">Status</th>
                  <th className="py-3 px-3 w-24">Priority</th>
                  <th className="py-3 px-3 w-44">Assignee</th>
                  <th className="py-3 px-3 w-28">Due</th>
                  <th className="py-3 pr-4 pl-2 w-16 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-xs">
                {filteredTasks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-14 text-ink-muted">
                      No tasks match your current filters.
                    </td>
                  </tr>
                ) : (
                  filteredTasks.map((t) => {
                    const isDone = t.status === 'DONE';
                    const isOverdue = t.dueDate
                      ? new Date(t.dueDate) < new Date() && !isDone
                      : false;
                    return (
                      <tr
                        key={t.id}
                        onClick={() => onOpenTask(t)}
                        className="hover:bg-canvas/70 transition-colors cursor-pointer group"
                      >
                        <td className="py-3 pl-4 pr-2">
                          <button
                            type="button"
                            aria-label={isDone ? 'Reopen task' : 'Complete task'}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleComplete(t);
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
                        <td className="py-3 px-3 font-medium">
                          <div className="flex items-center gap-2">
                            <span
                              className={
                                isDone
                                  ? 'line-through text-ink-muted'
                                  : 'text-ink font-semibold group-hover:text-brand'
                              }
                            >
                              {t.title}
                            </span>
                            {t.labels?.slice(0, 2).map((lbl) => (
                              <span
                                key={lbl}
                                className="hidden sm:inline text-[10px] font-mono text-ink-muted"
                              >
                                #{lbl.toLowerCase()}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            aria-label={`Status for ${t.title}`}
                            value={t.status}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              e.stopPropagation();
                              onMoveTask(t.id, e.target.value as TaskStatus);
                            }}
                            className="text-[11px] py-1 px-2 bg-canvas border border-line rounded-md font-medium text-ink-secondary cursor-pointer"
                          >
                            <option value="TODO">To Do</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="DONE">Done</option>
                          </select>
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                t.priority === 'HIGH'
                                  ? 'bg-rose-500'
                                  : t.priority === 'MEDIUM'
                                  ? 'bg-amber-500'
                                  : 'bg-zinc-400'
                              }`}
                            />
                            {t.priority}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          {t.assignee ? (
                            <span className="inline-flex items-center gap-2">
                              <Avatar
                                name={t.assignee.name}
                                avatarUrl={t.assignee.avatarUrl}
                                size="xs"
                              />
                              <span className="text-ink-secondary truncate max-w-[110px]">
                                {t.assignee.name}
                              </span>
                            </span>
                          ) : (
                            <span className="text-ink-muted">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] font-tabular">
                          {t.dueDate ? (
                            <span
                              className={`inline-flex items-center gap-1 ${
                                isOverdue ? 'text-rose-600 font-semibold' : 'text-ink-muted'
                              }`}
                            >
                              {isOverdue && <AlertTriangle className="w-3 h-3" />}
                              {new Date(t.dueDate).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          ) : (
                            <span className="text-ink-muted/60">—</span>
                          )}
                        </td>
                        <td className="py-3 pr-4 pl-2 text-right">
                          <div className="inline-flex items-center gap-2 text-ink-muted">
                            {Boolean(t.commentCount) && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-tabular">
                                <MessageSquare className="w-3 h-3" />
                                {t.commentCount}
                              </span>
                            )}
                            <ArrowRight className="w-3.5 h-3.5 group-hover:text-brand" />
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
