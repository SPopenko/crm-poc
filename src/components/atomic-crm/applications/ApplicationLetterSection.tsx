import { lazy, Suspense, useState } from "react";
import { useGetList, useLocaleState } from "ra-core";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

import type { ApplicationSummary, RecommendationLetter } from "../types";
import { useApplicationTranslate } from "./useApplicationTranslate";

const MAX_LETTERS = 100;

const LetterViewDialog = lazy(async () => ({
  default: (await import("../letters/LetterViewDialog")).LetterViewDialog,
}));

/**
 * The recommendation letters issued for the application, newest first, each
 * opened to print or save as PDF. There are several after a candidate was
 * recommended again or a duplicate record was merged.
 */
export const ApplicationLetterSection = ({
  application,
}: {
  application: ApplicationSummary;
}) => {
  const t = useApplicationTranslate();
  const [locale] = useLocaleState();
  const [openLetter, setOpenLetter] = useState<RecommendationLetter | null>(
    null,
  );
  const { data: letters = [] } = useGetList<RecommendationLetter>(
    "recommendation_letters",
    {
      filter: { application_id: application.id },
      pagination: { page: 1, perPage: MAX_LETTERS },
      sort: { field: "issued_at", order: "DESC" },
    },
  );
  if (letters.length === 0) return null;
  return (
    <section
      aria-labelledby="application-letter-title"
      className="flex flex-col gap-1"
    >
      <h3 id="application-letter-title" className="font-medium">
        {t("letter_title")}
      </h3>
      {letters.map((letter) => (
        <div
          key={letter.id}
          className="flex items-center justify-between gap-2"
        >
          <p className="text-xs text-muted-foreground">
            {t("letter_issued", {
              number: letter.letter_number,
              date: new Date(letter.issued_at).toLocaleDateString(locale, {
                dateStyle: "medium",
              }),
            })}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`${t("letter_open")} ${letter.letter_number}`}
            onClick={() => setOpenLetter(letter)}
          >
            <FileText className="h-4 w-4" />
            {t("letter_open")}
          </Button>
        </div>
      ))}
      {openLetter ? (
        <Suspense fallback={null}>
          <LetterViewDialog
            letter={openLetter}
            onClose={() => setOpenLetter(null)}
          />
        </Suspense>
      ) : null}
    </section>
  );
};
