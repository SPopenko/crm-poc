import { useQuery } from "@tanstack/react-query";
import { useDataProvider } from "ra-core";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useConfigurationContext } from "../root/ConfigurationContext";
import { ApplyError, fetchVacancy } from "./applyClient";
import { ApplyForm } from "./ApplyForm";
import {
  APPLY_LANGUAGES,
  APPLY_LANGUAGE_LABELS,
  applyMessages,
  DEFAULT_APPLY_LANGUAGE,
  type ApplyLanguage,
  type ApplyMessages,
} from "./applyMessages";

const MAX_LOAD_RETRIES = 2;
const LOAD_RETRY_DELAY_MS = 1000;

const isNotFound = (error: unknown) =>
  error instanceof ApplyError && error.kind === "not_found";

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
  const hasVacancyLink = Number.isSafeInteger(vacancyId) && vacancyId > 0;

  const vacancy = useQuery({
    queryKey: ["apply", "vacancy", vacancyId],
    queryFn: () => fetchVacancy(dataProvider, vacancyId),
    enabled: hasVacancyLink,
    retry: (count, error) => !isNotFound(error) && count < MAX_LOAD_RETRIES,
    retryDelay: LOAD_RETRY_DELAY_MS,
    // Offline, the request has to fail rather than wait for a connection
    networkMode: "always",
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
        ) : !hasVacancyLink || isNotFound(vacancy.error) ? (
          <p className="mt-8 text-muted-foreground" role="status">
            {t.vacancyMissing}
          </p>
        ) : !vacancy.data && vacancy.isError ? (
          <LoadFailure t={t} onRetry={() => vacancy.refetch()} />
        ) : !vacancy.data ? (
          <p className="mt-8 text-muted-foreground" role="status">
            …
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

const LoadFailure = ({
  t,
  onRetry,
}: {
  t: ApplyMessages;
  onRetry: () => void;
}) => (
  <div className="mt-8 flex flex-col items-start gap-3">
    <p className="text-destructive" role="alert">
      {t.failed}
    </p>
    <Button type="button" variant="outline" onClick={onRetry}>
      {t.retry}
    </Button>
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
