import { toWebUrl } from "@/lib/urls";
import { useState } from "react";
import {
  type Identifier,
  useDataProvider,
  useEvent,
  useGetIdentity,
  useRefresh,
} from "ra-core";
import { JSONParser, type JsonTypes } from "@streamparser/json-whatwg";
import mime from "mime/lite";
import type { CrmDataProvider } from "../providers/types";
import type { RAFile } from "../types";
import { candidateGender } from "../candidates/candidateModel";
import {
  createImportDuplicateChecker,
  POSSIBLE_DUPLICATE_TAG,
} from "../candidates/duplicates/importDuplicates";
import { createImportTagResolver } from "./createImportTagResolver";
import { validateImportFile } from "./importFileValidation";
import {
  isUnit,
  isCandidate,
  isNote,
  isStaffMember,
  isTask,
  type UnitImport,
} from "./importRecordGuards";

export type ImportFromJsonStats = {
  staff: number;
  units: number;
  contactPoints: number;
  candidates: number;
  notes: number;
  tasks: number;
};

export type ImportFromJsonFailures = {
  staff: Array<JsonTypes.JsonPrimitive | JsonTypes.JsonStruct | undefined>;
  units: Array<JsonTypes.JsonPrimitive | JsonTypes.JsonStruct | undefined>;
  contactPoints: Array<
    JsonTypes.JsonPrimitive | JsonTypes.JsonStruct | undefined
  >;
  candidates: Array<JsonTypes.JsonPrimitive | JsonTypes.JsonStruct | undefined>;
  notes: Array<JsonTypes.JsonPrimitive | JsonTypes.JsonStruct | undefined>;
  tasks: Array<JsonTypes.JsonPrimitive | JsonTypes.JsonStruct | undefined>;
};

export type ImportFromJsonIdleState = {
  status: "idle";
  error: null;
  stats: ImportFromJsonStats;
  failedImports: ImportFromJsonFailures;
};

export type ImportFromJsonImportingState = {
  status: "importing";
  stats: ImportFromJsonStats;
  error: null;
  failedImports: ImportFromJsonFailures;
};

export type ImportFromJsonErrorState = {
  status: "error";
  error: Error;
  stats: ImportFromJsonStats;
  failedImports: ImportFromJsonFailures;
  duration: number;
};

export type ImportFromJsonSuccessState = {
  status: "success";
  stats: ImportFromJsonStats;
  error: null;
  failedImports: ImportFromJsonFailures;
  duration: number;
};

export type ImportFromJsonState =
  | ImportFromJsonErrorState
  | ImportFromJsonIdleState
  | ImportFromJsonImportingState
  | ImportFromJsonSuccessState;

export type ImportFromJsonFunction = (file: File) => Promise<void>;
type ResetFunction = () => void;

const defaultFailedImports = {
  staff: [],
  units: [],
  contactPoints: [],
  candidates: [],
  notes: [],
  tasks: [],
};

const defaultStats = {
  staff: 0,
  units: 0,
  contactPoints: 0,
  candidates: 0,
  notes: 0,
  tasks: 0,
};

/**
 * A hook that returns a function to import data from a JSON file.
 * We do the import on the client because edge functions are limited in both execution time and memory.
 */
export const useImportFromJson = (): [
  ImportFromJsonState,
  ImportFromJsonFunction,
  ResetFunction,
] => {
  const { data: currentStaffMember } = useGetIdentity();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const refresh = useRefresh();
  const [state, setState] = useState<ImportFromJsonState>({
    status: "idle",
    error: null,
    stats: defaultStats,
    failedImports: defaultFailedImports,
  });

  const reset = useEvent(() => {
    setState({
      status: "idle",
      error: null,
      stats: defaultStats,
      failedImports: defaultFailedImports,
    });
  });

  const importFile = useEvent(async (file: File) => {
    if (currentStaffMember == null) {
      throw new Error("Importing data requires to be authenticated");
    }
    const startedAt = new Date();

    setState({
      status: "importing",
      stats: defaultStats,
      failedImports: defaultFailedImports,
      error: null,
    });

    // an invalid file is refused as a whole, before anything is written
    const text = await file.text();
    const fileErrors = validateImportFile(text);
    if (fileErrors.length > 0) {
      setState({
        status: "error",
        error: new Error(fileErrors.join("\n")),
        stats: defaultStats,
        failedImports: defaultFailedImports,
        duration: new Date().valueOf() - startedAt.valueOf(),
      });
      return;
    }
    // read before the import: a candidate may precede its unit in the file, and
    // the name counts even when the unit cannot be created
    const unitNames = getUnitNames(text);
    const isDuplicate = createImportDuplicateChecker(dataProvider);
    const getTagId = createImportTagResolver(dataProvider);

    const idsMaps: {
      staff: Record<number, Identifier>;
      units: Record<number, Identifier>;
      candidates: Record<number, Identifier>;
    } = {
      staff: {},
      units: {},
      candidates: {},
    };

    const importStaffMember = async (
      dataToImport: JsonTypes.JsonPrimitive | JsonTypes.JsonStruct | undefined,
    ) => {
      try {
        if (!isStaffMember(dataToImport)) {
          throw new Error(`Error while importing staff member: Invalid data`);
        }
        const existingRecordResponse = await dataProvider.getList("staff", {
          filter: { email: dataToImport.email.trim() },
          pagination: { page: 1, perPage: 1 },
          sort: { field: "id", order: "ASC" },
        });
        if (existingRecordResponse.total === 1) {
          idsMaps.staff[dataToImport.id] = existingRecordResponse.data[0].id;
          return existingRecordResponse.data[0].id;
        }

        const data = await dataProvider.staffCreate({
          email: dataToImport.email.trim(),
          first_name: dataToImport.first_name.trim(),
          last_name: dataToImport.last_name.trim(),
          administrator: false,
          disabled: false,
        });

        idsMaps.staff[dataToImport.id] = data.id;
        setState((old) => {
          if (old.status === "error") {
            return {
              ...old,
              stats: {
                ...(old.stats ?? defaultStats),
                staff: (old.stats ?? defaultStats).staff + 1,
              },
            };
          }
          return {
            ...old,
            status: "importing",
            stats: {
              ...(old.stats ?? defaultStats),
              staff: (old.stats ?? defaultStats).staff + 1,
            },
            error: null,
          };
        });
        return data;
      } catch (err) {
        const duration = new Date().valueOf() - startedAt.valueOf();
        setState((old) => ({
          ...old,
          status: "error",
          error: new Error(
            `Error while importing staff member: ${(err as Error).message}`,
          ),
          failedImports: {
            ...old.failedImports,
            staff: [
              ...old.failedImports.staff,
              { ...(dataToImport as any), error: (err as Error).message },
            ],
          },
          duration,
        }));
      }
    };

    const importUnit = async (
      dataToImport: JsonTypes.JsonPrimitive | JsonTypes.JsonStruct | undefined,
    ) => {
      if (!isUnit(dataToImport)) {
        setState((old) => ({
          ...old,
          status: "importing",
          error: null,
          failedImports: {
            ...old.failedImports,
            units: [
              ...old.failedImports.units,
              { ...(dataToImport as any), error: "Invalid format" },
            ],
          },
        }));
        return;
      }
      try {
        const { data } = await dataProvider.create("units", {
          data: {
            name: dataToImport.name.trim(),
            description: dataToImport.description?.trim(),
            city: dataToImport.city?.trim(),
            country: dataToImport.country?.trim(),
            address: dataToImport.address?.trim(),
            website: toWebUrl(dataToImport.website),
            phone_number: dataToImport.phone_number?.trim(),
            unit_type: dataToImport.unit_type?.trim(),
            region: dataToImport.region?.trim(),
            notes: dataToImport.notes?.trim(),
            staff_id: dataToImport.staff_id
              ? idsMaps.staff[dataToImport.staff_id]
              : currentStaffMember.id,
            created_at: dataToImport.created_at,
          },
        });

        idsMaps.units[dataToImport.id] = data.id;
        for (const point of dataToImport.contact_points ?? []) {
          try {
            if (
              !point ||
              typeof point.name !== "string" ||
              !point.name.trim()
            ) {
              throw new Error("Invalid contact point");
            }
            await dataProvider.create("unit_contact_points", {
              data: {
                unit_id: data.id,
                name: point.name.trim(),
                role: point.role?.trim(),
                phone: point.phone?.trim(),
                email: point.email?.trim(),
              },
            });
            setState((old) => ({
              ...old,
              stats: {
                ...old.stats,
                contactPoints: old.stats.contactPoints + 1,
              },
            }));
          } catch (err) {
            setState((old) => ({
              ...old,
              failedImports: {
                ...old.failedImports,
                contactPoints: [
                  ...old.failedImports.contactPoints,
                  { ...(point as any), error: (err as Error).message },
                ],
              },
            }));
          }
        }
        setState((old) => ({
          ...old,
          status: "importing",
          stats: {
            ...old.stats,
            units: old.stats.units + 1,
          },
          error: null,
        }));
        return data;
      } catch (err) {
        console.error(err);
        setState((old) => ({
          ...old,
          status: "importing",
          error: null,
          failedImports: {
            ...old.failedImports,
            units: [
              ...old.failedImports.units,
              { ...(dataToImport as any), error: (err as Error).message },
            ],
          },
        }));
      }
    };

    const importCandidate = async (
      dataToImport: JsonTypes.JsonPrimitive | JsonTypes.JsonStruct | undefined,
    ) => {
      if (!isCandidate(dataToImport)) {
        setState((old) => ({
          ...old,
          status: "importing",
          error: null,
          failedImports: {
            ...old.failedImports,
            candidates: [
              ...old.failedImports.candidates,
              { ...(dataToImport as any), error: "Invalid format" },
            ],
          },
        }));
        return;
      }

      try {
        // Validate gender against valid values
        const gender = dataToImport.gender?.trim();
        if (gender && !candidateGender.some((g) => g.value === gender)) {
          setState((old) => ({
            ...old,
            status: "importing",
            error: null,
            failedImports: {
              ...old.failedImports,
              candidates: [
                ...old.failedImports.candidates,
                {
                  ...(dataToImport as any),
                  error: `Invalid gender "${gender}". Must be one of: ${candidateGender.map((g) => g.value).join(", ")}`,
                },
              ],
            },
          }));
          return;
        }

        const phone_jsonb = Array.isArray(dataToImport.phones)
          ? dataToImport.phones
          : undefined;
        // checked before any other await, so records are compared in file order
        const isDuplicateRecord = await isDuplicate({
          document_number: dataToImport.document_number,
          phone_jsonb,
        });

        const tagNames = [
          ...(Array.isArray(dataToImport.tags) ? dataToImport.tags : []),
          ...(isDuplicateRecord ? [POSSIBLE_DUPLICATE_TAG] : []),
        ]
          .filter((name): name is string => typeof name === "string")
          .map((name) => name.trim())
          .filter(Boolean);
        const tagsIds = await Promise.all([...new Set(tagNames)].map(getTagId));

        const { data } = await dataProvider.create("candidates", {
          data: {
            date_of_birth: dataToImport.date_of_birth,
            citizenship: dataToImport.citizenship?.trim(),
            civilian_job: dataToImport.civilian_job?.trim(),
            city: dataToImport.city?.trim(),
            document_type: dataToImport.document_type?.trim(),
            document_number: dataToImport.document_number?.trim(),
            consent_source: "JSON import",
            last_name: dataToImport.last_name.trim(),
            first_name: dataToImport.first_name.trim(),
            title: dataToImport.title?.trim(),
            background: dataToImport.background?.trim(),
            linkedin_url: toWebUrl(dataToImport.linkedin_url),
            gender: gender || undefined,
            current_company:
              dataToImport.current_company?.trim() ||
              unitNames.get(String(dataToImport.unit_id)),
            email_jsonb: Array.isArray(dataToImport.emails)
              ? dataToImport.emails
              : undefined,
            phone_jsonb,
            staff_id: dataToImport.staff_id
              ? idsMaps.staff[dataToImport.staff_id]
              : currentStaffMember.id,
            tags: tagsIds,
            first_seen: dataToImport.created_at,
            last_seen: dataToImport.updated_at,
          },
        });
        idsMaps.candidates[dataToImport.id] = data.id;
        setState((old) => ({
          ...old,
          status: "importing",
          stats: {
            ...old.stats,
            candidates: old.stats.candidates + 1,
          },
          error: null,
        }));
        return data;
      } catch (err) {
        console.error(err);
        setState((old) => ({
          ...old,
          status: "importing",
          error: null,
          failedImports: {
            ...old.failedImports,
            candidates: [
              ...old.failedImports.candidates,
              { ...(dataToImport as any), error: (err as Error).message },
            ],
          },
        }));
      }
    };

    const importNote = async (
      dataToImport: JsonTypes.JsonPrimitive | JsonTypes.JsonStruct | undefined,
    ) => {
      if (!isNote(dataToImport)) {
        setState((old) => ({
          ...old,
          status: "importing",
          failedImports: {
            ...old.failedImports,
            notes: [
              ...old.failedImports.notes,
              { ...(dataToImport as any), error: "Invalid format" },
            ],
          },
          error: null,
        }));
        return;
      }
      try {
        if (idsMaps.staff[dataToImport.staff_id] == null) {
          console.error(
            `note ${dataToImport.text} has an invalid staff ID: ${dataToImport.staff_id}. Fallback to default staff member`,
          );
        }
        if (idsMaps.candidates[dataToImport.candidate_id] == null) {
          setState((old) => ({
            ...old,
            status: "importing",
            failedImports: {
              ...old.failedImports,
              notes: [
                ...old.failedImports.notes,
                {
                  ...(dataToImport as any),
                  error: `Invalid candidate_id ${dataToImport.candidate_id}`,
                },
              ],
            },
            error: null,
          }));
          return;
        }

        const attachments: Array<
          Omit<RAFile, "rawFile"> & {
            rawFile: { name: string; type: string | null };
          }
        > = [];
        if (Array.isArray(dataToImport.attachments)) {
          for (const file of dataToImport.attachments) {
            if (!toWebUrl(file.url)) continue;
            attachments.push({
              src: file.url,
              title: file.name,
              rawFile: {
                name: file.name,
                type: mime.getType(file.name.split(".").pop()!),
              },
            });
          }
        }

        await dataProvider.create("candidate_notes", {
          data: {
            candidate_id: idsMaps.candidates[dataToImport.candidate_id],
            staff_id:
              idsMaps.staff[dataToImport.staff_id] ?? currentStaffMember.id,
            text: dataToImport.text,
            date: dataToImport.date,
            attachments,
          },
        });
        setState((old) => ({
          ...old,
          status: "importing",
          stats: {
            ...old.stats,
            notes: old.stats.notes + 1,
          },
          error: null,
        }));
      } catch (err) {
        console.error(err);
        setState((old) => ({
          ...old,
          status: "importing",
          failedImports: {
            ...old.failedImports,
            notes: [
              ...old.failedImports.notes,
              { ...(dataToImport as any), error: (err as Error).message },
            ],
          },
          error: null,
        }));
      }
    };

    const importTask = async (
      dataToImport: JsonTypes.JsonPrimitive | JsonTypes.JsonStruct | undefined,
    ) => {
      if (!isTask(dataToImport)) {
        setState((old) => ({
          ...old,
          status: "importing",
          failedImports: {
            ...old.failedImports,
            tasks: [
              ...old.failedImports.tasks,
              { ...(dataToImport as any), error: "Invalid format" },
            ],
          },
          error: null,
        }));
        return;
      }
      try {
        if (idsMaps.staff[dataToImport.staff_id] == null) {
          console.error(
            `task ${dataToImport.text} has an invalid staff ID: ${dataToImport.staff_id}. Fallback to default staff member`,
          );
        }
        if (idsMaps.candidates[dataToImport.candidate_id] == null) {
          setState((old) => ({
            ...old,
            status: "importing",
            failedImports: {
              ...old.failedImports,
              tasks: [
                ...old.failedImports.tasks,
                {
                  ...(dataToImport as any),
                  error: `Invalid candidate_id ${dataToImport.candidate_id}`,
                },
              ],
            },
            error: null,
          }));
          return;
        }

        await dataProvider.create("tasks", {
          data: {
            candidate_id: idsMaps.candidates[dataToImport.candidate_id],
            staff_id:
              idsMaps.staff[dataToImport.staff_id] ?? currentStaffMember.id,
            text: dataToImport.text,
            due_date: dataToImport.due_date || undefined,
            done_date: dataToImport.done_date || undefined,
          },
        });
        setState((old) => ({
          ...old,
          status: "importing",
          stats: {
            ...old.stats,
            tasks: old.stats.tasks + 1,
          },
          error: null,
        }));
      } catch (err) {
        console.error(err);
        setState((old) => ({
          ...old,
          status: "importing",
          failedImports: {
            ...old.failedImports,
            tasks: [
              ...old.failedImports.tasks,
              { ...(dataToImport as any), error: (err as Error).message },
            ],
          },
          error: null,
        }));
      }
    };

    let currentTask: Promise<any> | null = null;
    let currentBatch: Array<Promise<void>> = [];
    const BATCH_SIZE = 50;

    const parser = new JSONParser({
      paths: [
        "$.staff.*",
        "$.units.*",
        "$.candidates.*",
        "$.notes.*",
        "$.tasks.*",
      ],
      keepStack: false,
    });
    const stream = file.stream();
    const reader = stream.pipeThrough(parser).getReader();

    const proccesBatchIfPossible = async (
      shouldProcessIncompleteBatch: boolean = false,
    ) => {
      if (currentBatch.length === BATCH_SIZE || shouldProcessIncompleteBatch) {
        currentTask = Promise.all(currentBatch);
        await currentTask;
        currentBatch = [];
        currentTask = null;
      }
    };
    let currentType: Types = "staff";
    while (true) {
      const { done, value: parsedElementInfo } = await reader.read();
      if (done) {
        await proccesBatchIfPossible(true);
        break;
      }
      const { value, stack, partial } = parsedElementInfo;
      if (partial) continue;
      const type =
        stack.length > 1 ? getType(stack[1].key?.toString()) : undefined;

      if (type == null) {
        continue;
      }

      if (type !== currentType) {
        // When moving to another type, make sure we wait for the previous batch to be imported
        await proccesBatchIfPossible(true);
        currentType = type;
      }
      switch (type) {
        case "staff": {
          currentBatch.push(importStaffMember(value));
          break;
        }
        case "units": {
          currentBatch.push(importUnit(value));
          break;
        }
        case "candidates": {
          currentBatch.push(importCandidate(value));
          break;
        }
        case "notes": {
          currentBatch.push(importNote(value));
          break;
        }
        case "tasks": {
          currentBatch.push(importTask(value));
          break;
        }
      }
      try {
        await proccesBatchIfPossible();
      } catch {
        // the state should have been set by the function that throw the error
        // stop the import
        await reader.cancel();
      }
    }

    setState((old) => {
      if (old.status === "error") {
        return old;
      }
      const duration = new Date().valueOf() - startedAt.valueOf();
      return {
        ...old,
        status: "success",
        duration,
      };
    });
    refresh();
  });

  return [state, importFile, reset];
};

/** Unit names by file id, from a file that passed validateImportFile */
const getUnitNames = (text: string): Map<string, string> => {
  const { units = [] } = JSON.parse(text) as { units?: UnitImport[] };
  return new Map(
    units.map((unit) => [String(unit.id), String(unit.name).trim()]),
  );
};

const TYPES = ["staff", "units", "candidates", "notes", "tasks"] as const;
type Types = (typeof TYPES)[number];

const getType = (value: string | undefined): Types | undefined => {
  const type = value as Types;
  if (TYPES.includes(type)) return type;
  return undefined;
};
