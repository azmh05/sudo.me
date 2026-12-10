"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

// Pages opened from the "+ New" menu get "?new=1": open the add form,
// then tidy the address bar so a refresh doesn't open it again.
// Works when you're already on that page, too.
export function useOpenNewFromUrl(open: () => void) {
  const flag = useSearchParams().get("new");
  useEffect(() => {
    if (flag !== "1") return;
    const url = new URL(window.location.href);
    url.searchParams.delete("new");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flag]);
}
