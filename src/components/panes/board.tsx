import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Cards on a board (Dashboard and Finance → Overview). No hooks, so server pages can use them too.

export function Board({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-flow-row-dense grid-cols-2 gap-[var(--gap)] text-[14px] leading-[1.4] @min-[700px]:grid-cols-4">{children}</div>;
}

const CARD = "card min-w-0 px-[17px] py-[15px]";

/** A big number with a coloured icon. `ink` is the title's colour in the Widgets layout. */
export function KpiCard({ icon: Icon, color, ink, label, value, hint, href }: { icon: LucideIcon; color: string; ink: string; label: string; value: React.ReactNode; hint?: React.ReactNode; href: string }) {
  return (
    <Link href={href} className={cn(CARD, "flex flex-col gap-[3px] transition hover:brightness-[0.98] dark:hover:brightness-110")} style={{ "--c": color, "--ink": ink } as React.CSSProperties}>
      <span className="mb-[9px] grid size-[30px] place-items-center rounded-full bg-[var(--c)] text-white widgets:hidden">
        <Icon className="size-4" strokeWidth={2.2} />
      </span>
      <span className="flex items-center gap-[7px] text-[12.5px] font-semibold text-muted widgets:mb-3 widgets:text-[14px] widgets:text-[var(--ink)]">
        <Icon className="hidden size-4 widgets:block" strokeWidth={2.2} />
        {label}
      </span>
      <span className="text-[20px] font-bold leading-[1.2] tracking-[-0.025em] tabular-nums @min-[980px]:text-[23px] widgets:@min-[980px]:text-[26px]">{value}</span>
      {hint && <span className="text-[12.5px] text-muted">{hint}</span>}
    </Link>
  );
}

export function BoardCard({ icon: Icon, ink, title, right, children, className }: { icon: LucideIcon; ink: string; title: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn(CARD, "col-span-2", className)} style={{ "--ink": ink } as React.CSSProperties}>
      <div className="flex items-center gap-3">
        <h2 className="flex items-center gap-[7px] text-[14px] font-semibold widgets:text-[var(--ink)]">
          <Icon className="hidden size-4 widgets:block" strokeWidth={2.2} />
          {title}
        </h2>
        {right && <span className="ml-auto text-[13px] text-muted [&_a]:text-accent">{right}</span>}
      </div>
      {children}
    </section>
  );
}

/** Income and Spent colours, for the cash flow chart. */
export function FlowLegend() {
  return (
    <span className="flex gap-3 text-[12.5px] font-medium">
      <span className="flex items-center gap-1.5"><span className="size-[9px] rounded-[3px] bg-accent" />Income</span>
      <span className="flex items-center gap-1.5"><span className="size-[9px] rounded-[3px] bg-faint" />Spent</span>
    </span>
  );
}
