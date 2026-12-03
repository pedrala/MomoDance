"use client";

import TutorialSection from "./TutorialSection";

/** The tutorial tab: just the tutorial video (with its move notes). */
export default function GroupBoard({
  groupId,
  canWrite,
  tutorial,
}: {
  groupId: number;
  canWrite: boolean;
  /** Most watched dance tutorial for the song, found automatically on the server. */
  tutorial?: { id: string; title: string | null; url: string | null } | null;
}) {
  return (
    <div className="mt-4">
      {tutorial && <TutorialSection groupId={groupId} canWrite={canWrite} tutorial={tutorial} />}
    </div>
  );
}
