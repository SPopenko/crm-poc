import { format } from "date-fns";
import { difference, union } from "lodash";
import {
  type Identifier,
  RecordContextProvider,
  RecordRepresentation,
  useListContext,
  useLocaleState,
  useTimeout,
  useTranslate,
} from "ra-core";
import { type MouseEvent, useCallback, useRef } from "react";
import { Link } from "react-router";
import { ReferenceField } from "@/components/admin/reference-field";
import { TextField } from "@/components/admin/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { RotateCcw, StickyNote } from "lucide-react";
import { Badge } from "@/components/ui/badge";

import { Status } from "../misc/Status";
import { formatRelativeDate } from "../misc/RelativeDate";
import type { Candidate } from "../types";
import { Avatar } from "./Avatar";
import { TagsList } from "./TagsList";
import { getSearchTerms, highlight } from "../search/searchModel";
import {
  CANDIDATE_SEARCH_FILTER,
  type CandidateListRecord,
} from "../providers/commons/candidateSearch";

export const CandidateListContent = () => {
  const translate = useTranslate();
  const {
    data: candidates,
    error,
    isPending,
    onToggleItem,
    onSelect,
    selectedIds,
  } = useListContext<Candidate>();
  const lastSelected = useRef<Identifier | null>(null);

  // Handle shift+click to select a range of rows
  const handleToggleItem = useCallback(
    (id: Identifier, event: MouseEvent) => {
      if (!candidates) return;

      const ids = candidates.map((candidate) => candidate.id);
      const lastSelectedIndex = lastSelected.current
        ? ids.indexOf(lastSelected.current)
        : -1;

      if (event.shiftKey && lastSelectedIndex !== -1) {
        const index = ids.indexOf(id);
        const idsBetweenSelections = ids.slice(
          Math.min(lastSelectedIndex, index),
          Math.max(lastSelectedIndex, index) + 1,
        );

        const isClickedItemSelected = selectedIds?.includes(id);
        const newSelectedIds = isClickedItemSelected
          ? difference(selectedIds, idsBetweenSelections)
          : union(selectedIds, idsBetweenSelections);

        onSelect?.(newSelectedIds);
      } else {
        onToggleItem(id);
      }

      lastSelected.current = id;
    },
    [candidates, selectedIds, onSelect, onToggleItem],
  );

  if (isPending) {
    return <Skeleton className="w-full h-9" />;
  }

  if (error) {
    return null;
  }

  return (
    <div className="md:divide-y">
      {candidates.map((candidate) => (
        <RecordContextProvider key={candidate.id} value={candidate}>
          <CandidateItemContent
            candidate={candidate}
            handleToggleItem={handleToggleItem}
          />
        </RecordContextProvider>
      ))}

      {candidates.length === 0 && (
        <div className="p-4">
          <div className="text-muted-foreground">
            {translate("resources.candidates.empty.title", {})}
          </div>
        </div>
      )}
    </div>
  );
};

const CandidateItemContent = ({
  candidate,
  handleToggleItem,
}: {
  candidate: Candidate;
  handleToggleItem: (id: Identifier, event: MouseEvent) => void;
}) => {
  const translate = useTranslate();
  const [locale = "en"] = useLocaleState();
  const { selectedIds } = useListContext<Candidate>();
  const lastActivity = candidate.last_seen
    ? formatRelativeDate(candidate.last_seen, locale)
    : null;

  return (
    <div className="flex flex-row items-center pl-2 pr-4 py-2 hover:bg-muted transition-colors first:rounded-t-xl last:rounded-b-xl">
      <div
        className="px-4 py-3 flex items-center cursor-pointer"
        onClick={(e) => handleToggleItem(candidate.id, e)}
      >
        <Checkbox
          className="cursor-pointer"
          checked={selectedIds.includes(candidate.id)}
        />
      </div>
      <Link
        to={`/candidates/${candidate.id}/show`}
        className="flex-1 flex flex-row gap-4 items-center min-w-0"
      >
        <Avatar />
        <div className="flex-1 min-w-0">
          <div className="font-medium flex items-center gap-2">
            {`${candidate.first_name} ${candidate.last_name ?? ""}`}
            <Status status={candidate.status} />
          </div>
          <CandidateHeadline candidate={candidate} />
          <div className="flex flex-wrap items-center gap-1 mt-1">
            <SkillChips skills={candidate.skills} />
            <TagsList />
          </div>
          {(candidate as CandidateListRecord).search_snippet && (
            <SearchSnippet
              snippet={(candidate as CandidateListRecord).search_snippet!}
            />
          )}
        </div>
        <div className="text-right ml-4 shrink-0 text-sm text-muted-foreground flex flex-col items-end gap-1">
          <AvailabilityBadge availableFrom={candidate.available_from} />
          {candidate.active_applications ? (
            <span>
              {translate("crm.candidates.active_applications", {
                _: "%{smart_count} active application |||| %{smart_count} active applications",
                smart_count: candidate.active_applications,
              })}
            </span>
          ) : null}
          {lastActivity && (
            <span title={candidate.last_seen}>
              {translate("crm.common.last_activity_with_date", {
                date: lastActivity,
              })}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
};

const AvailabilityBadge = ({
  availableFrom,
}: {
  availableFrom?: string | null;
}) => {
  const translate = useTranslate();
  if (!availableFrom) return null;
  const isNow = availableFrom <= format(new Date(), "yyyy-MM-dd");
  return (
    <Badge variant={isNow ? "default" : "secondary"} className="font-normal">
      {isNow
        ? translate("crm.candidates.available_now", { _: "Available now" })
        : translate("crm.candidates.available_from", {
            date: availableFrom,
            _: `Available from ${availableFrom}`,
          })}
    </Badge>
  );
};

const MAX_SKILL_CHIPS = 4;

/** "ID · civilian vacancy · city", falling back to the v1 title and location */
export const CandidateHeadline = ({ candidate }: { candidate: Candidate }) => {
  const parts = [
    candidate.candidate_code,
    candidate.civilian_job ?? candidate.title,
    candidate.city ?? candidate.location,
  ].filter(Boolean);
  if (!parts.length) return null;
  return (
    <div className="text-sm text-muted-foreground truncate">
      {parts.join(" · ")}
    </div>
  );
};

export const SkillChips = ({ skills }: { skills?: string[] | null }) => {
  if (!skills?.length) return null;
  const hidden = skills.length - MAX_SKILL_CHIPS;
  return (
    <>
      {skills.slice(0, MAX_SKILL_CHIPS).map((skill) => (
        <Badge key={skill} variant="outline" className="font-normal">
          {skill}
        </Badge>
      ))}
      {hidden > 0 && (
        <span className="text-xs text-muted-foreground">+{hidden}</span>
      )}
    </>
  );
};

/** The note excerpt that matched the search, terms highlighted */
const SearchSnippet = ({ snippet }: { snippet: string }) => {
  const { filterValues } = useListContext<Candidate>();
  const terms = getSearchTerms(
    String(filterValues?.[CANDIDATE_SEARCH_FILTER] ?? ""),
  );
  return (
    <div className="text-xs text-muted-foreground mt-1 flex gap-1 items-start">
      <StickyNote className="size-3 mt-0.5 shrink-0" />
      <span className="line-clamp-2">
        {highlight(snippet, terms).map((part, index) =>
          part.isMatch ? (
            <mark key={index} className="bg-yellow-200 dark:bg-yellow-800">
              {part.text}
            </mark>
          ) : (
            <span key={index}>{part.text}</span>
          ),
        )}
      </span>
    </div>
  );
};

export const CandidateListContentMobile = () => {
  const translate = useTranslate();
  const {
    data: candidates,
    error,
    isPending,
    refetch,
  } = useListContext<Candidate>();
  const oneSecondHasPassed = useTimeout(1000);

  if (isPending) {
    if (!oneSecondHasPassed) {
      return null;
    }
    return (
      <>
        {[...Array(5)].map((_, index) => (
          <div
            key={index}
            className="flex flex-row items-center py-2 hover:bg-muted transition-colors first:rounded-t-xl last:rounded-b-xl"
          >
            <div className="flex flex-row gap-4 items-center mr-4">
              <Skeleton className="w-10 h-10 rounded-full" />
            </div>
            <div className="flex-1 min-w-0">
              <Skeleton className="w-32 h-5 mb-2" />
              <Skeleton className="w-48 h-4" />
            </div>
          </div>
        ))}
      </>
    );
  }

  if (error && !candidates) {
    return (
      <div className="p-4">
        <div className="text-center text-muted-foreground mb-4">
          {translate("resources.candidates.list.error_loading")}
        </div>
        <div className="text-center mt-2">
          <Button
            onClick={() => {
              refetch();
            }}
          >
            <RotateCcw />
            {translate("crm.common.retry")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="md:divide-y">
      {candidates.map((candidate) => (
        <RecordContextProvider key={candidate.id} value={candidate}>
          <CandidateItemContentMobile candidate={candidate} />
        </RecordContextProvider>
      ))}
      {candidates.length === 0 && (
        <div className="p-4">
          <div className="text-muted-foreground">
            {translate("resources.candidates.empty.title")}
          </div>
        </div>
      )}
    </div>
  );
};

const CandidateItemContentMobile = ({
  candidate,
}: {
  candidate: Candidate;
}) => {
  const translate = useTranslate();
  return (
    <Link
      to={`/candidates/${candidate.id}/show`}
      className="flex flex-row gap-4 items-center py-2 hover:bg-muted transition-colors"
    >
      <Avatar />
      <div className="flex flex-col grow justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex justify-between">
            <div className="font-medium">
              <RecordRepresentation />
            </div>
            <Status status={candidate.status} />
          </div>
          <div className="text-sm text-muted-foreground">
            <div className="flex flex-col gap-1">
              <span>
                {candidate.title && candidate.unit_id != null
                  ? `${translate("resources.candidates.position_at", {
                      title: candidate.title,
                    })} `
                  : candidate.title}
                {candidate.unit_id != null && (
                  <ReferenceField
                    source="unit_id"
                    reference="units"
                    link={false}
                  >
                    <TextField source="name" />
                  </ReferenceField>
                )}
              </span>
              {candidate.nb_tasks ? (
                <span>
                  {translate("crm.common.task_count", {
                    smart_count: candidate.nb_tasks,
                  })}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
};
