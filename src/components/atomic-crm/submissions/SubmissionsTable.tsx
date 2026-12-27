import { useGetList, useGetOne, useListContext, type RaRecord } from "ra-core";
import { Link } from "react-router";
import { DataTable } from "@/components/admin/data-table";
import { DateField } from "@/components/admin/date-field";
import { Badge } from "@/components/ui/badge";

import { ApplicationSheet } from "../applications/ApplicationSheet";
import { useApplicationTranslate } from "../applications/useApplicationTranslate";
import { useOpenApplicationParam } from "../applications/useOpenApplicationParam";
import type { Vacancy, RecommendationLetter, Submission } from "../types";
import { getCandidateName } from "./submissionModel";
import { StageKindBadge } from "./StageKindBadge";

/**
 * The submission log columns, for any list context of the submissions view:
 * the Submissions page and the unit page tab (which hides the unit).
 * Candidate, vacancy and unit link to their pages; the stage opens the panel.
 */
export const SubmissionsTable = ({
  hideUnit = false,
}: {
  hideUnit?: boolean;
}) => {
  const [, openApplication] = useOpenApplicationParam();
  const t = useApplicationTranslate();
  const { data: rows = [] } = useListContext<Submission>();
  const { data: letters = [] } = useGetList<RecommendationLetter>(
    "recommendation_letters",
    {
      filter: {
        "application_id@in": `(${rows.map((row) => row.id).join(",")})`,
      },
      pagination: { page: 1, perPage: 200 },
      sort: { field: "issued_at", order: "DESC" },
    },
    { enabled: rows.length > 0 },
  );
  const lettered = new Set(
    letters.map((letter) => String(letter.application_id)),
  );
  return (
    <>
      <SubmissionPanel />
      <DataTable<Submission> rowClick={false} bulkActionButtons={false}>
        <DataTable.Col<Submission>
          source="submitted_at"
          label="resources.submissions.fields.submitted_at"
        >
          <DateField source="submitted_at" />
        </DataTable.Col>
        <DataTable.Col<Submission>
          source="last_name"
          label="resources.submissions.fields.candidate"
          render={(record) => (
            <Link
              to={`/candidates/${record.candidate_id}/show`}
              className="hover:underline"
            >
              {getCandidateName(record)}
            </Link>
          )}
        />
        <DataTable.Col<Submission>
          source="vacancy_title"
          label="resources.submissions.fields.vacancy_title"
          render={(record) => (
            <Link
              to={`/vacancies/${record.vacancy_id}/show`}
              className="hover:underline"
            >
              {record.vacancy_title}
            </Link>
          )}
        />
        {hideUnit ? null : (
          <DataTable.Col<Submission>
            source="unit_name"
            label="resources.submissions.fields.unit_name"
            render={(record) =>
              record.unit_id ? (
                <Link
                  to={`/units/${record.unit_id}/show`}
                  className="hover:underline"
                >
                  {record.unit_name}
                </Link>
              ) : null
            }
          />
        )}
        <DataTable.Col<Submission>
          source="submitted_by_name"
          label="resources.submissions.fields.submitted_by"
          disableSort
        />
        <DataTable.Col<Submission>
          source="stage_name"
          label="resources.submissions.fields.stage_name"
          render={(record) => (
            <span className="flex items-center gap-2">
              <button type="button" onClick={() => openApplication(record.id)}>
                <StageKindBadge
                  kind={record.stage_kind}
                  name={record.stage_name}
                />
              </button>
              {lettered.has(String(record.id)) ? (
                <Badge variant="outline">{t("letter_tag")}</Badge>
              ) : null}
            </span>
          )}
        />
      </DataTable>
    </>
  );
};

/** The application side panel for `?application=id`, wherever the log is shown */
const SubmissionPanel = () => {
  const [openId, setOpenId] = useOpenApplicationParam();
  const { data: application } = useGetOne<
    RaRecord & { vacancy_id: Submission["vacancy_id"] }
  >("applications_summary", { id: openId! }, { enabled: openId != null });
  const { data: vacancy } = useGetOne<Vacancy>(
    "vacancies",
    { id: application?.vacancy_id ?? "" },
    { enabled: application != null },
  );
  if (openId == null || !vacancy) return null;
  return (
    <ApplicationSheet
      applicationId={openId}
      vacancy={vacancy}
      onClose={() => setOpenId(null)}
    />
  );
};
