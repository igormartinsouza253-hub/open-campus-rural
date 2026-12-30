"use client";

import { useEffect } from "react";

export function ScrollActivity() {
  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const root = document.documentElement;

    function showScrollbar() {
      root.classList.add("is-scrolling");
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => root.classList.remove("is-scrolling"), 700);
    }

    window.addEventListener("scroll", showScrollbar, { capture: true, passive: true });
    window.addEventListener("wheel", showScrollbar, { passive: true });
    document.addEventListener("touchmove", showScrollbar, { passive: true });

    return () => {
      if (hideTimer) clearTimeout(hideTimer);
      root.classList.remove("is-scrolling");
      window.removeEventListener("scroll", showScrollbar, true);
      window.removeEventListener("wheel", showScrollbar);
      document.removeEventListener("touchmove", showScrollbar);
    };
  }, []);

  return null;
}
