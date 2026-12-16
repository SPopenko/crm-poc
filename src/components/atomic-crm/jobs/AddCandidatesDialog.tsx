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

import { Avatar } from "../contacts/Avatar";
import type { CrmDataProvider } from "../providers/types";
import type { Application, Contact, Tag } from "../types";
import { MANUAL_SOURCE, matchesCandidateSearch } from "./jobModel";

const MAX_CANDIDATES = 2000;
const MAX_DISPLAYED = 50;

export interface AddCandidatesDialogProps {
  jobId: Identifier;
  open: boolean;
  onClose: () => void;
}

/**
 * Search the candidate database (name, title, skill), pick several candidates
 * and add them to the job's entry stage (addCandidatesToJob). Candidates
 * already in the job carry a badge and are skipped by the data provider.
 */
export const AddCandidatesDialog = ({
  jobId,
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
            {translate("resources.jobs.add_candidates.title", {
              _: "Add candidates",
            })}
          </DialogTitle>
          <DialogDescription>
            {translate("resources.jobs.add_candidates.description", {
              _: "They join the first stage of the pipeline.",
            })}
          </DialogDescription>
        </DialogHeader>
        <AddCandidatesForm jobId={jobId} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
};

const AddCandidatesForm = ({
  jobId,
  onClose,
}: {
  jobId: Identifier;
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

  const { data: candidates, isPending } = useGetList<Contact>("contacts", {
    filter: { contact_type: "candidate" },
    pagination: { page: 1, perPage: MAX_CANDIDATES },
    sort: { field: "last_name", order: "ASC" },
  });
  const { data: applications } = useGetList<Application>("applications", {
    filter: { job_id: jobId },
    pagination: { page: 1, perPage: MAX_CANDIDATES },
    sort: { field: "id", order: "ASC" },
  });

  const { data: tags } = useGetList<Tag>("tags", {
    pagination: { page: 1, perPage: 200 },
    sort: { field: "name", order: "ASC" },
  });
  const inJob = useMemo(
    () =>
      new Set(
        (applications ?? []).map((application) =>
          String(application.contact_id),
        ),
      ),
    [applications],
  );
  const matches = useMemo(
    () =>
      (candidates ?? []).filter((contact) =>
        matchesCandidateSearch(
          contact,
          search,
          (contact.tags ?? []).map(
            (tagId) =>
              tags?.find((tag) => String(tag.id) === String(tagId))?.name ?? "",
          ),
        ),
      ),
    [candidates, search, tags],
  );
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
      const { added, skippedContactIds } =
        await dataProvider.addCandidatesToJob({
          jobId,
          contactIds: selected,
          source: MANUAL_SOURCE,
        });
      const addedMessage = translate("resources.jobs.add_candidates.added", {
        smart_count: added.length,
        _: "%{smart_count} candidate added |||| %{smart_count} candidates added",
      });
      const skippedMessage =
        skippedContactIds.length > 0
          ? translate("resources.jobs.add_candidates.skipped", {
              smart_count: skippedContactIds.length,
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
        placeholder={translate("resources.jobs.add_candidates.search", {
          _: "Search by name, ID, phone or tag",
        })}
        aria-label={translate("resources.jobs.add_candidates.search", {
          _: "Search by name, ID, phone or tag",
        })}
      />
      <ul
        className="max-h-80 overflow-y-auto divide-y rounded-md border"
        aria-label={translate("resources.contacts.name", { smart_count: 2 })}
      >
        {isPending ? (
          <li className="p-3 text-sm text-muted-foreground">…</li>
        ) : matches.length === 0 ? (
          <li className="p-3 text-sm text-muted-foreground">
            {translate("resources.jobs.add_candidates.no_match", {
              _: "No candidate matches this search",
            })}
          </li>
        ) : (
          matches.slice(0, MAX_DISPLAYED).map((contact) => {
            const name = `${contact.first_name} ${contact.last_name}`.trim();
            const checkboxId = `add-candidate-${contact.id}`;
            return (
              <li key={contact.id} className="flex items-center gap-3 p-2">
                <Checkbox
                  id={checkboxId}
                  checked={isSelected(contact.id)}
                  disabled={inJob.has(String(contact.id))}
                  onCheckedChange={() => toggle(contact.id)}
                  aria-label={name}
                />
                <Avatar record={contact} width={25} height={25} />
                <label
                  htmlFor={checkboxId}
                  className="flex min-w-0 flex-1 cursor-pointer flex-col"
                >
                  <span className="truncate text-sm font-medium">{name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {[
                      contact.candidate_code,
                      contact.civilian_job ?? contact.title,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </label>
                {inJob.has(String(contact.id)) ? (
                  <Badge variant="secondary">
                    {translate("resources.jobs.add_candidates.already_in_job", {
                      _: "Already added",
                    })}
                  </Badge>
                ) : null}
              </li>
            );
          })
        )}
      </ul>
      {matches.length > MAX_DISPLAYED ? (
        <p className="text-xs text-muted-foreground">
          {translate("resources.jobs.add_candidates.refine", {
            count: matches.length,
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
          {translate("resources.jobs.add_candidates.submit", {
            smart_count: selected.length,
            _: "Add %{smart_count} candidate |||| Add %{smart_count} candidates",
          })}
        </Button>
      </DialogFooter>
    </div>
  );
};
