import React from "react";

interface PageHeaderProps {
  title: string;
  badge?: string;
  description: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, badge, description, actions }: PageHeaderProps) {
  return (
    <div className="warm-panel rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 border-l-[#10B981]">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1C1917]">
            {title}
          </h1>
          {badge && (
            <span className="rounded-full bg-[#FFF7ED] px-3 py-0.5 text-xs font-semibold text-[#C2410C] border border-[#FED7AA]">
              {badge}
            </span>
          )}
        </div>
        <p className="mt-1.5 text-sm text-[#57534E] max-w-3xl">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
