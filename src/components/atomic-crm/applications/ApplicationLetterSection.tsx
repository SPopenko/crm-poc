import { useState } from "react";
import { useGetList, useLocaleState } from "ra-core";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

import { LetterViewDialog } from "../letters/LetterViewDialog";
import type { ApplicationSummary, RecommendationLetter } from "../types";
import { useApplicationTranslate } from "./useApplicationTranslate";

/** The issued recommendation letter of the application, opened to print or save as PDF */
export const ApplicationLetterSection = ({
  application,
}: {
  application: ApplicationSummary;
}) => {
  const t = useApplicationTranslate();
  const [locale] = useLocaleState();
  const [isOpen, setIsOpen] = useState(false);
  const { data: letters = [] } = useGetList<RecommendationLetter>(
    "recommendation_letters",
    {
      filter: { application_id: application.id },
      pagination: { page: 1, perPage: 1 },
      sort: { field: "issued_at", order: "DESC" },
    },
  );
  const letter = letters[0];
  if (!letter) return null;
  return (
    <section
      aria-labelledby="application-letter-title"
      className="flex items-center justify-between gap-2"
    >
      <div>
        <h3 id="application-letter-title" className="font-medium">
          {t("letter_title")}
        </h3>
        <p className="text-xs text-muted-foreground">
          {t("letter_issued", {
            number: letter.letter_number,
            date: new Date(letter.issued_at).toLocaleDateString(locale, {
              dateStyle: "medium",
            }),
          })}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
      >
        <FileText className="h-4 w-4" />
        {t("letter_open")}
      </Button>
      {isOpen ? (
        <LetterViewDialog letter={letter} onClose={() => setIsOpen(false)} />
      ) : null}
    </section>
  );
};
