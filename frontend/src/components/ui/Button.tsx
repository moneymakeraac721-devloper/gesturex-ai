import React from 'react';
import { cn } from '../../utils/format';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...rest
}) => {
  const variants = {
    primary:
      'bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 text-white hover:brightness-110 shadow-glowCyan border border-cyan-300/30',
    secondary:
      'bg-slate-800/80 text-slate-100 hover:bg-slate-700/80 border border-slate-600/40 dark:bg-slate-800/80',
    danger:
      'bg-red-600/90 text-white hover:bg-red-500 border border-red-400/50 shadow-[0_0_20px_rgba(239,68,68,0.28)]',
    ghost: 'bg-transparent text-slate-300 hover:bg-white/10 border border-transparent',
    outline: 'bg-transparent text-cyan-300 hover:bg-cyan-500/10 border border-cyan-400/40',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
    md: 'px-4 py-2 text-sm rounded-xl gap-2',
    lg: 'px-6 py-3 text-base rounded-xl gap-2.5',
  };
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
};
