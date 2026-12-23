import type { LucideIcon } from "lucide-react";

export function EmptyState({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <Icon className="size-5 text-faint" strokeWidth={1.5} />
      <p className="mt-3 text-[14px] font-medium">{title}</p>
      <p className="mt-1 max-w-xs text-[13px] text-muted">{text}</p>
    </div>
  );
}
