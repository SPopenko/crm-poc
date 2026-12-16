import { useState } from "react";
import {
  useDataProvider,
  useGetList,
  useGetMany,
  useListContext,
  useNotify,
  useRefresh,
  useTranslate,
} from "ra-core";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { Job, JobSummary, Sale } from "../../types";
import { partitionForEdit } from "./bulkRights";
import { useBulkRecruiter } from "./useBulkRecruiter";

const KEEP = "keep";
const UNASSIGNED = "unassigned";

/**
 * Bulk edit: change the recruiter and/or the public flag of the selected
 * vacancies. Only the fields you change are applied; vacancies the user may
 * not touch are skipped and counted in the result.
 */
export const VacancyBulkEditDialog = ({ onClose }: { onClose: () => void }) => {
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const dataProvider = useDataProvider();
  const recruiter = useBulkRecruiter();
  const { selectedIds, onUnselectItems } = useListContext();
  const { data: selected = [] } = useGetMany<JobSummary>("jobs_summary", {
    ids: selectedIds,
  });
  const { data: sales = [] } = useGetList<Sale>("sales", {
    pagination: { page: 1, perPage: 200 },
    sort: { field: "first_name", order: "ASC" },
  });
  const [salesChoice, setSalesChoice] = useState<string>(KEEP);
  const [publicChoice, setPublicChoice] = useState<string>(KEEP);
  const [isSaving, setIsSaving] = useState(false);

  // an administrator picks any recruiter; a recruiter can only take for themselves
  const choices = sales.filter(
    (sale) =>
      !sale.disabled &&
      (recruiter?.administrator || String(sale.id) === String(recruiter?.id)),
  );
  const salesLabel = (value: string | null) => {
    if (value === KEEP)
      return translate("resources.jobs.bulk.keep", { _: "Keep as is" });
    if (value === UNASSIGNED)
      return translate("resources.jobs.list.unassigned", {
        _: "Unassigned",
      });
    const sale = sales.find((item) => String(item.id) === value);
    return sale ? `${sale.first_name} ${sale.last_name}` : (value ?? "");
  };
  const publicLabel = (value: string | null) =>
    value === "yes"
      ? translate("resources.jobs.bulk.public_yes", { _: "Public" })
      : value === "no"
        ? translate("resources.jobs.bulk.public_no", { _: "Not public" })
        : translate("resources.jobs.bulk.keep", { _: "Keep as is" });

  const nextSalesId =
    salesChoice === KEEP
      ? undefined
      : salesChoice === UNASSIGNED
        ? null
        : (sales.find((sale) => String(sale.id) === salesChoice)?.id ?? null);
  const hasChange = salesChoice !== KEEP || publicChoice !== KEEP;

  const handleSave = async () => {
    if (!recruiter || !hasChange) return;
    const { allowed, skipped } = partitionForEdit(
      selected,
      recruiter,
      nextSalesId,
    );
    const data: Partial<Job> = {
      ...(nextSalesId !== undefined ? { sales_id: nextSalesId } : {}),
      ...(publicChoice !== KEEP ? { is_public: publicChoice === "yes" } : {}),
    };
    setIsSaving(true);
    const results = await Promise.allSettled(
      allowed.map((job) =>
        dataProvider.update<Job>("jobs", {
          id: job.id,
          data,
          previousData: job as unknown as Job,
        }),
      ),
    );
    const failed = results.filter((item) => item.status === "rejected").length;
    notify("resources.jobs.bulk.updated", {
      type: failed ? "warning" : "success",
      multiLine: true,
      messageArgs: {
        smart_count: allowed.length - failed,
        skipped: skipped.length + failed,
        _: "%{smart_count} vacancy updated, %{skipped} skipped |||| %{smart_count} vacancies updated, %{skipped} skipped",
      },
    });
    onUnselectItems();
    refresh();
    setIsSaving(false);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {translate("resources.jobs.bulk.edit_title", {
              smart_count: selectedIds.length,
              _: "Edit %{smart_count} vacancy |||| Edit %{smart_count} vacancies",
            })}
          </DialogTitle>
          <DialogDescription>
            {translate("resources.jobs.bulk.edit_help", {
              _: "Only the fields you change are applied to every selected vacancy you work.",
            })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="bulk-recruiter">
            {translate("resources.jobs.fields.recruiter")}
          </Label>
          <Select
            value={salesChoice}
            onValueChange={(value) => setSalesChoice(value ?? KEEP)}
            items={[
              { value: KEEP, label: salesLabel(KEEP) },
              { value: UNASSIGNED, label: salesLabel(UNASSIGNED) },
              ...choices.map((sale) => ({
                value: String(sale.id),
                label: salesLabel(String(sale.id)),
              })),
            ]}
          >
            <SelectTrigger id="bulk-recruiter" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={KEEP}>{salesLabel(KEEP)}</SelectItem>
              <SelectItem value={UNASSIGNED}>
                {salesLabel(UNASSIGNED)}
              </SelectItem>
              {choices.map((sale) => (
                <SelectItem key={sale.id} value={String(sale.id)}>
                  {salesLabel(String(sale.id))}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="bulk-public">
            {translate("resources.jobs.bulk.public_label", {
              _: "Public: show on the form and in the API",
            })}
          </Label>
          <Select
            value={publicChoice}
            onValueChange={(value) => setPublicChoice(value ?? KEEP)}
            items={["keep", "yes", "no"].map((value) => ({
              value,
              label: publicLabel(value),
            }))}
          >
            <SelectTrigger id="bulk-public" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["keep", "yes", "no"].map((value) => (
                <SelectItem key={value} value={value}>
                  {publicLabel(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {translate("ra.action.cancel")}
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !hasChange || !recruiter}
          >
            {translate("ra.action.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
