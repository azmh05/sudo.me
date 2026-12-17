import { cn } from "@/lib/utils";

// The app's name and logo: "zak.hub" in bold, with a blue dot.

export function BrandMark({ large = false }: { large?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center bg-accent font-brand font-bold text-accent-ink",
        large ? "size-14 rounded-2xl text-[24px]" : "size-[34px] rounded-[10px] text-[15px]",
      )}
    >
      z.
    </span>
  );
}

export function Brand({ large = false }: { large?: boolean }) {
  return (
    <span className={cn("font-brand font-extrabold leading-none tracking-[-0.03em] text-ink", large ? "text-[28px]" : "text-[19px]")}>
      zak<span className="text-accent">.</span>hub
    </span>
  );
}
