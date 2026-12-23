"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

export type LayoutMode = "mac" | "widgets";
const Ctx = createContext<LayoutMode>("mac");

// `initial` comes from the "ui" cookie, so the server already draws the right layout.
export function LayoutModeProvider({ initial, children }: { initial: LayoutMode; children: React.ReactNode }) {
  return <Ctx.Provider value={initial}>{children}</Ctx.Provider>;
}

const read = (): LayoutMode => (document.documentElement.dataset.ui === "widgets" ? "widgets" : "mac");
function subscribe(onChange: () => void) {
  const seen = new MutationObserver(onChange);
  seen.observe(document.documentElement, { attributes: true, attributeFilter: ["data-ui"] });
  return () => seen.disconnect();
}

// The layout picked in Settings → Appearance. Updates at once when it's switched.
export function useLayoutMode(): LayoutMode {
  const initial = useContext(Ctx);
  return useSyncExternalStore(subscribe, read, () => initial);
}
