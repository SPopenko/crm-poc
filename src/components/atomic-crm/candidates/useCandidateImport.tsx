import { useDataProvider, useGetIdentity } from "ra-core";
import { useCallback, useMemo } from "react";

import { toWebUrl } from "@/lib/urls";

import type { Tag } from "../types";
import { createEachRowDetailed } from "../dataImport/createEachRow";
import { fetchRecordsWithCache } from "../dataImport/fetchRecordsWithCache";
import { useUnitResolver } from "../dataImport/useUnitResolver";
import {
  toEnum,
  toInteger,
  toIsoDate,
  toText,
  toTimestamp,
} from "../dataImport/parseCell";
import type { ImportCell } from "../dataImport/types";
import { consentLegalBases } from "./candidateFields";
import type { DuplicateProbe } from "./duplicates/duplicateMatching";
import {
  createImportDuplicateChecker,
  POSSIBLE_DUPLICATE_TAG,
} from "./duplicates/importDuplicates";

export type CandidateImportSchema = {
  first_name: string;
  last_name: string;
  gender: string;
  title: string;
  unit: string;
  email_work: string;
  email_home: string;
  email_other: string;
  phone_work: string;
  phone_home: string;
  phone_other: string;
  background: string;
  avatar: string;
  first_seen: string;
  last_seen: string;
  status: string;
  tags: string;
  linkedin_url: string;
  current_company?: string;
  location?: string;
  skills?: string;
  expected_salary?: string;
  available_from?: string;
  source?: string;
  pronouns?: string;
  date_of_birth?: string;
  citizenship?: string;
  civilian_job?: string;
  city?: string;
  document_type?: string;
  document_number?: string;
  consent_legal_basis?: string;
  consent_date?: string;
  consent_source?: string;
};

export function useCandidateImport() {
  const today = new Date().toISOString();
  const user = useGetIdentity();
  const dataProvider = useDataProvider();

  const getUnits = useUnitResolver();

  // Tags cache to avoid creating the same tag multiple times and costly roundtrips
  // Cache is dependent of dataProvider, so it's safe to use it as a dependency
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tagsCache = useMemo(() => new Map<string, Tag>(), [dataProvider]);
  const getTags = useCallback(
    async (names: string[]) =>
      fetchRecordsWithCache<Tag>(
        "tags",
        tagsCache,
        names,
        (name) => ({
          name,
          color: "#f9f9f9",
        }),
        dataProvider,
      ),
    [tagsCache, dataProvider],
  );

  const isDuplicate = useMemo(
    () => createImportDuplicateChecker(dataProvider),
    [dataProvider],
  );

  const processBatch = useCallback(
    async (batch: CandidateImportSchema[]) => {
      // sequential, so a person listed twice in one batch is caught as well
      const duplicateFlags: boolean[] = [];
      for (const row of batch) {
        duplicateFlags.push(await isDuplicate(toDuplicateProbe(row)));
      }
      const duplicates = duplicateFlags.filter(Boolean).length;
      const [units, tags] = await Promise.all([
        getUnits(batch.flatMap((row) => toText(row.unit) ?? [])),
        getTags([
          ...batch.flatMap((row) => parseTags(row.tags)),
          ...(duplicates ? [POSSIBLE_DUPLICATE_TAG] : []),
        ]),
      ]);

      const { created, errors } = await createEachRowDetailed(
        // async, so a row that cannot be read is refused on its own instead of
        // failing the batch
        batch.map(
          async (
            {
              first_name,
              last_name,
              gender,
              title,
              email_work,
              email_home,
              email_other,
              phone_work,
              phone_home,
              phone_other,
              background,
              first_seen,
              last_seen,
              status,
              unit: unitName,
              tags: tagNames,
              linkedin_url,
              current_company,
              location,
              skills,
              expected_salary,
              available_from,
              source,
              pronouns,
              date_of_birth,
              citizenship,
              civilian_job,
              city,
              document_type,
              document_number,
              consent_legal_basis,
              consent_date,
              consent_source,
            },
            index,
          ) => {
            if (!toText(first_name) || !toText(last_name)) {
              throw new Error("First name and last name are required");
            }
            if (date_of_birth && !toIsoDate(date_of_birth)) {
              throw new Error(`Invalid date of birth "${date_of_birth}"`);
            }
            const consentBasis = toEnum(
              consent_legal_basis,
              consentLegalBases.map(({ id }) => id),
            );
            if (toText(consent_legal_basis) && !consentBasis) {
              throw new Error(
                `Invalid consent legal basis "${consent_legal_basis}"`,
              );
            }
            const consentDay = toIsoDate(consent_date)?.slice(0, 10);
            if (toText(consent_date) && !consentDay) {
              throw new Error(`Invalid consent date "${consent_date}"`);
            }
            const email_jsonb = [
              { email: email_work, type: "Work" },
              { email: email_home, type: "Home" },
              { email: email_other, type: "Other" },
            ].filter(({ email }) => email);
            const phone_jsonb = [
              { number: phone_work, type: "Work" },
              { number: phone_home, type: "Home" },
              { number: phone_other, type: "Other" },
            ].filter(({ number }) => number);
            const unit = units.get(toText(unitName) ?? "");
            const tagList = [
              ...parseTags(tagNames),
              ...(duplicateFlags[index] ? [POSSIBLE_DUPLICATE_TAG] : []),
            ]
              .map((name) => tags.get(name))
              .filter((tag): tag is Tag => !!tag);

            return dataProvider.create("candidates", {
              data: {
                first_name,
                last_name,
                gender,
                title,
                email_jsonb,
                phone_jsonb,
                background,
                first_seen: readTimestamp(first_seen, "first_seen") ?? today,
                last_seen: readTimestamp(last_seen, "last_seen") ?? today,
                status,
                unit_id: unit?.id,
                tags: tagList.map((tag) => tag.id),
                staff_id: user?.identity?.id,
                linkedin_url: toWebUrl(linkedin_url),
                current_company: toText(current_company),
                location: toText(location),
                skills: parseTags(skills),
                expected_salary: toInteger(expected_salary),
                available_from: toIsoDate(available_from)?.slice(0, 10),
                source: toText(source),
                pronouns: toText(pronouns),
                date_of_birth: toIsoDate(date_of_birth)?.slice(0, 10),
                citizenship: toText(citizenship),
                civilian_job: toText(civilian_job),
                city: toText(city),
                document_type: toText(document_type),
                document_number: toText(document_number),
                consent_legal_basis: consentBasis,
                consent_date: consentDay,
                consent_source: toText(consent_source) ?? "CSV import",
              },
            });
          },
        ),
      );
      return { created, duplicates, errors };
    },
    [dataProvider, getUnits, getTags, isDuplicate, user?.identity?.id, today],
  );

  return processBatch;
}

const toDuplicateProbe = (row: CandidateImportSchema): DuplicateProbe => ({
  document_number: toText(row.document_number) ?? undefined,
  phone_jsonb: [row.phone_work, row.phone_home, row.phone_other]
    .filter(Boolean)
    .map((number) => ({ number: String(number), type: "Other" as const })),
});

const parseTags = (cell: ImportCell) =>
  toText(cell)
    ?.split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag) ?? [];

/** The timestamp of a date cell; a cell that cannot be read refuses its row */
const readTimestamp = (cell: ImportCell, column: string) => {
  const timestamp = toTimestamp(cell);
  if (toText(cell) && !timestamp) {
    throw new Error(`Invalid ${column} "${cell}"`);
  }
  return timestamp;
};
