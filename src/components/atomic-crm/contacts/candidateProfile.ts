import type { Contact } from "../types";

/**
 * Pure helpers of the candidate profile (E08): availability label, quick
 * action links and salary formatting. Kept free of React so they are easy to
 * unit test.
 */

export type Availability =
  { kind: "unknown" } | { kind: "now" } | { kind: "from"; date: string };

/** The ISO date (YYYY-MM-DD) of a Date, in the local time zone */
export const toLocalIsoDate = (date: Date): string => {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60 * 1000)
    .toISOString()
    .slice(0, 10);
};

/**
 * null/empty available_from = unknown; today or in the past = available now;
 * in the future = available from that date.
 */
export const getAvailability = (
  availableFrom: string | null | undefined,
  today: Date = new Date(),
): Availability => {
  if (!availableFrom) return { kind: "unknown" };
  const day = availableFrom.slice(0, 10);
  return day <= toLocalIsoDate(today)
    ? { kind: "now" }
    : { kind: "from", date: day };
};

/** Whole years between a date of birth (ISO) and today; null when missing or invalid */
export const getAge = (
  dateOfBirth: string | null | undefined,
  today: Date = new Date(),
): number | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateOfBirth ?? "");
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const hadBirthday =
    today.getMonth() + 1 > month ||
    (today.getMonth() + 1 === month && today.getDate() >= day);
  const age = today.getFullYear() - year - (hadBirthday ? 0 : 1);
  return age >= 0 ? age : null;
};

/** Keeps the digits of a phone number, as wa.me and tel: links expect */
export const phoneDigits = (phone: string | null | undefined): string =>
  (phone ?? "").replace(/\D/g, "");

/** https://wa.me/<digits>, or null when the number has no digits */
export const buildWhatsAppUrl = (
  phone: string | null | undefined,
): string | null => {
  const digits = phoneDigits(phone);
  return digits ? `https://wa.me/${digits}` : null;
};

/** tel: link keeping a leading + for international numbers */
export const buildTelUrl = (
  phone: string | null | undefined,
): string | null => {
  const digits = phoneDigits(phone);
  if (!digits) return null;
  return `tel:${phone!.trim().startsWith("+") ? "+" : ""}${digits}`;
};

export const buildMailtoUrl = (
  email: string | null | undefined,
): string | null => (email?.trim() ? `mailto:${email.trim()}` : null);

export const getPrimaryPhone = (
  contact: Pick<Contact, "phone_jsonb">,
): string | null =>
  contact.phone_jsonb?.find((phone) => phoneDigits(phone.number))?.number ??
  null;

export const getPrimaryEmail = (
  contact: Pick<Contact, "email_jsonb">,
): string | null =>
  contact.email_jsonb?.find((email) => email.email?.trim())?.email ?? null;

export type QuickActionType = "call" | "whatsapp" | "email" | "linkedin";

/** The link each quick action opens; null when the data is missing */
export const getQuickActionUrls = (
  contact: Pick<Contact, "phone_jsonb" | "email_jsonb" | "linkedin_url">,
): Record<QuickActionType, string | null> => {
  const phone = getPrimaryPhone(contact);
  return {
    call: buildTelUrl(phone),
    whatsapp: buildWhatsAppUrl(phone),
    email: buildMailtoUrl(getPrimaryEmail(contact)),
    linkedin: contact.linkedin_url?.trim() || null,
  };
};

export const formatMoney = (
  amount: number,
  currency: string,
  locale = "en",
): string => {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
};

export const isClientContact = (
  contact: Pick<Contact, "contact_type"> | undefined,
): boolean => contact?.contact_type === "client_contact";
