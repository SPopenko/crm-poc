import { Fragment } from "react";
import { useLocaleState, useRecordContext, useTranslate } from "ra-core";

import { formatLocalizedDate } from "../misc/RelativeDate";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Candidate } from "../types";
import { consentLegalBases } from "./candidateFields";

/** Aside "Consent": legal basis, date and source of the candidate data */
export const CandidateConsent = () => {
  const translate = useTranslate();
  const [locale = "en"] = useLocaleState();
  const { candidateSources } = useConfigurationContext();
  const record = useRecordContext<Candidate>();
  if (!record) return null;
  const basis = consentLegalBases.find(
    (choice) => choice.id === record.consent_legal_basis,
  );
  const source = candidateSources.find(
    (choice) => choice.value === record.source,
  );
  const intake = record.intake;
  // Stamped by the public application form; read-only
  const intakeRows = intake
    ? [
        {
          key: "reference",
          label: translate("resources.candidates.intake.reference", {
            _: "Application reference",
          }),
          value: intake.reference,
        },
        {
          key: "website",
          label: translate("resources.candidates.intake.website", {
            _: "Website",
          }),
          value: intake.website,
        },
        {
          key: "channel",
          label: translate("resources.candidates.intake.channel", {
            _: "Channel",
          }),
          value: intake.utm_source,
        },
        {
          key: "language",
          label: translate("resources.candidates.intake.language", {
            _: "Form language",
          }),
          value: intake.form_language?.toUpperCase(),
        },
        {
          key: "received",
          label: translate("resources.candidates.intake.received", {
            _: "Received",
          }),
          value: intake.received_at
            ? formatLocalizedDate(intake.received_at, locale)
            : null,
        },
      ].filter((row) => row.value)
    : [];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
      <dt className="text-muted-foreground">
        {translate("resources.candidates.fields.consent_legal_basis", {
          _: "Legal basis",
        })}
      </dt>
      <dd>
        {basis
          ? translate(basis.name, { _: basis.defaultLabel })
          : translate("resources.candidates.profile.consent_missing", {
              _: "Not recorded",
            })}
      </dd>
      {record.consent_date && (
        <>
          <dt className="text-muted-foreground">
            {translate("resources.candidates.fields.consent_date", {
              _: "Date",
            })}
          </dt>
          <dd>
            {formatLocalizedDate(
              `${record.consent_date.slice(0, 10)}T00:00:00`,
              locale,
            )}
          </dd>
        </>
      )}
      {record.source && (
        <>
          <dt className="text-muted-foreground">
            {translate("resources.candidates.fields.source", { _: "Source" })}
          </dt>
          <dd>{source?.label ?? record.source}</dd>
        </>
      )}
      {intakeRows.map(({ key, label, value }) => (
        <Fragment key={key}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
};
