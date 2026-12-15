import type { LucideIcon } from "lucide-react";
import { cn, formatRM } from "@/lib/utils";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="title-page">{title}</h1>
        {description && <p className="mt-1 text-[14px] text-muted">{description}</p>}
      </div>
      {actions}
    </header>
  );
}

// The row of big numbers at the top of a page: hairlines above and below, thin dividers between.
export function StatStrip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("stat-strip grid-cols-2 @3xl:grid-cols-4 [&>*]:py-5 [&>*:nth-child(n+2)]:@3xl:border-l [&>*:nth-child(n+2)]:@3xl:pl-7", className)}>
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  children,
}: {
  label: string;
  value: string;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  children?: React.ReactNode;
}) {
  return (
    <div className="min-w-0 border-line">
      <div className="flex items-center gap-1.5">
        <p className="text-[12.5px] text-muted">{label}</p>
        {Icon && <Icon className="size-3.5 text-faint" strokeWidth={1.75} />}
      </div>
      <p className="mt-2 text-[26px] font-medium tracking-[-0.03em] tabular-nums">{value}</p>
      {hint && <p className="mt-1.5 text-[12px] text-muted">{hint}</p>}
      {children}
    </div>
  );
}

// A big money figure with the sen in small, faint type: RM 3,290.00
export function BigRM({ sen, className }: { sen: number; className?: string }) {
  const text = formatRM(sen);
  const dot = text.lastIndexOf(".");
  return (
    <span className={cn("tabular-nums", className)}>
      {dot > 0 ? text.slice(0, dot) : text}
      {dot > 0 && <small className="text-[0.6em] font-normal text-faint">{text.slice(dot)}</small>}
    </span>
  );
}

export function Progress({ value, className }: { value: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("h-1 w-full overflow-hidden rounded-full bg-sand", className)}>
      <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <Icon className="size-5 text-faint" strokeWidth={1.5} />
      <p className="mt-3 text-[14px] font-medium">{title}</p>
      <p className="mt-1 max-w-xs text-[13px] text-muted">{text}</p>
    </div>
  );
}
