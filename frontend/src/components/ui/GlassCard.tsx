import React from 'react';
import { cn } from '../../utils/format';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  glow?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className,
  glow = false,
  padding = 'md',
  ...rest
}) => {
  const padMap = { none: '', sm: 'p-3.5', md: 'p-5', lg: 'p-6' };
  return (
    <div
      className={cn(
        'glass-panel rounded-2xl transition-colors duration-200',
        glow && 'glass-panel-glow',
        padMap[padding],
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
};
