import { useQuery } from "@tanstack/react-query";
import { useDataProvider } from "ra-core";
import { useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { useConfigurationContext } from "../root/ConfigurationContext";
import {
  ApplyError,
  fetchVacancy,
  submitApplication,
  type ApplicationPayload,
} from "./applyClient";
import {
  APPLY_LANGUAGES,
  APPLY_LANGUAGE_LABELS,
  applyMessages,
  DEFAULT_APPLY_LANGUAGE,
  type ApplyLanguage,
  type ApplyMessages,
} from "./applyMessages";
import { COUNTRY_CODES } from "./countries";

type FieldError =
  | "full_name"
  | "date_of_birth"
  | "phone"
  | "country"
  | "document_number"
  | "email"
  | "consent";

const PHONE_PATTERN = /^\+?[0-9 ()\-.]{7,24}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const todayIso = () => new Date().toISOString().slice(0, 10);

const readLanguage = (param: string | null): ApplyLanguage =>
  APPLY_LANGUAGES.find((code) => code === param?.toLowerCase()) ??
  DEFAULT_APPLY_LANGUAGE;

/**
 * Public application form (story #78), opened from a unit website:
 * `#/apply?vacancy=<id>&site=<website>&utm_source=...&lang=uk|en|es|pt`.
 * No CRM account needed; answers are stored under language-neutral keys.
 */
export const ApplyPage = () => {
  const dataProvider = useDataProvider();
  const { title: crmTitle } = useConfigurationContext();
  const [hashParams] = useSearchParams();
  // Ad platforms and link shorteners may add utm_* before the "#"
  const params = useMemo(() => {
    const merged = new URLSearchParams(window.location.search);
    hashParams.forEach((value, key) => merged.set(key, value));
    return merged;
  }, [hashParams]);
  const [language, setLanguage] = useState<ApplyLanguage>(
    readLanguage(params.get("lang")),
  );
  const t = applyMessages[language];
  const vacancyId = Number(params.get("vacancy"));

  const vacancy = useQuery({
    queryKey: ["apply", "vacancy", vacancyId],
    queryFn: () => fetchVacancy(dataProvider, vacancyId),
    enabled: Number.isInteger(vacancyId) && vacancyId > 0,
    retry: false,
  });

  const [reference, setReference] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-muted px-4 py-8">
      <section
        aria-label={t.title}
        className="mx-auto w-full max-w-xl rounded-xl bg-background p-5 shadow-sm ring-1 ring-foreground/10 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-semibold">{crmTitle}</span>
          <LanguageSwitch
            language={language}
            label={t.language}
            onChange={setLanguage}
          />
        </div>
        {reference ? (
          <Confirmation t={t} reference={reference} />
        ) : !vacancy.data ? (
          <p className="mt-8 text-muted-foreground" role="status">
            {vacancy.isError || !(vacancyId > 0) ? t.vacancyMissing : "…"}
          </p>
        ) : (
          <>
            <h1 className="mt-6 text-2xl font-semibold">{t.title}</h1>
            <p className="mt-1.5 text-muted-foreground">{t.intro}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2">
              <span className="font-medium">{vacancy.data.title}</span>
              {vacancy.data.unit_name ? (
                <span className="text-sm text-muted-foreground">
                  · {vacancy.data.unit_name}
                </span>
              ) : null}
            </div>
            <ApplyForm
              t={t}
              language={language}
              vacancyId={vacancy.data.id}
              defaultRole={vacancy.data.title}
              params={params}
              onDone={setReference}
            />
          </>
        )}
      </section>
    </div>
  );
};

const LanguageSwitch = ({
  language,
  label,
  onChange,
}: {
  language: ApplyLanguage;
  label: string;
  onChange: (language: ApplyLanguage) => void;
}) => (
  <div
    role="group"
    aria-label={label}
    className="inline-flex rounded-lg bg-muted p-0.5"
  >
    {APPLY_LANGUAGES.map((code) => (
      <button
        key={code}
        type="button"
        aria-pressed={code === language}
        onClick={() => onChange(code)}
        className={cn(
          "min-w-10 rounded-md px-2.5 py-1 text-sm font-medium text-muted-foreground",
          code === language && "bg-background text-foreground shadow-xs",
        )}
      >
        {APPLY_LANGUAGE_LABELS[code]}
      </button>
    ))}
  </div>
);

const Confirmation = ({
  t,
  reference,
}: {
  t: ApplyMessages;
  reference: string;
}) => (
  <div className="px-2 py-10 text-center" role="status">
    <h1 className="text-2xl font-semibold">{t.doneTitle}</h1>
    <p className="mt-2 text-muted-foreground">{t.doneReference}</p>
    <div className="mt-2 font-mono text-2xl font-semibold tracking-wide">
      {reference}
    </div>
    <p className="mx-auto mt-4 max-w-sm text-muted-foreground">{t.doneNext}</p>
  </div>
);

const ApplyForm = ({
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
  const [errors, setErrors] = useState<Partial<Record<FieldError, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const countryNames = useMemo(() => {
    const names = new Intl.DisplayNames([language], { type: "region" });
    return COUNTRY_CODES.map((code) => ({
      code,
      name: names.of(code) ?? code,
    })).sort((a, b) => a.name.localeCompare(b.name, language));
  }, [language]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const found: Partial<Record<FieldError, string>> = {};
    const require = (name: FieldError, ok: boolean, message = t.required) => {
      if (!ok) found[name] = message;
    };

    require("full_name", text("full_name").length >= 2);
    require("date_of_birth", text("date_of_birth") !== "" &&
      text("date_of_birth") < todayIso());
    require("phone", PHONE_PATTERN.test(text("phone")), t.invalid);
    require("country", citizenship === "UA" || text("country") !== "");
    require("document_number", text("document_number").length >= 3);
    require("email", text("email") === "" ||
      EMAIL_PATTERN.test(text("email")), t.invalid);
    require("consent", consent, t.consentRequired);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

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
      company_website: text("company_website"),
    };
    setIsSending(true);
    setSubmitError(null);
    try {
      const { reference } = await submitApplication(dataProvider, payload);
      onDone(reference);
    } catch (error) {
      const kind = error instanceof ApplyError ? error.kind : "failed";
      setSubmitError(
        kind === "too_many"
          ? t.tooMany
          : kind === "not_found"
            ? t.vacancyMissing
            : t.failed,
      );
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
      <Field label={t.name} error={errors.full_name} required>
        <Input name="full_name" autoComplete="name" />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Field
          label={t.dob}
          error={errors.date_of_birth}
          required
          className="flex-1 basis-40"
        >
          <Input name="date_of_birth" type="date" autoComplete="bday" />
        </Field>
        <Field
          label={t.phone}
          error={errors.phone}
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
            error={errors.country}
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
          error={errors.document_number}
          required
          className="flex-1 basis-52"
        >
          <Input name="document_number" autoComplete="off" />
        </Field>
      </div>
      <Field label={t.email} error={errors.email}>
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
        <input name="company_website" tabIndex={-1} autoComplete="off" />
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
            {errors.consent}
          </p>
        ) : null}
      </div>
      {submitError ? (
        <p className="text-sm text-destructive" role="alert">
          {submitError}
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
  children: React.ReactNode;
}) => (
  <label className={cn("flex flex-col gap-1", className)}>
    <span className="text-sm text-muted-foreground">
      {label}
      {required ? " *" : ""}
    </span>
    {children}
    {error ? (
      <span className="text-sm text-destructive" role="alert">
        {error}
      </span>
    ) : null}
  </label>
);

ApplyPage.path = "/apply";
