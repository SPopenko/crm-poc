import { useGetList } from "ra-core";
import type { Identifier } from "ra-core";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import type { UnitContactPoint } from "../../types";
import { useApplicationTranslate } from "../useApplicationTranslate";
import { DateTimeFields } from "./DateTimeFields";
import type { InterviewFormValues } from "./interviewForm";

/**
 * The fields of the Schedule an interview dialog: date and time, the unit
 * contact point the interview is with, and notes.
 */
export const InterviewFields = ({
  values,
  onChange,
  unitId,
}: {
  values: InterviewFormValues;
  onChange: (values: InterviewFormValues) => void;
  unitId?: Identifier | null;
}) => {
  const t = useApplicationTranslate();
  const { data: contactPoints = [] } = useGetList<UnitContactPoint>(
    "unit_contact_points",
    {
      filter: { unit_id: unitId },
      pagination: { page: 1, perPage: 100 },
      sort: { field: "name", order: "ASC" },
    },
    { enabled: unitId != null },
  );
  const set =
    (field: keyof InterviewFormValues) =>
    (event: { target: { value: string } }) =>
      onChange({ ...values, [field]: event.target.value });
  return (
    <div className="grid grid-cols-2 gap-3">
      <DateTimeFields values={values} onChange={onChange} />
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
