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
import { allSettledInBatches } from "@/lib/allSettledInBatches";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { Vacancy, VacancySummary, StaffMember } from "../../types";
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
  const { data: selected = [] } = useGetMany<VacancySummary>(
    "vacancies_summary",
    {
      ids: selectedIds,
    },
  );
  const { data: staff = [] } = useGetList<StaffMember>("staff", {
    pagination: { page: 1, perPage: 200 },
    sort: { field: "first_name", order: "ASC" },
  });
  const [staffChoice, setStaffChoice] = useState<string>(KEEP);
  const [publicChoice, setPublicChoice] = useState<string>(KEEP);
  const [isSaving, setIsSaving] = useState(false);

  // an administrator picks any recruiter; a recruiter can only take for themselves
  const choices = staff.filter(
    (staffMember) =>
      !staffMember.disabled &&
      (recruiter?.administrator ||
        String(staffMember.id) === String(recruiter?.id)),
  );
  const staffLabel = (value: string | null) => {
    if (value === KEEP)
      return translate("resources.vacancies.bulk.keep", { _: "Keep as is" });
    if (value === UNASSIGNED)
      return translate("resources.vacancies.list.unassigned", {
        _: "Unassigned",
      });
    const staffMember = staff.find((item) => String(item.id) === value);
    return staffMember
      ? `${staffMember.first_name} ${staffMember.last_name}`
      : (value ?? "");
  };
  const publicLabel = (value: string | null) =>
    value === "yes"
      ? translate("resources.vacancies.bulk.public_yes", { _: "Public" })
      : value === "no"
        ? translate("resources.vacancies.bulk.public_no", { _: "Not public" })
        : translate("resources.vacancies.bulk.keep", { _: "Keep as is" });

  const nextStaffId =
    staffChoice === KEEP
      ? undefined
      : staffChoice === UNASSIGNED
        ? null
        : (staff.find((staffMember) => String(staffMember.id) === staffChoice)
            ?.id ?? null);
  const hasChange = staffChoice !== KEEP || publicChoice !== KEEP;

  const handleSave = async () => {
    if (!recruiter || !hasChange) return;
    const { allowed, skipped } = partitionForEdit(
      selected,
      recruiter,
      nextStaffId,
    );
    const data: Partial<Vacancy> = {
      ...(nextStaffId !== undefined ? { staff_id: nextStaffId } : {}),
      ...(publicChoice !== KEEP ? { is_public: publicChoice === "yes" } : {}),
    };
    setIsSaving(true);
    const results = await allSettledInBatches(allowed, (vacancy) =>
      dataProvider.update<Vacancy>("vacancies", {
        id: vacancy.id,
        data,
        previousData: vacancy as unknown as Vacancy,
      }),
    );
    const failed = results.filter((item) => item.status === "rejected").length;
    notify("resources.vacancies.bulk.updated", {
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
            {translate("resources.vacancies.bulk.edit_title", {
              smart_count: selectedIds.length,
              _: "Edit %{smart_count} vacancy |||| Edit %{smart_count} vacancies",
            })}
          </DialogTitle>
          <DialogDescription>
            {translate("resources.vacancies.bulk.edit_help", {
              _: "Only the fields you change are applied to every selected vacancy you work.",
            })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="bulk-recruiter">
            {translate("resources.vacancies.fields.recruiter")}
          </Label>
          <Select
            value={staffChoice}
            onValueChange={(value) => setStaffChoice(value ?? KEEP)}
            items={[
              { value: KEEP, label: staffLabel(KEEP) },
              { value: UNASSIGNED, label: staffLabel(UNASSIGNED) },
              ...choices.map((staffMember) => ({
                value: String(staffMember.id),
                label: staffLabel(String(staffMember.id)),
              })),
            ]}
          >
            <SelectTrigger id="bulk-recruiter" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={KEEP}>{staffLabel(KEEP)}</SelectItem>
              <SelectItem value={UNASSIGNED}>
                {staffLabel(UNASSIGNED)}
              </SelectItem>
              {choices.map((staffMember) => (
                <SelectItem key={staffMember.id} value={String(staffMember.id)}>
                  {staffLabel(String(staffMember.id))}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="bulk-public">
            {translate("resources.vacancies.bulk.public_label", {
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
