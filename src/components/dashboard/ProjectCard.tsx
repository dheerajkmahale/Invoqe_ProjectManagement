import React from 'react';
import { Project } from '../../types/index.ts';
import { ArrowUpRight, CheckCircle2, Users } from 'lucide-react';
import { Avatar } from '../common/Avatar.tsx';

interface ProjectCardProps {
  project: Project;
  onOpen: (projectId: string) => void;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({ project, onOpen }) => {
  const taskCount = project.taskCount ?? 0;
  const doneCount = project.doneCount ?? 0;
  const inProgressCount = project.inProgressCount ?? 0;
  const percentage = taskCount > 0 ? Math.round((doneCount / taskCount) * 100) : 0;
  const members = project.members || [];
  const accent = project.accentColor || '#0f766e';

  return (
    <button
      type="button"
      onClick={() => onOpen(project.id)}
      className="group surface-card surface-card-hover p-5 flex flex-col justify-between text-left cursor-pointer w-full relative overflow-hidden"
    >
      {/* Subtle top accent stripe */}
      <span
        aria-hidden="true"
        className="absolute top-0 left-0 right-0 h-[3px]"
        style={{ backgroundColor: accent }}
      />

      <div className="w-full pt-1">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-[11px] font-medium">
            <span
              className="px-2 py-0.5 rounded-md font-semibold uppercase tracking-wider text-[10px]"
              style={{
                backgroundColor: `${accent}14`,
                color: accent,
              }}
            >
              {project.myRole === 'ADMIN' ? 'Admin' : 'Member'}
            </span>
            <span className="text-ink-muted font-mono">
              {new Date(project.updatedAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>

          <span className="w-7 h-7 rounded-lg bg-track group-hover:bg-ink text-ink-muted group-hover:text-white flex items-center justify-center transition-colors">
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </div>

        <h3 className="font-display text-base font-bold text-ink tracking-tight line-clamp-1 group-hover:text-brand transition-colors">
          {project.title}
        </h3>
        <p className="mt-1.5 text-xs text-ink-secondary line-clamp-2 leading-relaxed">
          {project.description || 'No description added for this workspace yet.'}
        </p>
      </div>

      <div className="w-full mt-5 pt-4 border-t border-line space-y-3">
        <div>
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-ink-secondary font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span className="font-mono font-semibold text-ink font-tabular">
                {doneCount}/{taskCount}
              </span>
              <span>done</span>
              {inProgressCount > 0 && (
                <span className="text-amber-700 font-medium">· {inProgressCount} active</span>
              )}
            </span>
            <span className="font-mono font-semibold text-ink font-tabular">{percentage}%</span>
          </div>

          <div className="w-full h-1.5 bg-track rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${percentage}%`, backgroundColor: accent }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center -space-x-1.5">
            {members.slice(0, 4).map((m) => (
              <Avatar
                key={m.id}
                name={m.user?.name}
                avatarUrl={m.user?.avatarUrl}
                size="sm"
                className="ring-2 ring-white"
              />
            ))}
            {(project.memberCount ?? members.length) > 4 && (
              <div className="w-6 h-6 rounded-full bg-track ring-2 ring-white text-[10px] font-semibold text-ink-secondary flex items-center justify-center font-tabular">
                +{(project.memberCount ?? members.length) - 4}
              </div>
            )}
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted font-medium font-tabular">
            <Users className="w-3.5 h-3.5" />
            {project.memberCount ?? members.length}
          </span>
        </div>
      </div>
    </button>
  );
};
