import React, { useState } from 'react';
import { Task, TaskStatus } from '../../types/index.ts';
import { TaskCard } from './TaskCard.tsx';
import { Plus } from 'lucide-react';

interface KanbanColumnProps {
  status: TaskStatus;
  title: string;
  tasks: Task[];
  onOpenTask: (task: Task) => void;
  onAddTaskToColumn: (status: TaskStatus) => void;
  onMoveTask: (taskId: string, targetStatus: TaskStatus) => void;
  onToggleComplete?: (task: Task) => void;
  onQuickMove?: (taskId: string, targetStatus: TaskStatus) => void;
}

export const KanbanColumn: React.FC<KanbanColumnProps> = ({
  status,
  title,
  tasks,
  onOpenTask,
  onAddTaskToColumn,
  onMoveTask,
  onToggleComplete,
  onQuickMove,
}) => {
  const [isOver, setIsOver] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!isOver) setIsOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsOver(false);
    const taskId = e.dataTransfer.getData('text/plain');
    if (taskId) {
      onMoveTask(taskId, status);
    }
  };

  const dotColor = {
    TODO: 'bg-zinc-400',
    IN_PROGRESS: 'bg-amber-500',
    DONE: 'bg-emerald-500',
  }[status];

  return (
    <section
      aria-label={`${title} column`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col min-w-[290px] rounded-2xl border transition-all duration-150 overflow-hidden ${
        isOver
          ? 'bg-brand-soft/60 border-brand ring-2 ring-brand/20'
          : 'bg-track/85 border-line'
      }`}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-sidebar/90">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${dotColor}`} />
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-ink">
            {title}
          </h3>
          <span className="px-1.5 py-0.5 rounded-md bg-track text-[10px] font-mono font-semibold text-ink-secondary font-tabular">
            {tasks.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onAddTaskToColumn(status)}
          aria-label={`Add task to ${title}`}
          title={`Add task to ${title}`}
          className="w-6 h-6 rounded-md text-ink-muted hover:text-brand hover:bg-brand-soft flex items-center justify-center transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 p-3 space-y-2.5 overflow-y-auto max-h-[calc(100vh-280px)] min-h-[260px]">
        {tasks.length === 0 ? (
          <button
            type="button"
            onClick={() => onAddTaskToColumn(status)}
            className="w-full h-28 border border-dashed border-line-strong hover:border-brand hover:bg-white/70 rounded-xl flex flex-col items-center justify-center text-center p-3 text-ink-muted hover:text-brand transition-colors cursor-pointer"
          >
            <p className="text-xs font-semibold">No tasks in {title.toLowerCase()}</p>
            <p className="text-[11px] mt-0.5 opacity-80">Click to add or drop a card here</p>
          </button>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onOpen={onOpenTask}
              onToggleComplete={onToggleComplete}
              onQuickMove={onQuickMove}
            />
          ))
        )}
      </div>
    </section>
  );
};
