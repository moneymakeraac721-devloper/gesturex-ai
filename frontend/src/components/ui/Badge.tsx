import React from 'react';
import { cn } from '../../utils/format';

interface BadgeProps {
  children: React.ReactNode;
  tone?: 'cyan' | 'purple' | 'green' | 'amber' | 'red' | 'slate';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, tone = 'slate', className }) => {
  const tones = {
    cyan: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    purple: 'bg-purple-500/15 text-purple-300 border-purple-400/30',
    green: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    red: 'bg-red-500/15 text-red-300 border-red-400/30',
    slate: 'bg-slate-500/15 text-slate-300 border-slate-400/25',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
};

export const StatusDot: React.FC<{ active?: boolean; warn?: boolean; danger?: boolean; className?: string }> = ({
  active,
  warn,
  danger,
  className,
}) => {
  const color = danger
    ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]'
    : warn
      ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]'
      : active
        ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
        : 'bg-slate-500';
  return <span className={cn('inline-block h-2 w-2 rounded-full', color, className)} />;
};
