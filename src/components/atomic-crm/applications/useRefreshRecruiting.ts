import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

/** The records a recruiting step can change, the views over them included */
const AFFECTED_RESOURCES = [
  "applications",
  "applications_summary",
  "application_stage_changes",
  "submissions",
  "pipeline_stage_counts",
  "vacancies",
  "vacancies_summary",
  "units",
  "units_summary",
  "candidates",
  "candidates_summary",
  "candidate_notes",
  "interviews",
  "interviews_summary",
  "tasks",
  "recommendation_letters",
  "recommendation_letters_summary",
  "activity_log",
  "audit_log",
];

/** Reloads what a recruiting step changed, and nothing else */
export const useRefreshRecruiting = () => {
  const queryClient = useQueryClient();
  return useCallback(() => {
    for (const resource of AFFECTED_RESOURCES) {
      queryClient.invalidateQueries({ queryKey: [resource] });
    }
  }, [queryClient]);
};
