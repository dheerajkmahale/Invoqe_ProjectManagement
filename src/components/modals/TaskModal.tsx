import React, { useEffect, useState } from 'react';
import {
  ChecklistItem,
  Comment,
  Priority,
  ProjectMember,
  Role,
  Task,
  TaskStatus,
} from '../../types/index.ts';
import { api } from '../../services/api.ts';
import { useSocket } from '../../context/SocketContext.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { Modal } from '../common/Modal.tsx';
import { Avatar } from '../common/Avatar.tsx';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  MessageSquare,
  Plus,
  Send,
  Tag,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';

interface TaskModalProps {
  task: Task | null;
  members: ProjectMember[];
  myRole: Role;
  isOpen: boolean;
  onClose: () => void;
  onTaskUpdated: (task: Task) => void;
  onTaskDeleted: (taskId: string) => void;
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

export const TaskModal: React.FC<TaskModalProps> = ({
  task,
  members,
  myRole,
  isOpen,
  onClose,
  onTaskUpdated,
  onTaskDeleted,
}) => {
  const { user } = useAuth();
  const { onCommentCreated, onCommentDeleted } = useSocket();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [labels, setLabels] = useState<string[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newChecklistText, setNewChecklistText] = useState('');

  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);

  const [activeTab, setActiveTab] = useState<'details' | 'checklist' | 'comments'>('details');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description || '');
    setStatus(task.status);
    setPriority(task.priority);
    setAssigneeId(task.assigneeId || '');
    setDueDate(task.dueDate ? task.dueDate.split('T')[0] : '');
    setLabels(task.labels || []);
    setChecklist(task.checklist || []);
    setConfirmDelete(false);
    setError(null);
  }, [task?.id, task?.updatedAt, task?.checklist]);

  useEffect(() => {
    if (!isOpen || !task?.id) return;
    setLoadingComments(true);
    api
      .getComments(task.id)
      .then(setComments)
      .catch(() => setComments([]))
      .finally(() => setLoadingComments(false));
  }, [isOpen, task?.id]);

  useEffect(() => {
    if (!task?.id) return;
    const unsubCreated = onCommentCreated((comment) => {
      if (comment.taskId === task.id) {
        setComments((prev) =>
          prev.some((c) => c.id === comment.id) ? prev : [...prev, comment]
        );
      }
    });
    const unsubDeleted = onCommentDeleted(({ taskId, commentId }) => {
      if (taskId === task.id) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
      }
    });
    return () => {
      unsubCreated();
      unsubDeleted();
    };
  }, [task?.id, onCommentCreated, onCommentDeleted]);

  if (!task) return null;

  const isDirty =
    title.trim() !== task.title ||
    description.trim() !== (task.description || '') ||
    status !== task.status ||
    priority !== task.priority ||
    assigneeId !== (task.assigneeId || '') ||
    dueDate !== (task.dueDate ? task.dueDate.split('T')[0] : '') ||
    JSON.stringify(labels) !== JSON.stringify(task.labels || []);

  const handleSave = async (overrides?: Parameters<typeof api.updateTask>[1]) => {
    if (!title.trim()) {
      setError('Title cannot be empty.');
      return;
    }
    if (!overrides && !isDirty) return;

    setSaving(true);
    setError(null);
    try {
      const updated = await api.updateTask(task.id, {
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        assigneeId: assigneeId || null,
        dueDate: dueDate || null,
        labels,
        ...overrides,
      });
      onTaskUpdated(updated);
      if (!overrides) showToast('Task updated', 'success');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save task changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleLabel = (lbl: string) => {
    const next = labels.includes(lbl) ? labels.filter((l) => l !== lbl) : [...labels, lbl];
    setLabels(next);
    void handleSave({ labels: next });
  };

  const handleAddChecklist = async () => {
    const text = newChecklistText.trim();
    if (!text) return;
    setError(null);
    try {
      const item = await api.addChecklistItem(task.id, text);
      const next = [...checklist, item];
      setChecklist(next);
      setNewChecklistText('');
      onTaskUpdated({ ...task, checklist: next });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add subtask.');
    }
  };

  const handleToggleChecklist = async (item: ChecklistItem) => {
    const nextCompleted = !item.completed;
    const prev = checklist;
    const optimistic = checklist.map((i) =>
      i.id === item.id ? { ...i, completed: nextCompleted } : i
    );
    setChecklist(optimistic);
    try {
      await api.updateChecklistItem(item.id, { completed: nextCompleted });
      onTaskUpdated({ ...task, checklist: optimistic });
    } catch {
      setChecklist(prev);
      setError('Failed to update subtask.');
    }
  };

  const handleDeleteChecklist = async (itemId: string) => {
    const prev = checklist;
    const optimistic = checklist.filter((i) => i.id !== itemId);
    setChecklist(optimistic);
    try {
      await api.deleteChecklistItem(itemId);
      onTaskUpdated({ ...task, checklist: optimistic });
    } catch {
      setChecklist(prev);
      setError('Failed to remove subtask.');
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = newComment.trim();
    if (!content || submittingComment) return;
    setSubmittingComment(true);
    setError(null);
    try {
      const created = await api.createComment(task.id, content);
      setComments((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
      setNewComment('');
      onTaskUpdated({ ...task, commentCount: (task.commentCount || 0) + 1 });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to post comment.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await api.deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      onTaskUpdated({ ...task, commentCount: Math.max(0, (task.commentCount || 1) - 1) });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete comment.');
    }
  };

  const handleDeleteTask = async () => {
    try {
      await api.deleteTask(task.id);
      onTaskDeleted(task.id);
      showToast('Task deleted', 'info');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete task.');
    }
  };

  const completedCount = checklist.filter((i) => i.completed).length;
  const checklistPct =
    checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={task.title} maxWidth="max-w-2xl">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-line bg-sidebar">
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`w-2 h-2 rounded-full ${
              priority === 'HIGH'
                ? 'bg-rose-500'
                : priority === 'MEDIUM'
                ? 'bg-amber-500'
                : 'bg-zinc-400'
            }`}
          />
          <span className="font-semibold uppercase tracking-wider text-[11px] text-ink">
            {priority} Priority
          </span>
          <span className="text-line-strong">·</span>
          <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            {status.replace('_', ' ')}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {confirmDelete ? (
            <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
              <span className="text-[11px] text-rose-700 font-semibold">Delete?</span>
              <button
                type="button"
                onClick={() => void handleDeleteTask()}
                className="px-2 py-0.5 text-[11px] font-semibold bg-rose-600 text-white rounded hover:bg-rose-700 cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-1.5 py-0.5 text-[11px] text-ink-secondary hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete task"
              title="Delete task"
              className="p-1.5 text-ink-muted hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-ink-muted hover:text-ink hover:bg-track rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mx-5 mt-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-line px-5 pt-2 bg-white" role="tablist">
        {(
          [
            { id: 'details', label: 'Details', icon: null, count: null },
            {
              id: 'checklist',
              label: 'Subtasks',
              icon: CheckSquare,
              count: checklist.length > 0 ? `${completedCount}/${checklist.length}` : null,
            },
            {
              id: 'comments',
              label: 'Comments',
              icon: MessageSquare,
              count: String(comments.length),
            },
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
              className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-brand text-brand'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {Icon && <Icon className="w-3.5 h-3.5" />}
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-track text-ink-secondary font-tabular">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5">
        {activeTab === 'details' && (
          <div className="space-y-4">
            <div>
              <label htmlFor="edit-task-title" className="block text-xs font-medium text-ink mb-1.5">
                Title
              </label>
              <input
                id="edit-task-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => {
                  if (isDirty) void handleSave();
                }}
                className="w-full px-3 py-2 text-sm font-semibold bg-canvas border border-line rounded-lg text-ink focus:bg-white focus:border-brand transition-colors"
              />
            </div>

            <div>
              <label htmlFor="edit-task-desc" className="block text-xs font-medium text-ink mb-1.5">
                Description
              </label>
              <textarea
                id="edit-task-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={() => {
                  if (isDirty) void handleSave();
                }}
                placeholder="Add implementation details or acceptance criteria..."
                className="w-full px-3 py-2 text-xs bg-canvas border border-line rounded-lg text-ink placeholder:text-ink-muted focus:bg-white focus:border-brand resize-none leading-relaxed transition-colors"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-ink mb-1.5 inline-flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-ink-muted" />
                Labels
              </span>
              <div className="flex flex-wrap gap-1.5">
                {AVAILABLE_LABELS.map((lbl) => {
                  const selected = labels.includes(lbl);
                  return (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => handleToggleLabel(lbl)}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-line">
              <div>
                <label
                  htmlFor="edit-task-status"
                  className="flex items-center gap-1.5 text-xs font-medium text-ink mb-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-ink-muted" />
                  Status
                </label>
                <select
                  id="edit-task-status"
                  value={status}
                  onChange={(e) => {
                    const next = e.target.value as TaskStatus;
                    setStatus(next);
                    void handleSave({ status: next });
                  }}
                  className="w-full px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink cursor-pointer"
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="DONE">Done</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-task-priority"
                  className="flex items-center gap-1.5 text-xs font-medium text-ink mb-1.5"
                >
                  <Clock className="w-3.5 h-3.5 text-ink-muted" />
                  Priority
                </label>
                <select
                  id="edit-task-priority"
                  value={priority}
                  onChange={(e) => {
                    const next = e.target.value as Priority;
                    setPriority(next);
                    void handleSave({ priority: next });
                  }}
                  className="w-full px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink cursor-pointer"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="edit-task-assignee"
                  className="flex items-center gap-1.5 text-xs font-medium text-ink mb-1.5"
                >
                  <UserIcon className="w-3.5 h-3.5 text-ink-muted" />
                  Assignee
                </label>
                <select
                  id="edit-task-assignee"
                  value={assigneeId}
                  onChange={(e) => {
                    const next = e.target.value;
                    setAssigneeId(next);
                    void handleSave({ assigneeId: next || null });
                  }}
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
                  htmlFor="edit-task-due"
                  className="flex items-center gap-1.5 text-xs font-medium text-ink mb-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-ink-muted" />
                  Due Date
                </label>
                <input
                  id="edit-task-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDueDate(next);
                    void handleSave({ dueDate: next || null });
                  }}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-line-strong rounded-lg text-ink cursor-pointer"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || !isDirty}
                className="px-4 py-2 text-xs font-semibold bg-brand hover:bg-brand-hover disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer shadow-xs"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'checklist' && (
          <div className="space-y-4">
            <div className="p-3.5 bg-canvas border border-line rounded-xl">
              <div className="flex items-center justify-between text-xs font-semibold text-ink mb-2">
                <span>Checklist Progress</span>
                <span className="font-mono font-tabular">
                  {completedCount}/{checklist.length} ({checklistPct}%)
                </span>
              </div>
              <div className="w-full h-1.5 bg-track rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand rounded-full transition-all duration-300"
                  style={{ width: `${checklistPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {checklist.length === 0 ? (
                <div className="py-10 text-center text-ink-muted">
                  <CheckSquare className="w-6 h-6 mx-auto mb-2 opacity-50" />
                  <p className="text-xs font-medium text-ink">No subtasks yet</p>
                  <p className="text-[11px] mt-0.5">Break this task into smaller deliverables.</p>
                </div>
              ) : (
                checklist.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 bg-canvas border border-line rounded-lg group"
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggleChecklist(item)}
                      className="flex items-center gap-2.5 text-xs text-left flex-1 cursor-pointer"
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          item.completed
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-line-strong bg-white text-transparent'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                      </span>
                      <span
                        className={`font-medium ${
                          item.completed ? 'line-through text-ink-muted' : 'text-ink'
                        }`}
                      >
                        {item.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove subtask ${item.title}`}
                      onClick={() => void handleDeleteChecklist(item.id)}
                      className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-ink-muted hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-2 pt-3 border-t border-line">
              <input
                type="text"
                value={newChecklistText}
                onChange={(e) => setNewChecklistText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddChecklist();
                  }
                }}
                placeholder="Add a subtask..."
                className="flex-1 px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink placeholder:text-ink-muted focus:border-brand"
              />
              <button
                type="button"
                onClick={() => void handleAddChecklist()}
                disabled={!newChecklistText.trim()}
                className="inline-flex items-center gap-1 px-3.5 py-2 bg-brand hover:bg-brand-hover disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>
        )}

        {activeTab === 'comments' && (
          <div className="flex flex-col space-y-4">
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {loadingComments ? (
                <p className="text-xs text-ink-muted text-center py-8">Loading comments...</p>
              ) : comments.length === 0 ? (
                <div className="py-10 text-center text-ink-muted">
                  <MessageSquare className="w-6 h-6 mx-auto mb-2 opacity-50" />
                  <p className="text-xs font-medium text-ink">No comments yet</p>
                  <p className="text-[11px] mt-0.5">Share progress or ask a question below.</p>
                </div>
              ) : (
                comments.map((c) => {
                  const canDelete = c.authorId === user?.id || myRole === 'ADMIN';
                  return (
                    <div
                      key={c.id}
                      className="p-3 bg-canvas border border-line rounded-xl space-y-1.5 group"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <Avatar
                            name={c.author?.name}
                            avatarUrl={c.author?.avatarUrl}
                            size="xs"
                          />
                          <span className="font-semibold text-ink">{c.author?.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono text-ink-muted font-tabular">
                            {new Date(c.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            · {new Date(c.createdAt).toLocaleDateString()}
                          </span>
                          {canDelete && (
                            <button
                              type="button"
                              aria-label="Delete comment"
                              onClick={() => void handleDeleteComment(c.id)}
                              className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 text-ink-muted hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-ink-secondary leading-relaxed pl-7 whitespace-pre-wrap">
                        {c.content}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handlePostComment} className="pt-3 border-t border-line flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder={`Write a comment as ${user?.name || 'member'}...`}
                className="flex-1 px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink placeholder:text-ink-muted focus:border-brand"
              />
              <button
                type="submit"
                disabled={submittingComment || !newComment.trim()}
                aria-label="Post comment"
                className="px-4 py-2 bg-brand hover:bg-brand-hover disabled:opacity-50 text-white rounded-lg transition-colors flex items-center justify-center cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </Modal>
  );
};
