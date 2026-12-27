import { useEffect } from "react";
import { useRecordContext, useStore } from "ra-core";
import type { Identifier } from "ra-core";

export const RECENT_CANDIDATES_STORE_KEY = "candidates.recentlyViewed";
const MAX_RECENT_CANDIDATES = 5;
export const RECENT_PERIOD = 24 * 60 * 60 * 1000; // one day

export type RecentCandidateView = { id: Identifier; viewedAt: number };

const NO_VIEWS: RecentCandidateView[] = [];

export const useRecentCandidates = () => {
  const [views] = useStore<RecentCandidateView[]>(
    RECENT_CANDIDATES_STORE_KEY,
    NO_VIEWS,
  );
  const since = Date.now() - RECENT_PERIOD;
  return views
    .filter((view) => view.viewedAt > since)
    .slice(0, MAX_RECENT_CANDIDATES)
    .map((view) => view.id);
};

export const useTrackRecentCandidate = () => {
  const record = useRecordContext();
  const [, setViews] = useStore<RecentCandidateView[]>(
    RECENT_CANDIDATES_STORE_KEY,
    NO_VIEWS,
  );
  const id = record?.id;

  useEffect(() => {
    if (id == null) return;
    setViews((views) => [
      { id, viewedAt: Date.now() },
      ...views
        .filter((view) => view.id !== id)
        .slice(0, MAX_RECENT_CANDIDATES - 1),
    ]);
  }, [id, setViews]);
};
