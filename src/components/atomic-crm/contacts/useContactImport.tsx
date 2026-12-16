import { useDataProvider, useGetIdentity } from "ra-core";
import { useCallback, useMemo } from "react";

import type { Tag } from "../types";
import { createEachRowDetailed } from "../dataImport/createEachRow";
import { fetchRecordsWithCache } from "../dataImport/fetchRecordsWithCache";
import { useCompanyResolver } from "../dataImport/useCompanyResolver";
import { toEnum, toInteger, toIsoDate, toText } from "../dataImport/parseCell";
import type { DuplicateProbe } from "./duplicates/duplicateMatching";
import {
  createImportDuplicateChecker,
  POSSIBLE_DUPLICATE_TAG,
} from "./duplicates/importDuplicates";

export type ContactImportSchema = {
  first_name: string;
  last_name: string;
  gender: string;
  title: string;
  company: string;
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
  has_newsletter: string;
  status: string;
  tags: string;
  linkedin_url: string;
  contact_type?: string;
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
  consent_source?: string;
};

const CONTACT_TYPES = ["candidate", "client_contact"] as const;

export function useContactImport() {
  const today = new Date().toISOString();
  const user = useGetIdentity();
  const dataProvider = useDataProvider();

  const getCompanies = useCompanyResolver();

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
    async (batch: ContactImportSchema[]) => {
      // sequential, so a person listed twice in one batch is caught as well
      const duplicateFlags: boolean[] = [];
      for (const row of batch) {
        duplicateFlags.push(await isDuplicate(toDuplicateProbe(row)));
      }
      const duplicates = duplicateFlags.filter(Boolean).length;
      const [companies, tags] = await Promise.all([
        getCompanies(
          batch
            .map((contact) => contact.company?.trim())
            .filter((name) => name),
        ),
        getTags([
          ...batch.flatMap((batch) => parseTags(batch.tags)),
          ...(duplicates ? [POSSIBLE_DUPLICATE_TAG] : []),
        ]),
      ]);

      const { created, errors } = await createEachRowDetailed(
        batch.map(
          (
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
              has_newsletter,
              status,
              company: companyName,
              tags: tagNames,
              linkedin_url,
              contact_type,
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
              consent_source,
            },
            index,
          ) => {
            if (!toText(first_name) || !toText(last_name)) {
              return Promise.reject(
                new Error("First name and last name are required"),
              );
            }
            if (date_of_birth && !toIsoDate(date_of_birth)) {
              return Promise.reject(
                new Error(`Invalid date of birth "${date_of_birth}"`),
              );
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
            const company = companyName?.trim()
              ? companies.get(companyName.trim())
              : undefined;
            const tagList = [
              ...parseTags(tagNames),
              ...(duplicateFlags[index] ? [POSSIBLE_DUPLICATE_TAG] : []),
            ]
              .map((name) => tags.get(name))
              .filter((tag): tag is Tag => !!tag);

            return dataProvider.create("contacts", {
              data: {
                first_name,
                last_name,
                gender,
                title,
                email_jsonb,
                phone_jsonb,
                background,
                first_seen: first_seen
                  ? new Date(first_seen).toISOString()
                  : today,
                last_seen: last_seen
                  ? new Date(last_seen).toISOString()
                  : today,
                has_newsletter,
                status,
                company_id: company?.id,
                tags: tagList.map((tag) => tag.id),
                sales_id: user?.identity?.id,
                linkedin_url,
                contact_type:
                  toEnum(contact_type, CONTACT_TYPES) ?? "candidate",
                current_company: toText(current_company),
                location: toText(location),
                skills: parseTags(skills ?? ""),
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
                consent_source: toText(consent_source) ?? "CSV import",
              },
            });
          },
        ),
      );
      return { created, duplicates, errors };
    },
    [
      dataProvider,
      getCompanies,
      getTags,
      isDuplicate,
      user?.identity?.id,
      today,
    ],
  );

  return processBatch;
}

const toDuplicateProbe = (row: ContactImportSchema): DuplicateProbe => ({
  document_number: toText(row.document_number) ?? undefined,
  phone_jsonb: [row.phone_work, row.phone_home, row.phone_other]
    .filter(Boolean)
    .map((number) => ({ number: String(number), type: "Other" as const })),
});

const parseTags = (tags: string) =>
  tags
    ?.split(",")
    ?.map((tag: string) => tag.trim())
    ?.filter((tag: string) => tag) ?? [];
