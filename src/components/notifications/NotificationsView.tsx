import React from 'react';
import { NotificationItem } from '../../types/index.ts';
import {
  Bell,
  CheckCheck,
  MessageSquare,
  UserPlus,
  CheckCircle2,
  FolderKanban,
  ArrowRight,
} from 'lucide-react';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  loading: boolean;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenProject: (projectId: string) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  loading,
  onMarkRead,
  onMarkAllRead,
  onOpenProject,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;

  const getIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'TASK_COMMENTED':
        return <MessageSquare className="w-4 h-4 text-amber-600" />;
      case 'MEMBER_ADDED':
      case 'MEMBER_REMOVED':
        return <UserPlus className="w-4 h-4 text-brand" />;
      case 'TASK_ASSIGNED':
      case 'TASK_UPDATED':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
      default:
        return <FolderKanban className="w-4 h-4 text-ink-muted" />;
    }
  };

  return (
    <div className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Notifications
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            {unreadCount > 0
              ? `You have ${unreadCount} unread update${unreadCount === 1 ? '' : 's'} across your workspaces.`
              : 'You are completely caught up on all workspace updates.'}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-line hover:border-line-strong text-xs font-semibold text-ink transition-colors cursor-pointer self-start"
          >
            <CheckCheck className="w-4 h-4 text-brand" />
            <span>Mark all as read</span>
          </button>
        )}
      </div>

      <div className="surface-card overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-track animate-pulse" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <div className="w-11 h-11 rounded-full bg-track flex items-center justify-center mx-auto text-ink-muted">
              <Bell className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-semibold text-ink">No notifications yet</h2>
            <p className="text-xs text-ink-secondary max-w-xs mx-auto">
              When teammates assign tasks to you, comment on your work, or add you to workspaces,
              updates will appear here in real time.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {notifications.map((item) => (
              <li
                key={item.id}
                className={`p-4 flex items-start gap-3.5 transition-colors ${
                  item.read ? 'bg-white' : 'bg-brand-soft/50'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-white border border-line flex items-center justify-center shrink-0 mt-0.5">
                  {getIcon(item.type)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-ink flex items-center gap-2">
                      <span>{item.title}</span>
                      {!item.read && (
                        <span className="w-1.5 h-1.5 rounded-full bg-brand shrink-0" />
                      )}
                    </p>
                    <span className="text-[11px] font-mono text-ink-muted shrink-0">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed">
                    {item.message}
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    {item.projectId && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!item.read) onMarkRead(item.id);
                          onOpenProject(item.projectId!);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline cursor-pointer"
                      >
                        <span>Open {item.project?.title || 'workspace'}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(item.id)}
                        className="text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
