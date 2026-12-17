"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { loginAction } from "@/app/actions/auth";
import { Brand } from "@/components/Brand";
import { cn } from "@/lib/utils";

// The lamp login: a dark room with a floor lamp. Pull its cord (drag it down, or press Enter) and
// the light comes on and the password box appears; pull again to turn it off. The cord is a small
// rope simulation, so it swings after each pull. The box takes the look of the chosen layout.

// Rope: fixed at the lamp (AX, AY), N pieces, L0 long when resting. SVG units (viewBox 860 × 900).
const AX = 468;
const AY = 318;
const N = 14;
const L0 = 150;
const PULL_TO_SWITCH = 24; // pull at least this far down to click the switch
const MAX_PULL = 70;

type Pt = { x: number; y: number; px: number; py: number };

function useRope() {
  const pts = useRef<Pt[]>(Array.from({ length: N + 1 }, (_, i) => ({ x: AX, y: AY + (L0 * i) / N, px: AX, py: AY + (L0 * i) / N })));
  const ext = useRef({ v: 0, vel: 0 }); // extra cord pulled out of the switch
  const grab = useRef<{ x: number; y: number } | null>(null);

  const step = useCallback((dt: number) => {
    const P = pts.current;
    const g = 1900;
    const e = ext.current;
    if (grab.current) {
      e.v = Math.max(0, grab.current.y - AY - L0);
      e.vel = 0;
    } else {
      // the switch's spring pulls the cord back in, with a little bounce
      e.vel += (-520 * e.v - 16 * e.vel) * dt;
      e.v += e.vel * dt;
    }
    for (let i = 1; i <= N; i++) {
      const p = P[i];
      const vx = (p.x - p.px) * 0.996;
      const vy = (p.y - p.py) * 0.996;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g * dt * dt * (i === N ? 1.3 : 1);
    }
    const seg = (L0 + e.v) / N;
    for (let k = 0; k < 16; k++) {
      P[0].x = AX;
      P[0].y = AY;
      if (grab.current) {
        P[N].x = grab.current.x;
        P[N].y = grab.current.y;
      }
      for (let i = 0; i < N; i++) {
        const a = P[i];
        const b = P[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        const df = (d - seg) / d;
        const held = grab.current && i + 1 === N;
        const wa = i === 0 ? 0 : held ? 1 : 0.5;
        const wb = i === 0 ? 1 : held ? 0 : i + 1 === N ? 0.35 : 0.5;
        const s = wa + wb || 1;
        a.x += (dx * df * wa) / s;
        a.y += (dy * df * wa) / s;
        b.x -= (dx * df * wb) / s;
        b.y -= (dy * df * wb) / s;
      }
    }
  }, []);

  const path = () => {
    const P = pts.current;
    let d = `M${P[0].x.toFixed(1)},${P[0].y.toFixed(1)}`;
    for (let i = 1; i < N; i++) {
      const mx = (P[i].x + P[i + 1].x) / 2;
      const my = (P[i].y + P[i + 1].y) / 2;
      d += ` Q${P[i].x.toFixed(1)},${P[i].y.toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
    }
    const a = P[N];
    const b = P[N - 1];
    d += ` L${a.x.toFixed(1)},${a.y.toFixed(1)}`;
    return { d, bead: `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) rotate(${((Math.atan2(a.y - b.y, a.x - b.x) * 180) / Math.PI - 90).toFixed(1)})` };
  };

  // A push sideways, as when a hand lets go of the cord.
  const kick = (dx: number) => {
    const P = pts.current;
    P[N].px = P[N].x - dx;
    P[N - 1].px = P[N - 1].x - dx * 0.55;
  };

  return { pts, grab, step, path, kick };
}

export function LampLogin({ name }: { name: string }) {
  const [ready, setReady] = useState(false);
  const [lampOff, setLampOff] = useState(false); // the owner turned the lamp login off in Settings
  const [lit, setLit] = useState(false);
  const [state, action, pending] = useActionState(loginAction, undefined);
  const rope = useRope();
  const svg = useRef<SVGSVGElement>(null);
  const cord = useRef<SVGPathElement>(null);
  const bead = useRef<SVGGElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const pullStart = useRef(0);
  const lastMove = useRef<{ x: number; t: number } | null>(null);
  const wake = useRef<() => void>(() => {});
  const now = useClock();

  useEffect(() => {
    setLampOff(localStorage.getItem("lampLogin") === "off");
    setReady(true);
  }, []);

  // Draw loop: runs while the cord moves, then rests.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let still = 0;
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const sub = 8;
      for (let i = 0; i < sub; i++) rope.step(dt / sub);
      const { d, bead: tr } = rope.path();
      cord.current?.setAttribute("d", d);
      bead.current?.setAttribute("transform", tr);
      const P = rope.pts.current[N];
      const moving = Math.abs(P.x - P.px) + Math.abs(P.y - P.py) > 0.02 || rope.grab.current;
      still = moving ? 0 : still + dt;
      raf = still > 1.5 ? 0 : requestAnimationFrame(tick);
    };
    wake.current = () => {
      if (!raf) {
        last = performance.now();
        still = 0;
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rope]);

  const toggle = useCallback(() => setLit((l) => !l), []);
  useEffect(() => {
    if (lit) window.setTimeout(() => input.current?.focus(), 350);
  }, [lit]);

  // Keyboard: Enter or Space pulls the cord for you.
  const autoPull = useCallback(() => {
    const P = rope.pts.current[N];
    const from = { x: P.x, y: P.y };
    rope.grab.current = { ...from };
    wake.current();
    const t0 = performance.now();
    const pull = () => {
      const k = Math.min(1, (performance.now() - t0) / 220);
      rope.grab.current = { x: from.x + 6 * k, y: from.y + 46 * k };
      if (k < 1) requestAnimationFrame(pull);
      else {
        rope.grab.current = null;
        rope.kick(9);
        toggle();
      }
    };
    requestAnimationFrame(pull);
  }, [rope, toggle]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!lit && (e.key === "Enter" || e.key === " ") && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        autoPull();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lit, autoPull]);

  const toSvg = (e: React.PointerEvent) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as Element).setPointerCapture(e.pointerId);
    const P = rope.pts.current[N];
    rope.grab.current = { x: P.x, y: P.y };
    pullStart.current = P.y;
    lastMove.current = { x: e.clientX, t: performance.now() };
    wake.current();
  };
  const onMove = (e: React.PointerEvent) => {
    if (!rope.grab.current) return;
    const p = toSvg(e);
    rope.grab.current = {
      x: Math.max(AX - 70, Math.min(AX + 70, p.x)),
      y: Math.max(AY + 40, Math.min(AY + L0 + MAX_PULL, p.y)),
    };
    lastMove.current = { x: e.clientX, t: performance.now() };
  };
  const onUp = () => {
    if (!rope.grab.current) return;
    const pulled = rope.grab.current.y - AY - L0;
    rope.grab.current = null;
    rope.kick(7);
    if (pulled >= PULL_TO_SWITCH) toggle();
    else if (Math.abs(rope.pts.current[N].y - pullStart.current) < 4) autoPull(); // a plain click pulls too
  };

  if (!ready) return <div className="fixed inset-0 z-50 bg-[#070605]" />;

  const on = lit || lampOff;
  const unlocking = pending;

  return (
    <div id="lamp-login" className="fixed inset-0 z-50 overflow-hidden bg-[#070605] text-[#f5efe6] [color-scheme:dark]">
      {/* Warm room light */}
      <div aria-hidden className={cn("absolute inset-0 transition-opacity duration-700", on ? "opacity-100" : "opacity-0")} style={{ background: "radial-gradient(ellipse 70% 80% at 28% 36%, #6a4426 0%, #2e1d11 35%, #120c08 72%, #0a0806 100%)" }} />

      {/* Top bar (Mac) or big clock (Widgets) */}
      <div className={cn("absolute inset-x-0 top-0 z-10 hidden h-8 items-center px-5 text-[13px] font-medium text-white/75 transition-opacity duration-700 mac:flex", on ? "opacity-100" : "opacity-40")}>
        <span className="[&_*]:!text-white/90 [&_span_span]:!text-[#0a84ff]"><Brand /></span>
        <span className="ml-auto tabular-nums">{now ? `${now.date}  ${now.time}` : ""}</span>
      </div>
      <div className={cn("absolute inset-x-0 top-[6vh] z-10 hidden text-center transition-opacity duration-700 widgets:block", on ? "opacity-100" : "opacity-30")}>
        <p className="text-[17px] font-semibold text-white/80 sm:text-[20px]">{now?.long ?? ""}</p>
        <p className="text-[64px] font-bold leading-none tracking-[-0.04em] text-white/95 tabular-nums sm:text-[96px]">{now?.clock ?? ""}</p>
      </div>

      <div className="relative grid h-full grid-rows-[1fr_auto] md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:grid-rows-1">
        {/* The lamp */}
        <div className="relative min-h-0">
          <svg ref={svg} viewBox="0 0 860 900" preserveAspectRatio="xMidYMax meet" className="absolute inset-0 size-full touch-none select-none" aria-hidden>
            <LampDefs />
            <g className={cn("transition-opacity duration-500", on ? "opacity-100" : "opacity-0")}>
              <path d="M370 172 L250 -60 L610 -60 L490 172Z" fill="url(#ll-up)" filter="url(#ll-b8)" />
              <path d="M322 312 L60 900 L800 900 L538 312Z" fill="url(#ll-cone)" filter="url(#ll-b8)" />
              <ellipse cx="430" cy="760" rx="420" ry="90" fill="url(#ll-floor)" />
            </g>
            <ellipse cx="445" cy="722" rx="120" ry="16" fill="#000" opacity=".7" filter="url(#ll-b8)" />
            <path d="M350 706 L350 716 A80 14 0 0 0 510 716 L510 706Z" fill="url(#ll-baseSide)" />
            <ellipse cx="430" cy="706" rx="80" ry="14" fill="url(#ll-baseTop)" />
            <ellipse cx="430" cy="703" rx="14" ry="4" fill="url(#ll-brass)" />
            <rect x="424.5" y="320" width="11" height="384" fill="url(#ll-pole)" />
            <rect x="420" y="520" width="20" height="16" rx="3" fill="url(#ll-brass)" />
            <rect x="421" y="318" width="18" height="12" rx="3" fill="url(#ll-brass)" />
            <path d="M430 318 L430 300 M404 312 Q430 250 456 312" stroke="url(#ll-brass)" strokeWidth="3" fill="none" />
            <ellipse cx="430" cy="172" rx="60" ry="10" fill="#0c0a08" />
            <ellipse cx="430" cy="172" rx="58" ry="9" fill="#ffe0b0" className={cn("transition-opacity duration-500", on ? "opacity-70" : "opacity-0")} />
            <path d={SHADE} fill="url(#ll-shadeOff)" />
            <path d={SHADE} fill="url(#ll-shadeOn)" className={cn("transition-opacity duration-500", on ? "opacity-100" : "opacity-0")} />
            <path d={SHADE} fill="url(#ll-shadeV)" />
            <g stroke="#000" strokeOpacity=".12">
              <path d="M395 180 L360 326" />
              <path d="M430 182 L430 330" />
              <path d="M465 180 L500 326" />
            </g>
            <path d="M370 172 A60 10 0 0 0 490 172" stroke="#6b6157" strokeWidth="2" fill="none" opacity=".8" />
            <ellipse cx="430" cy="312" rx="110" ry="18" fill="#141210" />
            <ellipse cx="430" cy="312" rx="108" ry="17" fill="url(#ll-under)" className={cn("transition-opacity duration-500", on ? "opacity-100" : "opacity-0")} />
            <path d="M320 312 A110 18 0 0 0 540 312" stroke="#7a6e62" strokeWidth="2.5" fill="none" opacity=".9" />
            <circle cx="430" cy="318" r="120" fill="url(#ll-bulb)" className={cn("transition-opacity duration-500", on ? "opacity-100" : "opacity-0")} />
            {!lampOff && (
              <>
                <path ref={cord} stroke="#a99272" strokeWidth="2" fill="none" strokeLinecap="round" />
                <g ref={bead}>
                  <rect x="-5" y="-2" width="10" height="17" rx="5" fill="url(#ll-bead)" />
                  {/* a big invisible handle, easy to grab */}
                  <circle
                    cx="0"
                    cy="6"
                    r="30"
                    fill="transparent"
                    className="cursor-grab active:cursor-grabbing"
                    onPointerDown={onDown}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerCancel={onUp}
                  />
                </g>
              </>
            )}
          </svg>
          {!lampOff && (
            <button
              type="button"
              onClick={autoPull}
              className={cn(
                "absolute bottom-[18%] left-1/2 ml-[60px] text-[14px] font-medium text-white/50 transition-opacity duration-500 hover:text-white/80 focus-visible:text-white md:bottom-[40%]",
                on ? "pointer-events-none opacity-0" : "opacity-100",
              )}
            >
              <span className="mr-2 inline-block h-px w-8 bg-white/40 align-middle" />
              Pull the cord
            </button>
          )}
        </div>

        {/* The password box */}
        <div className="flex items-center justify-center px-5 pb-10 md:pb-0 md:pr-[8vw]">
          <form
            action={action}
            aria-hidden={!on}
            className={cn(
              "w-full max-w-[380px] transition-all duration-700",
              on ? "translate-y-0 scale-100 opacity-100 blur-0 delay-200" : "pointer-events-none translate-y-4 scale-[0.97] opacity-0 blur-[6px]",
              // Widgets: a frosted widget card
              "widgets:rounded-[30px] widgets:bg-[#2a1f17]/65 widgets:p-6 widgets:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12),0_30px_80px_rgb(0_0_0/0.45)] widgets:backdrop-blur-2xl",
              "mac:text-center",
            )}
          >
            {/* Mac: picture, name and a round password field */}
            <div className="hidden mac:block">
              <div className="mx-auto grid size-24 place-items-center rounded-full bg-gradient-to-br from-[#5ac8fa] to-[#007aff] text-[40px] font-semibold text-white shadow-[0_10px_30px_rgb(0_0_0/0.4)]">
                {name.slice(0, 1).toUpperCase()}
              </div>
              <p className="mt-4 text-[22px] font-semibold">{name}</p>
            </div>
            {/* Widgets: lock icon and a greeting */}
            <div className="hidden widgets:block">
              <span className="grid size-11 place-items-center rounded-[13px] bg-white/10">
                <Lock className="size-5" strokeWidth={2} />
              </span>
              <p className="mt-3.5 text-[24px] font-bold tracking-[-0.025em]">Welcome back, {name}</p>
              <p className="mt-0.5 text-[14px] text-white/60">The light&apos;s on. Enter your password.</p>
            </div>

            <label htmlFor="lamp-password" className="sr-only">Password</label>
            <div className="relative mx-auto mt-5 mac:w-[260px] widgets:mt-5">
              <input
                ref={input}
                id="lamp-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                tabIndex={on ? 0 : -1}
                placeholder={unlocking ? "Unlocking…" : "Enter password"}
                className={cn(
                  "w-full text-[15px] text-white outline-none placeholder:text-white/55",
                  "mac:h-[38px] mac:rounded-full mac:border mac:border-white/20 mac:bg-white/15 mac:pl-4 mac:pr-11 mac:backdrop-blur-xl",
                  "widgets:h-12 widgets:rounded-[14px] widgets:border widgets:border-white/12 widgets:bg-black/25 widgets:px-4",
                )}
              />
              <button
                type="submit"
                disabled={pending}
                tabIndex={on ? 0 : -1}
                aria-label="Unlock"
                className="absolute right-[5px] top-1/2 hidden size-7 -translate-y-1/2 place-items-center rounded-full bg-white/25 text-white transition hover:bg-white/35 mac:grid"
              >
                <ArrowRight className="size-4" strokeWidth={2.4} />
              </button>
            </div>
            <button
              type="submit"
              disabled={pending}
              tabIndex={on ? 0 : -1}
              className="mt-3 hidden h-[50px] w-full place-items-center rounded-full bg-[#0a84ff] text-[15px] font-semibold text-white shadow-[0_10px_26px_rgb(10_132_255/0.35)] transition hover:opacity-90 widgets:grid"
            >
              {pending ? "Unlocking…" : "Unlock"}
            </button>

            {state?.error && (
              <p role="alert" className="mx-auto mt-3 max-w-[300px] rounded-lg bg-[#ff453a]/15 px-3 py-2 text-[13px] text-[#ff8a80]">
                {state.error}
              </p>
            )}
            {!lampOff && <p className="mt-4 text-[12px] text-white/55">Pull the cord again to turn the light off</p>}
          </form>
        </div>
      </div>

      {/* When you unlock, the light fills the room */}
      <div
        aria-hidden
        className={cn("pointer-events-none absolute inset-0 transition-all duration-700 ease-out", unlocking ? "scale-150 opacity-90" : "scale-100 opacity-0")}
        style={{ background: "radial-gradient(circle at 28% 36%, #fff1d8 0, #ffc98a 25%, transparent 70%)", transformOrigin: "28% 36%" }}
      />
    </div>
  );
}

const SHADE = "M370 172 L320 312 A110 18 0 0 0 540 312 L490 172 A60 10 0 0 1 370 172Z";

function LampDefs() {
  return (
    <defs>
      <linearGradient id="ll-shadeOff" x1="0" x2="1">
        <stop offset="0" stopColor="#15120f" />
        <stop offset=".3" stopColor="#3b352f" />
        <stop offset=".45" stopColor="#4a433b" />
        <stop offset=".8" stopColor="#211d19" />
        <stop offset="1" stopColor="#110f0d" />
      </linearGradient>
      <linearGradient id="ll-shadeOn" x1="0" x2="1">
        <stop offset="0" stopColor="#b9763e" />
        <stop offset=".3" stopColor="#ffd9a6" />
        <stop offset=".45" stopColor="#fff0d6" />
        <stop offset=".75" stopColor="#f0b06c" />
        <stop offset="1" stopColor="#9a5d2f" />
      </linearGradient>
      <linearGradient id="ll-shadeV" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#000" stopOpacity=".35" />
        <stop offset=".5" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#fff" stopOpacity=".08" />
      </linearGradient>
      <radialGradient id="ll-under" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#fff" />
        <stop offset=".35" stopColor="#ffe9c4" />
        <stop offset="1" stopColor="#e8a560" />
      </radialGradient>
      <linearGradient id="ll-pole" x1="0" x2="1">
        <stop offset="0" stopColor="#0d0c0b" />
        <stop offset=".35" stopColor="#55504a" />
        <stop offset=".5" stopColor="#8a847c" />
        <stop offset=".65" stopColor="#3a3632" />
        <stop offset="1" stopColor="#0d0c0b" />
      </linearGradient>
      <linearGradient id="ll-brass" x1="0" x2="1">
        <stop offset="0" stopColor="#3d2c14" />
        <stop offset=".4" stopColor="#c9a15e" />
        <stop offset=".55" stopColor="#f3d899" />
        <stop offset=".75" stopColor="#8a6630" />
        <stop offset="1" stopColor="#2f2210" />
      </linearGradient>
      <linearGradient id="ll-baseSide" x1="0" x2="1">
        <stop offset="0" stopColor="#0c0b0a" />
        <stop offset=".4" stopColor="#4a4540" />
        <stop offset=".55" stopColor="#6c665e" />
        <stop offset="1" stopColor="#0c0b0a" />
      </linearGradient>
      <radialGradient id="ll-baseTop" cx=".42" cy=".35" r=".7">
        <stop offset="0" stopColor="#5e5852" />
        <stop offset="1" stopColor="#1b1917" />
      </radialGradient>
      <radialGradient id="ll-bulb" cx="430" cy="318" r="120" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#fffaf0" />
        <stop offset=".15" stopColor="#ffe2b0" stopOpacity=".9" />
        <stop offset="1" stopColor="#ffb46a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="ll-cone" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffd59a" stopOpacity=".35" />
        <stop offset=".7" stopColor="#ffb46a" stopOpacity=".08" />
        <stop offset="1" stopColor="#ffb46a" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="ll-up" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#ffd59a" stopOpacity=".22" />
        <stop offset="1" stopColor="#ffb46a" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="ll-floor" cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#ffbf7a" stopOpacity=".45" />
        <stop offset=".6" stopColor="#ffb46a" stopOpacity=".1" />
        <stop offset="1" stopColor="#ffb46a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="ll-bead" cx=".35" cy=".3" r=".8">
        <stop offset="0" stopColor="#f6dca4" />
        <stop offset=".5" stopColor="#b48a4c" />
        <stop offset="1" stopColor="#4a3418" />
      </radialGradient>
      <filter id="ll-b8">
        <feGaussianBlur stdDeviation="8" />
      </filter>
    </defs>
  );
}

// The time for the top bar / clock, updated every half minute. Empty until the page has loaded.
function useClock() {
  const [now, setNow] = useState<{ date: string; time: string; long: string; clock: string } | null>(null);
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNow({
        date: d.toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "short" }),
        time: d.toLocaleTimeString("en-MY", { hour: "numeric", minute: "2-digit" }),
        long: d.toLocaleDateString("en-MY", { weekday: "long", day: "numeric", month: "long" }),
        clock: d.toLocaleTimeString("en-MY", { hour: "numeric", minute: "2-digit", hour12: false }),
      });
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
