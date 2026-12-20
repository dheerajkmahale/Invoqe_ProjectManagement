import React, { useEffect, useState } from 'react';
import { Priority, ProjectMember, Task, TaskStatus } from '../../types/index.ts';
import { api } from '../../services/api.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { Modal } from '../common/Modal.tsx';
import { PlusCircle, Tag, X } from 'lucide-react';

interface NewTaskModalProps {
  projectId: string;
  initialStatus?: TaskStatus;
  members: ProjectMember[];
  isOpen: boolean;
  onClose: () => void;
  onTaskCreated: (task: Task) => void;
}

const AVAILABLE_LABELS = [
  'Frontend',
  'Backend',
  'API',
  'Security',
  'Database',
  'Bug',
  'Feature',
  'Design',
];

export const NewTaskModal: React.FC<NewTaskModalProps> = ({
  projectId,
  initialStatus = 'TODO',
  members,
  isOpen,
  onClose,
  onTaskCreated,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>(initialStatus);
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  // Sync status whenever modal opens for a specific column
  useEffect(() => {
    if (isOpen) {
      setStatus(initialStatus);
      setError(null);
    }
  }, [isOpen, initialStatus]);

  const toggleLabel = (label: string) => {
    setSelectedLabels((prev) =>
      prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    );
  };

  const setQuickDate = (daysFromNow: number) => {
    const target = new Date();
    target.setDate(target.getDate() + daysFromNow);
    setDueDate(target.toISOString().split('T')[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      setError('Task title must be at least 2 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await api.createTask(projectId, {
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        assigneeId: assigneeId || null,
        dueDate: dueDate || null,
        labels: selectedLabels,
      });

      onTaskCreated(created);
      showToast(`Task added to ${status.replace('_', ' ')}`, 'success');
      setTitle('');
      setDescription('');
      setAssigneeId('');
      setDueDate('');
      setSelectedLabels([]);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create new task" maxWidth="max-w-lg">
      <div className="flex items-center justify-between px-5 py-4 border-b border-line bg-sidebar">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center border border-brand-border/70">
            <PlusCircle className="w-4 h-4" />
          </div>
          <h2 className="font-display text-sm font-bold text-ink">Create New Task</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="p-1.5 text-ink-muted hover:text-ink hover:bg-track rounded-lg transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="new-task-title" className="block text-xs font-medium text-ink mb-1.5">
            Title <span className="text-rose-500">*</span>
          </label>
          <input
            id="new-task-title"
            type="text"
            required
            minLength={2}
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Harden Socket.IO room authorization"
            className="w-full px-3 py-2 text-sm bg-white border border-line-strong rounded-lg text-ink placeholder:text-ink-muted/70 focus:border-brand"
            autoFocus
          />
        </div>

        <div>
          <label htmlFor="new-task-desc" className="block text-xs font-medium text-ink mb-1.5">
            Description
          </label>
          <textarea
            id="new-task-desc"
            rows={3}
            maxLength={4000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Acceptance criteria, technical notes, or links..."
            className="w-full px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink placeholder:text-ink-muted/70 focus:border-brand resize-none leading-relaxed"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-ink mb-1.5 inline-flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-ink-muted" />
            Labels
          </span>
          <div className="flex flex-wrap gap-1.5">
            {AVAILABLE_LABELS.map((lbl) => {
              const selected = selectedLabels.includes(lbl);
              return (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => toggleLabel(lbl)}
                  aria-pressed={selected}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-brand-soft text-brand border-brand-border font-semibold'
                      : 'bg-canvas text-ink-secondary border-line hover:bg-track'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="new-task-status" className="block text-xs font-medium text-ink mb-1.5">
              Column
            </label>
            <select
              id="new-task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink cursor-pointer"
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="DONE">Done</option>
            </select>
          </div>

          <div>
            <label htmlFor="new-task-priority" className="block text-xs font-medium text-ink mb-1.5">
              Priority
            </label>
            <select
              id="new-task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="w-full px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink cursor-pointer"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </select>
          </div>

          <div>
            <label htmlFor="new-task-assignee" className="block text-xs font-medium text-ink mb-1.5">
              Assignee
            </label>
            <select
              id="new-task-assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink cursor-pointer"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.user?.name || m.userId} ({m.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="new-task-due"
              className="block text-xs font-medium text-ink mb-1.5 flex items-center justify-between"
            >
              <span>Due date</span>
              <span className="flex items-center gap-1.5 text-[10px] text-ink-muted">
                <button
                  type="button"
                  onClick={() => setQuickDate(0)}
                  className="hover:text-brand cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setQuickDate(1)}
                  className="hover:text-brand cursor-pointer"
                >
                  Tmr
                </button>
                <button
                  type="button"
                  onClick={() => setQuickDate(7)}
                  className="hover:text-brand cursor-pointer"
                >
                  +1w
                </button>
              </span>
            </label>
            <input
              id="new-task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-white border border-line-strong rounded-lg text-ink cursor-pointer"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-track rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || title.trim().length < 2}
            className="px-4 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover disabled:opacity-50 rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            {submitting ? 'Creating...' : 'Create Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
