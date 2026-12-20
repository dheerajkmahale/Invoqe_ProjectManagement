import React, { useEffect, useState } from 'react';
import { Activity } from '../../types/index.ts';
import { api } from '../../services/api.ts';
import { useSocket } from '../../context/SocketContext.tsx';
import {
  Activity as ActivityIcon,
  CheckCircle2,
  MessageSquare,
  PlusCircle,
  RefreshCw,
  UserCheck,
} from 'lucide-react';

interface ActivityFeedProps {
  projectId: string;
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ projectId }) => {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const { onActivityCreated } = useSocket();

  const fetchActivities = async () => {
    setLoading(true);
    try {
      const data = await api.getActivities(projectId);
      setActivities(data);
    } catch (err) {
      console.error('Failed to load activities:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchActivities();
  }, [projectId]);

  useEffect(() => {
    const unsubscribe = onActivityCreated((newAct) => {
      if (newAct.projectId === projectId) {
        setActivities((prev) =>
          prev.some((a) => a.id === newAct.id) ? prev : [newAct, ...prev]
        );
      }
    });
    return unsubscribe;
  }, [projectId, onActivityCreated]);

  const getIcon = (action: string) => {
    switch (action) {
      case 'CREATED_TASK':
        return <PlusCircle className="w-3.5 h-3.5 text-brand" />;
      case 'CHANGED_STATUS':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />;
      case 'POSTED_COMMENT':
        return <MessageSquare className="w-3.5 h-3.5 text-amber-600" />;
      case 'INVITED_MEMBER':
      case 'UPDATED_MEMBER_ROLE':
        return <UserCheck className="w-3.5 h-3.5 text-indigo-600" />;
      default:
        return <ActivityIcon className="w-3.5 h-3.5 text-ink-muted" />;
    }
  };

  return (
    <div className="surface-card p-5 flex flex-col h-full">
      <div className="flex items-center justify-between pb-3.5 border-b border-line mb-4">
        <div className="flex items-center gap-2">
          <ActivityIcon className="w-4 h-4 text-brand" />
          <h3 className="font-display text-sm font-bold text-ink">
            Workspace Activity Log
          </h3>
        </div>
        <button
          type="button"
          onClick={() => void fetchActivities()}
          disabled={loading}
          aria-label="Refresh activity log"
          className="text-ink-muted hover:text-ink p-1.5 rounded-lg hover:bg-track transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[560px]">
        {loading && activities.length === 0 ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-track animate-pulse" />
            ))}
          </div>
        ) : activities.length === 0 ? (
          <p className="text-xs text-ink-muted text-center py-10">
            No activity recorded yet in this workspace.
          </p>
        ) : (
          activities.map((act) => (
            <div
              key={act.id}
              className="flex items-start gap-3 p-3 bg-canvas border border-line rounded-xl text-xs"
            >
              <div className="mt-0.5 p-1.5 rounded-lg bg-white border border-line shrink-0">
                {getIcon(act.action)}
              </div>
              <div className="flex-1 leading-snug">
                <p className="text-ink-secondary">
                  <span className="font-semibold text-ink">
                    {act.user?.name || 'Team member'}
                  </span>{' '}
                  {act.details}
                </p>
                <span className="text-[10px] font-mono text-ink-muted block mt-1 font-tabular">
                  {new Date(act.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  · {new Date(act.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
