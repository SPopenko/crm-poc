import { minValue, maxValue, required, useTranslate } from "ra-core";
import { useWatch } from "react-hook-form";
import { BooleanInput } from "@/components/admin/boolean-input";
import { NumberInput } from "@/components/admin/number-input";
import { RadioButtonGroupInput } from "@/components/admin/radio-button-group-input";

import { useConfigurationContext } from "../root/ConfigurationContext";

const MAX_FEE_PERCENT = 100;

/** Commercial terms of a client: fee, contingency / retained, exclusivity, guarantee */
export const CompanyTermsInputs = () => {
  const translate = useTranslate();
  const { guaranteeDays } = useConfigurationContext();
  const feeType = useWatch({ name: "fee_type" });
  const feeTypeChoices = [
    {
      id: "contingency",
      name: translate("resources.companies.terms.contingency", {
        _: "Contingency",
      }),
    },
    {
      id: "retained",
      name: translate("resources.companies.terms.retained", { _: "Retained" }),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <h6 className="text-lg font-semibold">
        {translate("resources.companies.field_categories.terms", {
          _: "Commercial terms",
        })}
      </h6>
      <div className="flex flex-row flex-wrap gap-6 items-start">
        <NumberInput
          source="fee_percent"
          label={translate("resources.companies.fields.fee_percent", {
            _: "Fee %",
          })}
          validate={[required(), minValue(0), maxValue(MAX_FEE_PERCENT)]}
          helperText={false}
          className="w-32"
        />
        <RadioButtonGroupInput
          source="fee_type"
          label={translate("resources.companies.fields.fee_type", {
            _: "Fee type",
          })}
          choices={feeTypeChoices}
          helperText={false}
        />
        {feeType === "retained" ? (
          <NumberInput
            source="retainer_amount"
            label={translate("resources.companies.fields.retainer_amount", {
              _: "Retainer amount",
            })}
            validate={minValue(0)}
            helperText={false}
            className="w-40"
          />
        ) : null}
      </div>
      <div className="flex flex-row flex-wrap gap-6 items-center">
        <BooleanInput
          source="exclusive"
          label={translate("resources.companies.fields.exclusive", {
            _: "Exclusive",
          })}
          helperText={false}
        />
        <NumberInput
          source="guarantee_days"
          label={translate("resources.companies.fields.guarantee_days", {
            _: "Guarantee days",
          })}
          placeholder={String(guaranteeDays)}
          validate={minValue(0)}
          helperText={false}
          className="w-40"
        />
      </div>
    </div>
  );
};
