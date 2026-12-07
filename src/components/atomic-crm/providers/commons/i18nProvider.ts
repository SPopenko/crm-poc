import { mergeTranslations } from "ra-core";
import polyglotI18nProvider from "ra-i18n-polyglot";
import englishMessages from "ra-language-english";
import frenchMessages from "ra-language-french";
import { raSupabaseEnglishMessages } from "ra-supabase-language-english";
import { raSupabaseFrenchMessages } from "ra-supabase-language-french";
import { englishCrmMessages } from "./englishCrmMessages";
import { frenchCrmMessages } from "./frenchCrmMessages";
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
    },
  },
};

const raSupabaseFrenchMessagesOverride = {
  "ra-supabase": {
    auth: {
      password_reset:
        "Consultez vos emails pour trouver le message de reinitialisation du mot de passe.",
    },
    oauth: {
      authorize: "Autoriser l'application",
      authorize_details: "Cette application souhaite accéder à votre compte.",
      access_scope:
        "Elle pourra lire et modifier vos données, avec les mêmes droits que votre compte.",
      approved: "Autorisation accordée",
      close_tab: "Vous pouvez fermer cet onglet.",
      no_request: "Aucune demande d'autorisation trouvée",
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
    },
  },
};

const englishCatalog = mergeTranslations(
  englishMessages,
  raSupabaseEnglishMessages,
  raSupabaseEnglishMessagesOverride,
  englishCrmMessages,
);

const frenchCatalog = mergeTranslations(
  englishCatalog,
  frenchMessages,
  raSupabaseFrenchMessages,
  raSupabaseFrenchMessagesOverride,
  frenchCrmMessages,
);

const ukrainianCatalog = mergeTranslations(
  englishCatalog,
  raUkrainianMessages,
  raUkrainianExtraMessages,
  raSupabaseUkrainianMessages,
  ukrainianCrmMessages,
  ukrainianRecruitingMessages,
);

export const getInitialLocale = (): "en" | "fr" | "uk" => {
  if (typeof navigator === "undefined") {
    return "en";
  }

  const browserLocale = navigator.languages?.[0] ?? navigator.language;
  if (browserLocale?.toLowerCase().startsWith("fr")) {
    return "fr";
  }
  if (browserLocale?.toLowerCase().startsWith("uk")) {
    return "uk";
  }

  return "en";
};

export const i18nProvider = polyglotI18nProvider(
  (locale) => {
    if (locale === "fr") {
      return frenchCatalog;
    }
    if (locale === "uk") {
      return ukrainianCatalog;
    }
    return englishCatalog;
  },
  getInitialLocale(),
  [
    { locale: "en", name: "English" },
    { locale: "fr", name: "Français" },
    { locale: "uk", name: "Українська" },
  ],
  { allowMissing: true },
);

export const testI18nProvider = polyglotI18nProvider(
  () => englishCatalog,
  "en",
  [{ locale: "en", name: "English" }],
  { allowMissing: true },
);
