import { useState } from "react";
import { Upload } from "lucide-react";
import { useNotify, useRefresh, useTranslate } from "ra-core";
import { Link } from "react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import sampleCsv from "./vacancies_sample.csv?raw";
import type { RejectedRow } from "./vacancyImportRows";
import { VACANCY_IMPORT_COLUMNS } from "./vacancyImportRows";
import { useVacancyImport, type VacancyImportResult } from "./useVacancyImport";

const SAMPLE_NAME = "vacancies_sample.csv";
const SAMPLE_URL = `data:text/csv;name=${SAMPLE_NAME};charset=utf-8,${encodeURIComponent(sampleCsv)}`;

const REASON_DEFAULTS: Record<RejectedRow["code"], string> = {
  title_required: "Title is required",
  unit_required: "Unit is required",
  unit_not_found: 'Unit "%{value}" not found',
  status_invalid: 'Status "%{value}" must be Active, Filled or Cancelled',
  recruiter_not_found: 'Recruiter "%{value}" not found',
  recruiter_not_allowed:
    'Only an administrator can assign "%{value}"; leave the recruiter empty or use your own email',
  public_invalid: 'Public "%{value}" must be yes or no',
  duplicate: "A vacancy with this title already exists in this unit",
  save_failed: "The vacancy could not be saved",
};

/** "Import CSV" button of the vacancy list and its dialog */
export const VacancyImportButton = () => {
  const translate = useTranslate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Upload className="h-4 w-4" />
        {translate("resources.jobs.import.button", { _: "Import CSV" })}
      </Button>
      {open ? <VacancyImportDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
};

const VacancyImportDialog = ({ onClose }: { onClose: () => void }) => {
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const importVacancies = useVacancyImport();
  const [file, setFile] = useState<File | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<VacancyImportResult | null>(null);

  const handleStart = async () => {
    if (!file) return;
    setIsRunning(true);
    try {
      const outcome = await importVacancies(file);
      setResult(outcome);
      refresh();
    } catch (error) {
      console.error("Failed to import vacancies", error);
      notify("crm.data_import.error", { type: "error" });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-[calc(100%-2rem)] gap-5 p-6 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {translate("resources.jobs.import.title", {
              _: "Import vacancies",
            })}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {translate("resources.jobs.import.columns_hint", {
              _: "Unit is matched by name; status is Active, Filled or Cancelled (empty means Active).",
            })}
          </DialogDescription>
        </DialogHeader>
        {result ? (
          <ImportResult result={result} onDone={onClose} />
        ) : (
          <>
            <Alert>
              <AlertDescription className="flex flex-col gap-3">
                {translate("crm.data_import.sample_hint")}
                <Link
                  to={SAMPLE_URL}
                  download={SAMPLE_NAME}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {translate("crm.data_import.sample_download")}
                </Link>
              </AlertDescription>
            </Alert>
            <div className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
              {translate("resources.jobs.import.columns", {
                columns: VACANCY_IMPORT_COLUMNS.join(", "),
                _: "Columns: %{columns}. Title and unit are required.",
              })}{" "}
              {translate("resources.jobs.import.columns_hint", {
                _: "Unit is matched by name; status is Active, Filled or Cancelled (empty means Active).",
              })}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="vacancy-import-file">
                {translate("crm.data_import.csv_file")} *
              </Label>
              <Input
                id="vacancy-import-file"
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>
                {translate("ra.action.cancel")}
              </Button>
              <Button onClick={handleStart} disabled={!file || isRunning}>
                {translate("crm.data_import.start")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

const ImportResult = ({
  result,
  onDone,
}: {
  result: VacancyImportResult;
  onDone: () => void;
}) => {
  const translate = useTranslate();
  return (
    <>
      <Alert role="status">
        <AlertDescription>
          {translate("crm.data_import.complete", {
            importCount: result.imported,
            errorCount: result.rejected.length,
          })}
          .
        </AlertDescription>
      </Alert>
      {result.rejected.length > 0 ? (
        <div className="flex flex-col gap-2">
          <div className="font-medium">
            {translate("resources.jobs.import.rejected", {
              _: "Rejected rows",
            })}
          </div>
          <ul className="max-h-60 divide-y overflow-y-auto rounded-md border text-sm">
            {result.rejected.map((rejected) => (
              <li
                key={rejected.row}
                className="grid grid-cols-[4.5rem_1fr] gap-2 px-3 py-2"
              >
                <span className="text-muted-foreground">
                  {translate("resources.jobs.import.row", {
                    row: rejected.row,
                    _: "Row %{row}",
                  })}
                </span>
                <span>
                  {rejected.title ? (
                    <span className="font-medium">{rejected.title} · </span>
                  ) : null}
                  <span className="text-destructive">
                    {translate(
                      `resources.jobs.import.reasons.${rejected.code}`,
                      {
                        value: rejected.value,
                        _: REASON_DEFAULTS[rejected.code],
                      },
                    )}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            {translate("resources.jobs.import.retry_hint", {
              _: "Fix these rows in the file and import it again; vacancies already imported are not duplicated.",
            })}
          </p>
        </div>
      ) : null}
      <DialogFooter>
        <Button onClick={onDone}>
          {translate("resources.jobs.import.done", { _: "Done" })}
        </Button>
      </DialogFooter>
    </>
  );
};
