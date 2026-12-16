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
  it("registers en, fr and uk locales", () => {
    expect(i18nProvider.getLocales?.()).toEqual([
      { locale: "en", name: "English" },
      { locale: "fr", name: "Français" },
      { locale: "uk", name: "Українська" },
    ]);
  });

  it("translates the language key in french", async () => {
    await i18nProvider.changeLocale("fr");

    expect(i18nProvider.translate("crm.language")).toBe("Langue");
  });

  it("falls back to english for unknown locales", async () => {
    await i18nProvider.changeLocale("es");

    expect(i18nProvider.translate("crm.language")).toBe("Language");
  });

  it("uses customized password reset overrides for en and fr", async () => {
    await i18nProvider.changeLocale("en");
    expect(i18nProvider.translate("ra-supabase.auth.password_reset")).toBe(
      "Check your emails for a Reset Password message.",
    );

    await i18nProvider.changeLocale("fr");
    expect(i18nProvider.translate("ra-supabase.auth.password_reset")).toBe(
      "Consultez vos emails pour trouver le message de reinitialisation du mot de passe.",
    );
  });

  it("translates recently added fr crm keys", async () => {
    await i18nProvider.changeLocale("fr");

    expect(i18nProvider.translate("crm.stage_kinds.placed")).toBe("Placé");
  });

  it("uses browser french locale when available", () => {
    vi.stubGlobal("navigator", {
      language: "fr-FR",
      languages: ["fr-FR", "en-US"],
    });

    expect(getInitialLocale()).toBe("fr");
  });

  it("falls back to english when browser locale is unsupported", () => {
    vi.stubGlobal("navigator", {
      language: "es-ES",
      languages: ["es-ES", "pt-BR"],
    });

    expect(getInitialLocale()).toBe("en");
  });

  it("uses browser ukrainian locale when available", () => {
    vi.stubGlobal("navigator", {
      language: "uk-UA",
      languages: ["uk-UA", "en-US"],
    });

    expect(getInitialLocale()).toBe("uk");
  });

  it("translates core admin, crm and recruiting keys in ukrainian", async () => {
    await i18nProvider.changeLocale("uk");

    expect(i18nProvider.translate("crm.language")).toBe("Мова");
    expect(i18nProvider.translate("ra.action.save")).toBe("Зберегти");
    expect(i18nProvider.translate("resources.jobs.statuses.active")).toBe(
      "Активна",
    );
    expect(i18nProvider.translate("crm.board.add_candidates")).toBe(
      "Додати кандидатів",
    );
    expect(
      i18nProvider.translate("crm.application_panel.schedule_interview"),
    ).toBe("Призначити співбесіду");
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
