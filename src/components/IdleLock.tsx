"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Lock, Music2, Pause, Play } from "lucide-react";
import { useMusic } from "@/components/music/MusicProvider";
import { FormError } from "@/components/Modal";
import { lockState } from "@/lib/lock-state";

const LAST_USE = "lastUse";

// Locks the Hub after `minutes` without any mouse, keyboard, touch or scroll activity
// (or after the tab was in the background that long). You are signed out, but the page
// stays where it is behind a lock screen, so a song that is playing keeps playing.
export function IdleLock({ minutes }: { minutes: number }) {
  const last = useRef(Date.now());
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!minutes || locked) return;
    const limit = minutes * 60_000;
    // Tabs share the time of the last use, so a forgotten tab doesn't sign you out of the one you're typing in.
    let shared = 0;
    const bump = () => {
      last.current = Date.now();
      if (last.current - shared < 5_000) return;
      shared = last.current;
      try {
        localStorage.setItem(LAST_USE, String(shared));
      } catch {}
    };
    bump();
    const check = () => {
      try {
        last.current = Math.max(last.current, Math.min(Date.now(), Number(localStorage.getItem(LAST_USE)) || 0));
      } catch {}
      if (Date.now() - last.current < limit) return;
      lockState.locked = true;
      setLocked(true);
      void fetch("/login/lock", { method: "POST" }).catch(() => {});
    };
    const events = ["mousemove", "keydown", "pointerdown", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(check, 15_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, [minutes, locked]);

  // Keep the page behind the lock screen out of reach of the keyboard.
  useEffect(() => {
    const shell = document.getElementById("app-shell");
    if (shell) shell.inert = locked;
  }, [locked]);

  if (!locked) return null;
  return (
    <LockScreen
      onUnlocked={() => {
        lockState.locked = false;
        setLocked(false);
      }}
    />
  );
}

function LockScreen({ onUnlocked }: { onUnlocked(): void }) {
  const music = useMusic();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A real pop-up, so it also covers (and hides) any form that was left open. The form keeps what was typed.
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/login/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) return setError(data.error ?? "Could not unlock. Try again.");
      onUnlocked();
      router.refresh(); // reload the page's data with the new sign-in
    } catch {
      setError("Could not reach the Hub. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={ref}
      aria-label="Locked"
      onCancel={(e) => e.preventDefault()}
      onClose={() => ref.current?.showModal()}
      className="fixed inset-0 z-[200] m-0 grid h-dvh max-h-none w-full max-w-none place-items-center border-0 bg-bg px-6 text-ink widgets:[background:var(--wall)]"
    >
      <div className="anim-up w-full max-w-[340px] text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full border border-line">
          <Lock className="size-5 text-muted" strokeWidth={1.75} />
        </div>
        <h1 className="mt-5 text-[22px] font-medium tracking-[-0.02em]">Locked</h1>
        <p className="mt-1 text-[13.5px] text-muted">zak.hub was left idle. Enter your password to continue.</p>
        <form onSubmit={submit} className="mt-6 space-y-3 text-left">
          <input name="password" type="password" autoFocus autoComplete="current-password" required aria-label="Password" placeholder="Password" className="input w-full" />
          {error && <FormError message={error} />}
          <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? "Unlocking…" : "Unlock"}</button>
        </form>
        {music.current && (
          <div className="mt-8 flex items-center gap-3 border-t border-line pt-5 text-left">
            <Music2 className="size-4 shrink-0 text-faint" strokeWidth={1.75} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px]">{music.current.title}</p>
              <p className="truncate text-[12px] text-muted">{music.playing ? "Still playing" : "Paused"}</p>
            </div>
            <button type="button" onClick={music.toggle} aria-label={music.playing ? "Pause" : "Play"} className="grid size-9 place-items-center rounded-full border border-line hover:bg-subtle">
              {music.playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
