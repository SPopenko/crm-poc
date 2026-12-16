import type { PipelineStage, StageKind } from "../types";
import {
  type DraftStage,
  diffStages,
  moveItem,
  newPipelineStages,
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

const messages = (stages: DraftStage[]) =>
  validateDraftStages(stages).map((error) => error.message);

describe("validateDraftStages", () => {
  it("accepts a pipeline starting in progress with one recommended and one declined stage", () => {
    expect(
      messages(draft("in_progress", "interview", "recommended", "declined")),
    ).toEqual([]);
  });

  it("accepts the stages a new pipeline starts with", () => {
    expect(messages(newPipelineStages())).toEqual([]);
  });

  it("requires exactly one recommended stage", () => {
    expect(messages(draft("in_progress", "declined"))).toEqual([
      "crm.pipelines.validation.one_placed",
    ]);
    expect(
      messages(draft("in_progress", "recommended", "recommended", "declined")),
    ).toEqual(["crm.pipelines.validation.one_placed"]);
  });

  it("requires exactly one declined stage", () => {
    expect(messages(draft("in_progress", "recommended"))).toEqual([
      "crm.pipelines.validation.one_rejected",
    ]);
  });

  it("requires the first stage to be active", () => {
    expect(
      messages(draft("interview", "in_progress", "recommended", "declined")),
    ).toEqual(["crm.pipelines.validation.first_active"]);
  });

  it("requires at least one active stage", () => {
    expect(messages(draft("interview", "recommended", "declined"))).toContain(
      "crm.pipelines.validation.one_active",
    );
  });

  it("requires a name on every stage", () => {
    const stages = draft("in_progress", "recommended", "declined");
    expect(
      messages([{ ...stages[0], name: "  " }, ...stages.slice(1)]),
    ).toEqual(["crm.pipelines.validation.stage_name"]);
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
      kind: "in_progress",
      position: 0,
      color: "#000000",
      sla_days: null,
    },
    {
      id: 2,
      pipeline_id: 9,
      name: "B",
      kind: "recommended",
      position: 1,
      color: "#000000",
      sla_days: null,
    },
    {
      id: 3,
      pipeline_id: 9,
      name: "C",
      kind: "declined",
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
