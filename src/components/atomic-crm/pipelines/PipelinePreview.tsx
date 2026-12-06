import { useTranslate } from "ra-core";

import type { StageKind } from "../types";
import { sortStagesForBoard } from "./stageKinds";

export interface PipelinePreviewProps {
  stages: Array<{ key: string; name: string; kind: StageKind; color: string }>;
}

/** The board's columns as they will render: list order, rejected last */
export const PipelinePreview = ({ stages }: PipelinePreviewProps) => {
  const translate = useTranslate();
  const columns = sortStagesForBoard(
    stages.map((stage, position) => ({ ...stage, position })),
  );
  return (
    <section
      aria-label={translate("crm.pipelines.preview")}
      className="space-y-1"
    >
      <h4 className="text-sm font-medium text-muted-foreground">
        {translate("crm.pipelines.preview")}
      </h4>
      <ol className="flex gap-1 overflow-x-auto">
        {columns.map((stage) => (
          <li
            key={stage.key}
            className="min-w-24 flex-1 truncate rounded-md border-t-4 bg-muted px-2 py-1 text-xs"
            style={{ borderTopColor: stage.color }}
          >
            {stage.name || "…"}
          </li>
        ))}
      </ol>
    </section>
  );
};
