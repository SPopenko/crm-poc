import { useMemo, useState } from "react";
import type { Identifier } from "ra-core";
import {
  useDataProvider,
  useGetList,
  useNotify,
  useRefresh,
  useTranslate,
} from "ra-core";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import { Avatar } from "../candidates/Avatar";
import { useAllRecords } from "../misc/useAllRecords";
import type { CrmDataProvider } from "../providers/types";
import type { Application, Tag } from "../types";
import { MANUAL_SOURCE } from "./vacancyModel";
import { useCandidateMatches } from "./useCandidateMatches";

const MAX_DISPLAYED = 50;

export interface AddCandidatesDialogProps {
  vacancyId: Identifier;
  open: boolean;
  onClose: () => void;
}

/**
 * Search the candidate database (name, title, skill), pick several candidates
 * and add them to the vacancy's entry stage (addCandidatesToVacancy). Candidates
 * already in the vacancy carry a badge and are skipped by the data provider.
 */
export const AddCandidatesDialog = ({
  vacancyId,
  open,
  onClose,
}: AddCandidatesDialogProps) => {
  const translate = useTranslate();
  if (!open) return null;
  return (
    <Dialog open onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {translate("resources.vacancies.add_candidates.title", {
              _: "Add candidates",
            })}
          </DialogTitle>
          <DialogDescription>
            {translate("resources.vacancies.add_candidates.description", {
              _: "They join the first stage of the pipeline.",
            })}
          </DialogDescription>
        </DialogHeader>
        <AddCandidatesForm vacancyId={vacancyId} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
};

const AddCandidatesForm = ({
  vacancyId,
  onClose,
}: {
  vacancyId: Identifier;
  onClose: () => void;
}) => {
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const queryClient = useQueryClient();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Identifier[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const { data: applications } = useAllRecords<Application>("applications", {
    vacancy_id: vacancyId,
  });

  const { data: tags } = useGetList<Tag>("tags", {
    pagination: { page: 1, perPage: 200 },
    sort: { field: "name", order: "ASC" },
  });
  const inVacancy = useMemo(
    () =>
      new Set(
        (applications ?? []).map((application) =>
          String(application.candidate_id),
        ),
      ),
    [applications],
  );
  const { data: found, isPending } = useCandidateMatches(
    search,
    tags,
    MAX_DISPLAYED,
  );
  const matches = found?.matches ?? [];
  const total = found?.total ?? 0;
  const isSelected = (id: Identifier) =>
    selected.some((item) => String(item) === String(id));
  const toggle = (id: Identifier) =>
    setSelected((previous) =>
      isSelected(id)
        ? previous.filter((item) => String(item) !== String(id))
        : [...previous, id],
    );

  const handleAdd = async () => {
    setIsSaving(true);
    try {
      const { added, skippedCandidateIds } =
        await dataProvider.addCandidatesToVacancy({
          vacancyId,
          candidateIds: selected,
          source: MANUAL_SOURCE,
        });
      const addedMessage = translate(
        "resources.vacancies.add_candidates.added",
        {
          smart_count: added.length,
          _: "%{smart_count} candidate added |||| %{smart_count} candidates added",
        },
      );
      const skippedMessage =
        skippedCandidateIds.length > 0
          ? translate("resources.vacancies.add_candidates.skipped", {
              smart_count: skippedCandidateIds.length,
              _: "%{smart_count} already added, skipped |||| %{smart_count} already added, skipped",
            })
          : null;
      notify([addedMessage, skippedMessage].filter(Boolean).join(". "), {
        type: added.length > 0 ? "success" : "info",
      });
      queryClient.invalidateQueries({ queryKey: ["applications_summary"] });
      queryClient.invalidateQueries({ queryKey: ["applications"] });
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
    <div className="flex flex-col gap-3">
      <Input
        autoFocus
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={translate("resources.vacancies.add_candidates.search", {
          _: "Search by name, ID, phone or tag",
        })}
        aria-label={translate("resources.vacancies.add_candidates.search", {
          _: "Search by name, ID, phone or tag",
        })}
      />
      <ul
        className="max-h-80 overflow-y-auto divide-y rounded-md border"
        aria-label={translate("resources.candidates.name", { smart_count: 2 })}
      >
        {isPending ? (
          <li className="p-3 text-sm text-muted-foreground">…</li>
        ) : matches.length === 0 ? (
          <li className="p-3 text-sm text-muted-foreground">
            {translate("resources.vacancies.add_candidates.no_match", {
              _: "No candidate matches this search",
            })}
          </li>
        ) : (
          matches.slice(0, MAX_DISPLAYED).map((candidate) => {
            const name =
              `${candidate.first_name} ${candidate.last_name}`.trim();
            const checkboxId = `add-candidate-${candidate.id}`;
            return (
              <li key={candidate.id} className="flex items-center gap-3 p-2">
                <Checkbox
                  id={checkboxId}
                  checked={isSelected(candidate.id)}
                  disabled={inVacancy.has(String(candidate.id))}
                  onCheckedChange={() => toggle(candidate.id)}
                  aria-label={name}
                />
                <Avatar record={candidate} width={25} height={25} />
                <label
                  htmlFor={checkboxId}
                  className="flex min-w-0 flex-1 cursor-pointer flex-col"
                >
                  <span className="truncate text-sm font-medium">{name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {[
                      candidate.candidate_code,
                      candidate.civilian_job ?? candidate.title,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </label>
                {inVacancy.has(String(candidate.id)) ? (
                  <Badge variant="secondary">
                    {translate(
                      "resources.vacancies.add_candidates.already_in_vacancy",
                      {
                        _: "Already added",
                      },
                    )}
                  </Badge>
                ) : null}
              </li>
            );
          })
        )}
      </ul>
      {total > MAX_DISPLAYED ? (
        <p className="text-xs text-muted-foreground">
          {translate("resources.vacancies.add_candidates.refine", {
            count: total,
            _: "%{count} matches, refine the search to see more",
          })}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          {translate("ra.action.cancel")}
        </Button>
        <Button
          type="button"
          onClick={handleAdd}
          disabled={selected.length === 0 || isSaving}
        >
          {translate("resources.vacancies.add_candidates.submit", {
            smart_count: selected.length,
            _: "Add %{smart_count} candidate |||| Add %{smart_count} candidates",
          })}
        </Button>
      </DialogFooter>
    </div>
  );
};
