import React from 'react';
import { cn } from '../../lib/utils';

interface PageShellProps {
 title?: string;
 description?: string;
 actions?: React.ReactNode;
 children: React.ReactNode;
 maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '7xl' | 'full';
 noPadding?: boolean;
 className?: string;
}

const maxWidthClass = {
 sm: 'max-w-sm',
 md: 'max-w-md',
 lg: 'max-w-lg',
 xl: 'max-w-xl',
 '2xl': 'max-w-2xl',
 '7xl': 'max-w-7xl',
 full: 'max-w-full',
};

export default function PageShell({
 title,
 description,
 actions,
 children,
 maxWidth = 'full',
 noPadding = false,
 className,
}: PageShellProps) {
 return (
  <div className={cn(
   'min-h-full w-full min-w-0',
   !noPadding && 'px-3.5 sm:px-6 lg:px-8 py-[1.2125rem] sm:py-[1.455rem]',
   className
  )}>
   <div className={cn('mx-auto w-full min-w-0', maxWidthClass[maxWidth])}>
    {(title || actions) && (
     <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 mb-5">
      <div className="min-w-0 flex-1 basis-52">
       {title && (
        <h1 className="text-xl sm:text-2xl font-semibold text-stone-900 tracking-tight break-words leading-snug">{title}</h1>
       )}
       {description && (
        <p className="text-sm text-stone-500 mt-1 max-w-2xl leading-relaxed">{description}</p>
       )}
      </div>
      {actions && (
       <div data-ui="page-actions" className="flex max-w-full flex-wrap items-center gap-2 min-w-0">
        {actions}
       </div>
      )}
     </header>
    )}
    {children}
   </div>
  </div>
 );
}

// Section heading used within pages
export function SectionHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
 return (
  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
   <h2 className="text-sm font-semibold text-stone-500">{children}</h2>
   {action && <div>{action}</div>}
  </div>
 );
}

// Stat card used in dashboards
interface StatCardProps {
 label: string;
 value: string | number;
 sub?: string;
 icon?: React.ElementType;
 trend?: 'up' | 'down' | 'neutral';
 trendValue?: string;
}

export function StatCard({ label, value, sub, trend, trendValue }: StatCardProps) {
 return (
  <div className="bg-white rounded-xl shadow-[0_1px_3px_rgba(28,25,23,0.04)] px-4 py-3.5 flex flex-col justify-between">
   <p className="text-xs font-medium text-stone-500">{label}</p>
   <p className="text-xl font-semibold text-stone-900 mt-1.5 tracking-tight tabular-nums leading-tight">{value}</p>
   {(sub || trendValue) && (
    <div className="flex items-center gap-2 mt-1">
     {sub && <p className="text-xs text-stone-400 truncate">{sub}</p>}
     {trendValue && (
      <span className={cn(
       'text-xs font-medium tabular-nums',
       trend === 'up' && 'text-emerald-600',
       trend === 'down' && 'text-red-500',
       trend === 'neutral' && 'text-stone-400',
      )}>
       {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'} {trendValue}
      </span>
     )}
    </div>
   )}
  </div>
 );
}
