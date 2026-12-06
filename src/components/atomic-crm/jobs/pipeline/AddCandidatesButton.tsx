import { useState } from "react";
import { UserPlus } from "lucide-react";
import type { Identifier } from "ra-core";
import {
  useDataProvider,
  useGetList,
  useNotify,
  useRefresh,
  useTranslate,
} from "ra-core";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import type { CrmDataProvider } from "../../providers/types";
import type { Contact } from "../../types";

/**
 * Board toolbar action: pick candidates and add them to the job's entry
 * stage (addCandidatesToJob skips those already in the job).
 */
export const AddCandidatesButton = ({
  jobId,
  existingContactIds,
}: {
  jobId: Identifier;
  existingContactIds: Identifier[];
}) => {
  const translate = useTranslate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <UserPlus />
        {translate("crm.board.add_candidates", { _: "Add candidates" })}
      </Button>
      {open ? (
        <AddCandidatesDialog
          jobId={jobId}
          existingContactIds={existingContactIds}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
};

const AddCandidatesDialog = ({
  jobId,
  existingContactIds,
  onClose,
}: {
  jobId: Identifier;
  existingContactIds: Identifier[];
  onClose: () => void;
}) => {
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Identifier[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const { data: contacts } = useGetList<Contact>("contacts", {
    filter: query ? { q: query } : {},
    pagination: { page: 1, perPage: 20 },
    sort: { field: "last_seen", order: "DESC" },
  });
  const inJob = new Set(existingContactIds.map(String));
  const toggle = (id: Identifier) =>
    setSelected((current) =>
      current.some((value) => String(value) === String(id))
        ? current.filter((value) => String(value) !== String(id))
        : [...current, id],
    );

  const add = async () => {
    setIsSaving(true);
    try {
      const { added } = await dataProvider.addCandidatesToJob({
        jobId,
        contactIds: selected,
      });
      notify(
        translate("crm.board.candidates_added", {
          smart_count: added.length,
          _: `${added.length} candidate(s) added`,
        }),
      );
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
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {translate("crm.board.add_candidates", { _: "Add candidates" })}
          </DialogTitle>
        </DialogHeader>
        <Input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={translate("crm.board.search_candidates", {
            _: "Search candidates…",
          })}
          aria-label={translate("crm.board.search_candidates", {
            _: "Search candidates…",
          })}
        />
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {(contacts ?? []).map((contact) => {
            const alreadyIn = inJob.has(String(contact.id));
            const name = [contact.first_name, contact.last_name]
              .filter(Boolean)
              .join(" ");
            return (
              <li key={contact.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-muted">
                  <Checkbox
                    aria-label={name}
                    disabled={alreadyIn}
                    checked={
                      alreadyIn ||
                      selected.some((id) => String(id) === String(contact.id))
                    }
                    onCheckedChange={() => toggle(contact.id)}
                  />
                  <span className="font-medium">{name}</span>
                  <span className="truncate text-muted-foreground">
                    {alreadyIn
                      ? translate("crm.board.already_in_job", {
                          _: "Already in this job",
                        })
                      : contact.title}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {translate("ra.action.cancel")}
          </Button>
          <Button
            type="button"
            onClick={add}
            disabled={selected.length === 0 || isSaving}
          >
            {translate("crm.board.add_selected", {
              smart_count: selected.length,
              _: `Add ${selected.length}`,
            })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
