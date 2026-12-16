import { useTranslate } from "ra-core";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import { STAGE_KIND_DEFINITIONS } from "../pipelines/stageKinds";
import type { StageKind } from "../types";

const KIND_CLASSES: Record<StageKind, string> = {
  in_progress:
    "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100",
  recommended:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100",
  declined: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100",
  active: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100",
  submitted: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100",
  interview:
    "bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-100",
  offer: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-100",
  placed:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100",
  rejected: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100",
};

/** A stage name in a badge coloured by its stage kind */
export const StageKindBadge = ({
  kind,
  name,
}: {
  kind: StageKind;
  name?: string | null;
}) => {
  const translate = useTranslate();
  return (
    <Badge
      variant="outline"
      className={cn("border-transparent", KIND_CLASSES[kind])}
      data-kind={kind}
    >
      {name || translate(STAGE_KIND_DEFINITIONS[kind]?.label ?? kind)}
    </Badge>
  );
};
