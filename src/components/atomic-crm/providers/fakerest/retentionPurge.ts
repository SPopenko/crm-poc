import type { DataProvider } from "ra-core";

import { isClosedKind } from "../../pipelines/stageKinds";
import type { Application, Contact, Job, PipelineStage } from "../../types";
import type { PurgeResult } from "../commons/retention";

const ALL = { page: 1, perPage: 100_000 };
const BY_ID = { field: "id", order: "ASC" } as const;

/**
 * Demo version of the purge_expired_personal_data database function. The demo
 * keeps no audit log, so only candidate records are cleared.
 */
export const createRetentionPurge =
  (dataProvider: DataProvider, now = () => new Date()) =>
  async (dryRun: boolean): Promise<PurgeResult> => {
    const all = async <T extends Application | Contact | Job | PipelineStage>(
      resource: string,
    ) =>
      (
        await dataProvider.getList<T>(resource, {
          filter: {},
          pagination: ALL,
          sort: BY_ID,
        })
      ).data;
    const [applications, contacts, jobs, stages] = await Promise.all([
      all<Application>("applications"),
      all<Contact>("contacts"),
      all<Job>("jobs"),
      all<PipelineStage>("pipeline_stages"),
    ]);
    const cutoff = now();
    cutoff.setFullYear(cutoff.getFullYear() - 1);

    /** When the application ended, or null while it is open */
    const endedAt = (application: Application) => {
      const stage = stages.find(({ id }) => id === application.stage_id);
      if (isClosedKind(stage?.kind)) return application.stage_entered_at;
      const job = jobs.find(({ id }) => id === application.job_id);
      return job && job.status !== "active" ? job.closed_at : null;
    };
    const isExpired = (contact: Contact) => {
      const own = applications.filter(
        ({ contact_id }) => contact_id === contact.id,
      );
      return (
        own.length > 0 &&
        own.every((application) => {
          const ended = endedAt(application);
          return ended != null && new Date(ended) < cutoff;
        })
      );
    };

    const due = contacts.filter(
      (contact) =>
        (contact.document_number || contact.date_of_birth) &&
        isExpired(contact),
    );
    if (!dryRun) {
      await Promise.all(
        due.map((contact) =>
          dataProvider.update<Contact>("contacts", {
            id: contact.id,
            data: { document_number: null, date_of_birth: null },
            previousData: contact,
          }),
        ),
      );
    }
    return { candidates: due.length, logEntries: 0, letters: 0 };
  };
