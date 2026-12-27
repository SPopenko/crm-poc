export type StaffErrorNotification = {
  message: string;
  args: Record<string, string>;
};

const MESSAGE_BY_CODE: Record<string, string> = {
  email_taken: "crm.profile.email_taken",
  invitation_not_sent: "crm.profile.invitation_not_sent",
  secondary_email_taken: "crm.profile.secondary_email_taken",
  secondary_email_is_primary: "crm.profile.secondary_email_is_primary",
  invalid_secondary_email: "crm.profile.secondary_email_invalid",
  too_many_secondary_emails: "crm.profile.too_many_secondary_emails",
  email_change_forbidden: "crm.profile.email_change_forbidden",
  secondary_email_change_forbidden:
    "crm.profile.secondary_email_change_forbidden",
};

export const getStaffErrorNotification = (
  error: unknown,
  fallbackMessage = "crm.profile.update_error",
): StaffErrorNotification => {
  const { code, email } = (error ?? {}) as { code?: string; email?: string };
  const message = code ? MESSAGE_BY_CODE[code] : undefined;

  return {
    message: message ?? fallbackMessage,
    args: { email: email ?? "" },
  };
};
