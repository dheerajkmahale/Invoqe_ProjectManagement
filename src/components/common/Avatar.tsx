import React from 'react';

const PALETTE = [
  'bg-teal-700 text-white',
  'bg-zinc-800 text-white',
  'bg-amber-700 text-white',
  'bg-sky-700 text-white',
  'bg-rose-700 text-white',
  'bg-emerald-700 text-white',
  'bg-indigo-700 text-white',
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getInitials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface AvatarProps {
  name?: string | null;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  online?: boolean;
  className?: string;
  title?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  name,
  avatarUrl,
  size = 'sm',
  online,
  className = '',
  title,
}) => {
  const sizeClass = {
    xs: 'w-5 h-5 text-[9px]',
    sm: 'w-6 h-6 text-[10px]',
    md: 'w-8 h-8 text-xs',
    lg: 'w-10 h-10 text-sm',
  }[size];

  const colorClass = PALETTE[hashString(name || 'user') % PALETTE.length];

  return (
    <div
      title={title || name || undefined}
      className={`relative rounded-full shrink-0 flex items-center justify-center font-semibold tracking-tight ${sizeClass} ${
        avatarUrl ? 'bg-track' : colorClass
      } ${className}`}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name || 'User avatar'}
          className="w-full h-full object-cover rounded-full"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
      {online && (
        <span
          aria-label="Online"
          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
        />
      )}
    </div>
  );
};
