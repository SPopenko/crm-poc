import type { DataProvider } from "ra-core";

import { readApplicant } from "../../../../supabase/functions/_shared/applicationRules";
import { getEntryStage } from "../pipelines/stageKinds";
import { config } from "../root/config";
import type { PipelineStage } from "../recruitingTypes";
import type { Unit, Candidate, Vacancy } from "../types";
import { splitFullName } from "./splitFullName";

/** What the form posts: language-neutral keys (see supabase/functions/apply) */
export interface ApplicationPayload {
  vacancy_id: number;
  full_name: string;
  date_of_birth: string;
  phone: string;
  /** "UA" or "OTHER" (then `country` holds the ISO alpha-2 code) */
  citizenship: "UA" | "OTHER";
  country: string | null;
  document_number: string;
  email: string | null;
  preferred_role: string | null;
  relevant_experience: boolean | null;
  consent: boolean;
  language: string;
  website: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  /** Hidden honeypot: stays empty for a person */
  unit_website: string;
}

export interface PublicVacancy {
  id: number;
  title: string;
  unit_name: string | null;
  who_can_apply: string | null;
}

export type ApplyErrorKind = "not_found" | "too_many" | "invalid" | "failed";

export class ApplyError extends Error {
  constructor(
    readonly kind: ApplyErrorKind,
    /** Refused answers by name, as the server or the demo rules report them */
    readonly fields: Record<string, unknown> = {},
  ) {
    super(kind);
  }
}

const refusedFields = async (response: Response) => {
  const body = await response.json().catch(() => null);
  return body?.errors ?? {};
};

// A value of the configured candidate sources, so the list filter finds it
const SOURCE = "public-form";

// Same shape as the apply function's reference, for the demo build
const newReference = () =>
  `A-${crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;

// The demo build carries a placeholder Supabase URL: it has no backend
const hasBackend = () => Boolean(config.supabaseUrl) && !config.isDemo;

const functionUrl = () => `${config.supabaseUrl}/functions/v1/apply`;
// verify_jwt is off for this function: no key or session is sent
const functionHeaders = () => ({ "Content-Type": "application/json" });

const kindFromStatus = (status: number): ApplyErrorKind =>
  status === 404
    ? "not_found"
    : status === 429
      ? "too_many"
      : status === 422
        ? "invalid"
        : "failed";

/**
 * The form runs without a CRM session. With a Supabase backend it talks to the
 * `apply` edge function; in demo mode (FakeRest, no backend) it writes through
 * the data provider, which applies the same foundation rules.
 */
export const fetchVacancy = async (
  dataProvider: DataProvider,
  vacancyId: number,
): Promise<PublicVacancy> => {
  if (hasBackend()) {
    const response = await fetch(`${functionUrl()}?vacancy=${vacancyId}`, {
      headers: functionHeaders(),
    }).catch(() => null);
    if (!response) throw new ApplyError("failed");
    if (!response.ok) throw new ApplyError(kindFromStatus(response.status));
    return response.json();
  }
  const vacancy = await dataProvider
    .getOne<Vacancy>("vacancies", { id: vacancyId })
    .then(({ data }) => data)
    .catch(() => null);
  if (!vacancy || vacancy.status !== "active" || !vacancy.is_public)
    throw new ApplyError("not_found");
  const unit = await dataProvider
    .getOne<Unit>("units", { id: vacancy.unit_id })
    .then(({ data }) => data)
    .catch(() => null);
  return {
    id: Number(vacancy.id),
    title: vacancy.title,
    unit_name: unit?.name ?? null,
    who_can_apply: vacancy.who_can_apply ?? null,
  };
};

export const submitApplication = async (
  dataProvider: DataProvider,
  payload: ApplicationPayload,
): Promise<{ reference: string }> => {
  if (hasBackend()) {
    const response = await fetch(functionUrl(), {
      method: "POST",
      headers: functionHeaders(),
      body: JSON.stringify(payload),
    }).catch(() => null);
    if (!response) throw new ApplyError("failed");
    if (!response.ok) {
      throw new ApplyError(
        kindFromStatus(response.status),
        response.status === 422 ? await refusedFields(response) : {},
      );
    }
    return response.json();
  }
  return submitInDemo(dataProvider, payload);
};

const submitInDemo = async (
  dataProvider: DataProvider,
  payload: ApplicationPayload,
) => {
  const vacancy = await dataProvider
    .getOne<Vacancy>("vacancies", { id: payload.vacancy_id })
    .then(({ data }) => data)
    .catch(() => null);
  if (!vacancy || vacancy.status !== "active" || !vacancy.is_public)
    throw new ApplyError("not_found");
  const { errors } = readApplicant({ ...payload });
  if (Object.keys(errors).length > 0) throw new ApplyError("invalid", errors);
  const { data: stages } = await dataProvider.getList<PipelineStage>(
    "pipeline_stages",
    {
      filter: { pipeline_id: vacancy.pipeline_id },
      sort: { field: "position", order: "ASC" },
      pagination: { page: 1, perPage: 100 },
    },
  );
  // the same entry stage as submit_public_application
  const stage = getEntryStage(stages) ?? stages.at(0);
  if (!stage) throw new ApplyError("failed");

  const receivedAt = new Date().toISOString();
  const reference = newReference();
  const isUkrainian = payload.citizenship === "UA";
  const { firstName, lastName } = splitFullName(payload.full_name);
  const { data: candidate } = await dataProvider.create<Candidate>(
    "candidates",
    {
      data: {
        first_name: firstName,
        last_name: lastName,
        title: payload.preferred_role,
        date_of_birth: payload.date_of_birth,
        citizenship: isUkrainian ? "UA" : payload.country,
        document_type: isUkrainian ? "ua_id" : "Passport",
        document_number: payload.document_number,
        phone_jsonb: [{ number: payload.phone, type: "Mobile" }],
        email_jsonb: payload.email
          ? [{ email: payload.email, type: "Home" }]
          : [],
        source: SOURCE,
        consent_source: "public_form",
        consent_legal_basis: "consent",
        consent_date: receivedAt.slice(0, 10),
        first_seen: receivedAt,
        last_seen: receivedAt,
        tags: [],
        skills: [],
        intake: {
          source: SOURCE,
          website: payload.website,
          utm_source: payload.utm_source,
          utm_medium: payload.utm_medium,
          utm_campaign: payload.utm_campaign,
          form_language: payload.language,
          received_at: receivedAt,
          reference,
          answers: {
            citizenship: isUkrainian ? "UA" : `foreign:${payload.country}`,
            preferred_role: payload.preferred_role,
            relevant_experience: payload.relevant_experience,
          },
        },
      },
    },
  );
  const { data: application } = await dataProvider.create("applications", {
    data: {
      vacancy_id: vacancy.id,
      candidate_id: candidate.id,
      stage_id: stage.id,
      stage_entered_at: receivedAt,
      created_at: receivedAt,
      source: SOURCE,
      staff_id: vacancy.staff_id ?? null,
      index: 0,
    },
  });
  await dataProvider.create("application_stage_changes", {
    data: {
      application_id: application.id,
      from_stage_id: null,
      to_stage_id: stage.id,
      to_stage_name: stage.name,
      changed_at: receivedAt,
      created_at: receivedAt,
      staff_id: null,
    },
  });
  return { reference };
};
