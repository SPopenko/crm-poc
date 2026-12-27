import { tagLabel } from "../tags/tagLabel";
import { useTags } from "../tags/useTags";
import {
  CalendarClock,
  Flag,
  CircleX,
  Code,
  MapPin,
  Megaphone,
  Tag,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  FilterLiveForm,
  useGetIdentity,
  useGetList,
  useListContext,
  useTranslate,
} from "ra-core";
import { useState } from "react";
import { SearchInput } from "@/components/admin/search-input";
import { ToggleFilterButton } from "@/components/admin/toggle-filter-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { FilterCategory } from "../filters/FilterCategory";
import { Status } from "../misc/Status";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { ResponsiveFilters } from "../misc/ResponsiveFilters";
import { useIsMobile } from "@/hooks/use-mobile";
import { ActiveFilterButton } from "../misc/ActiveFilterButton";
import { AccountManagerFilter } from "../staff/AccountManagerInput";
import { CANDIDATE_SEARCH_FILTER } from "../providers/commons/candidateSearch";
import type { Tag as TagRecord } from "../types";
import {
  AVAILABILITY_FILTER,
  AVAILABILITY_WINDOWS,
  CITIZENSHIP_FILTERS,
  LOCATION_FILTER,
  SKILLS_FILTER,
  availabilityFilter,
  parseSkillsFilterValue,
  toggleSkillFilter,
} from "./CandidateListFilterValues";

const TOP_SKILLS = 10;

const buttonClassName = "w-auto md:w-full justify-between h-10 md:h-8";

export const CandidateListFilter = () => {
  const { candidateStatuses, candidateSources } = useConfigurationContext();
  const isMobile = useIsMobile();
  const { identity } = useGetIdentity();
  const translate = useTranslate();
  const { data: tags } = useTags();
  const size = isMobile ? "lg" : undefined;

  return (
    <ResponsiveFilters
      // on mobile, the header's global search replaces the list search
      searchInput={
        isMobile
          ? undefined
          : {
              source: CANDIDATE_SEARCH_FILTER,
              placeholder: translate("crm.candidates.search", {
                _: "Search name, ID, skills, resumes, notes...",
              }),
            }
      }
    >
      <FilterCategory
        label={translate("crm.candidates.filters.skills", { _: "Skills" })}
        icon={<Code />}
      >
        <SkillsFilter />
      </FilterCategory>

      <FilterCategory
        label={translate("crm.candidates.filters.location", { _: "Location" })}
        icon={<MapPin />}
      >
        <FilterLiveForm>
          <SearchInput
            source={LOCATION_FILTER}
            placeholder={translate("crm.candidates.location_placeholder", {
              _: "City or country",
            })}
          />
        </FilterLiveForm>
      </FilterCategory>

      <FilterCategory
        label={translate("crm.candidates.filters.citizenship", {
          _: "Citizenship",
        })}
        icon={<Flag />}
      >
        {(["ukrainian", "foreign"] as const).map((key) => (
          <ToggleFilterButton
            key={key}
            className={buttonClassName}
            label={translate(`crm.candidates.filters.citizenship_${key}`, {
              _: key === "ukrainian" ? "Ukrainian" : "Foreign",
            })}
            value={CITIZENSHIP_FILTERS[key]}
            size={size}
          />
        ))}
      </FilterCategory>

      <FilterCategory
        label={translate("crm.candidates.filters.availability", {
          _: "Availability",
        })}
        icon={<CalendarClock />}
      >
        {AVAILABILITY_WINDOWS.map(({ days, key, label }) => (
          <ToggleFilterButton
            key={days}
            className={buttonClassName}
            label={translate(`crm.candidates.filters.availability_${key}`, {
              _: label,
            })}
            value={availabilityFilter(days)}
            size={size}
          />
        ))}
      </FilterCategory>

      <FilterCategory
        label="resources.notes.fields.status"
        icon={<TrendingUp />}
      >
        {candidateStatuses.map((status) => (
          <ToggleFilterButton
            key={status.value}
            className={buttonClassName}
            label={
              <span>
                {status.label} <Status status={status.value} />
              </span>
            }
            value={{ status: status.value }}
            size={size}
          />
        ))}
      </FilterCategory>

      <FilterCategory
        label={translate("crm.candidates.filters.source", { _: "Source" })}
        icon={<Megaphone />}
      >
        {candidateSources.map((source) => (
          <ToggleFilterButton
            key={source.value}
            className={buttonClassName}
            label={source.label}
            value={{ source: source.value }}
            size={size}
          />
        ))}
      </FilterCategory>

      <FilterCategory label="resources.candidates.filters.tags" icon={<Tag />}>
        {/* every tag is listed: scroll them rather than push down the rest */}
        <div className="flex md:flex-col flex-wrap md:flex-nowrap items-start w-full max-h-64 overflow-y-auto">
          {tags?.map((record) => (
            <ToggleFilterButton
              className={buttonClassName}
              key={record.id}
              label={<TagBadge tag={record} />}
              value={{ "tags@cs": `{${record.id}}` }}
              size={size}
            />
          ))}
        </div>
      </FilterCategory>

      <FilterCategory
        label={translate("crm.candidates.filters.recruiter", {
          _: "Recruiter",
        })}
        icon={<Users />}
      >
        <ToggleFilterButton
          className="w-auto md:w-full max-w-full justify-between h-10 md:h-8"
          label="crm.common.me"
          value={{ staff_id: identity?.id }}
          size={size}
        />
        <AccountManagerFilter
          className="w-auto md:w-full max-w-full justify-between h-10 md:h-8"
          size={size}
        />
      </FilterCategory>
    </ResponsiveFilters>
  );
};

const TagBadge = ({ tag }: { tag: TagRecord }) => {
  const translate = useTranslate();
  return (
    <Badge
      variant="secondary"
      className="text-black text-sm md:text-xs font-normal cursor-pointer"
      style={{ backgroundColor: tag.color }}
    >
      {tagLabel(tag.name, translate)}
    </Badge>
  );
};

/**
 * Multi-select: the 10 most common skills, plus a search over every skill.
 * Selected skills combine with AND, like Postgres `skills @> {...}`.
 */
const SkillsFilter = () => {
  const { filterValues, setFilters } = useListContext();
  const translate = useTranslate();
  const [skillSearch, setSkillSearch] = useState("");
  const selected = parseSkillsFilterValue(filterValues[SKILLS_FILTER]);
  const needle = skillSearch.trim();
  // counted and searched in the database, so no skill is left out
  const { data: found = [] } = useGetList<{ id: string }>("candidate_skills", {
    filter: needle ? { "id@ilike": needle } : {},
    pagination: { page: 1, perPage: TOP_SKILLS },
    sort: { field: "rank", order: "ASC" },
  });
  const shown = found.map((skill) => skill.id);
  // keep selected skills visible, so they can be unselected
  const skills = [
    ...selected.filter((skill) => !shown.includes(skill)),
    ...shown.slice(0, TOP_SKILLS),
  ];

  return (
    <div className="flex flex-col gap-1 w-full">
      <div className="flex flex-wrap gap-1">
        {skills.map((skill) => {
          const isSelected = selected.includes(skill);
          return (
            <Button
              key={skill}
              type="button"
              size="sm"
              variant={isSelected ? "secondary" : "ghost"}
              className="h-7 px-2 cursor-pointer"
              aria-pressed={isSelected}
              onClick={() => setFilters(toggleSkillFilter(filterValues, skill))}
            >
              {skill}
              {isSelected && <CircleX className="opacity-50" />}
            </Button>
          );
        })}
      </div>
      <Input
        value={skillSearch}
        onChange={(event) => setSkillSearch(event.target.value)}
        placeholder={translate("crm.candidates.more_skills", {
          _: "More skills...",
        })}
        aria-label="Search skills"
        className="h-8 mt-1"
      />
    </div>
  );
};

// A saved filter keeps the date it was set on: name the window it still matches

export const CandidateListFilterSummary = () => {
  const { candidateStatuses, candidateSources } = useConfigurationContext();
  const { identity } = useGetIdentity();
  const { data: tags } = useTags();
  const translate = useTranslate();
  const { filterValues, setFilters } = useListContext();
  const hasFilters = !!Object.entries(filterValues || {}).filter(
    ([key]) => key !== CANDIDATE_SEARCH_FILTER && key !== "q",
  ).length;

  if (!hasFilters) {
    return null;
  }
  const className = "w-auto justify-between h-8";

  return (
    <div className="flex flex-wrap items-start mb-4 gap-1">
      {parseSkillsFilterValue(filterValues[SKILLS_FILTER]).map((skill) => (
        <Button
          key={skill}
          variant="secondary"
          size="sm"
          className={className}
          onClick={() => setFilters(toggleSkillFilter(filterValues, skill))}
        >
          {skill}
          <CircleX className="opacity-50" />
        </Button>
      ))}
      {filterValues[LOCATION_FILTER] ? (
        <ActiveFilterButton
          className={className}
          label={String(filterValues[LOCATION_FILTER])}
          value={{ [LOCATION_FILTER]: filterValues[LOCATION_FILTER] }}
        />
      ) : null}
      {filterValues[AVAILABILITY_FILTER] ? (
        <ActiveFilterButton
          className={className}
          label={translate("crm.candidates.filters.available_by", {
            date: String(filterValues[AVAILABILITY_FILTER]),
            _: `Available by ${String(filterValues[AVAILABILITY_FILTER])}`,
          })}
          value={{ [AVAILABILITY_FILTER]: filterValues[AVAILABILITY_FILTER] }}
        />
      ) : null}
      {(["ukrainian", "foreign"] as const).map((key) => (
        <ActiveFilterButton
          key={key}
          className={className}
          label={translate(`crm.candidates.filters.citizenship_${key}`, {
            _: key === "ukrainian" ? "Ukrainian" : "Foreign",
          })}
          value={CITIZENSHIP_FILTERS[key]}
        />
      ))}
      {candidateStatuses.map((status) => (
        <ActiveFilterButton
          key={status.value}
          className={className}
          label={
            <span>
              {status.label} <Status status={status.value} />
            </span>
          }
          value={{ status: status.value }}
        />
      ))}
      {candidateSources.map((source) => (
        <ActiveFilterButton
          key={source.value}
          className={className}
          label={source.label}
          value={{ source: source.value }}
        />
      ))}
      {tags?.map((record) => (
        <ActiveFilterButton
          className={className}
          key={record.id}
          label={<TagBadge tag={record} />}
          value={{ "tags@cs": `{${record.id}}` }}
        />
      ))}
      <ActiveFilterButton
        className={className}
        label="resources.candidates.filters.managed_by_me"
        value={{ staff_id: identity?.id }}
      />
    </div>
  );
};
