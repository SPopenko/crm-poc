import { Download } from "lucide-react";
import {
  fetchRelatedRecords,
  useDataProvider,
  useRecordContext,
  useTranslate,
} from "ra-core";
import { Button } from "@/components/ui/button";

import type { Contact } from "../types";
import { contactsExporter } from "./contactsExporter";

/** Downloads the open candidate as a one-row CSV, in the list export format */
export const ExportCandidateButton = () => {
  const contact = useRecordContext<Contact>();
  const dataProvider = useDataProvider();
  const translate = useTranslate();
  if (!contact) return null;
  return (
    <Button
      variant="outline"
      className="h-6 cursor-pointer"
      size="sm"
      onClick={() =>
        contactsExporter(
          [contact],
          fetchRelatedRecords(dataProvider),
          dataProvider,
          "contacts",
        )
      }
    >
      <Download className="w-4 h-4" />
      {translate("resources.contacts.action.export_candidate", {
        _: "Export candidate",
      })}
    </Button>
  );
};
