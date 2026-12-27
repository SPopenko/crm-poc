import { useEffect } from "react";
import {
  InfiniteListBase,
  useGetIdentity,
  useListContext,
  useTranslate,
} from "ra-core";
import { BulkActionsToolbar } from "@/components/admin/bulk-actions-toolbar";
import { BulkDeleteButton } from "@/components/admin/bulk-delete-button";
import { BulkExportButton } from "@/components/admin/bulk-export-button";
import { CreateButton } from "@/components/admin/create-button";
import { ExportButton } from "@/components/admin/export-button";
import { List } from "@/components/admin/list";
import { SelectAllButton } from "@/components/admin/select-all-button";
import { SortButton } from "@/components/admin/sort-button";
import { Card } from "@/components/ui/card";

import { candidatesExporter } from "./candidatesExporter";
import { BulkTagButton } from "./BulkTagButton";
import { CandidateEmpty } from "./CandidateEmpty";
import { DataImportButton } from "../dataImport/DataImportButton";
import {
  CandidateListContent,
  CandidateListContentMobile,
} from "./CandidateListContent";
import {
  CandidateListFilterSummary,
  CandidateListFilter,
} from "./CandidateListFilter";
import { TopToolbar } from "../layout/TopToolbar";
import { InfinitePagination } from "../misc/InfinitePagination";
import MobileHeader from "../layout/MobileHeader";
import { MobileContent } from "../layout/MobileContent";
import { CANDIDATE_SEARCH_FILTER } from "../providers/commons/candidateSearch";
import { CandidateListAddToVacancyButton } from "./CandidateListAddToVacancyButton";
import { useCanDeleteCandidate } from "./useCanDeleteCandidate";
import { useUpgradeLocationFilter } from "./useUpgradeLocationFilter";

export const CandidateList = () => {
  const { identity } = useGetIdentity();

  if (!identity) return null;

  return (
    <List
      title={false}
      actions={<CandidateListActions />}
      perPage={25}
      sort={{ field: "last_seen", order: "DESC" }}
      exporter={candidatesExporter}
    >
      <CandidateListLayoutDesktop />
    </List>
  );
};

const CandidateListLayoutDesktop = () => {
  const { data, isPending, filterValues } = useListContext();
  useUpgradeLocationFilter();

  const hasFilters = filterValues && Object.keys(filterValues).length > 0;

  if (isPending) return null;

  if (!data?.length && !hasFilters) return <CandidateEmpty />;

  return (
    <div className="flex flex-row gap-8">
      <CandidateListFilter />
      <div className="w-full flex flex-col gap-4">
        <Card className="py-0">
          <CandidateListContent />
        </Card>
      </div>
      <BulkActionsToolbar>
        <CandidateBulkActionButtons />
      </BulkActionsToolbar>
    </div>
  );
};

const CandidateBulkActionButtons = () => {
  const canDelete = useCanDeleteCandidate();
  return (
    <>
      <SelectAllButton />
      <CandidateListAddToVacancyButton />
      <BulkTagButton />
      <BulkExportButton />
      {canDelete ? <BulkDeleteButton /> : null}
    </>
  );
};

const CandidateListActions = () => (
  <TopToolbar>
    <SortButton fields={["last_seen", "last_name", "first_seen"]} />
    <DataImportButton resource="candidates" />
    <ExportButton exporter={candidatesExporter} />
    <CreateButton />
  </TopToolbar>
);

export const CandidateListMobile = () => {
  const { identity } = useGetIdentity();
  if (!identity) return null;

  return (
    <InfiniteListBase
      perPage={25}
      sort={{ field: "last_seen", order: "DESC" }}
      exporter={candidatesExporter}
      queryOptions={{
        onError: () => {
          /* Disable error notification as CandidateListLayoutMobile handles it */
        },
      }}
    >
      <CandidateListLayoutMobile />
    </InfiniteListBase>
  );
};

const CandidateListLayoutMobile = () => {
  const translate = useTranslate();
  const { isPending, data, error, filterValues, displayedFilters, setFilters } =
    useListContext();
  useUpgradeLocationFilter();

  // No search box here to show or clear a search set on desktop or in a URL
  const {
    q,
    [CANDIDATE_SEARCH_FILTER]: search,
    ...filtersWithoutSearch
  } = filterValues ?? {};
  useEffect(() => {
    if (q != null || search != null) {
      setFilters(filtersWithoutSearch, displayedFilters);
    }
  });

  const hasFilters = filterValues && Object.keys(filterValues).length > 0;

  if (!isPending && !data?.length && !hasFilters) return <CandidateEmpty />;

  return (
    <div>
      <MobileHeader>
        {/* No name search here: the header's global search finds candidates */}
        <div className="flex flex-1 items-center justify-between">
          <h1 className="text-xl font-semibold">
            {translate("resources.candidates.name", { smart_count: 2 })}
          </h1>
          <CandidateListFilter />
        </div>
      </MobileHeader>
      <MobileContent>
        <CandidateListFilterSummary />
        <CandidateListContentMobile />
        {!error && (
          <div className="flex justify-center">
            <InfinitePagination />
          </div>
        )}
      </MobileContent>
    </div>
  );
};
