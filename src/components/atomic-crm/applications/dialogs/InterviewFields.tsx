import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { useApplicationTranslate } from "../useApplicationTranslate";
import { INTERVIEW_FORMATS, type InterviewFormValues } from "./interviewForm";

/** The fields of the Schedule interview dialog (flows.md §3) */
export const InterviewFields = ({
  values,
  onChange,
}: {
  values: InterviewFormValues;
  onChange: (values: InterviewFormValues) => void;
}) => {
  const t = useApplicationTranslate();
  const set =
    (field: keyof InterviewFormValues) =>
    (event: { target: { value: string } }) =>
      onChange({ ...values, [field]: event.target.value });
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1">
        <Label htmlFor="interview-date">
          {t("date")}
          <span aria-hidden="true"> *</span>
        </Label>
        <Input
          id="interview-date"
          type="date"
          required
          value={values.date}
          onChange={set("date")}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="interview-time">
          {t("time")}
          <span aria-hidden="true"> *</span>
        </Label>
        <Input
          id="interview-time"
          type="time"
          required
          value={values.time}
          onChange={set("time")}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="interview-duration">{t("duration")}</Label>
        <Input
          id="interview-duration"
          type="number"
          min={5}
          step={5}
          value={values.duration}
          onChange={set("duration")}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="interview-format">{t("format")}</Label>
        <select
          id="interview-format"
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          value={values.format}
          onChange={set("format")}
        >
          {INTERVIEW_FORMATS.map((format) => (
            <option key={format} value={format}>
              {t(`format_${format}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="col-span-2 space-y-1">
        <Label htmlFor="interview-location">{t("location")}</Label>
        <Input
          id="interview-location"
          value={values.location}
          onChange={set("location")}
        />
      </div>
      <div className="col-span-2 space-y-1">
        <Label htmlFor="interview-interviewers">{t("interviewers")}</Label>
        <Input
          id="interview-interviewers"
          value={values.interviewers}
          onChange={set("interviewers")}
        />
      </div>
      <div className="col-span-2 space-y-1">
        <Label htmlFor="interview-notes">{t("notes")}</Label>
        <Textarea
          id="interview-notes"
          value={values.notes}
          onChange={set("notes")}
        />
      </div>
    </div>
  );
};
