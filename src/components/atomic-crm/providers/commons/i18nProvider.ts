import { mergeTranslations } from "ra-core";
import polyglotI18nProvider from "ra-i18n-polyglot";
import englishMessages from "ra-language-english";
import { raSupabaseEnglishMessages } from "ra-supabase-language-english";
import { englishCrmMessages } from "./englishCrmMessages";
import { withServerErrors } from "./serverErrors";
import {
  raUkrainianExtraMessages,
  raUkrainianMessages,
} from "./raUkrainianMessages";
import { ukrainianCrmMessages } from "./ukrainianCrmMessages";
import { ukrainianRecruitingMessages } from "./ukrainianRecruitingMessages";

const raSupabaseEnglishMessagesOverride = {
  "ra-supabase": {
    auth: {
      password_reset: "Check your emails for a Reset Password message.",
    },
    oauth: {
      authorize: "Authorize Application",
      authorize_details: "This application wants to access your account.",
      access_scope:
        "It will be able to read and modify your data, with the same permissions as your account.",
      approved: "Authorization Approved",
      close_tab: "You can now close this tab.",
      no_request: "No authorization request found",
      unverified:
        "The application chose this name itself. Nobody has verified it.",
      sends_to: "Access is sent to",
      app_on_device: "An app on this device (%{scheme}), not a website",
      userinfo_warning:
        "This address is written to look like another site. Deny unless you are sure.",
      account: "You are signed in as %{email}",
      framed: "Open this page on its own to approve an application.",
    },
  },
};

const raSupabaseUkrainianMessages = {
  "ra-supabase": {
    auth: {
      email: "Електронна пошта",
      confirm_password: "Підтвердіть пароль",
      sign_in_with: "Увійти через %{provider}",
      forgot_password: "Забули пароль?",
      reset_password: "Скинути пароль",
      password_reset:
        "Перегляньте пошту: ми надіслали лист із посиланням для скидання пароля.",
      missing_tokens: "Відсутні токени доступу та оновлення",
      back_to_login: "Назад до входу",
    },
    reset_password: {
      forgot_password: "Забули пароль?",
      forgot_password_details:
        "Введіть адресу електронної пошти, і ми надішлемо інструкції.",
    },
    set_password: {
      new_password: "Придумайте пароль",
    },
    validation: {
      password_mismatch: "Паролі не збігаються",
    },
    oauth: {
      authorize: "Надати доступ застосунку",
      authorize_details: "Цей застосунок запитує доступ до вашого акаунта.",
      access_scope:
        "Він зможе читати й змінювати ваші дані з тими самими правами, що й ваш акаунт.",
      approved: "Доступ надано",
      close_tab: "Тепер цю вкладку можна закрити.",
      no_request: "Запит на авторизацію не знайдено",
      unverified: "Цю назву застосунок указав сам. Її ніхто не перевіряв.",
      sends_to: "Доступ буде передано на",
      app_on_device: "Застосунок на цьому пристрої (%{scheme}), а не сайт",
      userinfo_warning:
        "Ця адреса написана так, щоб нагадувати інший сайт. Відхиліть, якщо не впевнені.",
      account: "Ви ввійшли як %{email}",
      framed: "Відкрийте цю сторінку окремо, щоб надати доступ застосунку.",
    },
  },
};

const englishCatalog = mergeTranslations(
  englishMessages,
  raSupabaseEnglishMessages,
  raSupabaseEnglishMessagesOverride,
  englishCrmMessages,
);

const ukrainianCatalog = mergeTranslations(
  englishCatalog,
  raUkrainianMessages,
  raUkrainianExtraMessages,
  raSupabaseUkrainianMessages,
  ukrainianCrmMessages,
  ukrainianRecruitingMessages,
);

/** Ukrainian unless the user already picked a language (kept in the store). */
export const getInitialLocale = (): "en" | "uk" => "uk";

export const i18nProvider = withServerErrors(
  polyglotI18nProvider(
    (locale) => {
      if (locale === "uk") {
        return ukrainianCatalog;
      }
      return englishCatalog;
    },
    getInitialLocale(),
    [
      { locale: "en", name: "English" },
      { locale: "uk", name: "Українська" },
    ],
    { allowMissing: true },
  ),
);

export const testI18nProvider = polyglotI18nProvider(
  () => englishCatalog,
  "en",
  [{ locale: "en", name: "English" }],
  { allowMissing: true },
);
