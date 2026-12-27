import { useGetMany, useTranslate } from "ra-core";
import type { ReactNode } from "react";

import { CommandGroup, CommandItem } from "@/components/ui/command";

import { Avatar } from "../candidates/Avatar";
import { useRecentCandidates } from "../candidates/useRecentCandidates";
import type { Candidate } from "../types";

/**
 * The candidates viewed on this device lately, offered before the user types a
 * query, so the one looked up before a meeting is one tap away afterwards.
 * Renders `fallback` when there is none.
 */
export const RecentCandidatesGroup = ({
  onSelect,
  fallback,
}: {
  onSelect: (url: string) => void;
  fallback: ReactNode;
}) => {
  const translate = useTranslate();
  const ids = useRecentCandidates();
  const { data, isPending } = useGetMany<Candidate>(
    "candidates",
    { ids },
    { enabled: ids.length > 0 },
  );

  // getMany does not keep the order of ids, which is the order of views
  const candidates = ids
    .map((id) => data?.find((candidate) => candidate.id === id))
    .filter((candidate) => candidate != null);

  if (!ids.length || (!isPending && !candidates.length)) return fallback;

  return (
    <CommandGroup
      heading={translate("crm.search.recent_candidates")}
      className="[&_[cmdk-group-heading]]:text-sm"
    >
      {candidates.map((candidate) => (
        <CommandItem
          key={candidate.id}
          value={`recent_candidates.${candidate.id}`}
          onSelect={() => onSelect(`/candidates/${candidate.id}/show`)}
          className="text-base"
        >
          <Avatar record={candidate} width={25} height={25} />
          <span className="truncate">
            {candidate.first_name} {candidate.last_name}
          </span>
          {candidate.current_company ? (
            <span className="ml-auto shrink-0 text-sm text-muted-foreground">
              {candidate.current_company}
            </span>
          ) : null}
        </CommandItem>
      ))}
    </CommandGroup>
  );
};
