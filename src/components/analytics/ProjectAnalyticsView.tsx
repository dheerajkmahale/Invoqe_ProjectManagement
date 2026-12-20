import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ProjectAnalytics } from '../../types/index.ts';
import { api } from '../../services/api.ts';
import { AlertTriangle, BarChart3, CheckCircle2, ListChecks, Users } from 'lucide-react';

interface ProjectAnalyticsViewProps {
  projectId: string;
  refreshKey: number;
}

export const ProjectAnalyticsView: React.FC<ProjectAnalyticsViewProps> = ({
  projectId,
  refreshKey,
}) => {
  const [analytics, setAnalytics] = useState<ProjectAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getProjectAnalytics(projectId)
      .then(setAnalytics)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Failed to load analytics.')
      )
      .finally(() => setLoading(false));
  }, [projectId, refreshKey]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 surface-card animate-pulse bg-track" />
        ))}
        <div className="md:col-span-2 h-72 surface-card animate-pulse bg-track" />
        <div className="md:col-span-2 h-72 surface-card animate-pulse bg-track" />
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="surface-card p-8 text-center text-sm text-rose-700">
        {error || 'No analytics data available.'}
      </div>
    );
  }

  const statusData = [
    { name: 'To Do', value: analytics.byStatus.TODO, color: '#71717a' },
    { name: 'In Progress', value: analytics.byStatus.IN_PROGRESS, color: '#d97706' },
    { name: 'Done', value: analytics.byStatus.DONE, color: '#059669' },
  ];

  const priorityData = [
    { name: 'High', value: analytics.byPriority.HIGH, color: '#e11d48' },
    { name: 'Medium', value: analytics.byPriority.MEDIUM, color: '#d97706' },
    { name: 'Low', value: analytics.byPriority.LOW, color: '#71717a' },
  ];

  return (
    <div className="space-y-6 overflow-y-auto pb-8">
      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs text-ink-secondary mb-2">
            <span>Total Tasks</span>
            <ListChecks className="w-4 h-4 text-brand" />
          </div>
          <div className="font-display text-3xl font-bold text-ink font-tabular">
            {analytics.totalTasks}
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs text-ink-secondary mb-2">
            <span>Completion Rate</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-display text-3xl font-bold text-ink font-tabular">
            {analytics.completionRate}%
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs text-ink-secondary mb-2">
            <span>Overdue Tasks</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="font-display text-3xl font-bold text-ink font-tabular">
            {analytics.overdueCount}
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="flex items-center justify-between text-xs text-ink-secondary mb-2">
            <span>Team Members</span>
            <Users className="w-4 h-4 text-ink-muted" />
          </div>
          <div className="font-display text-3xl font-bold text-ink font-tabular">
            {analytics.memberCount}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card p-5">
          <h3 className="font-display text-sm font-bold text-ink mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-brand" />
            Task Distribution by Status
          </h3>
          {analytics.totalTasks === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-ink-muted">
              Create tasks to see status metrics.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {statusData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e4e1d9',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="flex justify-center gap-5 pt-2 text-xs text-ink-secondary">
            {statusData.map((d) => (
              <span key={d.name} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                <span>{d.name}:</span>
                <strong className="text-ink font-tabular">{d.value}</strong>
              </span>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <h3 className="font-display text-sm font-bold text-ink mb-4">
            Priority Breakdown
          </h3>
          {analytics.totalTasks === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-ink-muted">
              Create tasks to see priority breakdown.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e1d9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#52525b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#71717a' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e4e1d9',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={56}>
                    {priorityData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Team Workload */}
      <div className="surface-card p-5">
        <h3 className="font-display text-sm font-bold text-ink mb-4">Team Workload</h3>
        {analytics.workload.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">No workload data yet.</p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.workload} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e1d9" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#52525b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#71717a' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #e4e1d9',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="todo" name="To Do" stackId="a" fill="#a1a1aa" />
                <Bar dataKey="inProgress" name="In Progress" stackId="a" fill="#d97706" />
                <Bar dataKey="done" name="Done" stackId="a" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
