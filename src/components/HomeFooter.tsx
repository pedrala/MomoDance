"use client";

import { useEffect, useState } from "react";

/** On mobile the footer belongs to the home menu only, not the category section. */
export default function HomeFooter({ children }: { children: React.ReactNode }) {
  const [category, setCategory] = useState(false);

  useEffect(() => {
    const read = () => setCategory(window.location.hash === "#products");
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  return <div className={category ? "max-lg:hidden" : undefined}>{children}</div>;
}
