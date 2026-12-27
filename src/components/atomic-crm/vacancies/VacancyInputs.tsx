import { translateWhoCanApply } from "./vacancyModel";
import { useEffect, useRef } from "react";
import { required, useCanAccess, useGetIdentity, useTranslate } from "ra-core";
import { useFormContext, useWatch } from "react-hook-form";
import { AutocompleteInput } from "@/components/admin/autocomplete-input";
import { BooleanInput } from "@/components/admin/boolean-input";
import { NumberInput } from "@/components/admin/number-input";
import { ReferenceInput } from "@/components/admin/reference-input";
import { SelectInput } from "@/components/admin/select-input";
import { TextArrayInput } from "@/components/admin/text-array-input";
import { TextInput } from "@/components/admin/text-input";

import { AutocompleteUnitInput } from "../units/AutocompleteUnitInput";
import type { StaffMember, UnitContactPoint } from "../types";
import { VACANCY_STATUSES, WHO_CAN_APPLY_CHOICES } from "./vacancyModel";

const staffMemberOptionText = (staffMember: StaffMember) =>
  `${staffMember.first_name} ${staffMember.last_name}`;

export interface VacancyInputsProps {
  /** Status is edited from the vacancy page status menu once the vacancy exists */
  showStatus?: boolean;
}

/** Vacancy form (design: Create vacancy). No location or salary. */
export const VacancyInputs = ({ showStatus = true }: VacancyInputsProps) => {
  const translate = useTranslate();
  const label = (field: string) => `resources.vacancies.fields.${field}`;
  // Only an administrator gives a vacancy to someone else
  const { identity } = useGetIdentity();
  const { canAccess: isAdministrator } = useCanAccess({
    resource: "staff",
    action: "list",
  });
  return (
    <div className="flex flex-col gap-4">
      <TextInput
        source="title"
        label={label("title")}
        validate={required()}
        helperText={false}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <ReferenceInput source="unit_id" reference="units">
          <AutocompleteUnitInput
            label={label("unit_id")}
            validate={required()}
          />
        </ReferenceInput>
        <DecisionMakerInput />
        {showStatus ? (
          <SelectInput
            source="status"
            label={label("status")}
            validate={required()}
            helperText={false}
            choices={VACANCY_STATUSES.map((status) => ({
              id: status,
              name: `resources.vacancies.statuses.${status}`,
            }))}
          />
        ) : null}
        <SelectInput
          source="who_can_apply"
          label={label("who_can_apply")}
          helperText={false}
          choices={WHO_CAN_APPLY_CHOICES.map((choice) => ({
            id: choice,
            name: translateWhoCanApply(choice, translate),
          }))}
          translateChoice={false}
        />
        <TextInput
          source="position_code"
          label={label("position_code")}
          validate={required()}
          helperText={false}
        />
        <NumberInput
          source="openings"
          label={label("openings")}
          validate={required()}
          helperText={false}
          min={1}
          step={1}
        />
        <ReferenceInput
          source="staff_id"
          reference="staff"
          filter={{
            "disabled@neq": true,
            ...(isAdministrator === false ? { id: identity?.id } : {}),
          }}
          sort={{ field: "last_name", order: "ASC" }}
        >
          <AutocompleteInput
            label={label("recruiter")}
            optionText={staffMemberOptionText}
            helperText={translate("resources.vacancies.form.recruiter_help", {
              _: "Leave empty: the first recruiter who takes it works it",
            })}
          />
        </ReferenceInput>
        <BooleanInput
          source="is_public"
          label={label("is_public")}
          helperText={false}
        />
      </div>
      <TextArrayInput
        source="skills"
        label={label("skills")}
        helperText={false}
      />
      <TextInput
        source="description"
        label={label("description")}
        multiline
        rows={5}
        helperText={false}
      />
    </div>
  );
};

/** Decision-maker: a contact point of the chosen unit; cleared when the unit changes */
const DecisionMakerInput = () => {
  const unitId = useWatch({ name: "unit_id" });
  const { setValue, getValues } = useFormContext();
  const previousUnitId = useRef(unitId);

  useEffect(() => {
    if (String(previousUnitId.current) !== String(unitId)) {
      if (previousUnitId.current != null && getValues("decision_maker_id")) {
        setValue("decision_maker_id", null, { shouldDirty: true });
      }
      previousUnitId.current = unitId;
    }
  }, [unitId, getValues, setValue]);

  return (
    <ReferenceInput
      source="decision_maker_id"
      reference="unit_contact_points"
      filter={{ unit_id: unitId }}
      sort={{ field: "name", order: "ASC" }}
      enableGetChoices={() => unitId != null && unitId !== ""}
    >
      <AutocompleteInput
        label="resources.vacancies.fields.decision_maker_id"
        optionText={(point: UnitContactPoint) => point.name}
        helperText={false}
        disabled={unitId == null || unitId === ""}
      />
    </ReferenceInput>
  );
};
