/**
 * The recruiting steps as scenarios both data providers must pass: the database
 * functions (e2e/recruitingSteps.spec.ts) and the demo provider
 * (src/components/atomic-crm/providers/fakerest/recruitingParity.test.ts).
 * Each returns what it observed, to compare with what it expects.
 */

type Id = number;

export interface Steps {
  addCandidatesToVacancy(params: {
    vacancyId: Id;
    candidateIds: Id[];
  }): Promise<{ added: unknown[]; skippedCandidateIds: unknown[] }>;
  moveApplication(params: {
    applicationId: Id;
    toStageId: Id;
    rejectionReason?: string;
  }): Promise<unknown>;
  closeVacancyAsFilled(params: {
    vacancyId: Id;
    rejectOthers?: boolean;
  }): Promise<{ rejectedCount: number }>;
  replacePipelineStage(params: {
    stageId: Id;
    targetStageId: Id;
  }): Promise<{ movedCount: number }>;
  issueRecommendationLetter(params: {
    applicationId: Id;
    toStageId: Id;
    decisionDate: string;
    body: string;
    numberFormat: string;
    letterNumber?: string;
    closeVacancy?: {
      declineRest: boolean;
      closureReason: string;
      rejectionReason: string;
    };
  }): Promise<{ letter: { letter_number: string } }>;
  nextLetterNumber(params: {
    numberFormat: string;
    year: number;
  }): Promise<string>;
  reorderApplications(positions: { id: Id; index: number }[]): Promise<unknown>;
}

export interface World {
  /** The steps as the vacancy's recruiter, another recruiter, or an administrator */
  owner: Steps;
  other: Steps;
  admin: Steps;
  vacancyId: Id;
  candidates: [Id, Id, Id];
  stages: { applied: Id; interview: Id; recommended: Id; declined: Id };
  staffIds: { owner: Id; other: Id };
  read(
    resource:
      | "applications"
      | "application_stage_changes"
      | "vacancies"
      | "recommendation_letters"
      | "interviews"
      | "tasks",
  ): Promise<any[]>;
  /** A row written as it is, to set the scene */
  insert(
    resource: "interviews" | "tasks",
    data: Record<string, unknown>,
  ): Promise<Id>;
  /** A direct update by the vacancy's recruiter, outside the steps */
  updateInterview(
    id: Id,
    data: { status?: string; scheduled_at?: string },
  ): Promise<unknown>;
  unassignVacancy(): Promise<unknown>;
  deleteLetter(id: Id): Promise<void>;
}

const PAST = "2020-05-04T10:00:00.000Z";
const FUTURE = "2099-05-04T10:00:00.000Z";
const MOVED = "2099-06-07T12:30:00.000Z";

interface Seed {
  candidate: 0 | 1 | 2;
  scheduledAt?: string;
  status?: string;
  taskOwner?: keyof World["staffIds"];
  /** False for an interview scheduled before tasks were linked to it */
  linked?: boolean;
  taskDoneAt?: string;
}

/** An interview and its task, named to be found again */
const seedInterview = async (
  world: World,
  name: string,
  {
    candidate,
    scheduledAt = FUTURE,
    status = "scheduled",
    taskOwner = "other",
    linked = true,
    taskDoneAt,
  }: Seed,
) => {
  const applicationId = await applicationOf(world, candidate);
  const id = await world.insert("interviews", {
    application_id: applicationId,
    scheduled_at: scheduledAt,
    status,
  });
  await world.insert("tasks", {
    candidate_id: world.candidates[candidate],
    application_id: applicationId,
    interview_id: linked ? id : null,
    type: "interview",
    text: name,
    due_date: scheduledAt,
    done_date: taskDoneAt ?? null,
    staff_id: world.staffIds[taskOwner],
  });
  return id;
};

/** Each seeded interview's status, and whether its task is done and when due */
const agenda = async (world: World, seeded: Record<string, Id>) => {
  const [interviews, tasks] = await Promise.all([
    world.read("interviews"),
    world.read("tasks"),
  ]);
  return Object.fromEntries(
    Object.entries(seeded).map(([name, id]) => {
      const task = tasks.find((row) => row.text === name)!;
      return [
        name,
        {
          status: interviews.find((row) => String(row.id) === String(id))!
            .status,
          done: task.done_date != null,
          due: new Date(task.due_date).toISOString(),
        },
      ];
    }),
  );
};

const seedAll = async (world: World, seeds: Record<string, Seed>) => {
  const seeded: Record<string, Id> = {};
  for (const [name, seed] of Object.entries(seeds)) {
    seeded[name] = await seedInterview(world, name, seed);
  }
  return seeded;
};

const addAnnAndBob = (world: World) =>
  world.owner.addCandidatesToVacancy({
    vacancyId: world.vacancyId,
    candidateIds: [world.candidates[0], world.candidates[1]],
  });

const entry = (status: string, done: boolean, due = FUTURE) => ({
  status,
  done,
  due,
});

const NOT_YOURS = "Only the working recruiter or an administrator can do this";

/** A tag no earlier run has used: numbers of deleted letters stay taken */
export const uniqueTag = () =>
  `T${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

/** A letter number format of its own for one scenario run */
const numbering = () => {
  const tag = uniqueTag();
  return {
    format: `${tag}-[year]-[sequence]`,
    typed: (sequence: string) => `${tag}-2031-${sequence}`,
    /** The number without the tag, to compare with what is expected */
    short: (number: string) => number.replace(`${tag}-`, ""),
  };
};

const errorOf = async (step: Promise<unknown>) => {
  try {
    await step;
    return "no error";
  } catch (error) {
    return (error as Error).message;
  }
};

const stageName = (world: World, id: unknown) =>
  Object.entries(world.stages).find(
    ([, stageId]) => String(stageId) === String(id),
  )?.[0];

/** The applications of the vacancy, in the order of the candidates */
const board = async (world: World) => {
  const applications = await world.read("applications");
  return world.candidates.flatMap((candidateId) =>
    applications
      .filter((row) => String(row.candidate_id) === String(candidateId))
      .map((row) => ({
        stage: stageName(world, row.stage_id),
        reason: row.rejection_reason ?? null,
        submitted: row.submitted_at != null,
      })),
  );
};

const applicationOf = async (world: World, candidate: number) =>
  (await world.read("applications")).find(
    (row) => String(row.candidate_id) === String(world.candidates[candidate]),
  )!.id as Id;

const card = (stage: string, reason: string | null = null) => ({
  stage,
  reason,
  submitted: false,
});

export const SCENARIOS: {
  name: string;
  run: (world: World) => Promise<unknown>;
  expected: unknown;
}[] = [
  {
    name: "adds candidates once and moves them with their history",
    run: async (world) => {
      const [ann, bob] = world.candidates;
      const first = await world.owner.addCandidatesToVacancy({
        vacancyId: world.vacancyId,
        candidateIds: [ann, bob, ann],
      });
      const again = await world.owner.addCandidatesToVacancy({
        vacancyId: world.vacancyId,
        candidateIds: [ann],
      });
      await world.owner.moveApplication({
        applicationId: await applicationOf(world, 0),
        toStageId: world.stages.interview,
      });
      const noReason = await errorOf(
        world.owner.moveApplication({
          applicationId: await applicationOf(world, 1),
          toStageId: world.stages.declined,
        }),
      );
      return {
        added: [first.added.length, again.added.length],
        skipped: again.skippedCandidateIds.map(String).length,
        noReason,
        board: await board(world),
        history: (await world.read("application_stage_changes")).length,
      };
    },
    expected: {
      added: [2, 0],
      skipped: 1,
      noReason: "A rejection reason is required",
      board: [{ ...card("interview"), submitted: true }, card("applied")],
      history: 3,
    },
  },
  {
    name: "refuses another recruiter, and leaves everything as it was",
    run: async (world) => {
      const [ann, bob] = world.candidates;
      await world.owner.addCandidatesToVacancy({
        vacancyId: world.vacancyId,
        candidateIds: [ann],
      });
      const applicationId = await applicationOf(world, 0);
      return {
        add: await errorOf(
          world.other.addCandidatesToVacancy({
            vacancyId: world.vacancyId,
            candidateIds: [bob],
          }),
        ),
        move: await errorOf(
          world.other.moveApplication({
            applicationId,
            toStageId: world.stages.interview,
          }),
        ),
        replace: await errorOf(
          world.owner.replacePipelineStage({
            stageId: world.stages.applied,
            targetStageId: world.stages.interview,
          }),
        ),
        board: await board(world),
      };
    },
    expected: {
      add: NOT_YOURS,
      move: NOT_YOURS,
      replace: "Only an administrator can replace a stage",
      board: [card("applied")],
    },
  },
  {
    name: "saves card positions only for the recruiter of an active vacancy",
    run: async (world) => {
      const [ann] = world.candidates;
      await world.owner.addCandidatesToVacancy({
        vacancyId: world.vacancyId,
        candidateIds: [ann],
      });
      const id = await applicationOf(world, 0);
      const position = async () =>
        (await world.read("applications")).find((row) => row.id === id).index;
      await world.owner.reorderApplications([{ id, index: 3 }]);
      const saved = await position();
      const other = await errorOf(
        world.other.reorderApplications([{ id, index: 1 }]),
      );
      await world.owner.closeVacancyAsFilled({ vacancyId: world.vacancyId });
      const closedAt = await position();
      const closed = await errorOf(
        world.owner.reorderApplications([{ id, index: 7 }]),
      );
      return {
        saved,
        other,
        closed,
        kept: (await position()) === closedAt,
      };
    },
    expected: {
      saved: 3,
      other: NOT_YOURS,
      closed: NOT_YOURS,
      kept: true,
    },
  },
  {
    name: "issues the letter, closes the vacancy and keeps it closed",
    run: async (world) => {
      const [ann, bob, cid] = world.candidates;
      const { format, short } = numbering();
      await world.owner.addCandidatesToVacancy({
        vacancyId: world.vacancyId,
        candidateIds: [ann, bob],
      });
      const { letter } = await world.owner.issueRecommendationLetter({
        applicationId: await applicationOf(world, 0),
        toStageId: world.stages.recommended,
        decisionDate: "2031-03-04",
        body: "Recommended",
        numberFormat: format,
        closeVacancy: {
          declineRest: true,
          closureReason: "candidate-recommended",
          rejectionReason: "position-filled",
        },
      });
      const [vacancy] = await world.read("vacancies");
      return {
        number: short(letter.letter_number),
        next: short(
          await world.owner.nextLetterNumber({
            numberFormat: format,
            year: 2031,
          }),
        ),
        status: vacancy.status,
        board: await board(world),
        add: await errorOf(
          world.owner.addCandidatesToVacancy({
            vacancyId: world.vacancyId,
            candidateIds: [cid],
          }),
        ),
        move: await errorOf(
          world.owner.moveApplication({
            applicationId: await applicationOf(world, 1),
            toStageId: world.stages.applied,
          }),
        ),
        close: await errorOf(
          world.owner.closeVacancyAsFilled({ vacancyId: world.vacancyId }),
        ),
      };
    },
    expected: {
      number: "2031-0001",
      next: "2031-0002",
      status: "filled",
      board: [
        { ...card("recommended"), submitted: true },
        card("declined", "position-filled"),
      ],
      add: "The vacancy is closed",
      move: "The vacancy is closed",
      close: "Only an active vacancy can be closed",
    },
  },
  {
    name: "moves nobody when the letter number is taken",
    run: async (world) => {
      const [ann, bob] = world.candidates;
      const { format, typed } = numbering();
      await world.owner.addCandidatesToVacancy({
        vacancyId: world.vacancyId,
        candidateIds: [ann, bob],
      });
      const issue = async (candidate: number) =>
        world.owner.issueRecommendationLetter({
          applicationId: await applicationOf(world, candidate),
          toStageId: world.stages.recommended,
          decisionDate: "2031-03-04",
          body: "Recommended",
          numberFormat: format,
          letterNumber: typed("0042"),
        });
      await issue(0);
      const taken = await errorOf(issue(1));
      return {
        taken: taken.includes("recommendation_letters_letter_number_key"),
        board: await board(world),
        letters: (await world.read("recommendation_letters")).length,
      };
    },
    expected: {
      taken: true,
      board: [{ ...card("recommended"), submitted: true }, card("applied")],
      letters: 1,
    },
  },
  {
    name: "never hands out the number of a deleted letter",
    run: async (world) => {
      const [ann, bob] = world.candidates;
      const { format, typed, short } = numbering();
      await world.owner.addCandidatesToVacancy({
        vacancyId: world.vacancyId,
        candidateIds: [ann, bob],
      });
      const issue = async (candidate: number, letterNumber?: string) =>
        world.owner.issueRecommendationLetter({
          applicationId: await applicationOf(world, candidate),
          toStageId: world.stages.recommended,
          decisionDate: "2031-03-04",
          body: "Recommended",
          numberFormat: format,
          letterNumber,
        });
      const next = async () =>
        short(
          await world.owner.nextLetterNumber({
            numberFormat: format,
            year: 2031,
          }),
        );
      const deleteLetter = async (number: string) => {
        const letters = await world.read("recommendation_letters");
        await world.deleteLetter(
          letters.find((row) => row.letter_number === number)!.id,
        );
      };

      const first = (await issue(0)).letter.letter_number;
      await deleteLetter(first);
      const afterDelete = await next();
      const refused = await errorOf(issue(1, first));
      const boardAfterRefusal = await board(world);
      // the same application gets a new number for its corrected letter
      const corrected = (await issue(0)).letter.letter_number;
      // a deleted number typed far out of range does not stop the numbering
      await issue(1, typed("999999999"));
      await deleteLetter(typed("999999999"));
      return {
        first: short(first),
        afterDelete,
        refused: refused.includes("recommendation_letters_letter_number_key"),
        boardAfterRefusal,
        corrected: short(corrected),
        afterOutOfRange: await next(),
      };
    },
    expected: {
      first: "2031-0001",
      afterDelete: "2031-0002",
      refused: true,
      boardAfterRefusal: [
        { ...card("recommended"), submitted: true },
        card("applied"),
      ],
      corrected: "2031-0002",
      afterOutOfRange: "2031-0003",
    },
  },
  {
    name: "replaces a stage, moving its candidates",
    run: async (world) => {
      const [ann, bob] = world.candidates;
      await world.owner.addCandidatesToVacancy({
        vacancyId: world.vacancyId,
        candidateIds: [ann, bob],
      });
      const { movedCount } = await world.admin.replacePipelineStage({
        stageId: world.stages.applied,
        targetStageId: world.stages.declined,
      });
      const applications = await world.read("applications");
      return {
        movedCount,
        reasons: applications.map((row) => row.rejection_reason),
        stages: applications.map((row) => stageName(world, row.stage_id)),
      };
    },
    expected: {
      movedCount: 2,
      reasons: ["other", "other"],
      stages: ["declined", "declined"],
    },
  },
  {
    name: "declining cancels the future interviews and closes their tasks",
    run: async (world) => {
      await addAnnAndBob(world);
      const seeded = await seedAll(world, {
        future: { candidate: 0 },
        unlinked: { candidate: 0, linked: false },
        past: { candidate: 0, scheduledAt: PAST },
        noShow: { candidate: 0, status: "no_show" },
        anotherCandidate: { candidate: 1 },
      });
      await world.owner.moveApplication({
        applicationId: await applicationOf(world, 0),
        toStageId: world.stages.declined,
        rejectionReason: "other",
      });
      return agenda(world, seeded);
    },
    expected: {
      future: entry("cancelled", true),
      // scheduled before the link existed: its task is found by time
      unlinked: entry("cancelled", true),
      past: entry("scheduled", false, PAST),
      noShow: entry("no_show", false),
      anotherCandidate: entry("scheduled", false),
    },
  },
  {
    name: "closing with a decline cancels the future interviews of all",
    run: async (world) => {
      await addAnnAndBob(world);
      await world.owner.moveApplication({
        applicationId: await applicationOf(world, 0),
        toStageId: world.stages.recommended,
      });
      const seeded = await seedAll(world, {
        recommended: { candidate: 0 },
        declined: { candidate: 1 },
        past: { candidate: 1, scheduledAt: PAST },
        completed: { candidate: 1, status: "completed" },
      });
      await world.owner.closeVacancyAsFilled({ vacancyId: world.vacancyId });
      return agenda(world, seeded);
    },
    expected: {
      recommended: entry("cancelled", true),
      declined: entry("cancelled", true),
      past: entry("scheduled", false, PAST),
      completed: entry("completed", false),
    },
  },
  {
    name: "closing without a decline cancels the future interviews too",
    run: async (world) => {
      await addAnnAndBob(world);
      const seeded = await seedAll(world, {
        future: { candidate: 0 },
        unlinked: { candidate: 1, linked: false },
        past: { candidate: 1, scheduledAt: PAST },
      });
      // a recruiter closes a vacancy nobody works, whose interviews are not theirs
      await world.unassignVacancy();
      await world.other.closeVacancyAsFilled({
        vacancyId: world.vacancyId,
        rejectOthers: false,
      });
      return agenda(world, seeded);
    },
    expected: {
      future: entry("cancelled", true),
      unlinked: entry("cancelled", true),
      past: entry("scheduled", false, PAST),
    },
  },
  {
    name: "moves and cancels the task with its interview",
    run: async (world) => {
      await addAnnAndBob(world);
      const seeded = await seedAll(world, {
        linked: { candidate: 0 },
        unlinked: { candidate: 1, linked: false },
        done: { candidate: 0, taskDoneAt: PAST },
      });
      for (const id of Object.values(seeded)) {
        await world.updateInterview(id, { scheduled_at: MOVED });
      }
      const moved = await agenda(world, seeded);
      for (const id of Object.values(seeded)) {
        await world.updateInterview(id, { status: "cancelled" });
      }
      return { moved, cancelled: await agenda(world, seeded) };
    },
    expected: {
      moved: {
        linked: entry("scheduled", false, MOVED),
        unlinked: entry("scheduled", false, MOVED),
        done: entry("scheduled", true),
      },
      cancelled: {
        linked: entry("cancelled", true, MOVED),
        unlinked: entry("cancelled", true, MOVED),
        done: entry("cancelled", true),
      },
    },
  },
];
