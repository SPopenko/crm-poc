import { useRef } from "react";
import { useLocaleState } from "ra-core";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useApplicationTranslate } from "../applications/useApplicationTranslate";
import type { RecommendationLetter } from "../types";
import { LetterDocument } from "./LetterDocument";
import { printLetter } from "./printLetter";

/** The issued letter with "Print or save as PDF" */
export const LetterViewDialog = ({
  letter,
  onClose,
}: {
  letter: RecommendationLetter;
  onClose: () => void;
}) => {
  const t = useApplicationTranslate();
  const [locale] = useLocaleState();
  const sheet = useRef<HTMLDivElement>(null);
  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[720px]">
        <DialogHeader>
          <DialogTitle>{t("letter_title")}</DialogTitle>
        </DialogHeader>
        <div ref={sheet}>
          <LetterDocument
            unitName={letter.unit_name}
            number={letter.letter_number}
            date={new Date(letter.decision_date).toLocaleDateString(locale, {
              dateStyle: "long",
            })}
            body={letter.body}
            signedBy={letter.signed_by}
            preparedBy={letter.prepared_by}
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("letter_close")}
          </Button>
          <Button
            type="button"
            onClick={() =>
              sheet.current && printLetter(sheet.current, letter.letter_number)
            }
          >
            <Printer className="h-4 w-4" />
            {t("letter_print")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
