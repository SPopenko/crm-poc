import { useQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { useDataProvider, useTranslate } from "ra-core";
import { useMemo } from "react";
import { useWatch } from "react-hook-form";
import { Link } from "react-router";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

import type { Contact } from "../../types";
import {
  type DuplicateProbe,
  type DuplicateReason,
  findDuplicateMatches,
  hasDuplicateKeys,
} from "./duplicateMatching";
import { fetchDuplicateCandidates } from "./fetchDuplicateCandidates";

const REASON_LABELS: Record<DuplicateReason, string> = {
  email: "same email",
  phone: "same phone",
  linkedin: "same LinkedIn profile",
  name: "same name",
};

const MAX_SHOWN = 5;
const STALE_TIME_MS = 60_000;

/**
 * Inline warning in the candidate create form: lists the existing records
 * that share an email, phone, LinkedIn profile or full name with what is
 * being typed, with links to them. It warns, it does not block saving.
 */
export const DuplicateCandidatesWarning = () => {
  const translate = useTranslate();
  const dataProvider = useDataProvider();
  const [first_name, last_name, email_jsonb, phone_jsonb, linkedin_url] =
    useWatch({
      name: [
        "first_name",
        "last_name",
        "email_jsonb",
        "phone_jsonb",
        "linkedin_url",
      ],
    });
  const probe: DuplicateProbe = {
    first_name,
    last_name,
    email_jsonb,
    phone_jsonb,
    linkedin_url,
  };
  const hasKeys = hasDuplicateKeys(probe);
  const { data: contacts } = useQuery({
    queryKey: ["contacts", "duplicateCandidates"],
    queryFn: () => fetchDuplicateCandidates(dataProvider),
    enabled: hasKeys,
    staleTime: STALE_TIME_MS,
  });
  const emailKey = JSON.stringify(email_jsonb);
  const phoneKey = JSON.stringify(phone_jsonb);
  const matches = useMemo(
    () =>
      hasKeys && contacts
        ? findDuplicateMatches(
            {
              first_name,
              last_name,
              email_jsonb: JSON.parse(emailKey ?? "null"),
              phone_jsonb: JSON.parse(phoneKey ?? "null"),
              linkedin_url,
            },
            contacts,
          )
        : [],
    [
      contacts,
      hasKeys,
      first_name,
      last_name,
      emailKey,
      phoneKey,
      linkedin_url,
    ],
  );

  if (!matches.length) return null;

  return (
    <Alert className="mb-4" role="alert">
      <TriangleAlert />
      <AlertTitle>
        {translate("crm.candidates.duplicates.title", {
          _: "Possible duplicate |||| Possible duplicates",
          smart_count: matches.length,
        })}
      </AlertTitle>
      <AlertDescription>
        <ul className="flex flex-col gap-1">
          {matches.slice(0, MAX_SHOWN).map(({ contact, reasons }) => (
            <li key={contact.id}>
              <Link
                to={`/contacts/${contact.id}/show`}
                target="_blank"
                className="underline font-medium"
              >
                {contactLabel(contact)}
              </Link>{" "}
              <span className="text-muted-foreground">
                ({reasons.map((reason) => REASON_LABELS[reason]).join(", ")})
              </span>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
};

const contactLabel = (contact: Contact) =>
  [contact.first_name, contact.last_name].filter(Boolean).join(" ") ||
  `#${contact.id}`;
