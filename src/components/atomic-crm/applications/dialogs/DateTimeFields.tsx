import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useApplicationTranslate } from "../useApplicationTranslate";
import type { InterviewFormValues } from "./interviewForm";

/** The local date and time of an interview, two cells of a two-column grid */
export const DateTimeFields = <
  Values extends Pick<InterviewFormValues, "date" | "time">,
>({
  values,
  onChange,
}: {
  values: Values;
  onChange: (values: Values) => void;
}) => {
  const t = useApplicationTranslate();
  return (
    <>
      {(["date", "time"] as const).map((field) => (
        <div key={field} className="space-y-1">
          <Label htmlFor={`interview-${field}`}>
            {t(field)}
            <span aria-hidden="true"> *</span>
          </Label>
          <Input
            id={`interview-${field}`}
            type={field}
            required
            value={values[field]}
            onChange={(event) =>
              onChange({ ...values, [field]: event.target.value })
            }
          />
        </div>
      ))}
    </>
  );
};
