import { useState } from "react";
import { Pencil } from "lucide-react";
import { useTranslate } from "ra-core";
import { BulkExportButton } from "@/components/admin/bulk-export-button";
import { SelectAllButton } from "@/components/admin/select-all-button";
import { Button } from "@/components/ui/button";

import { VacancyBulkCloseDialog } from "./VacancyBulkCloseDialog";
import { VacancyBulkEditDialog } from "./VacancyBulkEditDialog";

/** Buttons of the vacancy list's bulk bar: Edit, Close vacancies, Export (D19) */
export const VacancyBulkActions = () => {
  const translate = useTranslate();
  const [dialog, setDialog] = useState<"edit" | "close" | null>(null);
  return (
    <>
      <SelectAllButton />
      <Button variant="outline" size="sm" onClick={() => setDialog("edit")}>
        <Pencil className="h-4 w-4" />
        {translate("ra.action.edit")}
      </Button>
      <Button variant="outline" size="sm" onClick={() => setDialog("close")}>
        {translate("resources.vacancies.bulk.close_confirm", {
          _: "Close vacancies",
        })}
      </Button>
      <BulkExportButton />
      {dialog === "edit" ? (
        <VacancyBulkEditDialog onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "close" ? (
        <VacancyBulkCloseDialog onClose={() => setDialog(null)} />
      ) : null}
    </>
  );
};
