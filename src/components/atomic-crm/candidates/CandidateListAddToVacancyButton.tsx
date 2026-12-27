import { useMutation } from "@tanstack/react-query";
import { Briefcase } from "lucide-react";
import {
  useDataProvider,
  useGetList,
  useListContext,
  useNotify,
  useRefresh,
  useTranslate,
} from "ra-core";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import type { CrmDataProvider } from "../providers/types";
import { MANUAL_SOURCE } from "../vacancies/vacancyModel";
import { useWorkableVacanciesFilter } from "../vacancies/useWorkableVacanciesFilter";
import type {
  AddCandidatesToVacancyResult,
  Candidate,
  VacancySummary,
} from "../types";

const MAX_VACANCIES = 100;

interface AddToVacancyOutcome {
  vacancy: VacancySummary;
  result: AddCandidatesToVacancyResult;
}

/**
 * Bulk action of the candidates list: pick an open vacancy, every selected
 * candidate gets an application in that vacancy's entry stage. Candidates already
 * in the vacancy are skipped and reported.
 */
export const CandidateListAddToVacancyButton = () => {
  const translate = useTranslate();
  const { selectedIds = [], onUnselectItems } = useListContext<Candidate>();
  const [open, setOpen] = useState(false);
  const [vacancySearch, setVacancySearch] = useState("");
  const [outcome, setOutcome] = useState<AddToVacancyOutcome | null>(null);
  const dataProvider = useDataProvider<CrmDataProvider>();
  const notify = useNotify();
  const refresh = useRefresh();

  const { filter, isReady } = useWorkableVacanciesFilter();
  const { data: vacancies = [], isPending: isPendingVacancies } =
    useGetList<VacancySummary>(
      "vacancies_summary",
      {
        filter,
        pagination: { page: 1, perPage: MAX_VACANCIES },
        sort: { field: "opened_at", order: "DESC" },
      },
      { enabled: open && isReady },
    );

  const { mutate: addToVacancy, isPending } = useMutation({
    mutationFn: async (
      vacancy: VacancySummary,
    ): Promise<AddToVacancyOutcome> => ({
      vacancy,
      result: await dataProvider.addCandidatesToVacancy({
        vacancyId: vacancy.id,
        candidateIds: selectedIds,
        source: MANUAL_SOURCE,
      }),
    }),
    onSuccess: (added) => {
      // the selection is cleared on close: emptying it unmounts the bulk
      // toolbar, and this dialog with it
      setOutcome(added);
      refresh();
    },
    onError: (error) => {
      console.error("Add to vacancy failed:", error);
      notify(
        translate("crm.candidates.add_to_vacancy.error", {
          _: "Could not add the candidates to the vacancy",
        }),
        { type: "error" },
      );
    },
  });

  const close = () => {
    if (outcome) onUnselectItems();
    setOpen(false);
    setOutcome(null);
    setVacancySearch("");
  };

  if (!selectedIds.length && !open) {
    return null;
  }

  const needle = vacancySearch.trim().toLowerCase();
  const shownVacancies = needle
    ? vacancies.filter((vacancy) =>
        `${vacancy.title} ${vacancy.unit_name ?? ""}`
          .toLowerCase()
          .includes(needle),
      )
    : vacancies;

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-8"
      >
        <Briefcase />
        {translate("crm.candidates.add_to_vacancy.button", {
          _: "+ Add to vacancy",
        })}
      </Button>
      <Dialog open={open} onOpenChange={(isOpen) => !isOpen && close()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {translate("crm.candidates.add_to_vacancy.title", {
                _: "Add candidates to a vacancy",
              })}
            </DialogTitle>
            <DialogDescription>
              {outcome
                ? null
                : translate("crm.candidates.add_to_vacancy.description", {
                    _: "%{smart_count} candidate will join the first stage of the vacancy |||| %{smart_count} candidates will join the first stage of the vacancy",
                    smart_count: selectedIds.length,
                  })}
            </DialogDescription>
          </DialogHeader>
          {outcome ? (
            <AddToVacancySummary outcome={outcome} />
          ) : (
            <div className="flex flex-col gap-2">
              <Input
                autoFocus
                value={vacancySearch}
                onChange={(event) => setVacancySearch(event.target.value)}
                placeholder={translate("crm.candidates.add_to_vacancy.search", {
                  _: "Search open vacancies",
                })}
                aria-label="Search open vacancies"
              />
              <div className="max-h-80 overflow-y-auto flex flex-col">
                {isPendingVacancies ? null : shownVacancies.length ? (
                  shownVacancies.map((vacancy) => (
                    <Button
                      key={vacancy.id}
                      variant="ghost"
                      className="justify-start h-auto py-2 text-left"
                      disabled={isPending}
                      onClick={() => addToVacancy(vacancy)}
                    >
                      <span className="flex flex-col items-start">
                        <span className="font-medium">{vacancy.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {[vacancy.unit_name, vacancy.location]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </Button>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground p-2">
                    {translate("crm.candidates.add_to_vacancy.no_vacancies", {
                      _: "No open vacancy",
                    })}
                  </p>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={close}>
              {translate(outcome ? "ra.action.close" : "ra.action.cancel")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

const AddToVacancySummary = ({ outcome }: { outcome: AddToVacancyOutcome }) => {
  const translate = useTranslate();
  const { vacancy, result } = outcome;
  return (
    <div className="flex flex-col gap-2 text-sm" role="status">
      <p>
        {translate("crm.candidates.add_to_vacancy.added", {
          _: "%{smart_count} candidate added to %{vacancy} |||| %{smart_count} candidates added to %{vacancy}",
          smart_count: result.added.length,
          vacancy: vacancy.title,
        })}
      </p>
      {result.skippedCandidateIds.length > 0 && (
        <p className="text-muted-foreground">
          {translate("crm.candidates.add_to_vacancy.skipped", {
            _: "%{smart_count} already added, skipped |||| %{smart_count} already added, skipped",
            smart_count: result.skippedCandidateIds.length,
          })}
        </p>
      )}
      <Link
        to={`/vacancies/${vacancy.id}/show`}
        className="text-primary underline"
      >
        {translate("crm.candidates.add_to_vacancy.open_vacancy", {
          _: "Open the vacancy pipeline",
        })}
      </Link>
    </div>
  );
};
