"use client";

import { useEffect, useState } from "react";

const NEON_MV_ID = "KGK2KZOFAPE";
// Chorus highlight (~0:57) — A2O LITE 'NEON' Official Video
const NEON_EMBED = `https://www.youtube.com/embed/${NEON_MV_ID}?start=57&autoplay=1&mute=1&loop=1&playlist=${NEON_MV_ID}&rel=0&modestbranding=1&playsinline=1`;

// The iframe is created only at the lg breakpoint, so phones never request the video.
export default function HeroVideo({ label, title }: { label: string; title: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setShow(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return (
    <div className="relative z-10 hidden w-full min-w-0 flex-1 lg:block lg:max-w-xl">
      <p className="mb-3 text-xs font-medium tracking-wide text-white/50">{label}</p>
      <div className="relative aspect-video w-full overflow-hidden bg-studio-charcoal shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
        {show && (
          <iframe
            src={NEON_EMBED}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        )}
      </div>
    </div>
  );
}
