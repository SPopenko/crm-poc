import { datatype, random } from "faker/locale/en_US";

import {
  defaultRejectionReasons,
  PLACED_CANDIDATE_STATUS,
  POSITION_FILLED_REASON,
} from "../../../root/defaultConfiguration";
import type {
  Application,
  ApplicationStageChange,
  Interview,
  Job,
  Offer,
  PipelineStage,
  Placement,
} from "../../../types";
import { computeFeeAmount } from "../../commons/recruiting";
import { INTERVIEWERS, OFFER_NOTES } from "./catalog";
import type { Db } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DEFAULT_FEE_PERCENT = 20;
const DEFAULT_GUARANTEE_DAYS = 90;

const toDateString = (date: Date) => date.toISOString().slice(0, 10);

type Outcome =
  | { type: "active"; stageIndex: number }
  | { type: "rejected"; stageIndex: number; reason: string }
  | { type: "placed" };

const OTHER_REASONS = defaultRejectionReasons
  .map((reason) => reason.value)
  .filter(
    (value) => value !== POSITION_FILLED_REASON && value !== "job-cancelled",
  );

/** Early stages hold most candidates, like a real funnel */
const pickActiveStageIndex = (nbProgressStages: number) => {
  const weights = Array.from(Array(nbProgressStages).keys()).map(
    (index) => nbProgressStages - index,
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let pick = datatype.number(total - 1);
  for (let index = 0; index < weights.length; index++) {
    if (pick < weights[index]) return index;
    pick -= weights[index];
  }
  return 0;
};

interface Counters {
  application: number;
  change: number;
  interview: number;
  offer: number;
  placement: number;
}

/**
 * Applications with a history that matches their current stage, plus the
 * interviews, offers and placements their path implies. Submissions follow
 * from the history: submitted_at is when the card first entered a submitted
 * stage. Filled jobs get exactly `openings` placements.
 */
export const generateApplications = (db: Db) => {
  const applications: Application[] = [];
  const changes: ApplicationStageChange[] = [];
  const interviews: Interview[] = [];
  const offers: Offer[] = [];
  const placements: Placement[] = [];
  const counters: Counters = {
    application: 1,
    change: 1,
    interview: 1,
    offer: 1,
    placement: 1,
  };
  const candidates = db.contacts.filter(
    (contact) => contact.contact_type === "candidate",
  );
  const now = Date.now();

  for (const job of db.jobs) {
    const stages = db.pipeline_stages
      .filter((stage) => stage.pipeline_id === job.pipeline_id)
      .sort((a, b) => a.position - b.position);
    const rejectedStage = stages.find((stage) => stage.kind === "rejected")!;
    const placedStage = stages.find((stage) => stage.kind === "placed")!;
    // the stages a card moves through before being placed
    const progressStages = stages.filter(
      (stage) => stage.kind !== "rejected" && stage.kind !== "placed",
    );
    const jobCandidates = random.arrayElements(
      candidates,
      datatype.number({ min: 9, max: 16 }),
    );
    const placementsWanted =
      job.status === "filled"
        ? job.openings
        : job.status === "open" && datatype.number(2) === 0
          ? 1
          : 0;

    jobCandidates.forEach((candidate, candidateIndex) => {
      const outcome: Outcome =
        candidateIndex < placementsWanted
          ? { type: "placed" }
          : job.status === "filled" || job.status === "cancelled"
            ? {
                type: "rejected",
                stageIndex: pickActiveStageIndex(progressStages.length),
                reason:
                  job.status === "filled"
                    ? POSITION_FILLED_REASON
                    : "job-cancelled",
              }
            : datatype.number(4) === 0
              ? {
                  type: "rejected",
                  stageIndex: pickActiveStageIndex(progressStages.length),
                  reason: random.arrayElement(OTHER_REASONS),
                }
              : {
                  type: "active",
                  stageIndex: pickActiveStageIndex(progressStages.length),
                };

      const path: PipelineStage[] =
        outcome.type === "placed"
          ? [...progressStages, placedStage]
          : outcome.type === "rejected"
            ? [
                ...progressStages.slice(0, outcome.stageIndex + 1),
                rejectedStage,
              ]
            : progressStages.slice(0, outcome.stageIndex + 1);

      // time the card entered its current stage, then walk backwards
      const openedAt = new Date(job.opened_at).getTime();
      const endTime =
        outcome.type === "placed"
          ? now - datatype.number({ min: 3, max: 75 }) * DAY_MS
          : now - datatype.number({ min: 0, max: 20 }) * DAY_MS;
      const stepTimes: number[] = [];
      let time = Math.max(endTime, openedAt + path.length * HOUR_MS);
      for (let index = path.length - 1; index >= 0; index--) {
        stepTimes[index] = time;
        time = Math.max(
          openedAt + index * HOUR_MS,
          time - datatype.number({ min: 1, max: 6 }) * DAY_MS,
        );
      }

      const applicationId = counters.application++;
      const currentStage = path[path.length - 1];
      const submittedIndex = path.findIndex(
        (stage) => stage.kind === "submitted",
      );
      const salesId = job.sales_id ?? 0;
      applications.push({
        id: applicationId,
        job_id: job.id,
        contact_id: candidate.id,
        stage_id: currentStage.id,
        stage_entered_at: new Date(stepTimes[path.length - 1]).toISOString(),
        index: 0,
        submitted_at:
          submittedIndex >= 0
            ? new Date(stepTimes[submittedIndex]).toISOString()
            : null,
        submitted_by: submittedIndex >= 0 ? salesId : null,
        rejection_reason: outcome.type === "rejected" ? outcome.reason : null,
        rejected_at:
          outcome.type === "rejected"
            ? new Date(stepTimes[path.length - 1]).toISOString()
            : null,
        source: candidate.source ?? null,
        sales_id: salesId,
        created_at: new Date(stepTimes[0]).toISOString(),
      });

      path.forEach((stage, index) => {
        changes.push({
          id: counters.change++,
          application_id: applicationId,
          from_stage_id: index > 0 ? path[index - 1].id : null,
          to_stage_id: stage.id,
          to_stage_name: stage.name,
          changed_at: new Date(stepTimes[index]).toISOString(),
          created_at: new Date(stepTimes[index]).toISOString(),
          sales_id: salesId,
        });
      });

      const isCurrent = (index: number) => index === path.length - 1;
      const leftTo = (index: number) => path[index + 1]?.kind;

      path.forEach((stage, index) => {
        if (stage.kind !== "interview") return;
        const enteredAt = stepTimes[index];
        const upcoming = isCurrent(index) && datatype.number(9) < 8;
        const scheduledAt = upcoming
          ? now + datatype.number({ min: 1, max: 14 }) * DAY_MS + 10 * HOUR_MS
          : enteredAt + datatype.number({ min: 1, max: 3 }) * DAY_MS;
        const completed = !upcoming && scheduledAt < now;
        interviews.push({
          id: counters.interview++,
          application_id: applicationId,
          stage_id: stage.id,
          scheduled_at: new Date(scheduledAt).toISOString(),
          duration_minutes: random.arrayElement([30, 45, 60, 90]),
          format: random.arrayElement(["phone", "video", "on_site"]),
          location: random.arrayElement([
            "https://meet.example.com/abc-defg-hij",
            "Client office, 3rd floor",
            null,
          ]),
          interviewers: random.arrayElement(INTERVIEWERS),
          status: completed ? "completed" : "scheduled",
          outcome: completed
            ? leftTo(index) === "rejected"
              ? "reject"
              : isCurrent(index)
                ? "hold"
                : "advance"
            : null,
          rating: completed ? datatype.number({ min: 2, max: 5 }) : null,
          feedback: completed ? "Solid answers on system design." : null,
          sales_id: salesId,
          created_at: new Date(enteredAt).toISOString(),
        });
      });

      let acceptedOfferId: number | null = null;
      let offerSalary: number | null = null;
      let offerStartDate: string | null = null;
      path.forEach((stage, index) => {
        if (stage.kind !== "offer") return;
        const salary =
          candidate.expected_salary ??
          job.salary_max ??
          job.salary_min ??
          60000;
        const status =
          leftTo(index) === "placed"
            ? "accepted"
            : leftTo(index) === "rejected"
              ? "declined"
              : "extended";
        const startDate = toDateString(
          new Date(
            stepTimes[index] + datatype.number({ min: 20, max: 45 }) * DAY_MS,
          ),
        );
        if (status === "accepted" && datatype.boolean()) {
          // A first, lower offer that was revised: several offers per application
          offers.push({
            id: counters.offer++,
            application_id: applicationId,
            salary: Math.round((salary * 0.92) / 500) * 500,
            start_date: startDate,
            status: "withdrawn",
            extended_at: toDateString(new Date(stepTimes[index] - 3 * DAY_MS)),
            responded_at: toDateString(new Date(stepTimes[index])),
            notes: "Revised after negotiation",
            sales_id: salesId,
            created_at: new Date(stepTimes[index] - 3 * DAY_MS).toISOString(),
          });
        }
        const offerId = counters.offer++;
        offers.push({
          id: offerId,
          application_id: applicationId,
          salary,
          start_date: startDate,
          status,
          extended_at: toDateString(new Date(stepTimes[index])),
          responded_at:
            status === "extended"
              ? null
              : toDateString(new Date(stepTimes[index + 1])),
          notes: random.arrayElement(OFFER_NOTES),
          sales_id: salesId,
          created_at: new Date(stepTimes[index]).toISOString(),
        });
        if (status === "accepted") {
          acceptedOfferId = offerId;
          offerSalary = salary;
          offerStartDate = startDate;
        }
      });

      if (outcome.type === "placed") {
        const company = db.companies.find((item) => item.id === job.company_id);
        const placedAt = new Date(stepTimes[path.length - 1]);
        const salary =
          offerSalary ?? candidate.expected_salary ?? job.salary_max ?? 60000;
        const startDate =
          offerStartDate ??
          toDateString(new Date(placedAt.getTime() + 30 * DAY_MS));
        const feePercent = Number(
          job.fee_percent ?? company?.fee_percent ?? DEFAULT_FEE_PERCENT,
        );
        const guaranteeDays = company?.guarantee_days ?? DEFAULT_GUARANTEE_DAYS;
        placements.push({
          id: counters.placement++,
          application_id: applicationId,
          job_id: job.id,
          contact_id: candidate.id,
          company_id: job.company_id,
          offer_id: acceptedOfferId,
          salary,
          start_date: startDate,
          fee_percent: feePercent,
          fee_amount: computeFeeAmount(salary, feePercent),
          guarantee_end_date: toDateString(
            new Date(new Date(startDate).getTime() + guaranteeDays * DAY_MS),
          ),
          placed_at: toDateString(placedAt),
          invoice_status: random.arrayElement([
            "not_invoiced",
            "invoiced",
            "paid",
          ]),
          sales_id: salesId,
          created_at: placedAt.toISOString(),
        });
        candidate.status = PLACED_CANDIDATE_STATUS;
      }
    });

    if (job.status === "filled" || job.status === "cancelled") {
      const jobPlacements = placements.filter((item) => item.job_id === job.id);
      (job as Job).closed_at =
        jobPlacements
          .map((item) => item.placed_at)
          .sort()
          .at(-1) ?? toDateString(new Date(now - 5 * DAY_MS));
    }
  }

  return { applications, changes, interviews, offers, placements };
};
