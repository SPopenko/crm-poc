import { Download } from "lucide-react";
import {
  fetchRelatedRecords,
  useDataProvider,
  useRecordContext,
  useTranslate,
} from "ra-core";
import { Button } from "@/components/ui/button";

import type { Candidate } from "../types";
import { candidatesExporter } from "./candidatesExporter";

/** Downloads the open candidate as a one-row CSV, in the list export format */
export const ExportCandidateButton = () => {
  const candidate = useRecordContext<Candidate>();
  const dataProvider = useDataProvider();
  const translate = useTranslate();
  if (!candidate) return null;
  return (
    <Button
      variant="outline"
      className="h-6 cursor-pointer"
      size="sm"
      onClick={() =>
        candidatesExporter(
          [candidate],
          fetchRelatedRecords(dataProvider),
          dataProvider,
          "candidates",
        )
      }
    >
      <Download className="w-4 h-4" />
      {translate("resources.candidates.action.export_candidate", {
        _: "Export candidate",
      })}
    </Button>
  );
};
