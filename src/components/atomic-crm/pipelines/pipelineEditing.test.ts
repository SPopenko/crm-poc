import type { PipelineStage, StageKind } from "../types";
import {
  type DraftStage,
  diffStages,
  moveItem,
  newPipelineStages,
  prefillStageMapping,
  validateDraftStages,
} from "./pipelineEditing";

const draft = (...kinds: StageKind[]): DraftStage[] =>
  kinds.map((kind, index) => ({
    key: `k${index}`,
    name: `Stage ${index}`,
    kind,
    color: "#000000",
    sla_days: null,
  }));

const stagesOf = (firstId: number, ...kinds: StageKind[]) =>
  kinds.map((kind, position) => ({ id: firstId + position, kind, position }));

const messages = (stages: DraftStage[]) =>
  validateDraftStages(stages).map((error) => error.message);

describe("validateDraftStages", () => {
  it("accepts a pipeline starting active with one placed and one rejected stage", () => {
    expect(
      messages(draft("active", "interview", "placed", "rejected")),
    ).toEqual([]);
  });

  it("accepts the stages a new pipeline starts with", () => {
    expect(messages(newPipelineStages())).toEqual([]);
  });

  it("requires exactly one placed stage", () => {
    expect(messages(draft("active", "rejected"))).toEqual([
      "crm.pipelines.validation.one_placed",
    ]);
    expect(messages(draft("active", "placed", "placed", "rejected"))).toEqual([
      "crm.pipelines.validation.one_placed",
    ]);
  });

  it("requires exactly one rejected stage", () => {
    expect(messages(draft("active", "placed"))).toEqual([
      "crm.pipelines.validation.one_rejected",
    ]);
  });

  it("requires the first stage to be active", () => {
    expect(
      messages(draft("interview", "active", "placed", "rejected")),
    ).toEqual(["crm.pipelines.validation.first_active"]);
  });

  it("requires at least one active stage", () => {
    expect(messages(draft("interview", "placed", "rejected"))).toContain(
      "crm.pipelines.validation.one_active",
    );
  });

  it("requires a name on every stage", () => {
    const stages = draft("active", "placed", "rejected");
    expect(
      messages([{ ...stages[0], name: "  " }, ...stages.slice(1)]),
    ).toEqual(["crm.pipelines.validation.stage_name"]);
  });
});

describe("prefillStageMapping", () => {
  it("maps each stage to the stage of the same kind, in order", () => {
    // Executive search: Research, Longlist, Shortlist, First interview, Final interview, Offer, Placed, Rejected
    const from = stagesOf(
      1,
      "active",
      "active",
      "submitted",
      "interview",
      "interview",
      "offer",
      "placed",
      "rejected",
    );
    // Agency tech: Sourced, Screening, Tech test, Submitted, Client interview, Offer, Placed, Rejected
    const to = stagesOf(
      101,
      "active",
      "active",
      "active",
      "submitted",
      "interview",
      "offer",
      "placed",
      "rejected",
    );

    expect(prefillStageMapping(from, to)).toEqual({
      "1": 101,
      "2": 102,
      "3": 104,
      // both interviews land in the only interview stage
      "4": 105,
      "5": 105,
      "6": 106,
      "7": 107,
      "8": 108,
    });
  });

  it("falls back to the open stage at the same position when no stage shares the kind", () => {
    const from = stagesOf(1, "active", "submitted", "placed", "rejected");
    const to = stagesOf(101, "active", "interview", "placed", "rejected");

    expect(prefillStageMapping(from, to)["2"]).toBe(102);
  });

  it("never falls back to the placed or rejected stage", () => {
    const from = stagesOf(
      1,
      "active",
      "active",
      "active",
      "submitted",
      "placed",
      "rejected",
    );
    const to = stagesOf(101, "active", "offer", "placed", "rejected");

    expect(prefillStageMapping(from, to)["4"]).toBe(102);
  });

  it("orders stages by position, not by list order", () => {
    const from = [
      { id: 2, kind: "active" as const, position: 1 },
      { id: 1, kind: "active" as const, position: 0 },
    ];
    const to = stagesOf(101, "active", "active");

    expect(prefillStageMapping(from, to)).toEqual({ "1": 101, "2": 102 });
  });
});

describe("moveItem", () => {
  it("returns a new list with the item moved", () => {
    const items = ["a", "b", "c"];

    expect(moveItem(items, 0, 2)).toEqual(["b", "c", "a"]);
    expect(items).toEqual(["a", "b", "c"]);
  });

  it("ignores moves out of bounds", () => {
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  });
});

describe("diffStages", () => {
  const saved: PipelineStage[] = [
    {
      id: 1,
      pipeline_id: 9,
      name: "A",
      kind: "active",
      position: 0,
      color: "#000000",
      sla_days: null,
    },
    {
      id: 2,
      pipeline_id: 9,
      name: "B",
      kind: "placed",
      position: 1,
      color: "#000000",
      sla_days: null,
    },
    {
      id: 3,
      pipeline_id: 9,
      name: "C",
      kind: "rejected",
      position: 2,
      color: "#000000",
      sla_days: null,
    },
  ];
  const asDraft = (stage: PipelineStage): DraftStage => ({
    key: String(stage.id),
    id: stage.id,
    name: stage.name,
    kind: stage.kind,
    color: "#000000",
    sla_days: null,
  });

  it("reports nothing when the draft matches", () => {
    const changes = diffStages(9, saved, saved.map(asDraft));

    expect(changes).toEqual({ creates: [], updates: [], deletes: [] });
  });

  it("writes new positions on reorder and renames, creates and deletes", () => {
    const [a, b] = saved.map(asDraft);
    const added: DraftStage = {
      key: "new-x",
      name: "New",
      kind: "interview",
      color: "#111111",
      sla_days: 3,
    };

    const changes = diffStages(9, saved, [{ ...a, name: "A2" }, added, b]);

    expect(changes.creates).toEqual([
      {
        key: "new-x",
        data: {
          pipeline_id: 9,
          name: "New",
          kind: "interview",
          position: 1,
          color: "#111111",
          sla_days: 3,
        },
      },
    ]);
    expect(changes.updates).toEqual([
      { stage: saved[0], data: { name: "A2" } },
      { stage: saved[1], data: { position: 2 } },
    ]);
    expect(changes.deletes).toEqual([saved[2]]);
  });
});
