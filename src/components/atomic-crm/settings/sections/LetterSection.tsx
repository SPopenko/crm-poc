import { useMemo } from "react";
import { useDataProvider, useTranslate } from "ra-core";
import { useQuery } from "@tanstack/react-query";
import { useFormContext, useWatch } from "react-hook-form";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { useApplicationTranslate } from "../../applications/useApplicationTranslate";
import { LetterDocument } from "../../letters/LetterDocument";
import {
  DEFAULT_LETTER_TEMPLATE,
  LETTER_FIELDS,
  letterFieldKey,
  renderLetterBody,
  sampleLetterValues,
  type LetterTemplate,
} from "../../letters/letterTemplate";
import type { CrmDataProvider } from "../../providers/types";
import { SettingsSection } from "../tabs/SettingsSection";

/**
 * Settings › Recommendation letter: the one template for every unit (number
 * format and body with [field] placeholders), with a live preview on a sample
 * candidate. Saved with the rest of the settings.
 */
export const LetterSection = () => {
  const t = useApplicationTranslate();
  const translate = useTranslate();
  const { setValue } = useFormContext();
  const template: LetterTemplate =
    useWatch({ name: "letterTemplate" }) ?? DEFAULT_LETTER_TEMPLATE;
  const dataProvider = useDataProvider<CrmDataProvider>();
  const year = new Date().getFullYear();
  const { data: nextNumber = "" } = useQuery({
    queryKey: [
      "recommendation_letters",
      "nextNumber",
      template.numberFormat,
      year,
    ],
    queryFn: () =>
      dataProvider.nextLetterNumber({
        numberFormat: template.numberFormat,
        year,
      }),
  });
  const samples = useMemo(() => sampleLetterValues(translate), [translate]);
  const preview = useMemo(
    () => renderLetterBody(template.body, samples),
    [template.body, samples],
  );
  const set = (patch: Partial<LetterTemplate>) =>
    setValue(
      "letterTemplate",
      { ...template, ...patch },
      { shouldDirty: true },
    );

  return (
    <SettingsSection title="crm.settings.sections.letter">
      <div data-testid="letter-settings" className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {t("letter_template_help")}
        </p>
        <div className="space-y-1">
          <Label htmlFor="letter-number-format">
            {t("letter_number_format")}
            <span aria-hidden="true"> *</span>
          </Label>
          <Input
            id="letter-number-format"
            value={template.numberFormat}
            onChange={(event) => set({ numberFormat: event.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            {t("letter_number_hint", { number: nextNumber })}
          </p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="letter-signer">{t("letter_signer")}</Label>
          <Input
            id="letter-signer"
            value={template.signer ?? ""}
            onChange={(event) => set({ signer: event.target.value })}
          />
          <p className="text-xs text-muted-foreground">
            {t("letter_signer_hint")}
          </p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="letter-body">
            {t("letter_body")}
            <span aria-hidden="true"> *</span>
          </Label>
          <Textarea
            id="letter-body"
            className="min-h-48"
            value={template.body}
            onChange={(event) => set({ body: event.target.value })}
          />
        </div>
        <div className="space-y-2">
          <div className="text-sm text-muted-foreground">
            {t("letter_insert_field")}
          </div>
          <div className="flex flex-wrap gap-2">
            {LETTER_FIELDS.map((field) => (
              <Button
                key={field.key}
                type="button"
                size="sm"
                variant={
                  template.body.includes(`[${field.key}]`)
                    ? "secondary"
                    : "outline"
                }
                title={`[${field.key}]`}
                onClick={() =>
                  set({ body: `${template.body} [${field.key}]`.trimStart() })
                }
              >
                {translate(letterFieldKey(field.key), { _: field.label })}
                {field.required ? " *" : ""}
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("letter_required_note")}
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="text-lg font-medium text-muted-foreground">
            {t("letter_preview")}
          </h3>
          <div className="rounded-lg border bg-muted/40 p-4">
            <LetterDocument
              unitName={samples["unit.name"]}
              number={nextNumber}
              date={samples["decision.date"]}
              body={preview}
              signedBy={
                template.signer?.trim() ||
                translate("crm.letter_samples.signer", { _: "Alex Morgan" })
              }
              preparedBy={samples["recruiter.name"]}
            />
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={() => set(DEFAULT_LETTER_TEMPLATE)}
        >
          <RotateCcw className="h-4 w-4" />
          {t("letter_reset")}
        </Button>
      </div>
    </SettingsSection>
  );
};
