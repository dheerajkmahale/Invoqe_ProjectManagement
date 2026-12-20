import React, { useState } from 'react';
import { Task, TaskStatus } from '../../types/index.ts';
import { Avatar } from '../common/Avatar.tsx';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Circle,
  GripVertical,
  MessageSquare,
  MoreHorizontal,
} from 'lucide-react';

interface TaskCardProps {
  task: Task;
  onOpen: (task: Task) => void;
  onToggleComplete?: (task: Task) => void;
  onQuickMove?: (taskId: string, targetStatus: TaskStatus) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  onOpen,
  onToggleComplete,
  onQuickMove,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const isDone = task.status === 'DONE';
  const isOverdue = task.dueDate ? new Date(task.dueDate) < new Date() && !isDone : false;

  const formattedDue = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    : null;

  const priorityMeta = {
    HIGH: { dot: 'bg-rose-500', text: 'text-rose-700' },
    MEDIUM: { dot: 'bg-amber-500', text: 'text-amber-700' },
    LOW: { dot: 'bg-zinc-400', text: 'text-ink-muted' },
  }[task.priority];

  const completedChecklist = task.checklist?.filter((i) => i.completed).length ?? 0;
  const totalChecklist = task.checklist?.length ?? 0;

  return (
    <article
      draggable
      onDragStart={(e) => {
        setIsDragging(true);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id);
      }}
      onDragEnd={() => setIsDragging(false)}
      onClick={() => onOpen(task)}
      className={`group relative p-3.5 bg-white border rounded-xl transition-all duration-150 cursor-grab active:cursor-grabbing ${
        isDragging
          ? 'opacity-45 border-dashed border-brand scale-[0.98]'
          : isDone
          ? 'border-line bg-sidebar/90 opacity-85 hover:opacity-100'
          : 'border-line hover:border-line-strong hover:shadow-sm hover:shadow-zinc-900/6'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {onToggleComplete && (
          <button
            type="button"
            aria-label={isDone ? 'Mark task incomplete' : 'Mark task done'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleComplete(task);
            }}
            className="mt-0.5 text-ink-muted/70 hover:text-emerald-600 transition-colors cursor-pointer shrink-0"
          >
            {isDone ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <Circle className="w-4 h-4" />
            )}
          </button>
        )}

        <div className="flex-1 min-w-0">
          <h4
            className={`text-[13px] font-semibold leading-snug line-clamp-2 transition-colors ${
              isDone ? 'line-through text-ink-muted' : 'text-ink group-hover:text-brand'
            }`}
          >
            {task.title}
          </h4>
          {task.description && (
            <p className="mt-1 text-[11px] text-ink-secondary line-clamp-2 leading-relaxed">
              {task.description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
          {onQuickMove && (
            <div className="relative">
              <button
                type="button"
                aria-label="Move task menu"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen((v) => !v);
                }}
                className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-track cursor-pointer"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {menuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  onMouseLeave={() => setMenuOpen(false)}
                  className="absolute right-0 mt-1 w-40 rounded-xl bg-white border border-line shadow-xl py-1.5 z-40 text-xs"
                >
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    Move to
                  </div>
                  {(
                    [
                      ['TODO', 'To Do'],
                      ['IN_PROGRESS', 'In Progress'],
                      ['DONE', 'Done'],
                    ] as Array<[TaskStatus, string]>
                  )
                    .filter(([s]) => s !== task.status)
                    .map(([target, label]) => (
                      <button
                        key={target}
                        type="button"
                        onClick={() => {
                          onQuickMove(task.id, target);
                          setMenuOpen(false);
                        }}
                        className="w-full px-2.5 py-1.5 text-left text-ink-secondary hover:text-ink hover:bg-track flex items-center justify-between cursor-pointer"
                      >
                        <span>{label}</span>
                        <ArrowRight className="w-3 h-3 text-ink-muted" />
                      </button>
                    ))}
                </div>
              )}
            </div>
          )}
          <GripVertical className="w-3.5 h-3.5 text-ink-muted/60 hidden sm:block" />
        </div>
      </div>

      {task.labels && task.labels.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {task.labels.map((label) => (
            <span
              key={label}
              className="px-1.5 py-0.5 rounded bg-track text-[10px] font-medium text-ink-secondary"
            >
              {label}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 pt-2.5 border-t border-line/80 flex items-center justify-between text-[11px] text-ink-muted">
        <div className="flex items-center gap-2.5">
          <span className={`inline-flex items-center gap-1 font-semibold text-[10px] uppercase tracking-wider ${priorityMeta.text}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${priorityMeta.dot}`} />
            {task.priority}
          </span>

          {formattedDue && (
            <span
              className={`inline-flex items-center gap-1 font-mono font-tabular ${
                isOverdue ? 'text-rose-600 font-semibold' : ''
              }`}
              title={isOverdue ? 'Overdue' : `Due ${formattedDue}`}
            >
              {isOverdue && <AlertTriangle className="w-3 h-3" />}
              {formattedDue}
            </span>
          )}

          {totalChecklist > 0 && (
            <span
              className="inline-flex items-center gap-1 font-tabular"
              title={`${completedChecklist}/${totalChecklist} subtasks done`}
            >
              <CheckSquare className="w-3 h-3" />
              {completedChecklist}/{totalChecklist}
            </span>
          )}

          {Boolean(task.commentCount) && (
            <span className="inline-flex items-center gap-1 font-tabular">
              <MessageSquare className="w-3 h-3" />
              {task.commentCount}
            </span>
          )}
        </div>

        {task.assignee && (
          <Avatar
            name={task.assignee.name}
            avatarUrl={task.assignee.avatarUrl}
            size="xs"
            title={`Assigned to ${task.assignee.name}`}
          />
        )}
      </div>
    </article>
  );
};
