import { useDataProvider } from "ra-core";
import {
  cloneElement,
  useMemo,
  useState,
  type FormEvent,
  type ReactElement,
} from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import {
  APPLICANT_FIELDS,
  readApplicant,
  type ApplicantField,
  type FieldErrors,
} from "../../../../supabase/functions/_shared/applicationRules";
import {
  ApplyError,
  type ApplyErrorKind,
  submitApplication,
  type ApplicationPayload,
} from "./applyClient";
import type { ApplyLanguage, ApplyMessages } from "./applyMessages";
import { COUNTRY_CODES } from "./countries";

/** The server's refusals of fields the form shows; other keys are ignored */
const shownErrors = (
  refused: Record<string, unknown>,
  citizenship: "UA" | "OTHER",
): FieldErrors =>
  Object.fromEntries(
    APPLICANT_FIELDS.filter(
      (field) =>
        refused[field] && (field !== "country" || citizenship !== "UA"),
    ).map((field) => [
      field,
      refused[field] === "required" ? "required" : "invalid",
    ]),
  );

export const ApplyForm = ({
  t,
  language,
  vacancyId,
  defaultRole,
  params,
  onDone,
}: {
  t: ApplyMessages;
  language: ApplyLanguage;
  vacancyId: number;
  defaultRole: string;
  params: URLSearchParams;
  onDone: (reference: string) => void;
}) => {
  const dataProvider = useDataProvider();
  const [citizenship, setCitizenship] = useState<"UA" | "OTHER">("UA");
  const [experience, setExperience] = useState<boolean | null>(null);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  // The kind, not the text, so that the message follows the form language
  const [submitError, setSubmitError] = useState<ApplyErrorKind | null>(null);
  const [isSending, setIsSending] = useState(false);

  const countryNames = useMemo(() => {
    const names = new Intl.DisplayNames([language], { type: "region" });
    return COUNTRY_CODES.map((code) => ({
      code,
      name: names.of(code) ?? code,
    })).sort((a, b) => a.name.localeCompare(b.name, language));
  }, [language]);

  const messageFor = (field: ApplicantField) => {
    const code = errors[field];
    if (!code) return undefined;
    if (field === "consent") return t.consentRequired;
    return code === "required" ? t.required : t.invalid;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();

    const payload: ApplicationPayload = {
      vacancy_id: vacancyId,
      full_name: text("full_name"),
      date_of_birth: text("date_of_birth"),
      phone: text("phone"),
      citizenship,
      country: citizenship === "OTHER" ? text("country") : null,
      document_number: text("document_number"),
      email: text("email") || null,
      preferred_role: text("preferred_role") || null,
      relevant_experience: experience,
      consent,
      language,
      website: params.get("site"),
      utm_source: params.get("utm_source"),
      utm_medium: params.get("utm_medium"),
      utm_campaign: params.get("utm_campaign"),
      unit_website: text("unit_website"),
    };
    const found = readApplicant({ ...payload }).errors;
    setErrors(found);
    setSubmitError(null);
    if (Object.keys(found).length > 0) return;

    setIsSending(true);
    try {
      const { reference } = await submitApplication(dataProvider, payload);
      onDone(reference);
    } catch (error) {
      const { kind, fields } =
        error instanceof ApplyError ? error : new ApplyError("failed");
      const refused = shownErrors(fields, citizenship);
      setErrors(refused);
      if (Object.keys(refused).length > 0) return;
      setSubmitError(kind);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mt-5 flex flex-col gap-4"
    >
      <Field label={t.name} error={messageFor("full_name")} required>
        <Input name="full_name" autoComplete="name" />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Field
          label={t.dob}
          error={messageFor("date_of_birth")}
          required
          className="flex-1 basis-40"
        >
          <Input name="date_of_birth" type="date" autoComplete="bday" />
        </Field>
        <Field
          label={t.phone}
          error={messageFor("phone")}
          required
          className="flex-1 basis-52"
        >
          <Input name="phone" type="tel" autoComplete="tel" />
        </Field>
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm text-muted-foreground">
          {t.citizenship} *
        </legend>
        <div className="flex flex-wrap gap-2">
          {(["UA", "OTHER"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              variant={citizenship === value ? "secondary" : "outline"}
              aria-pressed={citizenship === value}
              onClick={() => setCitizenship(value)}
            >
              {value === "UA" ? t.ukraine : t.otherCountry}
            </Button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-3">
        {citizenship === "OTHER" ? (
          <Field
            label={t.country}
            error={messageFor("country")}
            required
            className="flex-1 basis-40"
          >
            <select
              name="country"
              defaultValue=""
              className="h-9 w-full rounded-md border border-input bg-transparent px-2.5 text-sm"
            >
              <option value="">{t.chooseCountry}</option>
              {countryNames.map(({ code, name }) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field
          label={citizenship === "UA" ? t.documentUa : t.documentForeign}
          error={messageFor("document_number")}
          required
          className="flex-1 basis-52"
        >
          <Input name="document_number" autoComplete="off" />
        </Field>
      </div>
      <Field label={t.email} error={messageFor("email")}>
        <Input name="email" type="email" autoComplete="email" />
      </Field>
      <Field label={t.role}>
        <Input name="preferred_role" defaultValue={defaultRole} />
      </Field>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm text-muted-foreground">
          {t.experience}
        </legend>
        <div className="flex gap-2">
          {([true, false] as const).map((value) => (
            <Button
              key={String(value)}
              type="button"
              variant={experience === value ? "secondary" : "outline"}
              aria-pressed={experience === value}
              onClick={() => setExperience(value)}
            >
              {value ? t.yes : t.no}
            </Button>
          ))}
        </div>
      </fieldset>
      {/* Honeypot: hidden from people, filled by bots */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <input name="unit_website" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            aria-invalid={Boolean(errors.consent)}
            className="mt-1 size-4"
          />
          <span>{t.consent}</span>
        </label>
        {errors.consent ? (
          <p className="mt-1 text-sm text-destructive" role="alert">
            {messageFor("consent")}
          </p>
        ) : null}
      </div>
      {submitError ? (
        <p className="text-sm text-destructive" role="alert">
          {submitError === "too_many"
            ? t.tooMany
            : submitError === "not_found"
              ? t.vacancyMissing
              : t.failed}
        </p>
      ) : null}
      <Button type="submit" size="lg" disabled={isSending}>
        {isSending ? t.submitting : t.submit}
      </Button>
    </form>
  );
};

const Field = ({
  label,
  error,
  required,
  className,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactElement<{ "aria-invalid"?: boolean }>;
}) => (
  <label className={cn("flex flex-col gap-1", className)}>
    <span className="text-sm text-muted-foreground">
      {label}
      {required ? " *" : ""}
    </span>
    {cloneElement(children, { "aria-invalid": Boolean(error) })}
    {error ? (
      <span className="text-sm text-destructive" role="alert">
        {error}
      </span>
    ) : null}
  </label>
);
