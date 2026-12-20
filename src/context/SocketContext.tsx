import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext.tsx';
import { Activity, Comment, NotificationItem, Project, Task } from '../types/index.ts';

interface SocketContextType {
  isConnected: boolean;
  activeProjectRoom: string | null;
  activeUserIds: string[];
  joinProject: (projectId: string) => void;
  leaveProject: (projectId: string) => void;
  onTaskCreated: (cb: (task: Task) => void) => () => void;
  onTaskUpdated: (cb: (task: Task) => void) => () => void;
  onTaskMoved: (cb: (data: { taskId: string; status: string; task: Task }) => void) => () => void;
  onTaskDeleted: (cb: (data: { taskId: string; projectId: string }) => void) => () => void;
  onCommentCreated: (cb: (comment: Comment) => void) => () => void;
  onCommentDeleted: (
    cb: (data: { taskId: string; commentId: string; projectId: string }) => void
  ) => () => void;
  onActivityCreated: (cb: (activity: Activity) => void) => () => void;
  onProjectUpdated: (cb: (project: Project) => void) => () => void;
  onProjectDeleted: (cb: (data: { projectId: string }) => void) => () => void;
  onMembersUpdated: (cb: (data: { projectId: string }) => void) => () => void;
  onNotificationCreated: (cb: (notification: NotificationItem) => void) => () => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, user } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [activeProjectRoom, setActiveProjectRoom] = useState<string | null>(null);
  const [activeUserIds, setActiveUserIds] = useState<string[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const activeProjectRef = useRef<string | null>(null);
  const listenersRef = useRef<Map<string, Set<(...args: unknown[]) => void>>>(new Map());

  const bindEvent = useCallback((event: string, cb: (...args: unknown[]) => void) => {
    let set = listenersRef.current.get(event);
    if (!set) {
      set = new Set();
      listenersRef.current.set(event, set);
    }
    set.add(cb);

    const s = socketRef.current;
    if (s) {
      s.on(event, cb);
    }

    return () => {
      set?.delete(cb);
      socketRef.current?.off(event, cb);
    };
  }, []);

  useEffect(() => {
    // Only connect when authenticated with a JWT token
    if (!token || !user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setIsConnected(false);
      setActiveUserIds([]);
      return;
    }

    const socketInstance = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      auth: { token },
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketRef.current = socketInstance;

    // Re-attach all registered listeners to the fresh socket instance
    for (const [event, callbacks] of listenersRef.current.entries()) {
      for (const cb of callbacks) {
        socketInstance.on(event, cb);
      }
    }

    socketInstance.on('connect', () => {
      setIsConnected(true);
      if (activeProjectRef.current) {
        socketInstance.emit('join_project', { projectId: activeProjectRef.current });
      }
    });

    socketInstance.on('disconnect', () => {
      setIsConnected(false);
    });

    socketInstance.on('connect_error', () => {
      setIsConnected(false);
    });

    socketInstance.on(
      'presence:updated',
      (data: { projectId: string; activeUserIds: string[] }) => {
        if (data.projectId === activeProjectRef.current) {
          setActiveUserIds(data.activeUserIds);
        }
      }
    );

    return () => {
      socketInstance.disconnect();
      if (socketRef.current === socketInstance) {
        socketRef.current = null;
      }
    };
  }, [token, user?.id]);

  const joinProject = useCallback((projectId: string) => {
    activeProjectRef.current = projectId;
    setActiveProjectRoom(projectId);
    setActiveUserIds([]);
    if (socketRef.current?.connected) {
      socketRef.current.emit('join_project', { projectId });
    }
  }, []);

  const leaveProject = useCallback((projectId: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('leave_project', { projectId });
    }
    if (activeProjectRef.current === projectId) {
      activeProjectRef.current = null;
      setActiveProjectRoom(null);
      setActiveUserIds([]);
    }
  }, []);

  const onTaskCreated = useCallback(
    (cb: (task: Task) => void) => bindEvent('task:created', cb as (...args: unknown[]) => void),
    [bindEvent]
  );
  const onTaskUpdated = useCallback(
    (cb: (task: Task) => void) => bindEvent('task:updated', cb as (...args: unknown[]) => void),
    [bindEvent]
  );
  const onTaskMoved = useCallback(
    (cb: (data: { taskId: string; status: string; task: Task }) => void) =>
      bindEvent('task:moved', cb as (...args: unknown[]) => void),
    [bindEvent]
  );
  const onTaskDeleted = useCallback(
    (cb: (data: { taskId: string; projectId: string }) => void) =>
      bindEvent('task:deleted', cb as (...args: unknown[]) => void),
    [bindEvent]
  );
  const onCommentCreated = useCallback(
    (cb: (comment: Comment) => void) =>
      bindEvent('comment:created', cb as (...args: unknown[]) => void),
    [bindEvent]
  );
  const onCommentDeleted = useCallback(
    (cb: (data: { taskId: string; commentId: string; projectId: string }) => void) =>
      bindEvent('comment:deleted', cb as (...args: unknown[]) => void),
    [bindEvent]
  );
  const onActivityCreated = useCallback(
    (cb: (activity: Activity) => void) =>
      bindEvent('activity:created', cb as (...args: unknown[]) => void),
    [bindEvent]
  );
  const onProjectUpdated = useCallback(
    (cb: (project: Project) => void) =>
      bindEvent('project:updated', cb as (...args: unknown[]) => void),
    [bindEvent]
  );
  const onProjectDeleted = useCallback(
    (cb: (data: { projectId: string }) => void) =>
      bindEvent('project:deleted', cb as (...args: unknown[]) => void),
    [bindEvent]
  );
  const onMembersUpdated = useCallback(
    (cb: (data: { projectId: string }) => void) =>
      bindEvent('members:updated', cb as (...args: unknown[]) => void),
    [bindEvent]
  );
  const onNotificationCreated = useCallback(
    (cb: (notification: NotificationItem) => void) =>
      bindEvent('notification:created', cb as (...args: unknown[]) => void),
    [bindEvent]
  );

  return (
    <SocketContext.Provider
      value={{
        isConnected,
        activeProjectRoom,
        activeUserIds,
        joinProject,
        leaveProject,
        onTaskCreated,
        onTaskUpdated,
        onTaskMoved,
        onTaskDeleted,
        onCommentCreated,
        onCommentDeleted,
        onActivityCreated,
        onProjectUpdated,
        onProjectDeleted,
        onMembersUpdated,
        onNotificationCreated,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}
