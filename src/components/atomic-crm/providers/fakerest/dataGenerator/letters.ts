import { isRecommendedKind } from "../../../pipelines/stageKinds";
import type { RecommendationLetter } from "../../../types";
import {
  DEFAULT_LETTER_TEMPLATE,
  letterYear,
  renderLetterBody,
} from "../../../letters/letterTemplate";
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
      const vacancy = db.vacancies.find(
        (item) => item.id === application.vacancy_id,
      );
      const issuedAt = application.stage_entered_at;
      const decisionDate = issuedAt.slice(0, 10);
      const year = letterYear(decisionDate);
      return {
        id: index + 1,
        application_id: application.id,
        candidate_id: application.candidate_id,
        vacancy_id: application.vacancy_id,
        letter_number: `RL-${year}-${String(index + 1).padStart(4, "0")}`,
        issued_at: issuedAt,
        decision_date: decisionDate,
        comment: null,
        body: renderLetterBody(DEFAULT_LETTER_TEMPLATE.body, {
          "vacancy.title": vacancy?.title ?? "",
        }),
        unit_name: null,
        signed_by: null,
        prepared_by: null,
        issued_by: application.staff_id ?? null,
        created_at: issuedAt,
      };
    });
};
