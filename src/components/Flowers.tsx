import { cn } from "@/lib/utils";
import { LILY_PAIR, LILY_SINGLE, type Art } from "./flower-art";

// Decorative line-art lilies, soft blobs and sparkles (hidden from screen readers and print).

function LineArt({ art, className, strong = false }: { art: Art; className?: string; strong?: boolean }) {
  return (
    <svg viewBox={art.viewBox} aria-hidden className={cn("flower", strong && "flower-strong", className)}>
      {art.paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
      {art.anthers.map(([x, y, a, rx, ry], i) => (
        <ellipse key={`e${i}`} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${a} ${x} ${y})`} />
      ))}
    </svg>
  );
}

export function Lily({ className }: { className?: string }) {
  return <LineArt art={LILY_SINGLE} className={className} />;
}

// Four-point sparkle in soft terracotta.
export function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("pointer-events-none fill-[var(--spark)]", className)}>
      <path d="M12 0C12.6 7.2 16.8 11.4 24 12C16.8 12.6 12.6 16.8 12 24C11.4 16.8 7.2 12.6 0 12C7.2 11.4 11.4 7.2 12 0Z" />
    </svg>
  );
}

function Dot({ className }: { className?: string }) {
  return <span aria-hidden className={cn("pointer-events-none absolute size-1.5 rounded-full bg-[var(--spark)]", className)} />;
}

// The feature piece: two lilies over soft sand-coloured circles.
function FeatureBouquet({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none", className)}>
      <span className="absolute left-[18%] top-[16%] size-[46%] rounded-full bg-[var(--blob)]" />
      <span className="absolute left-[44%] top-[36%] size-[40%] rounded-[45%_55%_50%_50%] bg-[var(--blob)]" />
      <LineArt art={LILY_PAIR} strong className="relative w-full" />
    </div>
  );
}

// Everything around a page's content. Big lilies run off the edges; the extras only
// appear where there's room, so nothing sits behind text on smaller windows.
export function PageFlowers() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Feature: top right, beside the page title */}
      <FeatureBouquet className="absolute -top-6 right-[3%] hidden w-[230px] lg:block 2xl:right-[6%] 2xl:w-[270px]" />
      <Sparkle className="absolute right-[3%] top-10 hidden size-3.5 lg:block 2xl:right-[5%]" />
      <Sparkle className="absolute right-[19%] top-[150px] hidden size-2.5 lg:block 2xl:right-[22%]" />
      <Dot className="right-[21%] top-16 hidden lg:block 2xl:right-[24%]" />
      <Dot className="right-[2%] top-[210px] hidden size-1 lg:block" />

      {/* Left edge: a tall lily, cut off by the edge */}
      <Lily className="absolute -left-20 top-[26%] hidden w-[260px] rotate-[14deg] 2xl:block" />
      <Sparkle className="absolute left-[7%] top-[24%] hidden size-3 2xl:block" />
      <Dot className="left-[4%] top-[58%] hidden 2xl:block" />

      {/* Bottom left: a lily rising from the bottom edge */}
      <Lily className="absolute -bottom-16 -left-10 hidden w-[220px] -rotate-[10deg] md:block" />

      {/* Right edge, lower down, mirrored */}
      <Lily className="absolute -right-16 bottom-[6%] hidden w-[240px] -scale-x-100 rotate-[-12deg] xl:block" />
      <Sparkle className="absolute bottom-[34%] right-[6%] hidden size-3 xl:block" />
      <Dot className="bottom-[28%] right-[12%] hidden xl:block" />
      <Sparkle className="absolute bottom-[10%] left-[40%] hidden size-2.5 lg:block" />
    </div>
  );
}

// Small corner piece for the Today panel.
export function PanelFlower() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-64 overflow-hidden">
      <Lily className="absolute -bottom-14 -right-10 w-[190px] -scale-x-100 -rotate-6" />
      <Sparkle className="absolute bottom-40 left-8 size-3" />
      <Dot className="bottom-28 left-16" />
    </div>
  );
}
