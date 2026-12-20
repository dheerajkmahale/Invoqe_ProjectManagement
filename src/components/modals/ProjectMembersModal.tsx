import React, { useEffect, useState } from 'react';
import { Project, ProjectMember, Role, User } from '../../types/index.ts';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { Modal } from '../common/Modal.tsx';
import { Avatar } from '../common/Avatar.tsx';
import {
  AlertCircle,
  Check,
  Settings,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

const ACCENT_OPTIONS = ['#0f766e', '#2563eb', '#c2410c', '#4f46e5', '#047857', '#be123c'];

interface ProjectMembersModalProps {
  project: Project;
  members: ProjectMember[];
  myRole: Role;
  isOpen: boolean;
  onClose: () => void;
  onProjectUpdated: () => void;
  onProjectDeleted: () => void;
}

export const ProjectMembersModal: React.FC<ProjectMembersModalProps> = ({
  project,
  members,
  myRole,
  isOpen,
  onClose,
  onProjectUpdated,
  onProjectDeleted,
}) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = myRole === 'ADMIN';

  const [tab, setTab] = useState<'members' | 'settings'>('members');
  const [emailInput, setEmailInput] = useState('');
  const [newRole, setNewRole] = useState<Role>('MEMBER');
  const [searchResults, setSearchResults] = useState<
    Array<Pick<User, 'id' | 'name' | 'email' | 'avatarUrl'>>
  >([]);
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);

  const [title, setTitle] = useState(project.title);
  const [description, setDescription] = useState(project.description);
  const [accentColor, setAccentColor] = useState(project.accentColor || '#0f766e');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setSuccess(null);
      setRemovingUserId(null);
      setConfirmDelete(false);
      setTitle(project.title);
      setDescription(project.description);
      setAccentColor(project.accentColor || '#0f766e');
      setSearchResults([]);
    }
  }, [isOpen, project]);

  useEffect(() => {
    if (!isAdmin || emailInput.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      api
        .searchUsers(emailInput.trim())
        .then((users) => {
          const existing = new Set(members.map((m) => m.userId));
          setSearchResults(users.filter((u) => !existing.has(u.id)));
        })
        .catch(() => setSearchResults([]));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [emailInput, isAdmin, members]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await api.addProjectMember(project.id, {
        email: emailInput.trim(),
        role: newRole,
      });
      setSuccess('Member added to workspace.');
      setEmailInput('');
      setSearchResults([]);
      onProjectUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add member.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = async (userId: string, role: Role) => {
    setError(null);
    try {
      await api.updateProjectMemberRole(project.id, userId, role);
      showToast('Member role updated', 'success');
      onProjectUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update role.');
    }
  };

  const handleRemoveMember = async (userId: string) => {
    setError(null);
    try {
      await api.removeProjectMember(project.id, userId);
      setRemovingUserId(null);
      showToast('Member removed from workspace', 'info');
      onProjectUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to remove member.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      setError('Workspace title must be at least 3 characters.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await api.updateProject(project.id, {
        title: title.trim(),
        description: description.trim(),
        accentColor,
      });
      setSuccess('Workspace settings saved.');
      onProjectUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProject = async () => {
    try {
      await api.deleteProject(project.id);
      showToast('Workspace deleted', 'info');
      onProjectDeleted();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete workspace.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Team & Workspace Settings"
      maxWidth="max-w-lg"
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-line bg-sidebar">
        <div>
          <h2 className="font-display text-sm font-bold text-ink">Team & Workspace Settings</h2>
          <p className="text-[11px] text-ink-muted truncate max-w-xs">{project.title}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="p-1.5 text-ink-muted hover:text-ink hover:bg-track rounded-lg cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-line px-5 pt-2 bg-white" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'members'}
          onClick={() => setTab('members')}
          className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-semibold border-b-2 cursor-pointer ${
            tab === 'members'
              ? 'border-brand text-brand'
              : 'border-transparent text-ink-muted hover:text-ink'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Members ({members.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'settings'}
          onClick={() => setTab('settings')}
          className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-semibold border-b-2 cursor-pointer ${
            tab === 'settings'
              ? 'border-brand text-brand'
              : 'border-transparent text-ink-muted hover:text-ink'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          Settings
        </button>
      </div>

      <div className="p-5 space-y-5 overflow-y-auto flex-1">
        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{success}</span>
          </div>
        )}

        {tab === 'members' ? (
          <>
            <div className="space-y-2">
              {members.map((m) => {
                const isSelf = m.userId === user?.id;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 p-2.5 bg-canvas border border-line rounded-xl text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={m.user?.name} avatarUrl={m.user?.avatarUrl} size="md" />
                      <div className="min-w-0">
                        <div className="font-semibold text-ink truncate">
                          {m.user?.name || m.userId}
                          {isSelf && <span className="text-ink-muted font-normal ml-1">(you)</span>}
                        </div>
                        <div className="text-[11px] text-ink-muted truncate">{m.user?.email}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isAdmin ? (
                        <select
                          aria-label={`Role for ${m.user?.name}`}
                          value={m.role}
                          onChange={(e) => void handleRoleChange(m.userId, e.target.value as Role)}
                          className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded-md border border-line bg-white text-ink cursor-pointer"
                        >
                          <option value="MEMBER">MEMBER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      ) : (
                        <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded bg-track text-ink-secondary">
                          {m.role}
                        </span>
                      )}

                      {isAdmin && !isSelf && (
                        removingUserId === m.userId ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleRemoveMember(m.userId)}
                              className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-semibold cursor-pointer"
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setRemovingUserId(null)}
                              className="px-1.5 py-1 text-[10px] text-ink-muted cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Remove ${m.user?.name}`}
                            onClick={() => setRemovingUserId(m.userId)}
                            className="p-1.5 text-ink-muted hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {isAdmin ? (
              <div className="pt-4 border-t border-line space-y-3">
                <h3 className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-brand" />
                  Add Team Member
                </h3>

                <form onSubmit={handleAddMember} className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="Search name or enter email..."
                      className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink placeholder:text-ink-muted focus:border-brand"
                    />
                    <select
                      aria-label="New member role"
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as Role)}
                      className="px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink cursor-pointer"
                    >
                      <option value="MEMBER">MEMBER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </div>

                  {searchResults.length > 0 && (
                    <div className="rounded-lg border border-line bg-canvas p-1.5 space-y-1">
                      {searchResults.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setEmailInput(u.email)}
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md hover:bg-white text-left text-xs cursor-pointer"
                        >
                          <span className="font-medium text-ink">{u.name}</span>
                          <span className="text-[11px] font-mono text-ink-muted">{u.email}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !emailInput.trim()}
                    className="w-full py-2 bg-brand hover:bg-brand-hover disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {submitting ? 'Adding...' : 'Add to Workspace'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="p-3 bg-canvas border border-line rounded-xl flex items-start gap-2.5 text-xs text-ink-secondary">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  You have <strong>MEMBER</strong> access. Only workspace <strong>ADMINs</strong>{' '}
                  can manage members, roles, or workspace settings.
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-5">
            {isAdmin ? (
              <>
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div>
                    <label
                      htmlFor="ws-title"
                      className="block text-xs font-medium text-ink mb-1.5"
                    >
                      Workspace name
                    </label>
                    <input
                      id="ws-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-line-strong rounded-lg text-ink focus:border-brand"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ws-desc"
                      className="block text-xs font-medium text-ink mb-1.5"
                    >
                      Description
                    </label>
                    <textarea
                      id="ws-desc"
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink resize-none focus:border-brand"
                    />
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-ink mb-2">Accent color</span>
                    <div className="flex gap-2.5">
                      {ACCENT_OPTIONS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setAccentColor(hex)}
                          aria-label={`Set color ${hex}`}
                          className={`w-7 h-7 rounded-lg cursor-pointer ${
                            accentColor === hex ? 'ring-2 ring-offset-2 ring-ink' : ''
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 bg-brand hover:bg-brand-hover text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {submitting ? 'Saving...' : 'Save Settings'}
                  </button>
                </form>

                <div className="pt-4 border-t border-line">
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-bold text-rose-800">Delete Workspace</h4>
                      <p className="text-[11px] text-rose-700 mt-0.5">
                        Permanently removes this workspace, tasks, comments, and history.
                      </p>
                    </div>
                    {confirmDelete ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleDeleteProject()}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold rounded-lg cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="px-2 py-1.5 text-[11px] text-ink-secondary cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="px-3 py-1.5 bg-white border border-rose-300 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-lg cursor-pointer shrink-0"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="p-4 bg-canvas border border-line rounded-xl flex items-start gap-2.5 text-xs text-ink-secondary">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>Only workspace admins can edit settings or delete this workspace.</span>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
