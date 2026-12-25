import { describe, expect, it } from "vitest";
import { i18nProvider } from "./i18nProvider";
import { serverErrorKey } from "./serverErrors";

const FOREIGN_KEY_ERROR =
  'update or delete on table "pipeline_stages" violates foreign key constraint "applications_stage_id_fkey" on table "applications"';

describe("server errors", () => {
  it.each([
    ["The vacancy is closed", "Вакансію закрито"],
    [FOREIGN_KEY_ERROR, "Цей запис використовується, тому його не видалено"],
  ])("shows '%s' in the user's language", async (message, expected) => {
    await i18nProvider.changeLocale("uk");

    expect(i18nProvider.translate(message, { _: message })).toBe(expected);
  });

  it("leaves a message it does not know as it is", async () => {
    await i18nProvider.changeLocale("uk");

    expect(i18nProvider.translate("Disk is full")).toBe("Disk is full");
  });

  it("has a catalog entry in both languages for every key", async () => {
    const messages = [
      "Only an administrator can replace a stage",
      "duplicate key value violates unique constraint",
      "new row violates row-level security policy",
    ];
    for (const locale of ["en", "uk"]) {
      await i18nProvider.changeLocale(locale);
      for (const message of messages) {
        expect(i18nProvider.translate(message)).not.toBe(
          serverErrorKey(message),
        );
      }
    }
  });
});
