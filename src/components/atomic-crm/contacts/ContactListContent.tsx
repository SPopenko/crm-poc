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
import type { Contact } from "../types";
import { Avatar } from "./Avatar";
import { TagsList } from "./TagsList";
import { getSearchTerms, highlight } from "../search/searchModel";
import {
  CANDIDATE_SEARCH_FILTER,
  type CandidateListRecord,
} from "../providers/commons/candidateSearch";

export const ContactListContent = () => {
  const translate = useTranslate();
  const {
    data: contacts,
    error,
    isPending,
    onToggleItem,
    onSelect,
    selectedIds,
  } = useListContext<Contact>();
  const lastSelected = useRef<Identifier | null>(null);

  // Handle shift+click to select a range of rows
  const handleToggleItem = useCallback(
    (id: Identifier, event: MouseEvent) => {
      if (!contacts) return;

      const ids = contacts.map((contact) => contact.id);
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
    [contacts, selectedIds, onSelect, onToggleItem],
  );

  if (isPending) {
    return <Skeleton className="w-full h-9" />;
  }

  if (error) {
    return null;
  }

  return (
    <div className="md:divide-y">
      {contacts.map((contact) => (
        <RecordContextProvider key={contact.id} value={contact}>
          <ContactItemContent
            contact={contact}
            handleToggleItem={handleToggleItem}
          />
        </RecordContextProvider>
      ))}

      {contacts.length === 0 && (
        <div className="p-4">
          <div className="text-muted-foreground">
            {translate("resources.contacts.empty.title", {})}
          </div>
        </div>
      )}
    </div>
  );
};

const ContactItemContent = ({
  contact,
  handleToggleItem,
}: {
  contact: Contact;
  handleToggleItem: (id: Identifier, event: MouseEvent) => void;
}) => {
  const translate = useTranslate();
  const [locale = "en"] = useLocaleState();
  const { selectedIds } = useListContext<Contact>();
  const lastActivity = contact.last_seen
    ? formatRelativeDate(contact.last_seen, locale)
    : null;

  return (
    <div className="flex flex-row items-center pl-2 pr-4 py-2 hover:bg-muted transition-colors first:rounded-t-xl last:rounded-b-xl">
      <div
        className="px-4 py-3 flex items-center cursor-pointer"
        onClick={(e) => handleToggleItem(contact.id, e)}
      >
        <Checkbox
          className="cursor-pointer"
          checked={selectedIds.includes(contact.id)}
        />
      </div>
      <Link
        to={`/contacts/${contact.id}/show`}
        className="flex-1 flex flex-row gap-4 items-center min-w-0"
      >
        <Avatar />
        <div className="flex-1 min-w-0">
          <div className="font-medium flex items-center gap-2">
            {`${contact.first_name} ${contact.last_name ?? ""}`}
            <Status status={contact.status} />
          </div>
          <CandidateHeadline contact={contact} />
          <div className="flex flex-wrap items-center gap-1 mt-1">
            <SkillChips skills={contact.skills} />
            <TagsList />
          </div>
          {(contact as CandidateListRecord).search_snippet && (
            <SearchSnippet
              snippet={(contact as CandidateListRecord).search_snippet!}
            />
          )}
        </div>
        <div className="text-right ml-4 shrink-0 text-sm text-muted-foreground flex flex-col items-end gap-1">
          <AvailabilityBadge availableFrom={contact.available_from} />
          {contact.active_applications ? (
            <span>
              {translate("crm.candidates.active_applications", {
                _: "%{smart_count} active application |||| %{smart_count} active applications",
                smart_count: contact.active_applications,
              })}
            </span>
          ) : null}
          {lastActivity && (
            <span title={contact.last_seen}>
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

/** "ID · civilian job · city", falling back to the v1 title and location */
export const CandidateHeadline = ({ contact }: { contact: Contact }) => {
  const parts = [
    contact.candidate_code,
    contact.civilian_job ?? contact.title,
    contact.city ?? contact.location,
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
  const { filterValues } = useListContext<Contact>();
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

export const ContactListContentMobile = () => {
  const translate = useTranslate();
  const {
    data: contacts,
    error,
    isPending,
    refetch,
  } = useListContext<Contact>();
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

  if (error && !contacts) {
    return (
      <div className="p-4">
        <div className="text-center text-muted-foreground mb-4">
          {translate("resources.contacts.list.error_loading")}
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
      {contacts.map((contact) => (
        <RecordContextProvider key={contact.id} value={contact}>
          <ContactItemContentMobile contact={contact} />
        </RecordContextProvider>
      ))}
      {contacts.length === 0 && (
        <div className="p-4">
          <div className="text-muted-foreground">
            {translate("resources.contacts.empty.title")}
          </div>
        </div>
      )}
    </div>
  );
};

const ContactItemContentMobile = ({ contact }: { contact: Contact }) => {
  const translate = useTranslate();
  return (
    <Link
      to={`/contacts/${contact.id}/show`}
      className="flex flex-row gap-4 items-center py-2 hover:bg-muted transition-colors"
    >
      <Avatar />
      <div className="flex flex-col grow justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex justify-between">
            <div className="font-medium">
              <RecordRepresentation />
            </div>
            <Status status={contact.status} />
          </div>
          <div className="text-sm text-muted-foreground">
            <div className="flex flex-col gap-1">
              <span>
                {contact.title && contact.company_id != null
                  ? `${translate("resources.contacts.position_at", {
                      title: contact.title,
                    })} `
                  : contact.title}
                {contact.company_id != null && (
                  <ReferenceField
                    source="company_id"
                    reference="companies"
                    link={false}
                  >
                    <TextField source="name" />
                  </ReferenceField>
                )}
              </span>
              {contact.nb_tasks ? (
                <span>
                  {translate("crm.common.task_count", {
                    smart_count: contact.nb_tasks,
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
