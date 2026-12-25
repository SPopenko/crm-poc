import { describe, expect, it } from "vitest";

import { getTopSkills } from "./contacts/ContactListFilterValues";
import { toExportedCandidate } from "./contacts/contactsExporter";
import { findDuplicateMatches } from "./contacts/duplicates/duplicateMatching";
import { groupByLocalDay } from "./dashboard/dashboardMetrics";
import { matchesCandidateSearch } from "./jobs/jobModel";
import { matchesBoardFilter } from "./jobs/pipeline/boardColumns";
import { formatLocalizedDate, formatRelativeDate } from "./misc/RelativeDate";
import { getNoteTypeIcon } from "./notes/noteTypes";
import { isDueLater, isOverdue } from "./tasks/tasksPredicate";

// One record with unexpected values must not stop a shared screen
describe("shared screens with unexpected stored values", () => {
  const phoneShapes: any[] = [{}, "x", [null], [{ number: 5 }]];

  it.each(phoneShapes)("reads past a phone list shaped %j", (phone_jsonb) => {
    const contact = { id: 1, first_name: "Ada", phone_jsonb } as any;
    const probe = { phone_jsonb: [{ number: "0123456789", type: "Work" }] };

    expect(findDuplicateMatches(probe as any, [contact])).toEqual([]);
    expect(matchesCandidateSearch(contact, "ada")).toBe(true);
  });

  it("exports a candidate with empty contact entries", () => {
    const contact = { email_jsonb: [null], phone_jsonb: [null] } as any;

    expect(toExportedCandidate(contact, {}, {}).email_work).toBeUndefined();
  });

  it("shows nothing for a date that cannot be read", () => {
    expect(formatRelativeDate("infinity")).toBe("");
    expect(formatLocalizedDate("20266-01-0")).toBe("");
    expect(groupByLocalDay(["infinity"], (date) => date, new Date())).toEqual({
      today: [],
      tomorrow: [],
      later: [],
    });
  });

  it("ignores skills that are not text", () => {
    const skills = [null, ["a"], "SQL"] as any;

    expect(getTopSkills([{ skills }])).toEqual(["SQL"]);
    expect(matchesBoardFilter({} as any, "sql", skills)).toBe(true);
  });

  it("treats a task without a due date as due later", () => {
    const undated = null as unknown as string;

    expect(isOverdue(undated)).toBe(false);
    expect(isDueLater(undated)).toBe(true);
  });

  it("gives any unknown note type the note icon", () => {
    expect(getNoteTypeIcon("constructor")).toBe(getNoteTypeIcon("note"));
  });
});
