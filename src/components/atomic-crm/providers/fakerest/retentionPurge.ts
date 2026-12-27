import type { DataProvider } from "ra-core";

import { isClosedKind } from "../../pipelines/stageKinds";
import type {
  Application,
  Candidate,
  Vacancy,
  PipelineStage,
} from "../../types";
import type { PurgeResult } from "../commons/retention";

const ALL = { page: 1, perPage: 100_000 };
const BY_ID = { field: "id", order: "ASC" } as const;

/**
 * Demo version of the purge_expired_personal_data database function. The demo
 * audit log holds no personal values to blank (a deleted letter is logged without
 * its text), so only candidate records are cleared.
 */
export const createRetentionPurge =
  (dataProvider: DataProvider, now = () => new Date()) =>
  async (dryRun: boolean): Promise<PurgeResult> => {
    const all = async <
      T extends Application | Candidate | Vacancy | PipelineStage,
    >(
      resource: string,
    ) =>
      (
        await dataProvider.getList<T>(resource, {
          filter: {},
          pagination: ALL,
          sort: BY_ID,
        })
      ).data;
    const [applications, candidates, vacancies, stages] = await Promise.all([
      all<Application>("applications"),
      all<Candidate>("candidates"),
      all<Vacancy>("vacancies"),
      all<PipelineStage>("pipeline_stages"),
    ]);
    const cutoff = now();
    cutoff.setFullYear(cutoff.getFullYear() - 1);

    /** When the application ended, or null while it is open */
    const endedAt = (application: Application) => {
      const stage = stages.find(({ id }) => id === application.stage_id);
      if (isClosedKind(stage?.kind)) return application.stage_entered_at;
      const vacancy = vacancies.find(({ id }) => id === application.vacancy_id);
      return vacancy && vacancy.status !== "active" ? vacancy.closed_at : null;
    };
    const isExpired = (candidate: Candidate) => {
      const own = applications.filter(
        ({ candidate_id }) => candidate_id === candidate.id,
      );
      return (
        own.length > 0 &&
        own.every((application) => {
          const ended = endedAt(application);
          return ended != null && new Date(ended) < cutoff;
        })
      );
    };

    const due = candidates.filter(
      (candidate) =>
        (candidate.document_number || candidate.date_of_birth) &&
        isExpired(candidate),
    );
    if (!dryRun) {
      await Promise.all(
        due.map((candidate) =>
          dataProvider.update<Candidate>("candidates", {
            id: candidate.id,
            data: { document_number: null, date_of_birth: null },
            previousData: candidate,
          }),
        ),
      );
    }
    return { candidates: due.length, logEntries: 0, letters: 0 };
  };
