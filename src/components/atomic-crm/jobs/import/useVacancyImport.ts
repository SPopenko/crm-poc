import { useCallback } from "react";
import { useDataProvider, useGetIdentity, useCanAccess } from "ra-core";
import * as Papa from "papaparse";

import type { ImportRow } from "../../dataImport/types";
import { VACANCY_FILLED_CLOSURE_REASON } from "../../root/defaultConfiguration";
import { useConfigurationContext } from "../../root/ConfigurationContext";
import type { Company, Job, JobType, Pipeline, Sale } from "../../types";
import {
  parseVacancyRows,
  type RejectedRow,
  type VacancyImportRecord,
} from "./vacancyImportRows";

export interface VacancyImportResult {
  imported: number;
  rejected: RejectedRow[];
}

const PAGE = { page: 1, perPage: 1000 };
const SORT = { field: "id", order: "ASC" } as const;
const BATCH_SIZE = 10;

const readCsv = (file: File) =>
  new Promise<ImportRow[]>((resolve, reject) =>
    Papa.parse<ImportRow>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header) => header.trim().toLocaleLowerCase(),
      complete: (results) => resolve(results.data),
      error: reject,
    }),
  );

/**
 * Imports vacancies from a CSV file: valid rows are created, the others are
 * returned with the reason they were rejected (story #66).
 */
export const useVacancyImport = () => {
  const dataProvider = useDataProvider();
  const { identity } = useGetIdentity();
  const { canAccess } = useCanAccess({ resource: "sales", action: "list" });
  const { closureReasons } = useConfigurationContext();

  return useCallback(
    async (file: File): Promise<VacancyImportResult> => {
      const rows = await readCsv(file);
      const [units, recruiters, existing, pipelines, jobTypes] =
        await Promise.all([
          dataProvider.getList<Company>("companies", {
            pagination: PAGE,
            sort: SORT,
            filter: {},
          }),
          dataProvider.getList<Sale>("sales", {
            pagination: PAGE,
            sort: SORT,
            filter: {},
          }),
          dataProvider.getList<Job>("jobs", {
            pagination: PAGE,
            sort: SORT,
            filter: {},
          }),
          dataProvider.getList<Pipeline>("pipelines", {
            pagination: { page: 1, perPage: 1 },
            sort: SORT,
            filter: {},
          }),
          dataProvider.getList<JobType>("job_types", {
            pagination: { page: 1, perPage: 1 },
            sort: SORT,
            filter: {},
          }),
        ]);
      const { valid, rejected } = parseVacancyRows(rows, {
        units: units.data,
        recruiters: recruiters.data,
        existing: existing.data,
        signedIn: identity
          ? { id: identity.id, administrator: canAccess === true }
          : null,
      });

      const today = new Date().toISOString().slice(0, 10);
      const cancelReason = closureReasons.find(
        (reason) => reason.value !== VACANCY_FILLED_CLOSURE_REASON,
      )?.value;
      const toData = (record: VacancyImportRecord) => ({
        ...record,
        pipeline_id: pipelines.data[0]?.id,
        job_type_id: jobTypes.data[0]?.id,
        opened_at: today,
        created_at: new Date().toISOString(),
        ...(record.status === "active"
          ? {}
          : {
              closed_at: today,
              closure_reason:
                record.status === "filled"
                  ? VACANCY_FILLED_CLOSURE_REASON
                  : cancelReason,
            }),
      });

      let imported = 0;
      const failed: RejectedRow[] = [];
      for (let i = 0; i < valid.length; i += BATCH_SIZE) {
        const batch = valid.slice(i, i + BATCH_SIZE);
        const results = await Promise.allSettled(
          batch.map(({ record }) =>
            dataProvider.create<Job>("jobs", { data: toData(record) }),
          ),
        );
        results.forEach((result, index) => {
          if (result.status === "fulfilled") {
            imported += 1;
            return;
          }
          console.error("Failed to import a vacancy", result.reason);
          failed.push({
            row: batch[index].row,
            title: batch[index].record.title,
            code: "save_failed",
          });
        });
      }
      return {
        imported,
        rejected: [...rejected, ...failed].sort((a, b) => a.row - b.row),
      };
    },
    [dataProvider, identity, canAccess, closureReasons],
  );
};
