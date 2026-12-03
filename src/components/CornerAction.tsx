"use client";

import { useEffect, useState, type ReactNode } from "react";

const GAP = 20;

/**
 * Fixed corner control. On desktop it stays above the footer instead of covering it,
 * unless `fixedBottom` pins it to the bottom-right corner at all times.
 */
export default function CornerAction({
  children,
  fixedBottom = false,
}: {
  children: ReactNode;
  fixedBottom?: boolean;
}) {
  const [bottom, setBottom] = useState<number | null>(null);

  useEffect(() => {
    const update = () => {
      const desktop = window.matchMedia("(min-width: 1024px)").matches;
      if (!desktop) {
        setBottom(null);
        return;
      }
      if (fixedBottom) {
        setBottom(GAP);
        return;
      }
      const footer = document.querySelector("footer");
      const hidden = !footer || getComputedStyle(footer).display === "none";
      if (hidden) {
        setBottom(GAP);
        return;
      }
      const top = footer.getBoundingClientRect().top;
      setBottom(top < window.innerHeight ? window.innerHeight - top + GAP : GAP);
    };

    update();
    const footer = document.querySelector("footer");
    const observer = footer ? new ResizeObserver(update) : null;
    observer?.observe(footer as Element);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [fixedBottom]);

  return (
    <div
      className="fixed bottom-[6.25rem] right-4 z-40 lg:right-5"
      style={bottom == null ? undefined : { bottom }}
    >
      {children}
    </div>
  );
}
