import { isRecommendedKind } from "../../../pipelines/stageKinds";
import type { RecommendationLetter } from "../../../types";
import { renderLetterBody } from "../../../letters/letterTemplate";
import { DEFAULT_LETTER_TEMPLATE } from "../../../letters/letterTemplate";
import type { Db } from "./types";

/** One issued letter for every demo application already at Recommended */
export const generateLetters = (db: Db): RecommendationLetter[] => {
  const kindByStage = new Map(
    db.pipeline_stages.map((stage) => [String(stage.id), stage.kind]),
  );
  return db.applications
    .filter((application) =>
      isRecommendedKind(kindByStage.get(String(application.stage_id))),
    )
    .map((application, index) => {
      const job = db.jobs.find((item) => item.id === application.job_id);
      const issuedAt = application.stage_entered_at;
      const year = new Date(issuedAt).getFullYear();
      return {
        id: index + 1,
        application_id: application.id,
        contact_id: application.contact_id,
        job_id: application.job_id,
        letter_number: `RL-${year}-${String(index + 1).padStart(4, "0")}`,
        issued_at: issuedAt,
        decision_date: issuedAt.slice(0, 10),
        comment: null,
        body: renderLetterBody(DEFAULT_LETTER_TEMPLATE.body, {
          "vacancy.title": job?.title ?? "",
        }),
        unit_name: null,
        signed_by: null,
        prepared_by: null,
        issued_by: application.sales_id ?? null,
        created_at: issuedAt,
      };
    });
};
