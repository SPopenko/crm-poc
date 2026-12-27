import { useState } from "react";
import {
  useDataProvider,
  useGetList,
  useNotify,
  useRefresh,
  useTranslate,
  type Identifier,
} from "ra-core";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { CrmDataProvider } from "../providers/types";
import { MANUAL_SOURCE } from "../vacancies/vacancyModel";
import { useWorkableVacanciesFilter } from "../vacancies/useWorkableVacanciesFilter";
import type { Candidate, VacancySummary } from "../types";

/** "Add to vacancy": pick an open vacancy, then addCandidatesToVacancy puts the candidate in its entry stage */
export const AddToVacancyButton = ({
  candidate,
  excludedVacancyIds,
}: {
  candidate: Candidate;
  /** Vacancies the candidate is already in */
  excludedVacancyIds: Identifier[];
}) => {
  const translate = useTranslate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Plus />
        {translate("resources.candidates.profile.add_to_vacancy", {
          _: "Add to vacancy",
        })}
      </Button>
      {open && (
        <AddToVacancyDialog
          candidate={candidate}
          excludedVacancyIds={excludedVacancyIds}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
};

const AddToVacancyDialog = ({
  candidate,
  excludedVacancyIds,
  onClose,
}: {
  candidate: Candidate;
  excludedVacancyIds: Identifier[];
  onClose: () => void;
}) => {
  const translate = useTranslate();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const notify = useNotify();
  const refresh = useRefresh();
  const [vacancyId, setVacancyId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { filter, isReady } = useWorkableVacanciesFilter();
  const { data: vacancies = [], isPending } = useGetList<VacancySummary>(
    "vacancies_summary",
    {
      filter,
      pagination: { page: 1, perPage: 500 },
      sort: { field: "title", order: "ASC" },
    },
    { enabled: isReady },
  );
  const excluded = new Set(excludedVacancyIds.map(String));
  const choices = vacancies.filter(
    (vacancy) => !excluded.has(String(vacancy.id)),
  );

  const handleAdd = async () => {
    const vacancy = choices.find((choice) => String(choice.id) === vacancyId);
    if (!vacancy) return;
    setIsSaving(true);
    try {
      await dataProvider.addCandidatesToVacancy({
        vacancyId: vacancy.id,
        candidateIds: [candidate.id],
        source: MANUAL_SOURCE,
      });
      notify("resources.candidates.profile.added_to_vacancy", {
        messageArgs: { _: "Added to %{vacancy}", vacancy: vacancy.title },
      });
      refresh();
      onClose();
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        { type: "error" },
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {translate("resources.candidates.profile.add_to_vacancy_title", {
              _: "Add %{name} to a vacancy",
              name: `${candidate.first_name} ${candidate.last_name}`,
            })}
          </DialogTitle>
        </DialogHeader>
        {!isPending && choices.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {translate("resources.candidates.profile.no_open_vacancies", {
              _: "No other open vacancy.",
            })}
          </p>
        ) : (
          <select
            aria-label={translate("resources.candidates.profile.vacancy", {
              _: "Vacancy",
            })}
            className="w-full rounded-md border bg-background px-2 py-2 text-sm"
            value={vacancyId}
            onChange={(event) => setVacancyId(event.target.value)}
          >
            <option value="">
              {translate("resources.candidates.profile.pick_vacancy", {
                _: "Pick an open vacancy…",
              })}
            </option>
            {choices.map((vacancy) => (
              <option key={vacancy.id} value={String(vacancy.id)}>
                {vacancy.unit_name
                  ? `${vacancy.title} · ${vacancy.unit_name}`
                  : vacancy.title}
              </option>
            ))}
          </select>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {translate("ra.action.cancel")}
          </Button>
          <Button disabled={!vacancyId || isSaving} onClick={handleAdd}>
            {translate("resources.candidates.profile.add_to_vacancy", {
              _: "Add to vacancy",
            })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
