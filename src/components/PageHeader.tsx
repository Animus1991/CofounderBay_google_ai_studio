import React, { ReactNode } from 'react';
import { LucideIcon } from 'lucide-react';

export interface PageHeaderProps {
  title: string;
  titleEl?: string;
  description?: string;
  descriptionEl?: string;
  eyebrow?: string;
  eyebrowEl?: string;
  eyebrowIcon?: LucideIcon;
  eyebrowColor?: string;
  actions?: ReactNode;
  metrics?: Array<{
    label: string;
    labelEl?: string;
    value: string | number;
    subtext?: string;
    subtextEl?: string;
    color?: string;
  }>;
  lang?: 'en' | 'el';
  headingAs?: 'h1' | 'h2' | 'h3';
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  titleEl,
  description,
  descriptionEl,
  eyebrow,
  eyebrowEl,
  eyebrowIcon: EyebrowIcon,
  eyebrowColor = 'text-primary',
  actions,
  metrics,
  lang = 'el',
  headingAs: Heading = 'h2',
  className = '',
}) => {
  const displayTitle = lang === 'el' && titleEl ? titleEl : title;
  const displayDesc = lang === 'el' && descriptionEl ? descriptionEl : description;
  const displayEyebrow = lang === 'el' && eyebrowEl ? eyebrowEl : eyebrow;

  return (
    <div
      data-component="page-header"
      className={`relative overflow-hidden rounded-xl bg-card shadow-[0_1px_3px_rgba(28,25,23,0.04)] px-4 py-4 sm:px-5 sm:py-5 ${className}`}
    >
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          {displayEyebrow && (
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              {EyebrowIcon ? <EyebrowIcon className={`h-3.5 w-3.5 ${eyebrowColor}`} /> : null}
              <span>{displayEyebrow}</span>
            </div>
          )}

          <Heading className="page-title text-xl font-semibold tracking-tight text-foreground sm:text-2xl leading-snug">
            {displayTitle}
          </Heading>

          {displayDesc && (
            <p className="page-lead max-w-3xl text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {displayDesc}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
            {actions}
          </div>
        )}
      </div>

      {metrics && metrics.length > 0 && (
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {metrics.map((m, idx) => (
            <div
              key={idx}
              className="rounded-md bg-muted/45 px-3 py-2.5"
            >
              <div className="text-xs font-medium text-muted-foreground leading-snug">
                {lang === 'el' && m.labelEl ? m.labelEl : m.label}
              </div>
              <div className={`mt-1 text-base sm:text-lg font-semibold tabular-nums leading-snug ${m.color || 'text-foreground'}`}>
                {m.value}
              </div>
              {(m.subtext || m.subtextEl) && (
                <div className="mt-0.5 text-[11px] text-muted-foreground leading-snug">
                  {lang === 'el' && m.subtextEl ? m.subtextEl : m.subtext}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
