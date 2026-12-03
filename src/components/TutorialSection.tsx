"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import TutorialNotes from "./TutorialNotes";
import TutorialPlayer, { type TutorialControl } from "./TutorialPlayer";

/**
 * The tutorial video, its speed / repeat controls and the move notes under it.
 * The playback time lives here so only this section re-renders while the video plays.
 */
export default function TutorialSection({
  groupId,
  canWrite,
  tutorial,
}: {
  groupId: number;
  canWrite: boolean;
  tutorial: { id: string; title: string | null; url: string | null };
}) {
  const t = useTranslations("community");
  const controlRef = useRef<TutorialControl | null>(null);
  const [time, setTime] = useState(0);

  // Whole seconds are enough for the notes, and keep re-renders to about once a second.
  const onTime = useCallback((seconds: number) => setTime(Math.floor(seconds)), []);
  const onSeek = useCallback((seconds: number) => {
    controlRef.current?.seekTo(seconds);
    setTime(seconds);
  }, []);

  return (
    <section className="mb-4 overflow-hidden rounded-lg border border-studio-lavender/70 bg-white">
      <h2 className="px-4 pt-4 text-sm font-bold text-studio-charcoal md:px-5">
        {t("boardTutorialHeading")}
      </h2>
      <TutorialPlayer
        videoId={tutorial.id}
        title={tutorial.title ?? t("boardTutorialHeading")}
        onTime={onTime}
        controlRef={controlRef}
      />
      <TutorialNotes groupId={groupId} canWrite={canWrite} time={time} onSeek={onSeek} />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-studio-lavender/50 px-4 py-3 md:px-5">
        {tutorial.title && (
          <p className="min-w-0 flex-1 truncate text-sm text-studio-charcoal">{tutorial.title}</p>
        )}
        {tutorial.url && (
          <a
            href={tutorial.url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 text-xs font-medium text-studio-slate underline transition hover:text-pink-deep"
          >
            {t("boardTutorialOpen")}
          </a>
        )}
      </div>
    </section>
  );
}
