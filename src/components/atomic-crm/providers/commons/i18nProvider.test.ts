import { afterEach, describe, expect, it, vi } from "vitest";
import { englishCrmMessages } from "./englishCrmMessages";
import { getInitialLocale, i18nProvider } from "./i18nProvider";

const flattenKeys = (node: object, prefix = ""): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string"
      ? [`${prefix}${key}`]
      : flattenKeys(value, `${prefix}${key}.`),
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("i18nProvider", () => {
  it("registers only en and uk locales", () => {
    expect(i18nProvider.getLocales?.()).toEqual([
      { locale: "en", name: "English" },
      { locale: "uk", name: "Українська" },
    ]);
  });

  it("falls back to english for unknown locales", async () => {
    await i18nProvider.changeLocale("es");

    expect(i18nProvider.translate("crm.language")).toBe("Language");
  });

  it("uses customized password reset override for en", async () => {
    await i18nProvider.changeLocale("en");
    expect(i18nProvider.translate("ra-supabase.auth.password_reset")).toBe(
      "Check your emails for a Reset Password message.",
    );
  });

  it("defaults to ukrainian whatever the browser language is", () => {
    vi.stubGlobal("navigator", {
      language: "en-US",
      languages: ["en-US", "fr-FR"],
    });

    expect(getInitialLocale()).toBe("uk");
  });

  it("translates core admin, crm and recruiting keys in ukrainian", async () => {
    await i18nProvider.changeLocale("uk");

    expect(i18nProvider.translate("crm.language")).toBe("Мова");
    expect(i18nProvider.translate("ra.action.save")).toBe("Зберегти");
    expect(i18nProvider.translate("resources.vacancies.statuses.active")).toBe(
      "Активна",
    );
    expect(i18nProvider.translate("crm.board.add_candidates")).toBe(
      "Додати кандидатів",
    );
    expect(
      i18nProvider.translate("crm.application_panel.schedule_interview"),
    ).toBe("Призначити співбесіду");
  });

  it("translates the sign-in and password reset screens in ukrainian", async () => {
    await i18nProvider.changeLocale("uk");

    expect(i18nProvider.translate("ra.auth.sign_in")).toBe("Ввійти");
    expect(i18nProvider.translate("ra-supabase.auth.forgot_password")).toBe(
      "Забули пароль?",
    );
    expect(
      i18nProvider.translate("ra-supabase.reset_password.forgot_password"),
    ).toBe("Забули пароль?");
  });

  it("picks the right ukrainian plural form for each count", async () => {
    await i18nProvider.changeLocale("uk");
    const countLabel = (count: number) =>
      i18nProvider.translate("crm.board.count", { smart_count: count });

    expect(countLabel(1)).toBe("1 кандидат");
    expect(countLabel(2)).toBe("2 кандидати");
    expect(countLabel(5)).toBe("5 кандидатів");
    expect(countLabel(11)).toBe("11 кандидатів");
    expect(countLabel(21)).toBe("21 кандидат");
    expect(countLabel(24)).toBe("24 кандидати");
  });

  it.each([
    ["en", 1, "0 of 1 opening filled"],
    ["en", 2, "0 of 2 openings filled"],
    ["uk", 1, "Заповнено 0 з 1 позиції"],
    ["uk", 5, "Заповнено 0 з 5 позицій"],
  ])("agrees the openings noun in %s for %i", async (locale, total, text) => {
    await i18nProvider.changeLocale(locale);

    expect(
      i18nProvider.translate("resources.vacancies.facts.openings_filled", {
        filled: 0,
        openings: total,
        smart_count: total,
      }),
    ).toBe(text);
  });

  it("translates every english crm message into ukrainian", async () => {
    await i18nProvider.changeLocale("uk");
    const sameAsEnglish = flattenKeys(englishCrmMessages).filter((key) => {
      const english = key
        .split(".")
        .reduce<unknown>(
          (node, part) => (node as Record<string, unknown>)[part],
          englishCrmMessages,
        );
      return (
        typeof english === "string" &&
        /[a-z]{4}/i.test(english) &&
        i18nProvider.translate(key) === english
      );
    });

    // A key left out of the ukrainian catalog falls back to the english text
    expect(sameAsEnglish).toEqual([]);
  });
});
