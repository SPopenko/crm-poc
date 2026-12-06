import { useEffect, useRef } from "react";
import {
  required,
  useCreate,
  useGetList,
  useGetOne,
  useNotify,
  useTranslate,
} from "ra-core";
import type { Identifier } from "ra-core";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { AutocompleteInput } from "@/components/admin/autocomplete-input";
import { NumberInput } from "@/components/admin/number-input";
import { ReferenceInput } from "@/components/admin/reference-input";
import { SelectInput } from "@/components/admin/select-input";
import { TextArrayInput } from "@/components/admin/text-array-input";
import { TextInput } from "@/components/admin/text-input";

import { AutocompleteCompanyInput } from "../companies/AutocompleteCompanyInput";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Company, Contact, JobType, Sale } from "../types";
import { getJobTypeDefaults, JOB_STATUSES } from "./jobModel";

const saleOptionText = (sale: Sale) => `${sale.first_name} ${sale.last_name}`;

const Section = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <fieldset className="flex flex-col gap-3">
    <legend className="mb-2 text-base font-semibold">{title}</legend>
    {children}
  </fieldset>
);

export interface JobInputsProps {
  /**
   * When false the pipeline cannot be edited in the form, because switching
   * the pipeline of a job with applications needs a stage mapping (see
   * JobPipelineSwitchButton).
   */
  canEditPipeline?: boolean;
  /** Status is edited from the job page status menu once the job exists */
  showStatus?: boolean;
  /** Extra element next to the pipeline input (the switch button) */
  pipelineAction?: React.ReactNode;
}

/** Job form, in three sections: Job, Position and Commercial (screens.md) */
export const JobInputs = ({
  canEditPipeline = true,
  showStatus = true,
  pipelineAction,
}: JobInputsProps) => {
  const translate = useTranslate();
  const { workplaces, employmentTypes } = useConfigurationContext();
  const label = (field: string) => `resources.jobs.fields.${field}`;
  return (
    <div className="flex flex-col gap-6">
      <Section title={translate("resources.jobs.sections.job", { _: "Job" })}>
        <TextInput
          source="title"
          label={label("title")}
          validate={required()}
          helperText={false}
        />
        <ReferenceInput source="company_id" reference="companies">
          <AutocompleteCompanyInput
            label={label("company_id")}
            validate={required()}
          />
        </ReferenceInput>
        <HiringManagerInput />
        <ReferenceInput
          source="job_type_id"
          reference="job_types"
          sort={{ field: "name", order: "ASC" }}
        >
          <SelectInput
            label={label("job_type_id")}
            optionText="name"
            validate={required()}
            helperText={false}
          />
        </ReferenceInput>
        <JobTypeDefaults canEditPipeline={canEditPipeline} />
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <ReferenceInput
              source="pipeline_id"
              reference="pipelines"
              sort={{ field: "name", order: "ASC" }}
            >
              <SelectInput
                label={label("pipeline_id")}
                optionText="name"
                validate={required()}
                helperText={false}
                disabled={!canEditPipeline}
              />
            </ReferenceInput>
          </div>
          {pipelineAction}
        </div>
        {showStatus ? (
          <SelectInput
            source="status"
            label={label("status")}
            validate={required()}
            helperText={false}
            choices={JOB_STATUSES.map((status) => ({
              id: status,
              name: `resources.jobs.statuses.${status}`,
            }))}
          />
        ) : null}
      </Section>

      <Section
        title={translate("resources.jobs.sections.position", {
          _: "Position",
        })}
      >
        <TextInput
          source="location"
          label={label("location")}
          helperText={false}
        />
        <div className="grid grid-cols-2 gap-3">
          <SelectInput
            source="workplace"
            label={label("workplace")}
            validate={required()}
            helperText={false}
            choices={workplaces}
            optionValue="value"
            optionText="label"
          />
          <SelectInput
            source="employment_type"
            label={label("employment_type")}
            validate={required()}
            helperText={false}
            choices={employmentTypes}
            optionValue="value"
            optionText="label"
          />
          <NumberInput
            source="salary_min"
            label={label("salary_min")}
            helperText={false}
            min={0}
          />
          <NumberInput
            source="salary_max"
            label={label("salary_max")}
            helperText={false}
            min={0}
          />
          <NumberInput
            source="openings"
            label={label("openings")}
            validate={required()}
            helperText={false}
            min={1}
            step={1}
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
      </Section>

      <Section
        title={translate("resources.jobs.sections.commercial", {
          _: "Commercial",
        })}
      >
        <FeePercentInput />
        <ReferenceInput
          source="sales_id"
          reference="sales"
          filter={{ "disabled@neq": true }}
          sort={{ field: "last_name", order: "ASC" }}
        >
          <AutocompleteInput
            label={label("recruiter")}
            optionText={saleOptionText}
            validate={required()}
            helperText={false}
          />
        </ReferenceInput>
      </Section>
    </div>
  );
};

/** Fee % with the client's fee (or the default fee) as placeholder */
const FeePercentInput = () => {
  const translate = useTranslate();
  const { defaultFeePercent } = useConfigurationContext();
  const companyId = useWatch({ name: "company_id" });
  const { data: company } = useGetOne<Company>(
    "companies",
    { id: companyId },
    { enabled: companyId != null && companyId !== "" },
  );
  const clientFee = company?.fee_percent ?? defaultFeePercent;
  return (
    <NumberInput
      source="fee_percent"
      label="resources.jobs.fields.fee_percent"
      helperText={false}
      min={0}
      max={100}
      placeholder={
        clientFee != null
          ? translate("resources.jobs.form.client_fee_placeholder", {
              fee: clientFee,
              _: "Client's fee: %{fee}%",
            })
          : undefined
      }
    />
  );
};

/** Hiring manager: a client contact of the chosen client, created inline */
const HiringManagerInput = () => {
  const companyId = useWatch({ name: "company_id" });
  const { setValue, getValues } = useFormContext();
  const [create] = useCreate();
  const notify = useNotify();
  const previousCompanyId = useRef(companyId);

  // A hiring manager belongs to a client: clear it when the client changes
  useEffect(() => {
    if (String(previousCompanyId.current) !== String(companyId)) {
      if (previousCompanyId.current != null && getValues("hiring_manager_id")) {
        setValue("hiring_manager_id", null, { shouldDirty: true });
      }
      previousCompanyId.current = companyId;
    }
  }, [companyId, getValues, setValue]);

  const handleCreate = async (name?: string) => {
    if (!name || companyId == null) return;
    const [first_name, ...rest] = name.trim().split(/\s+/);
    const now = new Date().toISOString();
    try {
      return await create(
        "contacts",
        {
          data: {
            first_name,
            last_name: rest.join(" "),
            contact_type: "client_contact",
            company_id: companyId,
            first_seen: now,
            last_seen: now,
            tags: [],
            email_jsonb: [],
            phone_jsonb: [],
          },
        },
        { returnPromise: true },
      );
    } catch {
      notify("resources.jobs.form.hiring_manager_error", {
        type: "error",
        messageArgs: { _: "Could not create the hiring manager" },
      });
    }
  };

  return (
    <ReferenceInput
      source="hiring_manager_id"
      reference="contacts"
      filter={{ company_id: companyId, contact_type: "client_contact" }}
      sort={{ field: "last_name", order: "ASC" }}
      enableGetChoices={() => companyId != null && companyId !== ""}
    >
      <AutocompleteInput
        label="resources.jobs.fields.hiring_manager_id"
        optionText={(contact: Contact) =>
          `${contact.first_name} ${contact.last_name}`.trim()
        }
        helperText={false}
        disabled={companyId == null || companyId === ""}
        onCreate={handleCreate}
        createItemLabel="resources.jobs.form.create_hiring_manager"
        createLabel="resources.jobs.form.create_hiring_manager_label"
      />
    </ReferenceInput>
  );
};

/**
 * Prefills pipeline and employment type when the user picks a job type. Runs
 * on changes only, so editing a job keeps its saved values.
 */
const JobTypeDefaults = ({ canEditPipeline }: { canEditPipeline: boolean }) => {
  const jobTypeId = useWatch({ name: "job_type_id" });
  const { setValue } = useFormContext();
  const { data: jobTypes } = useGetList<JobType>("job_types", {
    pagination: { page: 1, perPage: 100 },
    sort: { field: "name", order: "ASC" },
  });
  // A form reset to a saved record leaves the field clean: only a pick by
  // the user (dirty field) applies the job type defaults
  const { dirtyFields } = useFormState();
  const isJobTypeDirty = Boolean(dirtyFields.job_type_id);
  const appliedJobTypeId = useRef<Identifier | undefined>(undefined);

  useEffect(() => {
    if (!isJobTypeDirty || jobTypeId == null || jobTypeId === "" || !jobTypes)
      return;
    if (String(appliedJobTypeId.current) === String(jobTypeId)) return;
    const jobType = jobTypes.find(
      (item) => String(item.id) === String(jobTypeId),
    );
    if (!jobType) return;
    appliedJobTypeId.current = jobTypeId;
    const defaults = getJobTypeDefaults(jobType);
    if (canEditPipeline) {
      setValue("pipeline_id", defaults.pipeline_id, { shouldDirty: true });
    }
    if (defaults.employment_type) {
      setValue("employment_type", defaults.employment_type, {
        shouldDirty: true,
      });
    }
  }, [jobTypeId, jobTypes, setValue, canEditPipeline, isJobTypeDirty]);

  return null;
};
