import React from 'react';
import { Bell, Menu, Plus, Wifi, WifiOff } from 'lucide-react';
import { useSocket } from '../../context/SocketContext.tsx';
import { NavSection } from './Sidebar.tsx';

interface TopBarProps {
  activeSection: NavSection;
  projectTitle?: string;
  unreadNotifications: number;
  onOpenMobileMenu: () => void;
  onOpenNotifications: () => void;
  onOpenNewProject: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  projectTitle,
  unreadNotifications,
  onOpenMobileMenu,
  onOpenNotifications,
  onOpenNewProject,
}) => {
  const { isConnected } = useSocket();

  const breadcrumbLabel =
    activeSection === 'overview'
      ? 'Overview'
      : activeSection === 'mytasks'
      ? 'My Assigned Tasks'
      : activeSection === 'notifications'
      ? 'Notifications'
      : projectTitle || 'Workspace';

  return (
    <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-canvas/90 backdrop-blur-md border-b border-line flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-ink-secondary hover:text-ink hover:bg-track cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-xs text-ink-muted min-w-0">
          <span className="hidden sm:inline font-medium">Planify</span>
          <span className="hidden sm:inline text-line-strong">/</span>
          <span className="font-semibold text-ink truncate">{breadcrumbLabel}</span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Real-time connection status */}
        <div
          title={
            isConnected
              ? 'Live WebSocket synchronization active'
              : 'Real-time connection reconnecting...'
          }
          className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
            isConnected
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {isConnected ? (
            <Wifi className="w-3 h-3 text-emerald-600" />
          ) : (
            <WifiOff className="w-3 h-3 text-amber-600" />
          )}
          <span>{isConnected ? 'Live' : 'Reconnecting'}</span>
        </div>

        {/* Notifications shortcut */}
        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label={`Notifications${unreadNotifications > 0 ? `, ${unreadNotifications} unread` : ''}`}
          className="relative p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-track transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          {unreadNotifications > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand ring-2 ring-canvas" />
          )}
        </button>

        {/* Quick Create Workspace */}
        <button
          type="button"
          onClick={onOpenNewProject}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">New Workspace</span>
        </button>
      </div>
    </header>
  );
};
