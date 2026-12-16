import { toSlug } from "@/lib/toSlug";

import {
  PLACED_CANDIDATE_STATUS,
  POSITION_FILLED_REASON,
  VACANCY_FILLED_CLOSURE_REASON,
} from "../../root/defaultConfiguration";

/** The { value, label } lists of the configuration that Settings edits */
export type LabeledValueSource =
  | "candidateStatuses"
  | "candidateSources"
  | "rejectionReasons"
  | "closureReasons"
  | "noteTypes"
  | "taskTypes"
  | "companySectors"
  | "unitTypes";

type FormItem = { value?: string; label: string; color?: string };

/**
 * Values the app relies on: they can be renamed (label) but not deleted.
 * - "placed" status: set by placeApplication
 * - "position-filled" reason: used by closeJobAsFilled
 * - note types backing the quick actions on the candidate profile
 * - "interview" task type: used to schedule interviews from the pipeline
 */
export const LOCKED_VALUES: Partial<Record<LabeledValueSource, string[]>> = {
  candidateStatuses: [PLACED_CANDIDATE_STATUS],
  rejectionReasons: [POSITION_FILLED_REASON],
  closureReasons: [VACANCY_FILLED_CLOSURE_REASON],
  noteTypes: ["note", "call", "email", "whatsapp", "meeting", "linkedin"],
  taskTypes: ["interview"],
};

export const isLockedValue = (source: string, value: string | undefined) =>
  !!value &&
  (LOCKED_VALUES[source as LabeledValueSource] ?? []).includes(value);

/** Where each list's values are stored, to count the records still using one */
export const VALUE_USAGE: Record<
  LabeledValueSource,
  { resource: string; field: string; noun: string }
> = {
  candidateStatuses: {
    resource: "contacts",
    field: "status",
    noun: "resources.contacts.name",
  },
  candidateSources: {
    resource: "contacts",
    field: "source",
    noun: "resources.contacts.name",
  },
  rejectionReasons: {
    resource: "applications",
    field: "rejection_reason",
    noun: "resources.applications.name",
  },
  closureReasons: {
    resource: "jobs",
    field: "closure_reason",
    noun: "resources.jobs.name",
  },
  noteTypes: {
    resource: "contact_notes",
    field: "type",
    noun: "resources.notes.name",
  },
  taskTypes: { resource: "tasks", field: "type", noun: "resources.tasks.name" },
  companySectors: {
    resource: "companies",
    field: "sector",
    noun: "resources.companies.name",
  },
  unitTypes: {
    resource: "companies",
    field: "unit_type",
    noun: "resources.companies.name",
  },
};

/**
 * Give every item a value. Existing items keep theirs, so a rename only changes
 * the label and records keep pointing at it. New items get a slug of their
 * label, suffixed when it collides with a value already in the list.
 */
export const normalizeLabeledValues = <T extends FormItem>(
  items: T[] | undefined,
): (T & { value: string })[] | undefined => {
  if (!items) return items;
  const taken = new Set(items.map((item) => item.value).filter(Boolean));
  return items.map((item) => {
    if (item.value) return { ...item, value: item.value };
    const base = toSlug(item.label) || "value";
    let value = base;
    for (let suffix = 2; taken.has(value); suffix++) {
      value = `${base}-${suffix}`;
    }
    taken.add(value);
    return { ...item, value };
  });
};

/** Field validator: a label is required and unique (case-insensitive) in its list */
export const validateLabel =
  (source: string) => (label: unknown, allValues: Record<string, unknown>) => {
    const text = typeof label === "string" ? label.trim() : "";
    if (!text) return "ra.validation.required";
    const items = (allValues[source] as FormItem[] | undefined) ?? [];
    const matches = items.filter(
      (item) => item?.label?.trim().toLowerCase() === text.toLowerCase(),
    );
    return matches.length > 1
      ? "crm.settings.lists.duplicate_label"
      : undefined;
  };
