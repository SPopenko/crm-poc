import { useDataProvider, useGetIdentity } from "ra-core";
import { useCallback, useRef } from "react";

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
import {
  CONTACT_TYPES,
  type ContactType,
  splitContactCell,
} from "./candidateContacts";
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
  email_mobile?: string;
  phone_work: string;
  phone_home: string;
  phone_other: string;
  phone_mobile?: string;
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

  const { getUnits, resetUnits } = useUnitResolver();

  // Tags cache to avoid creating the same tag multiple times and costly
  // roundtrips; like the units cache, it lasts for one import
  const tagsCache = useRef(new Map<string, Tag>());
  const getTags = useCallback(
    async (names: string[]) =>
      fetchRecordsWithCache<Tag>(
        "tags",
        tagsCache.current,
        names,
        (name) => ({
          name,
          color: "#f9f9f9",
        }),
        dataProvider,
      ),
    [dataProvider],
  );

  const duplicateChecker = useRef<ReturnType<
    typeof createImportDuplicateChecker
  > | null>(null);

  /** Call when an import starts: records may have been deleted since the last */
  const resetCaches = useCallback(() => {
    resetUnits();
    tagsCache.current = new Map();
    duplicateChecker.current = null;
  }, [resetUnits]);

  const processBatch = useCallback(
    async (batch: CandidateImportSchema[]) => {
      // sequential, so a person listed twice in one batch is caught as well
      // a row that will be refused is not remembered as a possible duplicate
      const rowErrors = batch.map(getRowError);
      const isDuplicate = (duplicateChecker.current ??=
        createImportDuplicateChecker(dataProvider));
      const duplicateFlags: boolean[] = [];
      for (const [index, row] of batch.entries()) {
        duplicateFlags.push(
          !rowErrors[index] && (await isDuplicate(toDuplicateProbe(row))),
        );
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
        batch.map(async (row, index) => {
          const {
            first_name,
            last_name,
            gender,
            title,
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
          } = row;
          if (rowErrors[index]) {
            throw new Error(rowErrors[index]);
          }
          const email_jsonb = toEmails(row);
          const phone_jsonb = toPhones(row);
          const unit = units.get(toText(unitName) ?? "");
          const tagList = [
            ...new Set([
              ...parseTags(tagNames),
              ...(duplicateFlags[index] ? [POSSIBLE_DUPLICATE_TAG] : []),
            ]),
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
              first_seen: toTimestamp(first_seen) ?? today,
              last_seen: toTimestamp(last_seen) ?? today,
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
              consent_legal_basis: toConsentBasis(consent_legal_basis),
              consent_date: toIsoDate(consent_date)?.slice(0, 10),
              consent_source: toText(consent_source) ?? "CSV import",
            },
          });
        }),
      );
      return { created, duplicates, errors };
    },
    [dataProvider, getUnits, getTags, user?.identity?.id, today],
  );

  return { processBatch, resetCaches };
}

const toPhones = (row: CandidateImportSchema) =>
  CONTACT_TYPES.flatMap((type) =>
    splitContactCell(
      row[`phone_${type.toLowerCase() as Lowercase<ContactType>}`],
    ).map((number) => ({ number, type })),
  );

const toEmails = (row: CandidateImportSchema) =>
  CONTACT_TYPES.flatMap((type) =>
    splitContactCell(
      row[`email_${type.toLowerCase() as Lowercase<ContactType>}`],
    ).map((email) => ({ email, type })),
  );

const toDuplicateProbe = (row: CandidateImportSchema): DuplicateProbe => ({
  document_number: toText(row.document_number) ?? undefined,
  phone_jsonb: toPhones(row),
});

const parseTags = (cell: ImportCell) =>
  toText(cell)
    ?.split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag) ?? [];

const toConsentBasis = (cell: ImportCell) =>
  toEnum(
    cell,
    consentLegalBases.map(({ id }) => id),
  );

/** Why a row is refused, if it is */
const getRowError = (row: CandidateImportSchema): string | undefined => {
  if (!toText(row.first_name) || !toText(row.last_name)) {
    return "First name and last name are required";
  }
  if (row.date_of_birth && !toIsoDate(row.date_of_birth)) {
    return `Invalid date of birth "${row.date_of_birth}"`;
  }
  if (
    toText(row.consent_legal_basis) &&
    !toConsentBasis(row.consent_legal_basis)
  ) {
    return `Invalid consent legal basis "${row.consent_legal_basis}"`;
  }
  if (toText(row.consent_date) && !toIsoDate(row.consent_date)) {
    return `Invalid consent date "${row.consent_date}"`;
  }
  for (const column of ["first_seen", "last_seen"] as const) {
    if (toText(row[column]) && !toTimestamp(row[column])) {
      return `Invalid ${column} "${row[column]}"`;
    }
  }
};
