import React, { useState } from 'react';
import { X, FolderPlus } from 'lucide-react';
import { api } from '../../services/api.ts';
import { Project } from '../../types/index.ts';
import { Modal } from '../common/Modal.tsx';

const ACCENT_OPTIONS = [
  { hex: '#0f766e', label: 'Teal' },
  { hex: '#2563eb', label: 'Cobalt' },
  { hex: '#c2410c', label: 'Terracotta' },
  { hex: '#4f46e5', label: 'Indigo' },
  { hex: '#047857', label: 'Emerald' },
  { hex: '#be123c', label: 'Crimson' },
];

interface NewProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProjectCreated: (project: Project) => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  isOpen,
  onClose,
  onProjectCreated,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [accentColor, setAccentColor] = useState('#0f766e');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      setError('Workspace name must be at least 3 characters.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const created = await api.createProject({
        title: title.trim(),
        description: description.trim(),
        accentColor,
      });
      onProjectCreated(created);
      setTitle('');
      setDescription('');
      setAccentColor('#0f766e');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create new workspace" maxWidth="max-w-md">
      <div className="flex items-center justify-between px-5 py-4 border-b border-line bg-sidebar">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center border border-brand-border/70">
            <FolderPlus className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-ink">New Workspace</h2>
            <p className="text-[11px] text-ink-muted">You will be assigned as Workspace Admin.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="text-ink-muted hover:text-ink p-1.5 rounded-lg hover:bg-track transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="proj-title" className="block text-xs font-medium text-ink mb-1.5">
            Workspace name <span className="text-rose-500">*</span>
          </label>
          <input
            id="proj-title"
            type="text"
            required
            minLength={3}
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Payments API Redesign"
            className="w-full px-3 py-2 text-sm bg-white border border-line-strong rounded-lg text-ink placeholder:text-ink-muted/70 focus:border-brand transition-colors"
            autoFocus
          />
        </div>

        <div>
          <label htmlFor="proj-desc" className="block text-xs font-medium text-ink mb-1.5">
            Description
          </label>
          <textarea
            id="proj-desc"
            rows={3}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Summarize scope, milestones, or team objectives..."
            className="w-full px-3 py-2 text-xs bg-white border border-line-strong rounded-lg text-ink placeholder:text-ink-muted/70 focus:border-brand resize-none leading-relaxed transition-colors"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-ink mb-2">Workspace color</span>
          <div className="flex items-center gap-2.5">
            {ACCENT_OPTIONS.map((opt) => {
              const selected = accentColor === opt.hex;
              return (
                <button
                  key={opt.hex}
                  type="button"
                  onClick={() => setAccentColor(opt.hex)}
                  aria-label={`Select ${opt.label} color`}
                  aria-pressed={selected}
                  className={`w-7 h-7 rounded-lg transition-transform cursor-pointer ${
                    selected ? 'ring-2 ring-offset-2 ring-ink scale-105' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: opt.hex }}
                />
              );
            })}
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
            disabled={submitting || title.trim().length < 3}
            className="px-4 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover disabled:opacity-50 rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            {submitting ? 'Creating...' : 'Create Workspace'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
