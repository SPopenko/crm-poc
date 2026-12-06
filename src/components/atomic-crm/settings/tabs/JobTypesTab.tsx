import { Archive, ArchiveRestore, Plus } from "lucide-react";
import {
  useCreate,
  useGetList,
  useNotify,
  useTranslate,
  useUpdate,
} from "ra-core";
import { useMemo, useState, type KeyboardEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { countBy } from "../../pipelines/pipelineEditing";
import { useConfigurationContext } from "../../root/ConfigurationContext";
import type { EmploymentType, Job, JobType, Pipeline } from "../../types";
import { SettingsSection } from "./SettingsSection";

const ALL = { page: 1, perPage: 10000 };
const selectClassName = "rounded-md border bg-background px-2 py-1 text-sm";

/** The tab sits inside the settings form: Enter must not submit it */
const preventSubmit = (event: KeyboardEvent) => {
  if (event.key === "Enter") event.preventDefault();
};

/**
 * Settings › Job types (pipelines.md): name, pipeline, default employment
 * type, number of jobs, archive. Each change is saved right away.
 */
export const JobTypesTab = () => {
  const translate = useTranslate();
  const notify = useNotify();
  const { employmentTypes } = useConfigurationContext();
  const { data: jobTypes } = useGetList<JobType>("job_types", {
    pagination: ALL,
    sort: { field: "name", order: "ASC" },
  });
  const { data: pipelines } = useGetList<Pipeline>("pipelines", {
    pagination: ALL,
    sort: { field: "id", order: "ASC" },
  });
  const { data: jobs } = useGetList<Job>("jobs", { pagination: ALL });
  const jobCounts = useMemo(() => countBy(jobs, "job_type_id"), [jobs]);
  const [update] = useUpdate<JobType>();
  const [create, { isPending: isCreating }] = useCreate<JobType>();
  const [newName, setNewName] = useState("");

  const onError = (error: unknown) =>
    notify(
      error instanceof Error ? error.message : "ra.notification.http_error",
      { type: "error" },
    );
  const save = (jobType: JobType, data: Partial<JobType>) =>
    update(
      "job_types",
      { id: jobType.id, data, previousData: jobType },
      { mutationMode: "pessimistic", onError },
    );
  const defaultPipeline =
    pipelines?.find((pipeline) => pipeline.is_default) ?? pipelines?.[0];
  const pipelineOptions = (current: JobType["pipeline_id"]) =>
    (pipelines ?? []).filter(
      (pipeline) => !pipeline.archived_at || pipeline.id === current,
    );

  const addJobType = () => {
    if (!newName.trim() || !defaultPipeline) return;
    create(
      "job_types",
      {
        data: {
          name: newName.trim(),
          pipeline_id: defaultPipeline.id,
          default_employment_type: "permanent",
        },
      },
      {
        onSuccess: () => {
          setNewName("");
          notify("crm.job_types.created");
        },
        onError,
      },
    );
  };

  return (
    <SettingsSection title="resources.job_types.name">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{translate("crm.job_types.fields.name")}</TableHead>
            <TableHead>{translate("crm.job_types.fields.pipeline")}</TableHead>
            <TableHead>
              {translate("crm.job_types.fields.default_employment_type")}
            </TableHead>
            <TableHead className="text-right">
              {translate("resources.jobs.name", { smart_count: 2 })}
            </TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobTypes?.map((jobType) => (
            <TableRow
              key={jobType.id}
              className={jobType.archived_at ? "opacity-60" : undefined}
            >
              <TableCell>
                <Input
                  aria-label={translate("crm.job_types.fields.name_of", {
                    name: jobType.name,
                  })}
                  defaultValue={jobType.name}
                  onKeyDown={preventSubmit}
                  onBlur={(event) => {
                    const name = event.target.value.trim();
                    if (name && name !== jobType.name) {
                      save(jobType, { name });
                    }
                  }}
                />
              </TableCell>
              <TableCell>
                <select
                  aria-label={translate("crm.job_types.fields.pipeline_of", {
                    name: jobType.name,
                  })}
                  className={selectClassName}
                  value={String(jobType.pipeline_id)}
                  onChange={(event) => {
                    const pipeline = pipelines?.find(
                      ({ id }) => String(id) === event.target.value,
                    );
                    if (pipeline) save(jobType, { pipeline_id: pipeline.id });
                  }}
                >
                  {pipelineOptions(jobType.pipeline_id).map((pipeline) => (
                    <option key={pipeline.id} value={String(pipeline.id)}>
                      {pipeline.name}
                    </option>
                  ))}
                </select>
              </TableCell>
              <TableCell>
                <select
                  aria-label={translate(
                    "crm.job_types.fields.employment_type_of",
                    { name: jobType.name },
                  )}
                  className={selectClassName}
                  value={jobType.default_employment_type ?? ""}
                  onChange={(event) =>
                    save(jobType, {
                      default_employment_type: (event.target.value ||
                        null) as EmploymentType | null,
                    })
                  }
                >
                  <option value="">—</option>
                  {employmentTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </TableCell>
              <TableCell className="text-right">
                {jobCounts[String(jobType.id)] ?? 0}
              </TableCell>
              <TableCell className="text-right">
                {jobType.archived_at ? (
                  <span className="flex items-center justify-end gap-1">
                    <Badge variant="outline">
                      {translate("crm.pipelines.archived")}
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={translate("crm.job_types.action.restore", {
                        name: jobType.name,
                      })}
                      onClick={() => save(jobType, { archived_at: null })}
                    >
                      <ArchiveRestore className="h-4 w-4" />
                    </Button>
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={translate("crm.job_types.action.archive", {
                      name: jobType.name,
                    })}
                    onClick={() =>
                      save(jobType, { archived_at: new Date().toISOString() })
                    }
                  >
                    <Archive className="h-4 w-4" />
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flex gap-2">
        <Input
          placeholder={translate("crm.job_types.new_placeholder")}
          aria-label={translate("crm.job_types.new_placeholder")}
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addJobType();
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          disabled={!newName.trim() || isCreating}
          onClick={addJobType}
        >
          <Plus className="h-4 w-4 mr-1" />
          {translate("crm.job_types.action.add")}
        </Button>
      </div>
    </SettingsSection>
  );
};
