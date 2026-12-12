import { cn } from "@/lib/utils";

// The app's name and logo: "zak.hub" in Manrope Bold, with an orange dot.

export function BrandMark({ large = false }: { large?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center bg-accent font-brand font-bold text-accent-ink",
        large ? "size-14 rounded-2xl text-[24px]" : "size-[38px] rounded-[11px] text-[17px]",
      )}
    >
      z.
    </span>
  );
}

export function Brand({ large = false }: { large?: boolean }) {
  return (
    <span className={cn("font-brand font-bold leading-none tracking-[-0.02em] text-ink", large ? "text-[28px]" : "text-[21px]")}>
      zak<span className="text-accent">.</span>hub
    </span>
  );
}
