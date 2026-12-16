import { useGetList } from "ra-core";
import type { Identifier } from "ra-core";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import type { UnitContactPoint } from "../../types";
import { useApplicationTranslate } from "../useApplicationTranslate";
import type { InterviewFormValues } from "./interviewForm";

/**
 * The fields of the Schedule an interview dialog: date and time, the unit
 * contact point the interview is with, and notes.
 */
export const InterviewFields = ({
  values,
  onChange,
  companyId,
}: {
  values: InterviewFormValues;
  onChange: (values: InterviewFormValues) => void;
  companyId?: Identifier | null;
}) => {
  const t = useApplicationTranslate();
  const { data: contactPoints = [] } = useGetList<UnitContactPoint>(
    "unit_contact_points",
    {
      filter: { company_id: companyId },
      pagination: { page: 1, perPage: 100 },
      sort: { field: "name", order: "ASC" },
    },
    { enabled: companyId != null },
  );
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
      <div className="col-span-2 space-y-1">
        <Label htmlFor="interview-contact-point">{t("contact_point")}</Label>
        <select
          id="interview-contact-point"
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          value={values.contactPoint}
          onChange={set("contactPoint")}
        >
          <option value="" />
          {contactPoints.map((point) => (
            <option key={point.id} value={point.name}>
              {point.role ? `${point.name}, ${point.role}` : point.name}
            </option>
          ))}
        </select>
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
